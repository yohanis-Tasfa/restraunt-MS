import { ApiError } from '../../utils/ApiError';
import prisma from '../../config/database';
import { round2 } from '../../utils/units';
import { CreateOrderData } from '../../types/order.types';
import { websocketService } from '../websocket.service';
import { InventoryService } from '../inventory.service';
import { ReservationService } from '../reservation.service';
import { SettingKeys, settingService } from '../setting.service';
import {
  calculateCharges,
  resolveVerifiedOrderItems,
  generateOrderNumber,
} from './order-pricing';

const inventoryService = new InventoryService();
const reservationService = new ReservationService();

const CREATED_ORDER_INCLUDE = {
  items: {
    include: {
      menuItem: {
        select: {
          id: true,
          name: true,
          image: true,
        },
      },
    },
  },
  restaurant: {
    select: {
      id: true,
      name: true,
    },
  },
  table: {
    select: {
      id: true,
      number: true,
      assignedWaiter: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  },
  createdBy: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  },
  payments: true,
} as const;

export async function createOrder(data: CreateOrderData, userId: string) {
  const isPaidOnCreate = data.paymentStatus === 'PAID' && Boolean(data.paymentMethod);
  const shouldCheckDeposit =
    data.type === 'DINE_IN' && !isPaidOnCreate && Boolean(data.reservationId || data.tableId);
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  // Batch all independent reads into a single parallel round-trip
  const [
    restaurant,
    table,
    { subtotal, orderItems },
    lastOrderToday,
    kitchenMode,
    autoPrintKitchen,
    eligibleDeposit,
  ] = await Promise.all([
    data.restaurantId
      ? prisma.restaurant.findUnique({
          where: { id: data.restaurantId },
          select: {
            id: true,
            taxRate: true,
            vatRate: true,
            serviceCharge: true,
          },
        })
      : prisma.restaurant.findFirst({
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            taxRate: true,
            vatRate: true,
            serviceCharge: true,
          },
        }),
    data.tableId
      ? prisma.table.findUnique({
          where: { id: data.tableId },
          select: { id: true, restaurantId: true },
        })
      : Promise.resolve(null),
    resolveVerifiedOrderItems(data.items),
    prisma.order.findFirst({
      where: {
        ...(data.restaurantId ? { restaurantId: data.restaurantId } : {}),
        createdAt: { gte: startOfDay },
      },
      orderBy: { createdAt: 'desc' },
      select: { orderNumber: true },
    }),
    settingService.getValue(SettingKeys.KITCHEN_MODE, 'TABLET_KDS'),
    settingService.getValue(SettingKeys.AUTO_PRINT_KITCHEN, true),
    shouldCheckDeposit
      ? prisma.reservation.findFirst({
          where: data.reservationId
            ? {
                id: data.reservationId,
                depositStatus: 'PAID',
                depositAmount: { gt: 0 },
                appliedOrderId: null,
              }
            : {
                depositStatus: 'PAID',
                depositAmount: { gt: 0 },
                appliedOrderId: null,
                status: { in: ['CONFIRMED', 'SEATED'] },
                reservationDate: {
                  gte: new Date(Date.now() - 6 * 60 * 60 * 1000),
                  lte: new Date(Date.now() + 6 * 60 * 60 * 1000),
                },
                OR: [
                  { tableId: data.tableId },
                  { reservationTables: { some: { tableId: data.tableId } } },
                ],
              },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);

  if (!restaurant) {
    throw new ApiError(404, 'Restaurant not found');
  }

  if (data.tableId) {
    if (!table) {
      throw new ApiError(404, 'Table not found');
    }
    if (table.restaurantId !== restaurant.id) {
      throw new ApiError(400, 'Table does not belong to this restaurant');
    }
  }

  const manualDiscount = data.discount && data.discount > 0 ? data.discount : 0;
  const deliveryFee =
    data.type === 'DELIVERY' && data.deliveryFee && data.deliveryFee > 0 ? data.deliveryFee : 0;
  const discount = round2(manualDiscount);
  const { tax, vat, serviceCharge, total } = calculateCharges(
    subtotal,
    restaurant,
    data.type,
    deliveryFee,
    discount
  );

  let immediatePaymentNotes = 'Collected immediately at POS checkout';
  if (isPaidOnCreate && data.paymentMethod === 'CASH' && data.amountReceived !== undefined) {
    if (!Number.isFinite(data.amountReceived) || data.amountReceived < total - 0.01) {
      throw new ApiError(400, 'Cash received must be greater than or equal to order total');
    }
    const changeAmount = Math.max(0, round2(data.amountReceived - total));
    immediatePaymentNotes = `Cash received: ${data.amountReceived.toFixed(2)} ETB, Change: ${changeAmount.toFixed(2)} ETB`;
  }

  const orderNumber = await generateOrderNumber(
    restaurant.id,
    'ORD',
    lastOrderToday?.orderNumber ?? null
  );
  const isPaperKot = kitchenMode === 'PAPER_KOT';

  const orderCreateData = {
    orderNumber,
    type: data.type,
    status: (isPaperKot ? 'PREPARING' : 'PENDING') as 'PREPARING' | 'PENDING',
    restaurantId: restaurant.id,
    tableId: data.tableId,
    customerName: data.customerName,
    customerPhone: data.customerPhone,
    deliveryAddress: data.deliveryAddress,
    pickupTime: data.pickupTime,
    deliveryFee,
    createdById: userId,
    subtotal,
    tax,
    vat,
    serviceCharge,
    discount,
    total,
    notes: data.notes,
    specialInstructions: data.specialInstructions,
    paymentStatus: (isPaidOnCreate ? 'PAID' : 'UNPAID') as 'PAID' | 'UNPAID',
    paymentMethod: data.paymentMethod || null,
    items: {
      create: orderItems,
    },
    ...(isPaidOnCreate
      ? {
          payments: {
            create: {
              amount: total,
              method: data.paymentMethod as any,
              reference: data.transactionRef || undefined,
              transactionRef: data.transactionRef || undefined,
              proofImageUrl: data.proofImageUrl || undefined,
              status: 'completed',
              notes: immediatePaymentNotes,
            },
          },
        }
      : {}),
  };

  let order: any;
  if (!eligibleDeposit) {
    // Fast path (99% of orders): single batch transaction (no BEGIN/COMMIT interactive round-trips)
    const batchOps: any[] = [
      prisma.order.create({
        data: orderCreateData,
        include: CREATED_ORDER_INCLUDE,
      }),
    ];
    if (data.tableId) {
      batchOps.push(
        prisma.table.update({
          where: { id: data.tableId },
          data: { status: 'OCCUPIED' },
        })
      );
    }
    if (data.callId) {
      batchOps.push(
        prisma.waiterCall.updateMany({
          where: { id: data.callId },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
            notes: 'Order confirmed and sent to kitchen',
          },
        })
      );
    }
    const [created] = await prisma.$transaction(batchOps);
    order = created;
  } else {
    // Interactive transaction only when an eligible reservation deposit must be credited atomically
    order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: orderCreateData,
        include: CREATED_ORDER_INCLUDE,
      });

      if (data.tableId) {
        await tx.table.update({
          where: { id: data.tableId },
          data: { status: 'OCCUPIED' },
        });
      }

      if (data.callId) {
        await tx.waiterCall.updateMany({
          where: { id: data.callId },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
            notes: 'Order confirmed and sent to kitchen',
          },
        });
      }

      const applied = await reservationService.findAndApplyEligibleDepositInTx(tx, {
        reservationId: eligibleDeposit.id,
        tableId: data.tableId,
        restaurantId: restaurant.id,
        orderId: created.id,
        orderTotal: total,
        staffId: userId,
      });

      if (applied) {
        const refreshed = await tx.order.findUnique({
          where: { id: created.id },
          include: CREATED_ORDER_INCLUDE,
        });
        if (refreshed) return refreshed;
      }

      return created;
    });
  }

  websocketService.emitOrderCreated(order, restaurant.id);

  if (data.callId) {
    websocketService.cancelWaiterCallNotifications(data.callId);
  }

  if (isPaperKot || autoPrintKitchen) {
    websocketService.emitKotPrintNeeded(
      {
        order,
        items: order.items,
        clientOrigin: data.clientOrigin || 'DESKTOP',
      },
      restaurant.id
    );
  }

  // Non-blocking recipe inventory deduction (idempotent)
  inventoryService.tryAutoDeductForOrder(order.id).catch((err) => {
    console.error(`[OrderService] Auto inventory deduction failed for ${order.orderNumber}:`, err);
  });

  return order;
}
