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
import { parsePagination, buildPaginationMeta } from '../utils/pagination';
import { buildDateRangeFilter } from '../utils/dateRange';
import { createOrder } from './orders/order-create.service';
import { addOrderItems, cancelOrder, removeOrderItem } from './orders/order-items-cancel.service';
import { onlineOrderService } from './orders/online-order.service';
import { orderSplitTransferService } from './orders/order-split-transfer.service';
import { orderDeliveryService } from './orders/order-delivery.service';
import { getDailyOrderStats, getWaiterOrderStats } from './orders/order-analytics';

export class OrderService {
  async getAll(params: OrderQueryParams = {}) {
    const {
      page: rawPage,
      limit: rawLimit,
      search,
      restaurantId,
      status,
      paymentStatus,
      type,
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

    if (restaurantId) {
      where.restaurantId = restaurantId;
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

    const [total, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        skip,
        take: limit,
        include: {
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
      }),
    ]);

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
        table: {
          select: {
            id: true,
            number: true,
            capacity: true,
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

  async create(data: CreateOrderData, userId: string) {
    return createOrder(data, userId);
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
      include: { restaurant: true },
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
            restaurantId: true,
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
      const restaurantId = order.restaurantId || order.createdBy?.restaurantId || '';

      websocketService.emitOrderReady(
        {
          ...updated,
          itemsCount,
          itemNames,
        },
        waiterId,
        restaurantId
      );
    }

    // Cancel kitchen reminder notifications once handed off or settled
    if (status === 'HANDED_OVER' || status === 'SERVED' || status === 'COMPLETED') {
      websocketService.cancelOrderNotifications(id);
    }

    const restaurantId = order.restaurantId || order.createdBy?.restaurantId || '';
    websocketService.emitOrderStatusUpdated(updated, restaurantId);

    if (status === 'HANDED_OVER' && updateData.deliveryDriverId) {
      websocketService.emitDriverAssigned(
        { ...updated, deliveryAddress: order.deliveryAddress },
        updateData.deliveryDriverId,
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
          select: {
            id: true,
            firstName: true,
            lastName: true,
            restaurantId: true,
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
    const restaurantId = order.restaurantId || order.createdBy?.restaurantId || '';

    websocketService.emitOrderReady(
      {
        ...order,
        itemsCount,
        itemNames,
      },
      waiterId,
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
    return addOrderItems(orderId, items, callId, clientOrigin);
  }

  async removeItem(orderId: string, itemId: string) {
    return removeOrderItem(orderId, itemId);
  }

  async cancel(id: string, reason?: string, user?: any) {
    return cancelOrder(id, reason, user);
  }

  async getDailyStats(restaurantId?: string, date?: string) {
    return getDailyOrderStats(restaurantId, date);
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

  async getAvailableDrivers(restaurantId?: string) {
    return orderDeliveryService.getAvailableDrivers(restaurantId);
  }

  async getMyDeliveries(user: any, restaurantId?: string) {
    return orderDeliveryService.getMyDeliveries(user, restaurantId);
  }

  async completeDriverDelivery(
    orderId: string,
    user: any,
    deliveryPin?: string,
    allowUnverifiedFallback = false
  ) {
    return orderDeliveryService.completeDriverDelivery(
      orderId,
      user,
      deliveryPin,
      allowUnverifiedFallback
    );
  }
}
