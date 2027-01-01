import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import {
  EmploymentType,
  OrderStatus,
  OrderType,
  PaymentMethod,
  POStatus,
  PrismaClient,
  TipStatus,
} from '@prisma/client';
import { calculateCharges } from '../src/services/orders/order-pricing';
import {
  SUPPLIERS,
  INGREDIENTS,
  DISH_RECIPES,
  LIVE_MENU_NAMES,
  convertUnit,
} from './recipe-catalog';

const prisma = new PrismaClient();

const DEMO_TAG = 'DEMO';
const DEMO_SUPPLIER_DOMAIN = '@demo.rms.local';
const DEMO_INV_PREFIX = 'DEMO-';
const DEMO_PO_PREFIX = 'DEMO-PO-';
const DEMO_ORD_PREFIX = 'DEMO-ORD-';
const DEMO_EXP_PREFIX = 'DEMO-';
const DEMO_EMP_PREFIX = 'DEMO-EMP-';
const DEMO_WASTE_PREFIX = 'DEMO-WASTE-';

const ALLOWED_LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', 'postgres']);

const round2 = (n: number) => Math.round(n * 100) / 100;
const round4 = (n: number) => Math.round(n * 10000) / 10000;

function assertSafeDatabaseTarget(allowRemote: boolean) {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error('DATABASE_URL is missing. Set it in backend/.env before running seed-demo.');
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('DATABASE_URL could not be parsed as a valid URL.');
  }

  const masked = `${parsed.protocol}//***@${parsed.host}${parsed.pathname}`;
  const hostname = parsed.hostname.toLowerCase();

  if (!ALLOWED_LOCAL_HOSTS.has(hostname) && !allowRemote) {
    throw new Error(
      `Refusing to run demo seed against non-local database: ${masked}\n` +
        'Run against local Docker Postgres (localhost / 127.0.0.1), or explicitly pass --allow-remote if you intend to seed a remote staging/demo DB.'
    );
  }

  return masked;
}

function daysAgo(days: number, hour = 12, minute = 0): Date {
  const now = new Date();
  const d = new Date(now);
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  if (days >= 0 && d.getTime() > now.getTime()) {
    d.setTime(now.getTime() - ((24 - hour) * 30 + minute) * 60 * 1000);
  }
  return d;
}

function startOfCurrentMonth(dayOffset = 0, hour = 10): Date {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), Math.min(now.getDate(), 1 + dayOffset), hour, 0, 0, 0);
  if (d.getTime() > now.getTime()) {
    d.setTime(now.getTime() - 60 * 1000);
  }
  return d;
}

async function resetDemoData() {
  console.log('🧹 Removing existing DEMO-tagged records...');

  const summary = await prisma.$transaction(async (tx) => {
    const demoInventories = await tx.inventory.findMany({
      where: { sku: { startsWith: DEMO_INV_PREFIX } },
      select: { id: true },
    });
    const demoInvIds = demoInventories.map((i) => i.id);

    const affectedRecipes =
      demoInvIds.length > 0
        ? await tx.recipeItem.findMany({
            where: { inventoryId: { in: demoInvIds } },
            select: { menuItemId: true },
          })
        : [];
    const affectedMenuItemIds = [...new Set(affectedRecipes.map((r) => r.menuItemId))];

    const deletedTips = await tx.tip.deleteMany({
      where: {
        OR: [
          { order: { orderNumber: { startsWith: DEMO_ORD_PREFIX } } },
          { notes: { startsWith: `[${DEMO_TAG}]` } },
        ],
      },
    });

    const deletedPayments = await tx.payment.deleteMany({
      where: {
        OR: [
          { order: { orderNumber: { startsWith: DEMO_ORD_PREFIX } } },
          { reference: { startsWith: DEMO_TAG } },
        ],
      },
    });

    const deletedOrders = await tx.order.deleteMany({
      where: { orderNumber: { startsWith: DEMO_ORD_PREFIX } },
    });

    const deletedMovements =
      demoInvIds.length > 0
        ? await tx.inventoryMovement.deleteMany({
            where: {
              OR: [
                { inventoryId: { in: demoInvIds } },
                { reference: { startsWith: `Order ${DEMO_ORD_PREFIX}` } },
                { reference: { startsWith: `PO ${DEMO_PO_PREFIX}` } },
                { reference: { startsWith: DEMO_WASTE_PREFIX } },
              ],
            },
          })
        : { count: 0 };

    const deletedPOs = await tx.purchaseOrder.deleteMany({
      where: { orderNumber: { startsWith: DEMO_PO_PREFIX } },
    });

    const deletedExpenses = await tx.expense.deleteMany({
      where: { reference: { startsWith: DEMO_EXP_PREFIX } },
    });

    const deletedPayrolls = await tx.payroll.deleteMany({
      where: {
        OR: [
          { employee: { employeeCode: { startsWith: DEMO_EMP_PREFIX } } },
          { notes: { startsWith: `[${DEMO_TAG}]` } },
        ],
      },
    });

    const deletedEmployees = await tx.employee.deleteMany({
      where: { employeeCode: { startsWith: DEMO_EMP_PREFIX } },
    });

    const deletedRecipes =
      demoInvIds.length > 0
        ? await tx.recipeItem.deleteMany({
            where: { inventoryId: { in: demoInvIds } },
          })
        : { count: 0 };

    let resetMenuCosts = 0;
    if (affectedMenuItemIds.length > 0) {
      const stillHaveRecipes = await tx.recipeItem.groupBy({
        by: ['menuItemId'],
        where: { menuItemId: { in: affectedMenuItemIds } },
      });
      const keepCostSet = new Set(stillHaveRecipes.map((r) => r.menuItemId));
      const clearIds = affectedMenuItemIds.filter((id) => !keepCostSet.has(id));
      if (clearIds.length > 0) {
        const res = await tx.menuItem.updateMany({
          where: { id: { in: clearIds } },
          data: { cost: null },
        });
        resetMenuCosts = res.count;
      }
    }

    const deletedInventory = await tx.inventory.deleteMany({
      where: { sku: { startsWith: DEMO_INV_PREFIX } },
    });

    const deletedSuppliers = await tx.supplier.deleteMany({
      where: { email: { endsWith: DEMO_SUPPLIER_DOMAIN } },
    });

    return {
      tips: deletedTips.count,
      payments: deletedPayments.count,
      orders: deletedOrders.count,
      movements: deletedMovements.count,
      purchaseOrders: deletedPOs.count,
      expenses: deletedExpenses.count,
      payrolls: deletedPayrolls.count,
      employees: deletedEmployees.count,
      recipes: deletedRecipes.count,
      resetMenuCosts,
      inventory: deletedInventory.count,
      suppliers: deletedSuppliers.count,
    };
  });

  console.log('✅ Demo reset complete:', summary);
}

async function seedDemo(pruneMenu: boolean) {
  const restaurant = await prisma.restaurant.findFirst({ orderBy: { createdAt: 'asc' } });
  if (!restaurant) {
    throw new Error('No restaurant found. Run core seed first: npm run seed');
  }

  // Optional: prune local menu_items to the exact 39 live dishes
  if (pruneMenu) {
    const keepSet = new Set(LIVE_MENU_NAMES);
    const allMenu = await prisma.menuItem.findMany({
      where: { category: { restaurantId: restaurant.id } },
      select: { id: true, name: true },
    });
    const extraItems = allMenu.filter((m) => !keepSet.has(m.name));
    if (extraItems.length > 0) {
      const extraIds = extraItems.map((m) => m.id);
      const referenced = await prisma.orderItem.findMany({
        where: { menuItemId: { in: extraIds } },
        select: { menuItemId: true, order: { select: { orderNumber: true } } },
      });
      if (referenced.length > 0) {
        const names = [...new Set(referenced.map((r) => r.order.orderNumber))];
        throw new Error(
          `Cannot prune extra menu items because they are referenced by non-demo orders: ${names.join(', ')}`
        );
      }
      const removed = await prisma.menuItem.deleteMany({
        where: { id: { in: extraIds } },
      });
      console.log(`🗑  Pruned ${removed.count} extra menu items (kept ${allMenu.length - removed.count} live dishes).`);
    } else {
      console.log(`✓ Local menu already matches the ${allMenu.length} live dishes.`);
    }
  }

  const users = await prisma.user.findMany({
    where: { isActive: true },
    include: { role: true },
    orderBy: { createdAt: 'asc' },
  });
  const byRole = (names: string[]) => {
    for (const roleName of names) {
      const match = users.find((u) => u.role.name === roleName);
      if (match) return match;
    }
    return users[0];
  };

  const managerUser = byRole(['Manager', 'Owner', 'Super Admin']);
  const waiterUser = byRole(['Waiter', 'Manager', 'Owner']);
  const cashierUser = byRole(['Cashier', 'Manager', 'Owner']);
  const kitchenUser = byRole(['Kitchen Staff', 'Manager', 'Owner']);
  const driverUser = byRole(['Driver', 'Waiter', 'Manager']);

  if (!managerUser) {
    throw new Error('No active users found. Run core seed first: npm run seed');
  }

  const tables = await prisma.table.findMany({
    where: { restaurantId: restaurant.id },
    orderBy: { number: 'asc' },
  });

  const menuItems = await prisma.menuItem.findMany({
    where: { category: { restaurantId: restaurant.id } },
    select: { id: true, name: true, price: true },
  });
  const menuByName = new Map(menuItems.map((m) => [m.name, m]));

  const activeDishNames = LIVE_MENU_NAMES.filter((name) => menuByName.has(name));
  if (activeDishNames.length < 5) {
    throw new Error(
      `Only ${activeDishNames.length} matching menu items found. Run seed-menu.ts first so recipes and orders can link to real dishes.`
    );
  }

  console.log(`\n🍽  Seeding linked demo data for "${restaurant.name}" (${activeDishNames.length} recipe-linked dishes)...`);

  // 1. Suppliers
  const supplierByKey = new Map<string, { id: string; name: string }>();
  for (const s of SUPPLIERS) {
    const created = await prisma.supplier.create({
      data: {
        name: s.name,
        email: `${s.emailSlug}${DEMO_SUPPLIER_DOMAIN}`,
        phone: s.phone,
        city: s.city,
        address: s.address,
        contactPerson: s.contactPerson,
        restaurantId: restaurant.id,
        isActive: true,
      },
    });
    supplierByKey.set(s.key, { id: created.id, name: created.name });
  }

  // 2. Inventory items (initial qty = 0; derived strictly from PO IN - Order OUT - Waste)
  const invByCode = new Map<string, { id: string; sku: string; name: string; unit: string; cost: number; minQuantity: number }>();
  for (const ing of INGREDIENTS) {
    const sku = `${DEMO_INV_PREFIX}${ing.code}`;
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + ing.expiryDays);
    const created = await prisma.inventory.create({
      data: {
        sku,
        name: ing.name,
        category: ing.category,
        unit: ing.unit,
        quantity: 0,
        minQuantity: ing.minQuantity,
        maxQuantity: ing.maxQuantity,
        cost: ing.cost,
        expiryDate,
        restaurantId: restaurant.id,
      },
    });
    invByCode.set(ing.code, {
      id: created.id,
      sku,
      name: ing.name,
      unit: ing.unit,
      cost: ing.cost,
      minQuantity: ing.minQuantity,
    });
  }

  // 3. Recipes + automatic MenuItem.cost for all matching live dishes
  const dishCostMap = new Map<string, number>();
  let recipeCount = 0;
  for (const dishName of activeDishNames) {
    const menuItem = menuByName.get(dishName)!;
    const lines = DISH_RECIPES[dishName];
    let unitCost = 0;

    for (const line of lines) {
      const inv = invByCode.get(line.code);
      if (!inv) continue;
      await prisma.recipeItem.create({
        data: {
          menuItemId: menuItem.id,
          inventoryId: inv.id,
          quantity: line.qty,
          unit: line.unit,
        },
      });
      unitCost += convertUnit(line.qty, line.unit, inv.unit) * inv.cost;
      recipeCount++;
    }

    const roundedCost = round2(unitCost);
    dishCostMap.set(dishName, roundedCost);
    await prisma.menuItem.update({
      where: { id: menuItem.id },
      data: { cost: roundedCost },
    });
  }

  // 4. Orders spanning ALL 39 live dishes
  type OrderSeed = {
    daysAgo: number;
    hour: number;
    type: OrderType;
    status: OrderStatus;
    paid: boolean;
    method?: PaymentMethod;
    tip?: number;
    tableIdx?: number;
    items: Array<{ name: string; qty: number }>;
  };

  const rawOrders: OrderSeed[] = [
    // Today / yesterday (populates default "This Month" & "Today")
    { daysAgo: 0, hour: 9, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.CASH, tip: 40, tableIdx: 0, items: [{ name: 'Chechebsa', qty: 2 }, { name: 'Kinche', qty: 1 }, { name: 'Macchiato (Mekiato)', qty: 2 }, { name: 'Traditional Buna (Ethiopian Coffee)', qty: 1 }] },
    { daysAgo: 0, hour: 10, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.TELEBIRR, tip: 30, tableIdx: 1, items: [{ name: 'Pancakes with Honey', qty: 2 }, { name: 'Hot Milk (Wetet)', qty: 2 }, { name: 'Tea (Shay)', qty: 2 }] },
    { daysAgo: 0, hour: 11, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.TELEBIRR, tip: 50, tableIdx: 2, items: [{ name: 'Shekla Tibs', qty: 2 }, { name: 'Dulet', qty: 1 }, { name: 'Sprite', qty: 2 }, { name: 'Coca-Cola', qty: 1 }] },
    { daysAgo: 0, hour: 12, type: OrderType.TAKEAWAY, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.CBE_BIRR, items: [{ name: 'Special Burger', qty: 2 }, { name: 'French Fries (Chips)', qty: 2 }, { name: 'Beef Sambusa (4 pcs)', qty: 2 }, { name: 'Coca-Cola', qty: 2 }] },
    { daysAgo: 0, hour: 13, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.BANK_TRANSFER, tip: 60, tableIdx: 3, items: [{ name: 'Kitfo Special', qty: 2 }, { name: 'Tire Siga', qty: 1 }, { name: 'Beyaynetu (Veggie Combo)', qty: 1 }, { name: 'Fresh Avocado Juice', qty: 2 }] },
    { daysAgo: 0, hour: 14, type: OrderType.DELIVERY, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.TELEBIRR, items: [{ name: 'Special Pizza', qty: 2 }, { name: 'Chicken Shawarma', qty: 2 }, { name: 'Coca-Cola', qty: 2 }] },
    { daysAgo: 0, hour: 16, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.CARD, tip: 45, tableIdx: 4, items: [{ name: 'Doro Wat', qty: 2 }, { name: 'Shiro Tegabino', qty: 2 }, { name: 'Sprite', qty: 3 }] },
    { daysAgo: 0, hour: 18, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.TELEBIRR, tip: 35, tableIdx: 5, items: [{ name: 'Chicken Pizza', qty: 1 }, { name: 'Classic Beef Burger', qty: 2 }, { name: 'Fresh Mango Juice', qty: 2 }] },
    { daysAgo: 0, hour: 19, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.CASH, tip: 50, tableIdx: 6, items: [{ name: 'Gored Gored', qty: 2 }, { name: 'Bozena Shiro', qty: 1 }, { name: 'Iced Tea', qty: 2 }] },
    { daysAgo: 0, hour: 20, type: OrderType.DINE_IN, status: OrderStatus.PREPARING, paid: false, tableIdx: 7, items: [{ name: 'Shekla Tibs', qty: 1 }, { name: 'Cheeseburger', qty: 1 }, { name: 'Coca-Cola', qty: 2 }] },
    { daysAgo: 0, hour: 20, type: OrderType.DINE_IN, status: OrderStatus.PENDING, paid: false, tableIdx: 8, items: [{ name: 'Club Sandwich', qty: 1 }, { name: 'Café Latte / Cappuccino', qty: 2 }] },

    // Yesterday
    { daysAgo: 1, hour: 10, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.CASH, tip: 25, tableIdx: 0, items: [{ name: 'Enkulal Firfir', qty: 3 }, { name: 'Special Foul', qty: 2 }, { name: 'Macchiato (Mekiato)', qty: 3 }] },
    { daysAgo: 1, hour: 12, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.TELEBIRR, tip: 55, tableIdx: 2, items: [{ name: 'Shekla Tibs', qty: 3 }, { name: 'Kitfo Special', qty: 1 }, { name: 'Sprite', qty: 4 }] },
    { daysAgo: 1, hour: 13, type: OrderType.TAKEAWAY, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.CBE_BIRR, items: [{ name: 'Chicken Burrito', qty: 2 }, { name: 'Chicken Sandwich', qty: 2 }, { name: 'French Fries (Chips)', qty: 2 }, { name: 'Coca-Cola', qty: 3 }] },
    { daysAgo: 1, hour: 15, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.BANK_TRANSFER, tip: 40, tableIdx: 3, items: [{ name: 'Beyaynetu (Veggie Combo)', qty: 2 }, { name: 'Misir Wat', qty: 2 }, { name: 'Injera Firfir (Fasting)', qty: 2 }, { name: 'Traditional Buna (Ethiopian Coffee)', qty: 3 }] },
    { daysAgo: 1, hour: 18, type: OrderType.DELIVERY, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.TELEBIRR, items: [{ name: 'Special Pizza', qty: 2 }, { name: 'Margherita Pizza', qty: 1 }, { name: 'Coca-Cola', qty: 4 }] },
    { daysAgo: 1, hour: 20, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.CARD, tip: 65, tableIdx: 5, items: [{ name: 'Doro Wat', qty: 2 }, { name: 'Tire Siga', qty: 1 }, { name: 'Gored Gored', qty: 1 }, { name: 'Fresh Avocado Juice', qty: 2 }] },
    { daysAgo: 1, hour: 21, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.CASH, tip: 30, tableIdx: 1, items: [{ name: 'Cheeseburger', qty: 2 }, { name: 'Club Sandwich', qty: 2 }, { name: 'Fresh Mango Juice', qty: 2 }] },
    { daysAgo: 1, hour: 21, type: OrderType.TAKEAWAY, status: OrderStatus.PREPARING, paid: false, items: [{ name: 'Chicken Pizza', qty: 1 }, { name: 'Iced Tea', qty: 1 }] },

    // Days -2 to -6
    { daysAgo: 2, hour: 13, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.TELEBIRR, tip: 45, tableIdx: 0, items: [{ name: 'Shekla Tibs', qty: 2 }, { name: 'Bozena Shiro', qty: 2 }, { name: 'Sprite', qty: 4 }] },
    { daysAgo: 2, hour: 19, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.CASH, tip: 50, tableIdx: 4, items: [{ name: 'Kitfo Special', qty: 2 }, { name: 'Special Pizza', qty: 1 }, { name: 'Coca-Cola', qty: 3 }] },
    { daysAgo: 3, hour: 12, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.CBE_BIRR, tip: 30, tableIdx: 2, items: [{ name: 'Shiro Tegabino', qty: 3 }, { name: 'Fasting Pasta (Tomato Sauce)', qty: 2 }, { name: 'Macchiato (Mekiato)', qty: 4 }] },
    { daysAgo: 3, hour: 18, type: OrderType.DELIVERY, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.TELEBIRR, items: [{ name: 'Classic Beef Burger', qty: 3 }, { name: 'French Fries (Chips)', qty: 3 }, { name: 'Coca-Cola', qty: 3 }] },
    { daysAgo: 4, hour: 13, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.BANK_TRANSFER, tip: 55, tableIdx: 1, items: [{ name: 'Doro Wat', qty: 3 }, { name: 'Sprite', qty: 3 }, { name: 'Traditional Buna (Ethiopian Coffee)', qty: 3 }] },
    { daysAgo: 4, hour: 20, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.CARD, tip: 40, tableIdx: 6, items: [{ name: 'Chicken Pizza', qty: 2 }, { name: 'Special Burger', qty: 2 }, { name: 'Fresh Avocado Juice', qty: 2 }] },
    { daysAgo: 5, hour: 10, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.CASH, tip: 20, tableIdx: 3, items: [{ name: 'Chechebsa', qty: 3 }, { name: 'Enkulal Firfir', qty: 2 }, { name: 'Café Latte / Cappuccino', qty: 3 }] },
    { daysAgo: 5, hour: 19, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.TELEBIRR, tip: 60, tableIdx: 5, items: [{ name: 'Dulet', qty: 2 }, { name: 'Shekla Tibs', qty: 2 }, { name: 'Sprite', qty: 4 }] },
    { daysAgo: 6, hour: 13, type: OrderType.TAKEAWAY, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.CBE_BIRR, items: [{ name: 'Club Sandwich', qty: 2 }, { name: 'Chicken Shawarma', qty: 2 }, { name: 'Fresh Mango Juice', qty: 3 }] },
    { daysAgo: 6, hour: 19, type: OrderType.DINE_IN, status: OrderStatus.COMPLETED, paid: true, method: PaymentMethod.CASH, tip: 45, tableIdx: 0, items: [{ name: 'Kitfo Special', qty: 2 }, { name: 'Misir Wat', qty: 2 }, { name: 'Coca-Cola', qty: 4 }] },
  ];

  const baseOrders = rawOrders
    .map((o) => ({
      ...o,
      items: o.items.filter((i) => menuByName.has(i.name) && dishCostMap.has(i.name)),
    }))
    .filter((o) => o.items.length > 0);

  const completedBase = baseOrders.filter((o) => o.status === OrderStatus.COMPLETED && o.paid);
  const priorWeek1 = completedBase.map((o) => ({ ...o, daysAgo: o.daysAgo + 7, tip: o.tip ? round2(o.tip * 0.8) : undefined }));
  const priorWeek2 = completedBase.slice(0, 10).map((o) => ({ ...o, daysAgo: o.daysAgo + 14, tip: o.tip ? round2(o.tip * 0.8) : undefined }));
  const ordersToCreate = [...baseOrders, ...priorWeek1, ...priorWeek2];

  // Precompute exact consumption per ingredient for prepared orders
  const consumedByCode = new Map<string, number>();
  for (const order of ordersToCreate) {
    if (order.status === OrderStatus.PENDING) continue;
    for (const item of order.items) {
      const recipe = DISH_RECIPES[item.name] || [];
      for (const r of recipe) {
        const inv = invByCode.get(r.code);
        if (!inv) continue;
        const needed = convertUnit(r.qty * item.qty, r.unit, inv.unit);
        consumedByCode.set(r.code, round4((consumedByCode.get(r.code) || 0) + needed));
      }
    }
  }

  const wasteByCode = new Map<string, number>([['TOMATO', 0.5]]);

  // Closing shelf stock buffer (3 intentional low-stock alerts!)
  const targetClosingStock: Record<string, number> = {
    TEFF: 10,
    FLOUR: 8,
    PASTA: 4,
    KINCHE: 3,
    LENTIL: 4,
    FAVA: 4,
    SHIRO: 5,
    BERBERE: 3,
    OIL: 6,
    BUN: 25,
    'BEEF-TIBS': 3.5,   // LOW STOCK (min: 6)
    'BEEF-KITFO': 5.0,
    'BEEF-PATTY': 5.0,
    TRIPE: 4.0,
    CHICKEN: 6.0,
    KIBBEH: 1.5,        // LOW STOCK (min: 3)
    CHEESE: 3.5,
    MILK: 5.0,
    EGGS: 30,
    HONEY: 2.0,
    ONION: 6,
    TOMATO: 5,
    POTATO: 7,
    FRUIT: 4.5,
    COFFEE: 2.5,
    TEA: 1.5,
    COCA: 30,
    SPRITE: 14,         // LOW STOCK (min: 24)
  };

  const poQtyByCode = new Map<string, number>();
  for (const ing of INGREDIENTS) {
    const consumed = consumedByCode.get(ing.code) || 0;
    const wasted = wasteByCode.get(ing.code) || 0;
    const targetEnd = targetClosingStock[ing.code] ?? ing.minQuantity * 2;
    const isCount = ing.unit === 'pcs' || ing.unit === 'bottle';
    const rawIn = consumed + wasted + targetEnd;
    poQtyByCode.set(ing.code, isCount ? Math.ceil(rawIn) : round2(rawIn));
  }

  // 5. Purchase Orders (4 RECEIVED → stock IN + approved Ingredients Expense; 1 APPROVED; 1 DRAFT)
  const receivedPOConfigs = [
    { orderNumber: `${DEMO_PO_PREFIX}0001`, supplierKey: 'agri', date: startOfCurrentMonth(0, 8), notes: `[${DEMO_TAG}] Grains, flour, lentils, fava, shiro, oil, buns & berbere restock` },
    { orderNumber: `${DEMO_PO_PREFIX}0002`, supplierKey: 'meat', date: startOfCurrentMonth(0, 9), notes: `[${DEMO_TAG}] Prime tibs beef, kitfo beef, burger beef, dulet mix & chicken` },
    { orderNumber: `${DEMO_PO_PREFIX}0003`, supplierKey: 'dairy', date: startOfCurrentMonth(0, 9), notes: `[${DEMO_TAG}] Kibbeh, cheese, milk, eggs, honey & fresh produce` },
    { orderNumber: `${DEMO_PO_PREFIX}0004`, supplierKey: 'bev', date: startOfCurrentMonth(0, 10), notes: `[${DEMO_TAG}] Coffee beans, tea leaves, Coca-Cola & Sprite` },
  ];

  let totalPOExpense = 0;

  for (const cfg of receivedPOConfigs) {
    const supplier = supplierByKey.get(cfg.supplierKey)!;
    const poIngredients = INGREDIENTS.filter((i) => i.supplierKey === cfg.supplierKey);

    let subtotal = 0;
    const itemsData = poIngredients.map((ing) => {
      const inv = invByCode.get(ing.code)!;
      const qty = poQtyByCode.get(ing.code)!;
      const itemSubtotal = round2(qty * inv.cost);
      subtotal = round2(subtotal + itemSubtotal);
      return { inv, qty, price: inv.cost, subtotal: itemSubtotal };
    });

    const po = await prisma.purchaseOrder.create({
      data: {
        orderNumber: cfg.orderNumber,
        supplierId: supplier.id,
        status: POStatus.RECEIVED,
        subtotal,
        tax: 0,
        total: subtotal,
        notes: cfg.notes,
        expectedDate: cfg.date,
        receivedDate: cfg.date,
        createdAt: cfg.date,
        updatedAt: cfg.date,
        items: {
          create: itemsData.map((d) => ({
            inventoryId: d.inv.id,
            quantity: d.qty,
            price: d.price,
            subtotal: d.subtotal,
            receivedQty: d.qty,
          })),
        },
      },
    });

    for (const d of itemsData) {
      await prisma.inventory.update({
        where: { id: d.inv.id },
        data: { quantity: { increment: d.qty }, cost: d.price },
      });
      await prisma.inventoryMovement.create({
        data: {
          inventoryId: d.inv.id,
          type: 'IN',
          quantity: d.qty,
          reference: `PO ${po.orderNumber}`,
          notes: `[${DEMO_TAG}] Received from ${supplier.name} @ ${d.price} ETB/${d.inv.unit}`,
          createdAt: cfg.date,
        },
      });
    }

    await prisma.expense.create({
      data: {
        category: 'Ingredients',
        amount: subtotal,
        description: `Auto-recorded: PO #${po.orderNumber} received from ${supplier.name}`,
        reference: po.orderNumber,
        date: cfg.date,
        status: 'APPROVED',
        userId: managerUser.id,
      },
    });
    totalPOExpense = round2(totalPOExpense + subtotal);
  }

  // Open POs (no stock or expense yet)
  const beefInv = invByCode.get('BEEF-TIBS')!;
  const kibbehInv = invByCode.get('KIBBEH')!;
  await prisma.purchaseOrder.create({
    data: {
      orderNumber: `${DEMO_PO_PREFIX}0005`,
      supplierId: supplierByKey.get('meat')!.id,
      status: POStatus.APPROVED,
      subtotal: round2(15 * beefInv.cost),
      tax: 0,
      total: round2(15 * beefInv.cost),
      notes: `[${DEMO_TAG}] Restock low beef ribeye (awaiting delivery)`,
      expectedDate: daysAgo(-1, 10),
      items: {
        create: [{ inventoryId: beefInv.id, quantity: 15, price: beefInv.cost, subtotal: round2(15 * beefInv.cost), receivedQty: 0 }],
      },
    },
  });

  await prisma.purchaseOrder.create({
    data: {
      orderNumber: `${DEMO_PO_PREFIX}0006`,
      supplierId: supplierByKey.get('dairy')!.id,
      status: POStatus.DRAFT,
      subtotal: round2(5 * kibbehInv.cost),
      tax: 0,
      total: round2(5 * kibbehInv.cost),
      notes: `[${DEMO_TAG}] Draft restock for low Niter Kibbeh`,
      expectedDate: daysAgo(-2, 10),
      items: {
        create: [{ inventoryId: kibbehInv.id, quantity: 5, price: kibbehInv.cost, subtotal: round2(5 * kibbehInv.cost), receivedQty: 0 }],
      },
    },
  });

  // 6. Create Orders → Payments → Tips → Exact Recipe Inventory OUT movements
  let totalGrossSales = 0;
  let totalTax = 0;
  let totalVat = 0;
  let totalServiceCharge = 0;
  let totalDeliveryFee = 0;
  let totalCollectedRevenue = 0;
  let totalRecipeCOGS = 0;
  let totalTipsPending = 0;
  let totalTipsPaid = 0;
  let paidOrderCount = 0;

  for (let i = 0; i < ordersToCreate.length; i++) {
    const spec = ordersToCreate[i];
    const orderNumber = `${DEMO_ORD_PREFIX}${String(i + 1).padStart(4, '0')}`;
    const orderDate = daysAgo(spec.daysAgo, spec.hour, (i * 7) % 60);
    const table =
      spec.type === OrderType.DINE_IN && tables.length > 0
        ? tables[(spec.tableIdx ?? i) % tables.length]
        : null;

    let subtotal = 0;
    const itemRows = spec.items.map((it) => {
      const mi = menuByName.get(it.name)!;
      const lineSub = round2(mi.price * it.qty);
      subtotal = round2(subtotal + lineSub);
      return {
        menuItemId: mi.id,
        quantity: it.qty,
        price: mi.price,
        subtotal: lineSub,
        status:
          spec.status === OrderStatus.COMPLETED
            ? 'SERVED'
            : spec.status === OrderStatus.PREPARING
              ? 'PREPARING'
              : 'PENDING',
        _name: it.name,
      } as const;
    });

    const deliveryFee = spec.type === OrderType.DELIVERY ? 100 : 0;
    const charges = calculateCharges(subtotal, restaurant, spec.type, deliveryFee, 0);
    const tax = round2(charges.tax);
    const vat = round2(charges.vat);
    const serviceCharge = round2(charges.serviceCharge);
    const orderTotal = round2(subtotal + tax + vat + serviceCharge + deliveryFee);

    const createdOrder = await prisma.order.create({
      data: {
        orderNumber,
        type: spec.type,
        status: spec.status,
        restaurantId: restaurant.id,
        tableId: table?.id || null,
        createdById: (spec.type === OrderType.DINE_IN ? waiterUser : cashierUser)?.id || managerUser.id,
        deliveryDriverId: spec.type === OrderType.DELIVERY ? driverUser?.id || null : null,
        deliveryAddress: spec.type === OrderType.DELIVERY ? 'Bole Medhanialem, Addis Ababa' : null,
        customerName:
          spec.type === OrderType.DELIVERY
            ? 'Demo Delivery Guest'
            : spec.type === OrderType.TAKEAWAY
              ? 'Demo Takeaway Guest'
              : null,
        subtotal,
        tax,
        vat,
        serviceCharge,
        deliveryFee,
        discount: 0,
        total: orderTotal,
        paymentStatus: spec.paid ? 'PAID' : 'UNPAID',
        paymentMethod: spec.paid ? spec.method || PaymentMethod.CASH : null,
        notes: `[${DEMO_TAG}] Sample linked order`,
        createdAt: orderDate,
        updatedAt: orderDate,
        completedAt: spec.status === OrderStatus.COMPLETED ? orderDate : null,
        items: {
          create: itemRows.map(({ _name, ...row }) => row),
        },
      },
    });

    if (spec.paid) {
      paidOrderCount++;
      totalGrossSales = round2(totalGrossSales + subtotal);
      totalTax = round2(totalTax + tax);
      totalVat = round2(totalVat + vat);
      totalServiceCharge = round2(totalServiceCharge + serviceCharge);
      totalDeliveryFee = round2(totalDeliveryFee + deliveryFee);
      totalCollectedRevenue = round2(totalCollectedRevenue + orderTotal);

      const method = spec.method || PaymentMethod.CASH;
      const tipAmount = round2(spec.tip || 0);
      const amountReceived = round2(orderTotal + tipAmount);

      const payment = await prisma.payment.create({
        data: {
          orderId: createdOrder.id,
          amount: orderTotal,
          method,
          reference: `${DEMO_TAG}-PAY-${String(i + 1).padStart(4, '0')}`,
          status: 'completed',
          notes: `[${DEMO_TAG}] ${method} payment (${amountReceived.toFixed(2)} ETB received)`,
          verifiedAt: method === PaymentMethod.CASH ? null : orderDate,
          verifiedById: method === PaymentMethod.CASH ? null : managerUser.id,
          createdAt: orderDate,
        },
      });

      if (tipAmount > 0 && waiterUser) {
        const isPaidOut = spec.daysAgo >= 3;
        await prisma.tip.create({
          data: {
            orderId: createdOrder.id,
            paymentId: payment.id,
            waiterId: waiterUser.id,
            amount: tipAmount,
            method,
            status: isPaidOut ? TipStatus.PAID : TipStatus.PENDING,
            paidAt: isPaidOut ? orderDate : null,
            paidById: isPaidOut ? managerUser.id : null,
            notes: isPaidOut
              ? `[${DEMO_TAG}] Tip from ${method} payment (${amountReceived.toFixed(2)} ETB received for ${orderTotal.toFixed(2)} ETB bill)\nDisbursed via ${method === PaymentMethod.CASH ? 'Cash' : 'Bank Transfer'}`
              : `[${DEMO_TAG}] Tip from ${method} payment (${amountReceived.toFixed(2)} ETB received for ${orderTotal.toFixed(2)} ETB bill)`,
            createdAt: orderDate,
            updatedAt: orderDate,
          },
        });
        if (isPaidOut) totalTipsPaid = round2(totalTipsPaid + tipAmount);
        else totalTipsPending = round2(totalTipsPending + tipAmount);
      }
    }

    if (spec.status !== OrderStatus.PENDING) {
      for (const item of itemRows) {
        const recipe = DISH_RECIPES[item._name] || [];
        for (const r of recipe) {
          const inv = invByCode.get(r.code);
          if (!inv) continue;
          const qtyNeeded = convertUnit(r.qty * item.quantity, r.unit, inv.unit);
          const costUsed = round4(qtyNeeded * inv.cost);
          totalRecipeCOGS += costUsed;

          await prisma.inventory.update({
            where: { id: inv.id },
            data: { quantity: { decrement: qtyNeeded } },
          });
          await prisma.inventoryMovement.create({
            data: {
              inventoryId: inv.id,
              type: 'OUT',
              quantity: qtyNeeded,
              reference: `Order ${orderNumber}`,
              notes: `[${DEMO_TAG}] Prepared ${item._name} x${item.quantity} (cost ${costUsed.toFixed(2)} ETB)`,
              createdAt: orderDate,
            },
          });
        }
      }
    }
  }

  // Waste movement
  let totalWasteCost = 0;
  for (const [code, qty] of wasteByCode.entries()) {
    const inv = invByCode.get(code)!;
    totalWasteCost = round2(totalWasteCost + qty * inv.cost);
    await prisma.inventory.update({
      where: { id: inv.id },
      data: { quantity: { decrement: qty } },
    });
    await prisma.inventoryMovement.create({
      data: {
        inventoryId: inv.id,
        type: 'WASTE',
        quantity: qty,
        reference: `${DEMO_WASTE_PREFIX}0001`,
        notes: `[${DEMO_TAG}] Kitchen spoilage / trim waste (${(qty * inv.cost).toFixed(2)} ETB)`,
        createdAt: daysAgo(1, 22),
      },
    });
  }

  const finalInvs = await prisma.inventory.findMany({ where: { sku: { startsWith: DEMO_INV_PREFIX } } });
  let closingInventoryValue = 0;
  for (const inv of finalInvs) {
    const cleanQty = round4(inv.quantity);
    if (cleanQty < 0) {
      throw new Error(`Inventory went negative for ${inv.sku}: ${cleanQty}`);
    }
    await prisma.inventory.update({ where: { id: inv.id }, data: { quantity: cleanQty } });
    closingInventoryValue = round2(closingInventoryValue + cleanQty * inv.cost);
  }

  // 7. Employees & Payroll
  const candidateUsers = [
    { user: waiterUser, code: `${DEMO_EMP_PREFIX}01`, dept: 'Service', pos: 'Head Waiter', salary: 6500, allowance: 1000, deduction: 300, overtime: 400, paid: true },
    { user: cashierUser, code: `${DEMO_EMP_PREFIX}02`, dept: 'Finance', pos: 'Cashier', salary: 8000, allowance: 800, deduction: 400, overtime: 0, paid: true },
    { user: kitchenUser, code: `${DEMO_EMP_PREFIX}03`, dept: 'Kitchen', pos: 'Lead Chef', salary: 11000, allowance: 1200, deduction: 500, overtime: 600, paid: true },
    { user: driverUser, code: `${DEMO_EMP_PREFIX}04`, dept: 'Delivery', pos: 'Delivery Rider', salary: 5500, allowance: 900, deduction: 0, overtime: 300, paid: false },
  ];

  const existingEmployees = await prisma.employee.findMany({ select: { userId: true } });
  const existingEmpUserIds = new Set(existingEmployees.map((e) => e.userId));
  const usedUserIds = new Set<string>();
  const periodDate = startOfCurrentMonth(0, 0);
  const payDate = startOfCurrentMonth(0, 11);

  let totalPayrollPaid = 0;
  let totalPayrollPending = 0;

  for (const cfg of candidateUsers) {
    if (!cfg.user || usedUserIds.has(cfg.user.id) || existingEmpUserIds.has(cfg.user.id)) continue;
    usedUserIds.add(cfg.user.id);

    const emp = await prisma.employee.create({
      data: {
        userId: cfg.user.id,
        employeeCode: cfg.code,
        department: cfg.dept,
        position: cfg.pos,
        employmentType: EmploymentType.FULL_TIME,
        salary: cfg.salary,
        hireDate: daysAgo(120, 0, 0),
        status: 'ACTIVE',
      },
    });

    const netSalary = round2(cfg.salary + cfg.allowance + cfg.overtime - cfg.deduction);
    const payroll = await prisma.payroll.create({
      data: {
        employeeId: emp.id,
        period: periodDate,
        basicSalary: cfg.salary,
        allowances: cfg.allowance,
        deductions: cfg.deduction,
        overtime: cfg.overtime,
        netSalary,
        status: cfg.paid ? 'PAID' : 'PENDING',
        paidAt: cfg.paid ? payDate : null,
        notes: `[${DEMO_TAG}] Monthly salary (${periodDate.toISOString().slice(0, 7)})`,
      },
    });

    if (cfg.paid) {
      totalPayrollPaid = round2(totalPayrollPaid + netSalary);
      await prisma.expense.create({
        data: {
          category: 'Payroll',
          amount: netSalary,
          description: `Salary payout: ${cfg.user.firstName} ${cfg.user.lastName} (${periodDate.toISOString().slice(0, 7)})`,
          reference: `${DEMO_EXP_PREFIX}PAY-${payroll.id.slice(-6).toUpperCase()}`,
          date: payDate,
          status: 'APPROVED',
          userId: managerUser.id,
        },
      });
    } else {
      totalPayrollPending = round2(totalPayrollPending + netSalary);
    }
  }

  // 8. Operating Expenses
  const operatingExpenses = [
    { category: 'Rent', amount: 18000, description: 'Monthly Restaurant Premises Lease', reference: `${DEMO_EXP_PREFIX}OP-RENT`, status: 'APPROVED' as const },
    { category: 'Utilities', amount: 3800, description: 'Electricity, Water & Gas Utility Bill', reference: `${DEMO_EXP_PREFIX}OP-UTIL`, status: 'APPROVED' as const },
    { category: 'Maintenance', amount: 2200, description: 'Kitchen Stove & Refrigerator Servicing', reference: `${DEMO_EXP_PREFIX}OP-MAINT`, status: 'APPROVED' as const },
    { category: 'Marketing', amount: 3500, description: 'Pending Social Media Promo Boost', reference: `${DEMO_EXP_PREFIX}OP-MKT`, status: 'PENDING' as const },
  ];

  let totalOperatingApproved = 0;
  let totalOperatingPending = 0;
  for (const op of operatingExpenses) {
    await prisma.expense.create({
      data: {
        category: op.category,
        amount: op.amount,
        description: op.description,
        reference: op.reference,
        date: startOfCurrentMonth(0, 12),
        status: op.status,
        userId: managerUser.id,
      },
    });
    if (op.status === 'APPROVED') totalOperatingApproved = round2(totalOperatingApproved + op.amount);
    else totalOperatingPending = round2(totalOperatingPending + op.amount);
  }

  // 9. Reconciliation summary
  const totalApprovedExpenses = round2(totalPOExpense + totalPayrollPaid + totalOperatingApproved);
  const netProfit = round2(totalGrossSales - totalApprovedExpenses);
  const profitMarginPct = totalGrossSales > 0 ? round2((netProfit / totalGrossSales) * 100) : 0;
  const roundedCOGS = round2(totalRecipeCOGS);
  const foodCostPct = totalGrossSales > 0 ? round2((roundedCOGS / totalGrossSales) * 100) : 0;
  const inventoryEquation = round2(closingInventoryValue + roundedCOGS + totalWasteCost);

  console.log('\n✅ Linked demo dataset created & reconciled!');
  console.log('──────────────────────────────────────────────────────────');
  console.log(`Staff mapped         : Manager=${managerUser.firstName}, Waiter=${waiterUser.firstName}, Cashier=${cashierUser.firstName}, Kitchen=${kitchenUser.firstName}, Driver=${driverUser.firstName}`);
  console.log(`Recipes linked       : ${recipeCount} rows across ${activeDishNames.length} menu dishes (MenuItem.cost updated)`);
  console.log(`Orders created       : ${ordersToCreate.length} total (${paidOrderCount} PAID, ${ordersToCreate.length - paidOrderCount} UNPAID/active)`);
  console.log(`Gross Sales (excl tax): Br ${totalGrossSales.toFixed(2)}`);
  console.log(`Tax / VAT / Service  : Br ${totalTax.toFixed(2)} / Br ${totalVat.toFixed(2)} / Br ${totalServiceCharge.toFixed(2)} (Delivery Br ${totalDeliveryFee.toFixed(2)})`);
  console.log(`Total Collected Rev  : Br ${totalCollectedRevenue.toFixed(2)}`);
  console.log('──────────────────────────────────────────────────────────');
  console.log(`PO Ingredients Exp   : Br ${totalPOExpense.toFixed(2)}  (cash outflow logged in Expenses)`);
  console.log(`  ├─ Prepared COGS   : Br ${roundedCOGS.toFixed(2)}  (${foodCostPct}% of Net Sales; NOT double-counted in P&L)`);
  console.log(`  ├─ Waste Cost      : Br ${totalWasteCost.toFixed(2)}`);
  console.log(`  └─ Closing Stock   : Br ${closingInventoryValue.toFixed(2)}`);
  console.log(`  Stock check sum    : Br ${inventoryEquation.toFixed(2)}  (diff: Br ${round2(inventoryEquation - totalPOExpense).toFixed(2)})`);
  console.log('──────────────────────────────────────────────────────────');
  console.log(`Payroll PAID         : Br ${totalPayrollPaid.toFixed(2)}  (matches APPROVED Payroll Expenses 1-to-1)`);
  console.log(`Payroll PENDING      : Br ${totalPayrollPending.toFixed(2)}  (pay in UI to auto-create Expense)`);
  console.log(`Operating APPROVED   : Br ${totalOperatingApproved.toFixed(2)}  (Rent + Utilities + Maintenance)`);
  console.log(`Operating PENDING    : Br ${totalOperatingPending.toFixed(2)}  (excluded from P&L)`);
  console.log('──────────────────────────────────────────────────────────');
  console.log(`Total Approved Exp   : Br ${totalApprovedExpenses.toFixed(2)}`);
  console.log(`Net Profit (Net Sales - Approved Exp): Br ${netProfit.toFixed(2)} (${profitMarginPct}%)`);
  console.log(`Tips (Pending / Paid): Br ${totalTipsPending.toFixed(2)} / Br ${totalTipsPaid.toFixed(2)}`);
  console.log('──────────────────────────────────────────────────────────');
  console.log('Low-stock alerts seeded: Beef Ribeye (Tibs Cut), Niter Kibbeh, Sprite (300ml Bottle)');
  console.log('To wipe all demo data later: npm run seed:demo:reset');
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const isResetOnly = args.has('--reset');
  const allowRemote = args.has('--allow-remote');
  const pruneMenu = args.has('--prune-menu');

  const maskedDb = assertSafeDatabaseTarget(allowRemote);
  console.log(`🎯 Target database: ${maskedDb}`);

  await resetDemoData();

  if (isResetOnly) {
    return;
  }

  await seedDemo(pruneMenu);
}

main()
  .catch((e) => {
    console.error('❌ seed-demo failed:', e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
