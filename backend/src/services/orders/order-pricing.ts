import prisma from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import type { OrderItemInput } from '../../types/order.types';

/**
 * Computes tax, VAT, dine-in service charge, delivery fee, and net order total.
 */
export function calculateCharges(
  subtotal: number,
  restaurant: { taxRate: number; vatRate: number; serviceCharge: number },
  orderType: string,
  deliveryFee = 0,
  discount = 0
) {
  const tax = subtotal * (restaurant.taxRate / 100);
  const vat = subtotal * (restaurant.vatRate / 100);
  // Service charge applies ONLY to dine-in table service
  const serviceCharge =
    orderType === 'DINE_IN' ? subtotal * (restaurant.serviceCharge / 100) : 0;
  const total = Math.max(
    0,
    subtotal + tax + vat + serviceCharge + deliveryFee - discount
  );
  return { tax, vat, serviceCharge, deliveryFee, total };
}

/**
 * Verifies menu item availability and resolves authoritative database pricing
 * for base items, selected variants, and active addons.
 */
export async function resolveVerifiedOrderItems(items: OrderItemInput[]) {
  if (!items || items.length === 0) {
    throw new ApiError(400, 'At least one order item is required');
  }

  const menuItemIds = [...new Set(items.map((item) => item.menuItemId))];
  const menuItems = await prisma.menuItem.findMany({
    where: { id: { in: menuItemIds } },
    include: {
      variants: { where: { isActive: true } },
      addons: { where: { isActive: true } },
    },
  });

  if (menuItems.length !== menuItemIds.length) {
    throw new ApiError(400, 'One or more menu items not found');
  }

  const unavailableItems = menuItems.filter((item) => !item.isAvailable);
  if (unavailableItems.length > 0) {
    throw new ApiError(
      400,
      `The following items are not available: ${unavailableItems.map((i) => i.name).join(', ')}`
    );
  }

  let subtotal = 0;
  let maxPrepTime = 15;
  const resolvedItems: any[] = [];

  for (const item of items) {
    const menuItem = menuItems.find((mi) => mi.id === item.menuItemId);
    if (!menuItem) continue;

    const qty = Math.max(1, parseInt(String(item.quantity), 10) || 1);
    if (menuItem.preparationTime && menuItem.preparationTime > maxPrepTime) {
      maxPrepTime = menuItem.preparationTime;
    }

    let basePrice = menuItem.price;
    let resolvedVariantName: string | undefined = item.variantName;

    if (item.variantId || item.variantName) {
      const matchedVariant = menuItem.variants.find(
        (v) =>
          (item.variantId && v.id === item.variantId) ||
          (item.variantName &&
            v.name.toLowerCase() === item.variantName.toLowerCase())
      );
      if (matchedVariant) {
        basePrice = matchedVariant.price;
        resolvedVariantName = matchedVariant.name;
      }
    }

    const resolvedAddons: Array<{ id: string; name: string; price: number }> = [];
    const requestedAddonIds = item.addonIds || [];
    const requestedAddonObjects = item.addons || [];

    for (const dbAddon of menuItem.addons) {
      const matched =
        requestedAddonIds.includes(dbAddon.id) ||
        requestedAddonObjects.some(
          (a) =>
            (a.id && a.id === dbAddon.id) ||
            a.name.toLowerCase() === dbAddon.name.toLowerCase()
        );
      if (matched) {
        resolvedAddons.push({
          id: dbAddon.id,
          name: dbAddon.name,
          price: dbAddon.price,
        });
      }
    }

    const addonsPrice = resolvedAddons.reduce((sum, a) => sum + a.price, 0);
    const unitPrice = basePrice + addonsPrice;
    const itemSubtotal = unitPrice * qty;
    subtotal += itemSubtotal;

    resolvedItems.push({
      menuItemId: item.menuItemId,
      quantity: qty,
      price: unitPrice,
      subtotal: itemSubtotal,
      variantName: resolvedVariantName || null,
      addons: resolvedAddons.length > 0 ? resolvedAddons : undefined,
      notes: item.notes,
      status: 'PENDING',
    });
  }

  return { subtotal, orderItems: resolvedItems, maxPrepTime };
}

/**
 * Generates a unique branch- and date-prefixed sequential order number.
 * Pass `knownBranchCode` and/or `knownLastOrderNumber` to avoid redundant DB round-trips.
 */
export async function generateOrderNumber(
  branchId: string,
  knownBranchCode?: string,
  knownLastOrderNumber?: string | null
): Promise<string> {
  const date = new Date();
  const dateStr = date.toISOString().split('T')[0].replace(/-/g, '');

  const branchCodePromise =
    knownBranchCode !== undefined
      ? Promise.resolve(knownBranchCode || 'ORD')
      : prisma.branch
          .findUnique({
            where: { id: branchId },
            select: { code: true },
          })
          .then((b) => b?.code || 'ORD');

  const startOfDay = new Date(date.setHours(0, 0, 0, 0));
  const lastOrderPromise =
    knownLastOrderNumber !== undefined
      ? Promise.resolve(knownLastOrderNumber ? { orderNumber: knownLastOrderNumber } : null)
      : prisma.order.findFirst({
          where: {
            branchId,
            createdAt: { gte: startOfDay },
          },
          orderBy: { createdAt: 'desc' },
          select: { orderNumber: true },
        });

  const [branchCode, lastOrder] = await Promise.all([branchCodePromise, lastOrderPromise]);

  let sequence = 1;
  if (lastOrder?.orderNumber) {
    const parts = lastOrder.orderNumber.split('-');
    // Support both BRANCH-DATE-SEQ-RAND (4 parts) and legacy formats
    const seqCandidate = parts.length >= 4 ? parts[parts.length - 2] : parts[parts.length - 1];
    const lastSequence = parseInt(seqCandidate, 10);
    if (Number.isFinite(lastSequence) && lastSequence > 0) {
      sequence = lastSequence + 1;
    }
  }

  const randomSuffix = Math.floor(Math.random() * 100).toString().padStart(2, '0');
  const sequenceStr = sequence.toString().padStart(4, '0');

  return `${branchCode}-${dateStr}-${sequenceStr}-${randomSuffix}`;
}
