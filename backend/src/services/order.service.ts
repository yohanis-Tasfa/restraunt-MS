import { ApiError } from '../utils/ApiError';
import prisma from '../config/database';
import {
  CreateOrderData,
  CreateOnlinePrepaidOrderData,
  UpdateOrderData,
  OrderQueryParams,
  OrderItemInput,
} from '../types/order.types';
import { websocketService } from './websocket.service';
import { generateTablePin } from '../utils/tablePin';
import { InventoryService } from './inventory.service';
import { parsePagination, buildPaginationMeta } from '../utils/pagination';
import { buildDateRangeFilter } from '../utils/dateRange';
import {
  calculateCharges,
  resolveVerifiedOrderItems,
  generateOrderNumber,
} from './orders/order-pricing';
import { onlineOrderService } from './orders/online-order.service';
import { orderSplitTransferService } from './orders/order-split-transfer.service';
import { getDailyOrderStats, getWaiterOrderStats } from './orders/order-analytics';
import { ReservationService } from './reservation.service';
import { SettingKeys, settingService } from './setting.service';

const inventoryService = new InventoryService();
const reservationService = new ReservationService();

export class OrderService {
  async getAll(params: OrderQueryParams = {}) {
    const {
      page: rawPage,
      limit: rawLimit,
      search,
      branchId,
      status,
      paymentStatus,
      type,
      customerId,
      waiterId,
      deliveryDriverId,
      startDate,
      endDate,
    } = params;
    const { page, limit, skip } = parsePagination(rawPage, rawLimit, 20);

    const where: any = {};

    if (search) {
      where.orderNumber = { contains: search, mode: 'insensitive' };
    }

    if (branchId) {
      where.branchId = branchId;
    }

    if (status) {
      where.status = status;
    }

    if (paymentStatus) {
      where.paymentStatus = paymentStatus;
    }

    if (type) {
      where.type = type;
    }

    if (customerId) {
      where.customerId = customerId;
    }

    if (deliveryDriverId) {
      where.deliveryDriverId = deliveryDriverId;
    }

    if (waiterId) {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            { createdById: waiterId },
            { table: { assignedWaiterId: waiterId } },
          ],
        },
      ];
    }

    const createdAtFilter = buildDateRangeFilter(startDate, endDate);
    if (createdAtFilter) {
      where.createdAt = createdAtFilter;
    }

    const total = await prisma.order.count({ where });

    const orders = await prisma.order.findMany({
      where,
      skip,
      take: limit,
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        table: {
          select: {
            id: true,
            number: true,
            assignedWaiterId: true,
            assignedWaiter: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        deliveryDriver: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
        splitOrders: {
          select: {
            id: true,
            orderNumber: true,
            total: true,
            paymentStatus: true,
            status: true,
          },
        },
        items: {
          select: {
            id: true,
            quantity: true,
            price: true,
            subtotal: true,
            variantName: true,
            addons: true,
            notes: true,
            status: true,
            menuItem: {
              select: {
                id: true,
                name: true,
                preparationTime: true,
                isSpicy: true,
                isVegetarian: true,
                allergens: true,
                category: {
                  select: {
                    name: true,
                  },
                },
              },
            },
          },
        },
        payments: {
          select: {
            id: true,
            amount: true,
            method: true,
            status: true,
            proofImageUrl: true,
            transactionRef: true,
            verifiedAt: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        _count: {
          select: {
            items: true,
            payments: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: orders.map(({ deliveryPin, ...rest }) => ({
        ...rest,
        hasDeliveryPin: Boolean(deliveryPin),
      })),
      pagination: buildPaginationMeta(total, page, limit),
    };
  }

  async getById(id: string) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
            restaurant: {
              select: {
                id: true,
                name: true,
                logo: true,
                phone: true,
                address: true,
                taxRate: true,
                vatRate: true,
                serviceCharge: true,
                currency: true,
              },
            },
          },
        },
        table: {
          select: {
            id: true,
            number: true,
            capacity: true,
          },
        },
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            address: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            username: true,
          },
        },
        deliveryDriver: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
        splitOrders: {
          select: {
            id: true,
            orderNumber: true,
            total: true,
            paymentStatus: true,
            status: true,
          },
        },
        items: {
          include: {
            menuItem: {
              select: {
                id: true,
                name: true,
                description: true,
                image: true,
                category: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    const { deliveryPin, ...safeOrder } = order;
    return {
      ...safeOrder,
      hasDeliveryPin: Boolean(deliveryPin),
    };
  }

  private calculateCharges = calculateCharges;
  private resolveVerifiedOrderItems = resolveVerifiedOrderItems;
  private generateOrderNumber = generateOrderNumber;

  async create(data: CreateOrderData, userId: string) {
    // Validate branch
    const branch = await prisma.branch.findUnique({
      where: { id: data.branchId },
      include: {
        restaurant: {
          select: {
            id: true,
            taxRate: true,
            vatRate: true,
            serviceCharge: true,
          },
        },
      },
    });

    if (!branch) {
      throw new ApiError(404, 'Branch not found');
    }

    // Validate table if provided
    if (data.tableId) {
      const table = await prisma.table.findUnique({
        where: { id: data.tableId },
      });

      if (!table) {
        throw new ApiError(404, 'Table not found');
      }

      if (table.branchId !== data.branchId) {
        throw new ApiError(400, 'Table does not belong to this branch');
      }
    }

    // Validate customer if provided
    if (data.customerId) {
      const customer = await prisma.customer.findUnique({
        where: { id: data.customerId },
      });

      if (!customer) {
        throw new ApiError(404, 'Customer not found');
      }
    }

    const { subtotal, orderItems } = await this.resolveVerifiedOrderItems(data.items);
    const manualDiscount = data.discount && data.discount > 0 ? data.discount : 0;
    const deliveryFee =
      data.type === 'DELIVERY' && data.deliveryFee && data.deliveryFee > 0 ? data.deliveryFee : 0;

    const orderNumber = await this.generateOrderNumber(data.branchId);
    const isPaidOnCreate =
      data.paymentStatus === 'PAID' &&
      Boolean(data.paymentMethod);

    const [kitchenMode, autoPrintKitchen] = await Promise.all([
      settingService.getValue(SettingKeys.KITCHEN_MODE, 'TABLET_KDS'),
      settingService.getValue(SettingKeys.AUTO_PRINT_KITCHEN, true),
    ]);
    const isPaperKot = kitchenMode === 'PAPER_KOT';

    const order = await prisma.$transaction(async (tx) => {
      const discount = Math.round(manualDiscount * 100) / 100;
      const { tax, vat, serviceCharge, total } = this.calculateCharges(
        subtotal,
        branch.restaurant,
        data.type,
        deliveryFee,
        discount
      );

      let immediatePaymentNotes = 'Collected immediately at POS checkout';
      if (isPaidOnCreate && data.paymentMethod === 'CASH' && data.amountReceived !== undefined) {
        if (!Number.isFinite(data.amountReceived) || data.amountReceived < total - 0.01) {
          throw new ApiError(400, 'Cash received must be greater than or equal to order total');
        }
        const changeAmount = Math.max(0, Math.round((data.amountReceived - total) * 100) / 100);
        immediatePaymentNotes = `Cash received: ${data.amountReceived.toFixed(2)} ETB, Change: ${changeAmount.toFixed(2)} ETB`;
      }

      const created = await tx.order.create({
        data: {
          orderNumber,
          type: data.type,
          status: isPaperKot ? 'PREPARING' : 'PENDING',
          branchId: data.branchId,
          tableId: data.tableId,
          customerId: data.customerId,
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
          paymentStatus: isPaidOnCreate ? 'PAID' : 'UNPAID',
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
        },
        include: {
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
          branch: {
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
        },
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

      if (data.type === 'DINE_IN' && !isPaidOnCreate && (data.reservationId || data.tableId)) {
        const applied = await reservationService.findAndApplyEligibleDepositInTx(tx, {
          reservationId: data.reservationId,
          tableId: data.tableId,
          branchId: data.branchId,
          orderId: created.id,
          orderTotal: total,
          staffId: userId,
        });

        if (applied) {
          const refreshed = await tx.order.findUnique({
            where: { id: created.id },
            include: {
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
              branch: {
                select: {
                  id: true,
                  name: true,
                },
              },
              table: {
                select: {
                  id: true,
                  number: true,
                },
              },
              payments: true,
            },
          });

          if (refreshed) {
            return refreshed;
          }
        }
      }

      return created;
    });

    const restaurantId = branch?.restaurantId || '';
    websocketService.emitOrderCreated(order, data.branchId, restaurantId);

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
        data.branchId,
        restaurantId
      );
    }

    // Non-blocking recipe inventory deduction (idempotent)
    inventoryService.tryAutoDeductForOrder(order.id).catch((err) => {
      console.error(`[OrderService] Auto inventory deduction failed for ${order.orderNumber}:`, err);
    });

    return order;
  }

  async createOnlinePrepaidOrder(data: CreateOnlinePrepaidOrderData) {
    return onlineOrderService.createOnlinePrepaidOrder(data);
  }

  async verifyOnlinePayment(
    orderId: string,
    approved: boolean,
    verifierId: string,
    reason?: string
  ) {
    return onlineOrderService.verifyOnlinePayment(orderId, approved, verifierId, reason);
  }

  async getPublicTracking(tokenOrOrderNumber: string) {
    return onlineOrderService.getPublicTracking(tokenOrOrderNumber);
  }

  async confirmPublicDelivery(tokenOrOrderNumber: string) {
    return onlineOrderService.confirmPublicDelivery(tokenOrOrderNumber);
  }

  async reportPublicDeliveryIssue(tokenOrOrderNumber: string, reason: string) {
    return onlineOrderService.reportPublicDeliveryIssue(tokenOrOrderNumber, reason);
  }

  async resolveDeliveryIssue(orderId: string, resolutionNote?: string, user?: any) {
    return onlineOrderService.resolveDeliveryIssue(orderId, resolutionNote, user);
  }

  async update(id: string, data: UpdateOrderData) {
    const existing = await prisma.order.findUnique({
      where: { id },
      include: { branch: { include: { restaurant: true } } },
    });

    if (!existing) {
      throw new ApiError(404, 'Order not found');
    }

    // Can't edit completed/cancelled orders
    if (['COMPLETED', 'CANCELLED', 'REFUNDED'].includes(existing.status)) {
      throw new ApiError(400, `Cannot edit ${existing.status.toLowerCase()} orders`);
    }

    // Recalculate if discount changed
    let updateData: any = { ...data };

    if (data.discount !== undefined && data.discount !== existing.discount) {
      const total = Math.max(
        0,
        existing.subtotal +
          existing.tax +
          existing.vat +
          existing.serviceCharge +
          (existing.deliveryFee || 0) -
          data.discount
      );
      updateData.total = total;
    }

    const order = await prisma.order.update({
      where: { id },
      data: updateData,
      include: {
        items: {
          include: {
            menuItem: true,
          },
        },
      },
    });

    return order;
  }

  async updateStatus(
    id: string,
    status: string,
    deliveryDriverName?: string,
    deliveryDriverId?: string
  ) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        table: true,
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            branchId: true,
            branch: {
              select: {
                restaurantId: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    const validStatuses = [
      'AWAITING_VERIFICATION',
      'PENDING',
      'CONFIRMED',
      'PREPARING',
      'READY',
      'HANDED_OVER',
      'SERVED',
      'COMPLETED',
      'CANCELLED',
    ];

    if (!validStatuses.includes(status)) {
      throw new ApiError(400, `Invalid status. Must be one of: ${validStatuses.join(', ')}`);
    }

    const updateData: any = { status };

    if (status === 'HANDED_OVER') {
      updateData.handedOverAt = new Date();
    }

    if (deliveryDriverId && deliveryDriverId.trim()) {
      const driver = await prisma.user.findUnique({
        where: { id: deliveryDriverId.trim() },
        select: { id: true, firstName: true, lastName: true, phone: true },
      });
      if (!driver) {
        throw new ApiError(404, 'Selected delivery driver account not found');
      }
      updateData.deliveryDriverId = driver.id;
      if (!deliveryDriverName || !deliveryDriverName.trim()) {
        updateData.deliveryDriverName = `${driver.firstName} ${driver.lastName}${
          driver.phone ? ` (${driver.phone})` : ''
        }`.trim();
      }
    }

    if (deliveryDriverName && deliveryDriverName.trim()) {
      updateData.deliveryDriverName = deliveryDriverName.trim();
    }

    let effectiveStatus = status;
    if (status === 'SERVED' && order.type === 'DINE_IN' && order.paymentStatus === 'PAID') {
      effectiveStatus = 'COMPLETED';
      updateData.status = 'COMPLETED';
    }

    if (effectiveStatus === 'COMPLETED') {
      updateData.completedAt = new Date();

      // Close active customer sessions when all table orders finish, keeping table OCCUPIED until cleared manually
      if (order.tableId) {
        const otherActive = await prisma.order.count({
          where: {
            tableId: order.tableId,
            id: { not: id },
            status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'HANDED_OVER', 'SERVED'] },
          },
        });
        if (otherActive === 0) {
          await prisma.customerSession.updateMany({
            where: { tableId: order.tableId, status: 'ACTIVE' },
            data: { status: 'COMPLETED', endedAt: new Date() },
          });
        }
      }
    }

    const updated = await prisma.order.update({
      where: { id },
      data: updateData,
      include: {
        table: {
          select: {
            number: true,
          },
        },
        items: {
          select: {
            quantity: true,
            menuItem: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    // Emit WebSocket notification when order is READY (kitchen finished preparing)
    if (status === 'READY') {
      const itemsCount = updated.items.reduce((sum, item) => sum + item.quantity, 0);
      const itemNames = updated.items.map(item => `${item.quantity}x ${item.menuItem.name}`).join(', ');
      
      const waiterId = order.createdBy?.id || '';
      const branchId = order.branchId || order.createdBy?.branchId || '';
      const restaurantId = order.createdBy?.branch?.restaurantId || '';

      websocketService.emitOrderReady(
        {
          ...updated,
          itemsCount,
          itemNames,
        },
        waiterId,
        branchId,
        restaurantId
      );
    }

    // Cancel kitchen reminder notifications once handed off or settled
    if (status === 'HANDED_OVER' || status === 'SERVED' || status === 'COMPLETED') {
      websocketService.cancelOrderNotifications(id);
    }

    const branchId = order.branchId || order.createdBy?.branchId || '';
    const restaurantId = order.createdBy?.branch?.restaurantId || '';
    websocketService.emitOrderStatusUpdated(updated, branchId, restaurantId);

    if (status === 'HANDED_OVER' && updateData.deliveryDriverId) {
      websocketService.emitDriverAssigned(
        { ...updated, deliveryAddress: order.deliveryAddress },
        updateData.deliveryDriverId,
        branchId,
        restaurantId
      );
    }

    return updated;
  }

  async notifyWaiter(id: string) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        table: true,
        createdBy: {
          include: {
            branch: true,
          },
        },
        items: {
          include: {
            menuItem: true,
          },
        },
      },
    });

    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    const itemsCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
    const itemNames = order.items.map((item) => `${item.quantity}x ${item.menuItem?.name || 'Item'}`).join(', ');
    const waiterId = order.createdBy?.id || '';
    const branchId = order.branchId || order.createdBy?.branchId || '';
    const restaurantId = order.createdBy?.branch?.restaurantId || '';

    websocketService.emitOrderReady(
      {
        ...order,
        itemsCount,
        itemNames,
      },
      waiterId,
      branchId,
      restaurantId
    );

    return { message: 'Waiter re-notified successfully' };
  }

  async addItems(
    orderId: string,
    items: OrderItemInput[],
    callId?: string,
    clientOrigin?: 'MOBILE' | 'DESKTOP'
  ) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { branch: { include: { restaurant: true } } },
    });

    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    if (['COMPLETED', 'CANCELLED', 'REFUNDED'].includes(order.status)) {
      throw new ApiError(400, `Cannot add items to ${order.status.toLowerCase()} orders`);
    }

    const { subtotal: additionalSubtotal, orderItems } = await this.resolveVerifiedOrderItems(items);
    const newSubtotal = order.subtotal + additionalSubtotal;
    const { tax, vat, serviceCharge, total } = this.calculateCharges(
      newSubtotal,
      order.branch.restaurant,
      order.type,
      order.deliveryFee || 0,
      order.discount
    );

    const [kitchenMode, autoPrintKitchen] = await Promise.all([
      settingService.getValue(SettingKeys.KITCHEN_MODE, 'TABLET_KDS'),
      settingService.getValue(SettingKeys.AUTO_PRINT_KITCHEN, true),
    ]);
    const isPaperKot = kitchenMode === 'PAPER_KOT';

    // If the order had already passed kitchen prep (or we're in Paper KOT mode), set to PREPARING so the new items flow cleanly
    const nextStatus =
      isPaperKot || ['READY', 'HANDED_OVER', 'SERVED'].includes(order.status)
        ? 'PREPARING'
        : order.status;

    const updated = await prisma.$transaction(async (tx) => {
      await tx.orderItem.createMany({
        data: orderItems.map((oi) => ({ ...oi, orderId })),
      });

      const resOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          subtotal: newSubtotal,
          tax,
          vat,
          serviceCharge,
          total,
          status: nextStatus,
        },
        include: {
          items: {
            include: { menuItem: true },
          },
          table: {
            select: { id: true, number: true },
          },
        },
      });

      if (callId) {
        await tx.waiterCall.updateMany({
          where: { id: callId },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
            notes: 'Added items to existing table order',
          },
        });
      }

      return resOrder;
    });

    if (callId) {
      websocketService.cancelWaiterCallNotifications(callId);
    }

    websocketService.emitOrderStatusUpdated(
      updated,
      order.branchId,
      order.branch?.restaurantId || ''
    );
    websocketService.emitOrderCreated(
      updated,
      order.branchId,
      order.branch?.restaurantId || ''
    );

    if (isPaperKot || autoPrintKitchen) {
      const kotItems = orderItems.map((oi) => {
        const match = updated.items.find(
          (ui: any) => ui.menuItemId === oi.menuItemId && ui.quantity === oi.quantity
        );
        return {
          ...oi,
          menuItem: match?.menuItem,
        };
      });
      websocketService.emitKotPrintNeeded(
        {
          order: updated,
          items: kotItems,
          clientOrigin: clientOrigin || 'DESKTOP',
          isAddOn: true,
        },
        order.branchId,
        order.branch?.restaurantId || ''
      );
    }

    return updated;
  }

  async removeItem(orderId: string, itemId: string) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { branch: { include: { restaurant: true } }, items: true },
    });

    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    if (['COMPLETED', 'CANCELLED'].includes(order.status)) {
      throw new ApiError(400, `Cannot remove items from ${order.status.toLowerCase()} orders`);
    }

    const item = order.items.find((i) => i.id === itemId);
    if (!item) {
      throw new ApiError(404, 'Order item not found');
    }

    await prisma.orderItem.delete({
      where: { id: itemId },
    });

    const newSubtotal = Math.max(0, order.subtotal - item.subtotal);
    const { tax, vat, serviceCharge, total } = this.calculateCharges(
      newSubtotal,
      order.branch.restaurant,
      order.type,
      order.deliveryFee || 0,
      order.discount
    );

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: {
        subtotal: newSubtotal,
        tax,
        vat,
        serviceCharge,
        total,
      },
      include: {
        items: {
          include: {
            menuItem: true,
          },
        },
      },
    });

    websocketService.emitOrderStatusUpdated(
      updated,
      order.branchId,
      order.branch?.restaurantId || ''
    );

    return updated;
  }

  async cancel(id: string, reason?: string, user?: any) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        branch: true,
        table: true,
      },
    });

    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    if (order.status === 'COMPLETED') {
      throw new ApiError(400, 'Cannot cancel completed orders. Process a refund instead.');
    }

    if (order.status === 'CANCELLED') {
      throw new ApiError(400, 'Order is already cancelled');
    }

    // Kitchen stage guard: once kitchen started cooking (PREPARING/READY/HANDED_OVER/SERVED), only Manager/Owner can cancel
    const userRole = user?.role?.name || '';
    const isManagerOrOwner = ['Owner', 'Manager', 'Admin', 'Super Admin'].includes(userRole);
    if (['PREPARING', 'READY', 'HANDED_OVER', 'SERVED'].includes(order.status) && !isManagerOrOwner) {
      throw new ApiError(
        403,
        `Order is currently ${order.status} in the kitchen. Manager approval is required to cancel an order already in preparation.`
      );
    }

    const actorName = user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : 'Staff';
    const cancelNote = reason
      ? `Cancelled by ${actorName}: ${reason}`
      : `Cancelled by ${actorName}`;

    const cancelled = await prisma.$transaction(async (tx) => {
      const updatedOrder = await tx.order.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          notes: `${order.notes ? order.notes + '\n' : ''}${cancelNote}`,
        },
        include: {
          table: { select: { id: true, number: true } },
        },
      });

      // Mark any pending verification payment as cancelled/rejected
      await tx.payment.updateMany({
        where: { orderId: id, status: 'pending_verification' },
        data: { status: 'rejected', notes: cancelNote },
      });

      // Resolve any open bill requests for this order
      await tx.billRequest.updateMany({
        where: { orderId: id, status: { in: ['PENDING', 'PROCESSING'] } },
        data: { status: 'CANCELLED', notes: cancelNote },
      });

      if (order.tableId) {
        // Resolve open CANCEL_REQUEST calls for this table
        await tx.waiterCall.updateMany({
          where: {
            tableId: order.tableId,
            requestType: 'CANCEL_REQUEST',
            status: { in: ['PENDING', 'ACKNOWLEDGED'] },
          },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
            notes: cancelNote,
          },
        });

        // Release table & session only if no other active orders exist for this table
        const remainingOrders = await tx.order.count({
          where: {
            tableId: order.tableId,
            id: { not: id },
            status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'HANDED_OVER', 'SERVED'] },
          },
        });

        if (remainingOrders === 0) {
          await tx.customerSession.updateMany({
            where: { tableId: order.tableId, status: 'ACTIVE' },
            data: { status: 'COMPLETED', endedAt: new Date() },
          });

          await tx.table.update({
            where: { id: order.tableId },
            data: {
              status: 'AVAILABLE',
              tablePin: generateTablePin(),
            },
          });
        }
      }

      return updatedOrder;
    });

    // Restore deducted stock if cancelled before kitchen prep
    if (['AWAITING_VERIFICATION', 'PENDING', 'CONFIRMED'].includes(order.status)) {
      inventoryService.restoreInventoryForOrder(id).catch((err) => {
        console.error(`[OrderService] Failed to restore stock on cancel for ${order.orderNumber}:`, err);
      });
    }

    websocketService.cancelOrderNotifications(id);
    websocketService.emitOrderStatusUpdated(
      cancelled,
      order.branchId,
      order.branch?.restaurantId || ''
    );

    return cancelled;
  }

  async getDailyStats(branchId?: string, date?: string) {
    return getDailyOrderStats(branchId, date);
  }

  async getWaiterStats(waiterId: string) {
    return getWaiterOrderStats(waiterId);
  }

  async splitOrderByItems(
    orderId: string,
    splits: Array<{ orderItemId: string; quantity?: number }>,
    actorUserId?: string
  ) {
    return orderSplitTransferService.splitOrderByItems(orderId, splits, actorUserId);
  }

  async transferOrderTable(orderId: string, targetTableId: string) {
    return orderSplitTransferService.transferOrderTable(orderId, targetTableId);
  }

  async getAvailableDrivers(branchId?: string) {
    return prisma.user.findMany({
      where: {
        isActive: true,
        isLocked: false,
        ...(branchId ? { branchId } : {}),
        role: {
          name: { in: ['Driver', 'Waiter', 'Manager'] },
        },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        phone: true,
        role: { select: { name: true } },
      },
      orderBy: [{ role: { name: 'asc' } }, { firstName: 'asc' }],
    });
  }

  async getMyDeliveries(user: any, branchId?: string) {
    const roleName = user?.role?.name || '';
    const isDriverOnly = roleName === 'Driver';

    const list = await prisma.order.findMany({
      where: {
        type: 'DELIVERY',
        status: { in: ['READY', 'HANDED_OVER', 'COMPLETED'] },
        ...(branchId ? { branchId } : {}),
        ...(isDriverOnly ? { deliveryDriverId: user.id } : {}),
      },
      include: {
        branch: { select: { id: true, name: true, phone: true } },
        deliveryDriver: { select: { id: true, firstName: true, lastName: true, phone: true } },
        items: {
          include: {
            menuItem: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [{ status: 'asc' }, { handedOverAt: 'desc' }, { createdAt: 'desc' }],
      take: 100,
    });

    return list.map(({ deliveryPin, ...rest }) => ({
      ...rest,
      hasDeliveryPin: Boolean(deliveryPin),
    }));
  }

  async completeDriverDelivery(
    orderId: string,
    user: any,
    deliveryPin?: string,
    allowUnverifiedFallback = false
  ) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { branch: { select: { id: true, restaurantId: true } } },
    });

    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    if (order.type !== 'DELIVERY') {
      throw new ApiError(400, 'Only delivery orders can be completed via rider delivery');
    }

    const isAdminOrManager = ['Owner', 'Manager', 'Cashier', 'Admin', 'Super Admin'].includes(
      user?.role?.name || ''
    );
    if (!isAdminOrManager && order.deliveryDriverId && order.deliveryDriverId !== user.id) {
      throw new ApiError(403, 'This delivery is assigned to another driver');
    }

    if (!['READY', 'HANDED_OVER'].includes(order.status)) {
      throw new ApiError(400, `Order is already ${order.status}`);
    }

    const cleanPin = deliveryPin?.trim();
    let pinVerified = false;

    if (cleanPin) {
      if (order.deliveryPin && cleanPin !== order.deliveryPin) {
        throw new ApiError(
          400,
          'Incorrect 4-digit customer Delivery PIN — ask the customer to check their tracking page'
        );
      }
      pinVerified = Boolean(order.deliveryPin && cleanPin === order.deliveryPin);
    } else if (order.deliveryPin && !allowUnverifiedFallback) {
      throw new ApiError(
        400,
        'Enter the customer 4-digit Delivery PIN or confirm with Pending Customer Approval'
      );
    }

    const actor = `${user.firstName || ''} ${user.lastName || ''}`.trim();
    const updated = await prisma.order.update({
      where: { id: orderId },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        ...(pinVerified
          ? {
              customerConfirmedAt: order.customerConfirmedAt || new Date(),
            }
          : {}),
        deliveryDriverId: order.deliveryDriverId || user.id,
        deliveryDriverName: order.deliveryDriverName || actor,
      },
      include: {
        branch: { select: { id: true, name: true, restaurantId: true } },
        deliveryDriver: { select: { id: true, firstName: true, lastName: true, phone: true } },
      },
    });

    websocketService.cancelOrderNotifications(orderId);
    websocketService.emitOrderStatusUpdated(
      updated,
      order.branchId,
      order.branch?.restaurantId || ''
    );
    if (pinVerified) {
      websocketService.emitDeliveryConfirmed(
        updated,
        order.branchId,
        order.branch?.restaurantId || ''
      );
    }

    const { deliveryPin: hiddenPin, ...safeUpdated } = updated;
    return {
      ...safeUpdated,
      hasDeliveryPin: Boolean(hiddenPin),
    };
  }
}
