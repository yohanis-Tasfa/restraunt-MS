import { ApiError } from '../../utils/ApiError';
import prisma from '../../config/database';
import { OrderItemInput } from '../../types/order.types';
import { generateTablePin } from '../../utils/tablePin';
import { InventoryService } from '../inventory.service';
import { SettingKeys, settingService } from '../setting.service';
import { websocketService } from '../websocket.service';
import { calculateCharges, resolveVerifiedOrderItems } from './order-pricing';

const inventoryService = new InventoryService();

export async function addOrderItems(
  orderId: string,
  items: OrderItemInput[],
  callId?: string,
  clientOrigin?: 'MOBILE' | 'DESKTOP'
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { restaurant: true },
  });

  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  if (['COMPLETED', 'CANCELLED', 'REFUNDED'].includes(order.status)) {
    throw new ApiError(400, `Cannot add items to ${order.status.toLowerCase()} orders`);
  }

  const { subtotal: additionalSubtotal, orderItems } = await resolveVerifiedOrderItems(items);
  const newSubtotal = order.subtotal + additionalSubtotal;
  const { tax, vat, serviceCharge, total } = calculateCharges(
    newSubtotal,
    order.restaurant,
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

  websocketService.emitOrderStatusUpdated(updated, order.restaurantId);
  websocketService.emitOrderCreated(updated, order.restaurantId);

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
      order.restaurantId
    );
  }

  return updated;
}

export async function removeOrderItem(orderId: string, itemId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { restaurant: true, items: true },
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
  const { tax, vat, serviceCharge, total } = calculateCharges(
    newSubtotal,
    order.restaurant,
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

  websocketService.emitOrderStatusUpdated(updated, order.restaurantId);

  return updated;
}

export async function cancelOrder(id: string, reason?: string, user?: any) {
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      restaurant: { select: { id: true } },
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
  websocketService.emitOrderStatusUpdated(cancelled, order.restaurantId);

  return cancelled;
}
