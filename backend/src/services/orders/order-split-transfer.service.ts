import prisma from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { generateTablePin } from '../../utils/tablePin';
import { websocketService } from '../websocket.service';
import { calculateCharges } from './order-pricing';

export interface SplitItemSelection {
  orderItemId: string;
  quantity?: number;
}

/**
 * Handles splitting a check into a separate child Order by selected items
 * and transferring an active dine-in order cleanly to another table.
 */
export class OrderSplitTransferService {
  /**
   * Splits selected items (or partial quantities) out into a separate child check order.
   */
  async splitOrderByItems(
    orderId: string,
    selections: SplitItemSelection[],
    actorUserId?: string
  ) {
    if (!Array.isArray(selections) || selections.length === 0) {
      throw new ApiError(400, 'Select at least one item to split onto a separate check');
    }

    const parent = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        payments: { where: { status: 'completed' } },
        splitOrders: { select: { id: true } },
        branch: {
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
        },
      },
    });

    if (!parent) {
      throw new ApiError(404, 'Order not found');
    }

    if (parent.paymentStatus === 'PAID') {
      throw new ApiError(400, 'Cannot split an order that is already fully paid');
    }

    if (['COMPLETED', 'CANCELLED', 'REFUNDED'].includes(parent.status)) {
      throw new ApiError(400, `Cannot split ${parent.status.toLowerCase()} orders`);
    }

    const selectionMap = new Map<string, number>();
    for (const sel of selections) {
      const parentItem = parent.items.find((i) => i.id === sel.orderItemId);
      if (!parentItem) {
        throw new ApiError(404, `Order item ${sel.orderItemId} does not belong to this order`);
      }
      const requestedQty =
        sel.quantity !== undefined ? Math.floor(Number(sel.quantity)) : parentItem.quantity;
      if (requestedQty <= 0 || requestedQty > parentItem.quantity) {
        throw new ApiError(
          400,
          `Invalid split quantity (${requestedQty}) for item (max ${parentItem.quantity})`
        );
      }
      const prev = selectionMap.get(parentItem.id) || 0;
      if (prev + requestedQty > parentItem.quantity) {
        throw new ApiError(400, 'Combined split quantity exceeds item quantity');
      }
      selectionMap.set(parentItem.id, prev + requestedQty);
    }

    let remainingUnits = 0;
    let movedSubtotal = 0;
    for (const item of parent.items) {
      const splitQty = selectionMap.get(item.id) || 0;
      remainingUnits += item.quantity - splitQty;
      movedSubtotal += item.price * splitQty;
    }

    if (remainingUnits <= 0 || movedSubtotal <= 0) {
      throw new ApiError(400, 'At least one item must remain on the original order');
    }

    const parentNewSubtotal = Math.max(0, Math.round((parent.subtotal - movedSubtotal) * 100) / 100);
    const parentDiscount =
      parent.subtotal > 0
        ? Math.round(parent.discount * (parentNewSubtotal / parent.subtotal) * 100) / 100
        : 0;
    const childDiscount = Math.max(0, Math.round((parent.discount - parentDiscount) * 100) / 100);

    const parentCharges = calculateCharges(
      parentNewSubtotal,
      parent.branch.restaurant,
      parent.type,
      parent.deliveryFee || 0,
      parentDiscount
    );
    const childCharges = calculateCharges(
      movedSubtotal,
      parent.branch.restaurant,
      parent.type,
      0,
      childDiscount
    );

    const existingPaidAmount = parent.payments.reduce((sum, p) => sum + p.amount, 0);
    if (existingPaidAmount > parentCharges.total + 0.01) {
      throw new ApiError(
        400,
        `Cannot move these items because ${existingPaidAmount.toFixed(2)} ETB has already been paid on the original bill`
      );
    }

    const splitIndex = (parent.splitOrders?.length || 0) + 1;
    const splitOrderNumber = `${parent.orderNumber}-S${splitIndex}`;

    const result = await prisma.$transaction(async (tx) => {
      const childItemsData: any[] = [];

      for (const item of parent.items) {
        const splitQty = selectionMap.get(item.id) || 0;
        if (splitQty === 0) continue;

        if (splitQty === item.quantity) {
          await tx.orderItem.delete({ where: { id: item.id } });
        } else {
          const leftQty = item.quantity - splitQty;
          await tx.orderItem.update({
            where: { id: item.id },
            data: {
              quantity: leftQty,
              subtotal: Math.round(item.price * leftQty * 100) / 100,
            },
          });
        }

        childItemsData.push({
          menuItemId: item.menuItemId,
          quantity: splitQty,
          price: item.price,
          subtotal: Math.round(item.price * splitQty * 100) / 100,
          variantName: item.variantName,
          addons: item.addons ?? undefined,
          notes: item.notes,
          status: item.status,
          course: item.course,
          isCourseFired: item.isCourseFired,
        });
      }

      const updatedParent = await tx.order.update({
        where: { id: parent.id },
        data: {
          subtotal: parentNewSubtotal,
          tax: parentCharges.tax,
          vat: parentCharges.vat,
          serviceCharge: parentCharges.serviceCharge,
          discount: parentDiscount,
          total: parentCharges.total,
        },
        include: {
          items: { include: { menuItem: true } },
          table: { select: { id: true, number: true } },
        },
      });

      const splitOrder = await tx.order.create({
        data: {
          orderNumber: splitOrderNumber,
          parentOrderId: parent.id,
          type: parent.type,
          status: parent.status,
          branchId: parent.branchId,
          tableId: parent.tableId,
          customerId: parent.customerId,
          customerName: parent.customerName,
          customerPhone: parent.customerPhone,
          createdById: parent.createdById || actorUserId || null,
          subtotal: movedSubtotal,
          tax: childCharges.tax,
          vat: childCharges.vat,
          serviceCharge: childCharges.serviceCharge,
          discount: childDiscount,
          total: childCharges.total,
          notes: `Split check from #${parent.orderNumber}`,
          paymentStatus: 'UNPAID',
          items: { create: childItemsData },
        },
        include: {
          items: { include: { menuItem: true } },
          table: { select: { id: true, number: true } },
        },
      });

      return { parentOrder: updatedParent, splitOrder };
    });

    const restaurantId = parent.branch?.restaurant?.id || '';
    websocketService.emitOrderStatusUpdated(result.parentOrder, parent.branchId, restaurantId);
    websocketService.emitOrderStatusUpdated(result.splitOrder, parent.branchId, restaurantId);

    return result;
  }

  /**
   * Moves an active dine-in order (and open bill requests/session) to another table.
   */
  async transferOrderTable(orderId: string, targetTableId: string) {
    if (!targetTableId) {
      throw new ApiError(400, 'Target table ID is required');
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        table: true,
        branch: { select: { id: true, restaurantId: true } },
      },
    });

    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    if (order.type !== 'DINE_IN') {
      throw new ApiError(400, 'Only Dine-In orders can be transferred between tables');
    }

    if (['COMPLETED', 'CANCELLED', 'REFUNDED'].includes(order.status)) {
      throw new ApiError(400, `Cannot transfer ${order.status.toLowerCase()} orders`);
    }

    const targetTable = await prisma.table.findUnique({
      where: { id: targetTableId },
    });

    if (!targetTable) {
      throw new ApiError(404, 'Target table not found');
    }

    if (targetTable.branchId !== order.branchId) {
      throw new ApiError(400, 'Target table belongs to a different branch');
    }

    if (order.tableId === targetTableId) {
      throw new ApiError(400, `Order is already seated at Table ${targetTable.number}`);
    }

    const oldTableId = order.tableId;
    const oldTableNumber = order.table?.number || 'Unassigned';

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          tableId: targetTableId,
          notes: `${order.notes ? order.notes + '\n' : ''}Transferred from Table ${oldTableNumber} to Table ${targetTable.number}`,
        },
        include: {
          table: { select: { id: true, number: true, capacity: true } },
          items: { include: { menuItem: true } },
        },
      });

      await tx.billRequest.updateMany({
        where: { orderId: order.id, status: { in: ['PENDING', 'PROCESSING'] } },
        data: { tableId: targetTableId },
      });

      await tx.table.update({
        where: { id: targetTableId },
        data: { status: 'OCCUPIED' },
      });

      if (oldTableId) {
        const remainingOrdersOnOld = await tx.order.count({
          where: {
            tableId: oldTableId,
            id: { not: order.id },
            status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'HANDED_OVER', 'SERVED'] },
          },
        });

        if (remainingOrdersOnOld === 0) {
          const targetActiveSession = await tx.customerSession.findFirst({
            where: { tableId: targetTableId, status: 'ACTIVE' },
          });

          if (!targetActiveSession) {
            await tx.customerSession.updateMany({
              where: { tableId: oldTableId, status: 'ACTIVE' },
              data: { tableId: targetTableId },
            });
          } else {
            await tx.customerSession.updateMany({
              where: { tableId: oldTableId, status: 'ACTIVE' },
              data: { status: 'COMPLETED', endedAt: new Date() },
            });
          }

          await tx.table.update({
            where: { id: oldTableId },
            data: { status: 'AVAILABLE', tablePin: generateTablePin() },
          });
        }
      }

      return updated;
    });

    websocketService.emitOrderStatusUpdated(
      updatedOrder,
      order.branchId,
      order.branch?.restaurantId || ''
    );

    return updatedOrder;
  }
}

export const orderSplitTransferService = new OrderSplitTransferService();
