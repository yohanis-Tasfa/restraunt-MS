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
import { promoCodeService } from './promo-code.service';
import { loyaltyService } from './loyalty.service';
import { ReservationService } from './reservation.service';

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
            course: true,
            isCourseFired: true,
            menuItem: {
              select: {
                id: true,
                name: true,
                kitchenStation: true,
                defaultCourse: true,
                preparationTime: true,
                isSpicy: true,
                isVegetarian: true,
                allergens: true,
                category: {
                  select: {
                    name: true,
                    kitchenStation: true,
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
      data: orders,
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
                kitchenStation: true,
                defaultCourse: true,
                category: {
                  select: {
                    id: true,
                    name: true,
                    kitchenStation: true,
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

    return order;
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
      data.type !== 'DINE_IN' &&
      data.paymentStatus === 'PAID' &&
      Boolean(data.paymentMethod);

    const order = await prisma.$transaction(async (tx) => {
      let promoCodeId: string | null = null;
      let promoCodeText: string | null = null;
      let promoDiscount = 0;

      if (data.promoCode?.trim()) {
        const consumed = await promoCodeService.consumePromoInTx(
          tx,
          data.promoCode,
          subtotal,
          branch.restaurant.id
        );
        promoCodeId = consumed.promoCodeId;
        promoCodeText = consumed.code;
        promoDiscount = consumed.discountAmount;
      }

      const preLoyaltyCharges = this.calculateCharges(
        subtotal,
        branch.restaurant,
        data.type,
        deliveryFee,
        manualDiscount + promoDiscount
      );

      let loyaltyPointsUsed = 0;
      let loyaltyDiscount = 0;
      if (data.loyaltyPointsToRedeem && data.loyaltyPointsToRedeem > 0) {
        if (!data.customerId) {
          throw new ApiError(400, 'Select a customer to redeem loyalty points');
        }
        const redeemed = await loyaltyService.redeemPointsInTx(
          tx,
          data.customerId,
          data.loyaltyPointsToRedeem,
          preLoyaltyCharges.total,
          orderNumber
        );
        loyaltyPointsUsed = redeemed.pointsUsed;
        loyaltyDiscount = redeemed.discountAmount;
      }

      const discount = Math.round((manualDiscount + promoDiscount + loyaltyDiscount) * 100) / 100;
      const { tax, vat, serviceCharge, total } = this.calculateCharges(
        subtotal,
        branch.restaurant,
        data.type,
        deliveryFee,
        discount
      );

      const created = await tx.order.create({
        data: {
          orderNumber,
          type: data.type,
          status: 'PENDING',
          branchId: data.branchId,
          tableId: data.tableId,
          customerId: data.customerId,
          customerName: data.customerName,
          customerPhone: data.customerPhone,
          deliveryAddress: data.deliveryAddress,
          pickupTime: data.pickupTime,
          deliveryFee,
          promoCodeId,
          promoCodeText,
          loyaltyPointsUsed,
          loyaltyDiscount,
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
                    status: 'completed',
                    notes: 'Collected immediately at POS checkout',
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
                  kitchenStation: true,
                  category: { select: { kitchenStation: true } },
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
                      kitchenStation: true,
                      category: { select: { kitchenStation: true } },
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

    if ((isPaidOnCreate || order.paymentStatus === 'PAID') && order.customerId) {
      loyaltyService.awardPointsForPaidOrder(order.id).catch((err) => {
        console.error(`[OrderService] Failed to award loyalty points for ${order.orderNumber}:`, err);
      });
    }

    const restaurantId = branch?.restaurantId || '';
    websocketService.emitOrderCreated(order, data.branchId, restaurantId);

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

    if (status === 'COMPLETED') {
      updateData.completedAt = new Date();
      
      // Free up table & close session if it's a table order and no other active orders remain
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
          await prisma.table.update({
            where: { id: order.tableId },
            data: { status: 'AVAILABLE', tablePin: generateTablePin() },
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

  async addItems(orderId: string, items: OrderItemInput[], callId?: string) {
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

    // If the order had already passed kitchen prep, return it to PREPARING so the new items appear on KDS
    const nextStatus = ['READY', 'HANDED_OVER', 'SERVED'].includes(order.status)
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

  async updateOrderItemStatus(orderId: string, itemId: string, status: string) {
    const validStatuses = ['PENDING', 'PREPARING', 'READY', 'SERVED', 'CANCELLED'];
    if (!validStatuses.includes(status)) {
      throw new ApiError(400, `Invalid item status. Must be one of: ${validStatuses.join(', ')}`);
    }

    const item = await prisma.orderItem.findFirst({
      where: { id: itemId, orderId },
      include: {
        order: {
          select: {
            branchId: true,
            branch: { select: { restaurantId: true } },
          },
        },
      },
    });

    if (!item) {
      throw new ApiError(404, 'Order item not found');
    }

    const updatedItem = await prisma.orderItem.update({
      where: { id: itemId },
      data: { status: status as any },
      include: { menuItem: true },
    });

    websocketService.emitOrderItemUpdated(
      orderId,
      updatedItem,
      item.order.branchId,
      item.order.branch?.restaurantId
    );

    return updatedItem;
  }

  async fireCourse(orderId: string, course: string) {
    const validCourses = ['APPETIZER', 'MAIN', 'DESSERT', 'BEVERAGE'];
    if (!validCourses.includes(course)) {
      throw new ApiError(400, `Invalid course. Must be one of: ${validCourses.join(', ')}`);
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        branch: { select: { id: true, restaurantId: true } },
      },
    });

    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    const updatedCount = await prisma.orderItem.updateMany({
      where: {
        orderId,
        course: course as any,
        isCourseFired: false,
      },
      data: {
        isCourseFired: true,
      },
    });

    const refreshed = await this.getById(orderId);
    websocketService.emitOrderCreated(refreshed, order.branchId, order.branch?.restaurantId);
    websocketService.emitOrderStatusUpdated(refreshed, order.branchId, order.branch?.restaurantId);

    return { firedCount: updatedCount.count, order: refreshed };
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

    return prisma.order.findMany({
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
  }

  async completeDriverDelivery(orderId: string, user: any) {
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

    const actor = `${user.firstName || ''} ${user.lastName || ''}`.trim();
    const updated = await prisma.order.update({
      where: { id: orderId },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        customerConfirmedAt: order.customerConfirmedAt || new Date(),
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
    websocketService.emitDeliveryConfirmed(
      updated,
      order.branchId,
      order.branch?.restaurantId || ''
    );

    return updated;
  }
}
