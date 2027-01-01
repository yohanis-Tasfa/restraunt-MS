import prisma from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { convertUnitQuantity } from '../../utils/units';
import { SettingService, SettingKeys } from '../setting.service';

export { convertUnitQuantity };

const settingService = new SettingService();

type AddMovementFn = (data: {
  inventoryId: string;
  type: 'IN' | 'OUT' | 'ADJUSTMENT' | 'WASTE' | 'TRANSFER';
  quantity: number;
  cost?: number;
  reference?: string;
  notes?: string;
}) => Promise<any>;

export async function deductInventoryForOrder(
  orderId: string,
  addMovement: AddMovementFn
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        include: {
          menuItem: {
            include: {
              recipeItems: {
                include: { inventory: true },
              },
            },
          },
        },
      },
      restaurant: true,
    },
  });

  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  const deductions: any[] = [];

  for (const orderItem of order.items) {
    const recipe = orderItem.menuItem.recipeItems;
    if (recipe.length === 0) continue;

    for (const recipeItem of recipe) {
      const rawNeeded = recipeItem.quantity * orderItem.quantity;
      const quantityNeeded = convertUnitQuantity(
        rawNeeded,
        recipeItem.unit,
        recipeItem.inventory.unit
      );

      if (recipeItem.inventory.quantity < quantityNeeded) {
        throw new ApiError(
          400,
          `Insufficient stock for ${recipeItem.inventory.name}. ` +
            `Needed: ${quantityNeeded} ${recipeItem.inventory.unit}, ` +
            `Available: ${recipeItem.inventory.quantity} ${recipeItem.inventory.unit}`
        );
      }

      await addMovement({
        inventoryId: recipeItem.inventoryId,
        type: 'OUT',
        quantity: quantityNeeded,
        reference: `Order ${order.orderNumber}`,
        notes: `Auto-deducted for ${orderItem.menuItem.name} x${orderItem.quantity}`,
      });

      deductions.push({
        inventoryItem: recipeItem.inventory.name,
        quantity: quantityNeeded,
        unit: recipeItem.inventory.unit,
      });
    }
  }

  return {
    orderId,
    orderNumber: order.orderNumber,
    deductions,
  };
}

/**
 * Idempotent non-blocking recipe stock deduction triggered on active order creation/verification.
 */
export async function tryAutoDeductForOrder(orderId: string) {
  const autoDeduct = await settingService.getValue(SettingKeys.AUTO_DEDUCT_INVENTORY, true);
  if (autoDeduct === false || autoDeduct === 'false') {
    return { skipped: true, reason: 'auto_deduct_disabled' };
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        include: {
          menuItem: {
            include: {
              recipeItems: { include: { inventory: true } },
            },
          },
        },
      },
    },
  });

  if (!order) return { skipped: true, reason: 'order_not_found' };

  const ref = `Order ${order.orderNumber}`;
  const alreadyDeducted = await prisma.inventoryMovement.findFirst({
    where: { reference: ref, type: 'OUT' },
  });
  if (alreadyDeducted) {
    return { skipped: true, reason: 'already_deducted' };
  }

  const neededByInventory = new Map<
    string,
    { name: string; unit: string; currentQty: number; needed: number }
  >();
  for (const orderItem of order.items) {
    for (const recipeItem of orderItem.menuItem.recipeItems) {
      const addQty = convertUnitQuantity(
        recipeItem.quantity * orderItem.quantity,
        recipeItem.unit,
        recipeItem.inventory.unit
      );
      const existing = neededByInventory.get(recipeItem.inventoryId);
      if (existing) {
        existing.needed += addQty;
      } else {
        neededByInventory.set(recipeItem.inventoryId, {
          name: recipeItem.inventory.name,
          unit: recipeItem.inventory.unit,
          currentQty: recipeItem.inventory.quantity,
          needed: addQty,
        });
      }
    }
  }

  if (neededByInventory.size === 0) {
    return { skipped: true, reason: 'no_recipes' };
  }

  await prisma.$transaction(async (tx) => {
    for (const [inventoryId, info] of neededByInventory.entries()) {
      const fresh = await tx.inventory.findUnique({ where: { id: inventoryId } });
      if (!fresh) continue;

      const actualDeduct = Math.min(fresh.quantity, info.needed);
      const newQty = Math.max(0, fresh.quantity - info.needed);

      if (fresh.quantity < info.needed) {
        console.warn(
          `[InventoryService] Low stock warning for ${info.name} on ${ref}: needed ${info.needed} ${info.unit}, available ${fresh.quantity}`
        );
      }

      if (actualDeduct > 0) {
        await tx.inventoryMovement.create({
          data: {
            inventoryId,
            type: 'OUT',
            quantity: actualDeduct,
            reference: ref,
            notes: `Auto-deducted for ${ref}`,
          },
        });

        await tx.inventory.update({
          where: { id: inventoryId },
          data: { quantity: newQty },
        });
      }
    }
  });

  return { orderId, orderNumber: order.orderNumber, deductedItems: neededByInventory.size };
}

/**
 * Restores auto-deducted inventory when a pre-kitchen order is cancelled.
 */
export async function restoreInventoryForOrder(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, orderNumber: true },
  });
  if (!order) return { skipped: true };

  const outRef = `Order ${order.orderNumber}`;
  const restoreRef = `Restored ${order.orderNumber}`;

  const alreadyRestored = await prisma.inventoryMovement.findFirst({
    where: { reference: restoreRef, type: 'IN' },
  });
  if (alreadyRestored) return { skipped: true, reason: 'already_restored' };

  const outMovements = await prisma.inventoryMovement.findMany({
    where: { reference: outRef, type: 'OUT' },
  });
  if (outMovements.length === 0) return { skipped: true, reason: 'no_prior_deductions' };

  await prisma.$transaction(async (tx) => {
    for (const mv of outMovements) {
      const inv = await tx.inventory.findUnique({ where: { id: mv.inventoryId } });
      if (!inv) continue;

      await tx.inventoryMovement.create({
        data: {
          inventoryId: mv.inventoryId,
          type: 'IN',
          quantity: mv.quantity,
          reference: restoreRef,
          notes: `Stock restored after cancelling ${outRef}`,
        },
      });

      await tx.inventory.update({
        where: { id: mv.inventoryId },
        data: { quantity: inv.quantity + mv.quantity },
      });
    }
  });

  return { orderId, orderNumber: order.orderNumber, restoredMovements: outMovements.length };
}
