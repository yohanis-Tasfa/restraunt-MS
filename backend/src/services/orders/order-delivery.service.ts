import { ApiError } from '../../utils/ApiError';
import prisma from '../../config/database';
import { websocketService } from '../websocket.service';

export class OrderDeliveryService {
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

export const orderDeliveryService = new OrderDeliveryService();
