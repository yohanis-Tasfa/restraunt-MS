import { ApiError } from '../../utils/ApiError';
import prisma from '../../config/database';

/**
 * Resolves the staff member (Waiter) who should receive a payment tip.
 * Never silently falls back to Manager, Cashier, or Admin.
 */
export async function resolveTipWaiterId(
  db: any,
  userId?: string,
  order?: any,
  tipRecipientId?: string
): Promise<string | null> {
  // 1. Explicit recipient selected by collector during payment
  if (tipRecipientId) {
    const explicitUser = await db.user.findUnique({
      where: { id: tipRecipientId },
      select: { id: true, isActive: true, restaurantId: true },
    });
    if (!explicitUser || !explicitUser.isActive) {
      throw new ApiError(400, 'Selected tip recipient is invalid or inactive');
    }
    if (
      order?.restaurantId &&
      explicitUser.restaurantId &&
      explicitUser.restaurantId !== order.restaurantId
    ) {
      throw new ApiError(400, 'Selected tip recipient belongs to a different restaurant');
    }
    return explicitUser.id;
  }

  // 2. If collector is a waiter, attribute tip directly to that waiter
  if (userId) {
    const user = await db.user.findUnique({
      where: { id: userId },
      include: { role: true },
    });
    if (user?.role?.name === 'Waiter') {
      return user.id;
    }
  }

  // 3. If table has an assigned waiter, attribute to table's waiter
  if (order?.table?.assignedWaiterId) {
    return order.table.assignedWaiterId;
  }

  // 4. If order creator was a waiter, attribute to order creator
  if (order?.createdById) {
    const creator = await db.user.findUnique({
      where: { id: order.createdById },
      include: { role: true },
    });
    if (creator?.role?.name === 'Waiter') {
      return creator.id;
    }
  }

  return null;
}

/**
 * Synchronizes order, bill requests, active customer sessions, and table availability once settled.
 */
export async function finalizeOrderSettlement(
  order: any,
  paymentMethod: string,
  paymentStatus: 'UNPAID' | 'PAID',
  db: any = prisma
) {
  if (paymentStatus !== 'PAID') {
    await db.order.update({
      where: { id: order.id },
      data: { paymentStatus: 'UNPAID' },
    });
    return null;
  }

  const updatedOrder = await db.order.update({
    where: { id: order.id },
    data: {
      paymentStatus: 'PAID',
      paymentMethod,
      status: 'COMPLETED',
      completedAt: new Date(),
    },
    include: {
      table: { select: { id: true, number: true } },
    },
  });

  // Complete any open bill requests for this order
  await db.billRequest.updateMany({
    where: {
      orderId: order.id,
      status: { in: ['PENDING', 'PROCESSING'] },
    },
    data: {
      status: 'COMPLETED',
    },
  });

  // Close active waiter calls & customer session for this table when settled
  if (order.tableId) {
    await db.waiterCall.updateMany({
      where: {
        tableId: order.tableId,
        requestType: { in: ['BILL_REQUEST', 'CANCEL_REQUEST'] },
        status: { in: ['PENDING', 'ACKNOWLEDGED'] },
      },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
      },
    });

    const remainingOpenOrders = await db.order.count({
      where: {
        tableId: order.tableId,
        id: { not: order.id },
        paymentStatus: 'UNPAID',
        status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'HANDED_OVER', 'SERVED'] },
      },
    });

    if (remainingOpenOrders === 0) {
      await db.customerSession.updateMany({
        where: {
          tableId: order.tableId,
          status: 'ACTIVE',
        },
        data: {
          status: 'COMPLETED',
          endedAt: new Date(),
        },
      });
    }
  }

  return updatedOrder;
}
