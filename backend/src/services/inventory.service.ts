import { ApiError } from '../utils/ApiError';
import prisma from '../config/database';
import { parsePagination, buildPaginationMeta } from '../utils/pagination';
import {
  deductInventoryForOrder as deductOrderStock,
  restoreInventoryForOrder as restoreOrderStock,
  tryAutoDeductForOrder as autoDeductOrderStock,
} from './inventory/order-inventory.service';

interface CreateInventoryData {
  name: string;
  description?: string;
  sku?: string;
  category?: string;
  unit: string;
  quantity?: number;
  minQuantity?: number;
  maxQuantity?: number;
  cost: number;
  restaurantId?: string;
  expiryDate?: Date;
  batchNumber?: string;
}

interface UpdateInventoryData extends Partial<Omit<CreateInventoryData, 'restaurantId'>> {}

interface MovementData {
  inventoryId: string;
  type: 'IN' | 'OUT' | 'ADJUSTMENT' | 'WASTE' | 'TRANSFER';
  quantity: number;
  reference?: string;
  notes?: string;
  // New fields for automatic expense creation
  costPerUnit?: number;
  totalCost?: number;
  supplier?: string;
  paymentMethod?: string;
  userId?: string;
}

interface QueryParams {
  page?: number;
  limit?: number;
  search?: string;
  restaurantId?: string;
  category?: string;
  lowStock?: boolean;
  expiring?: boolean;
  expiringDays?: number;
}

export class InventoryService {
  async getAll(params: QueryParams = {}) {
    const {
      page: rawPage,
      limit: rawLimit,
      search,
      restaurantId,
      category,
      lowStock,
      expiring,
      expiringDays = 7,
    } = params;
    const { page, limit, skip } = parsePagination(rawPage, rawLimit, 50);

    const where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (restaurantId) {
      where.restaurantId = restaurantId;
    }

    if (category) {
      where.category = { contains: category, mode: 'insensitive' };
    }

    if (lowStock) {
      where.quantity = { lte: prisma.inventory.fields.minQuantity };
    }

    if (expiring) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const future = new Date(today);
      future.setDate(future.getDate() + Math.max(1, expiringDays));
      where.expiryDate = {
        gte: today,
        lte: future,
      };
    }

    const [total, items] = await Promise.all([
      prisma.inventory.count({ where }),
      prisma.inventory.findMany({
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
          _count: {
            select: {
              movements: true,
              recipeItems: true,
            },
          },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    return {
      data: items,
      pagination: buildPaginationMeta(total, page, limit),
    };
  }

  async getById(id: string) {
    const item = await prisma.inventory.findUnique({
      where: { id },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
          },
        },
        movements: {
          take: 20,
          orderBy: { createdAt: 'desc' },
        },
        recipeItems: {
          include: {
            menuItem: {
              select: {
                id: true,
                name: true,
                price: true,
              },
            },
          },
        },
        purchaseItems: {
          include: {
            purchaseOrder: {
              select: {
                id: true,
                orderNumber: true,
                status: true,
                supplier: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!item) {
      throw new ApiError(404, 'Inventory item not found');
    }

    return item;
  }

  async create(data: CreateInventoryData) {
    const restaurant = data.restaurantId
      ? await prisma.restaurant.findUnique({ where: { id: data.restaurantId } })
      : await prisma.restaurant.findFirst({ orderBy: { createdAt: 'asc' } });

    if (!restaurant) {
      throw new ApiError(404, 'Restaurant not found');
    }

    // Check if SKU already exists (if provided)
    if (data.sku) {
      const existing = await prisma.inventory.findUnique({
        where: { sku: data.sku },
      });

      if (existing) {
        throw new ApiError(400, 'SKU already exists');
      }
    }

    const item = await prisma.inventory.create({
      data: {
        name: data.name,
        description: data.description,
        sku: data.sku,
        category: data.category,
        unit: data.unit,
        cost: data.cost,
        maxQuantity: data.maxQuantity,
        batchNumber: data.batchNumber,
        restaurantId: restaurant.id,
        quantity: data.quantity || 0,
        minQuantity: data.minQuantity || 0,
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : undefined,
      },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Create initial movement if quantity > 0
    if (data.quantity && data.quantity > 0) {
      await prisma.inventoryMovement.create({
        data: {
          inventoryId: item.id,
          type: 'IN',
          quantity: data.quantity,
          reference: 'Initial Stock',
          notes: 'Opening balance',
        },
      });
    }

    return item;
  }

  async update(id: string, data: UpdateInventoryData) {
    const existing = await prisma.inventory.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new ApiError(404, 'Inventory item not found');
    }

    // Check SKU uniqueness if being changed
    if (data.sku && data.sku !== existing.sku) {
      const skuExists = await prisma.inventory.findUnique({
        where: { sku: data.sku },
      });

      if (skuExists) {
        throw new ApiError(400, 'SKU already exists');
      }
    }

    const updateData: any = { ...data };
    if (data.expiryDate) {
      updateData.expiryDate = new Date(data.expiryDate);
    }

    const item = await prisma.inventory.update({
      where: { id },
      data: updateData,
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return item;
  }

  async delete(id: string) {
    const existing = await prisma.inventory.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            recipeItems: true,
            purchaseItems: true,
          },
        },
      },
    });

    if (!existing) {
      throw new ApiError(404, 'Inventory item not found');
    }

    // Check if used in recipes
    if (existing._count.recipeItems > 0) {
      throw new ApiError(
        400,
        'Cannot delete inventory item that is used in recipes. Remove from recipes first.'
      );
    }

    // Preserve historical purchase order audit trail
    if (existing._count.purchaseItems > 0) {
      throw new ApiError(
        400,
        'Cannot delete inventory item that appears on purchase orders. Keep it for financial history or set quantity to 0.'
      );
    }

    await prisma.$transaction([
      prisma.inventoryMovement.deleteMany({ where: { inventoryId: id } }),
      prisma.inventory.delete({ where: { id } }),
    ]);

    return { message: 'Inventory item deleted successfully' };
  }

  async addMovement(data: MovementData) {
    const result = await prisma.$transaction(async (tx) => {
      const item = await tx.inventory.findUnique({
        where: { id: data.inventoryId },
      });

      if (!item) {
        throw new ApiError(404, 'Inventory item not found');
      }

      if (!Number.isFinite(data.quantity) || data.quantity < 0) {
        throw new ApiError(400, 'Quantity must be a valid non-negative number');
      }
      if (data.type !== 'ADJUSTMENT' && data.quantity <= 0) {
        throw new ApiError(400, 'Quantity must be greater than 0');
      }

      let newQuantity = item.quantity;
      let movementQty = data.quantity;
      let movementNotes = data.notes;

      if (data.type === 'IN') {
        newQuantity = item.quantity + data.quantity;
      } else if (data.type === 'ADJUSTMENT') {
        // ADJUSTMENT sets the physical counted stock quantity and records the exact signed delta in notes
        newQuantity = data.quantity;
        const delta = Math.round((newQuantity - item.quantity) * 10000) / 10000;
        if (delta === 0) {
          return {
            movement: null,
            newQuantity: item.quantity,
            unit: item.unit,
            cost: item.cost,
            expense: null,
          };
        }
        movementQty = Math.abs(delta);
        const sign = delta > 0 ? '+' : '';
        const auditNote = `Stocktake adjustment: ${item.quantity} → ${newQuantity} ${item.unit} (${sign}${delta})`;
        movementNotes = data.notes ? `${auditNote} — ${data.notes}` : auditNote;
      } else if (data.type === 'OUT' || data.type === 'WASTE' || data.type === 'TRANSFER') {
        newQuantity = item.quantity - data.quantity;
      }

      newQuantity = Math.round(newQuantity * 10000) / 10000;

      if (newQuantity < 0) {
        throw new ApiError(400, `Insufficient stock. Available: ${item.quantity} ${item.unit}`);
      }

      // Recompute weighted-average unit cost on manual Stock In when cost is supplied
      let updatedCost = item.cost;
      if (data.type === 'IN') {
        const effectiveUnitCost =
          data.costPerUnit && data.costPerUnit > 0
            ? data.costPerUnit
            : data.totalCost && data.totalCost > 0 && data.quantity > 0
              ? data.totalCost / data.quantity
              : 0;
        if (effectiveUnitCost > 0) {
          const prevQty = Math.max(0, item.quantity);
          const totalQty = prevQty + data.quantity;
          updatedCost =
            totalQty > 0
              ? Math.round(((prevQty * (item.cost || 0) + data.quantity * effectiveUnitCost) / totalQty) * 100) / 100
              : effectiveUnitCost;
        }
      }

      const movement = await tx.inventoryMovement.create({
        data: {
          inventoryId: data.inventoryId,
          type: data.type,
          quantity: movementQty,
          reference: data.reference || (data.type === 'ADJUSTMENT' ? 'Physical Stocktake' : undefined),
          notes: movementNotes,
        },
      });

      await tx.inventory.update({
        where: { id: data.inventoryId },
        data: {
          quantity: newQuantity,
          ...(updatedCost !== item.cost ? { cost: updatedCost } : {}),
        },
      });

      let expense = null;
      if (data.type === 'IN' && data.totalCost && data.totalCost > 0 && data.userId) {
        const expenseDescription = `${item.name} - ${data.quantity} ${item.unit}${data.supplier ? ` from ${data.supplier}` : ''}`;
        const expenseReference = data.paymentMethod || data.reference || 'Stock In';

        expense = await tx.expense.create({
          data: {
            category: 'Ingredients',
            amount: Math.round(data.totalCost * 100) / 100,
            description: expenseDescription,
            reference: expenseReference,
            userId: data.userId,
            date: new Date(),
            status: 'APPROVED',
          },
        });
      }

      return {
        movement,
        newQuantity,
        unit: item.unit,
        cost: updatedCost,
        expense: expense
          ? {
              id: expense.id,
              amount: expense.amount,
              category: expense.category,
            }
          : null,
      };
    });

    return result;
  }

  async getLowStock(restaurantId?: string) {
    const items = await prisma.inventory.findMany({
      where: restaurantId ? { restaurantId } : {},
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Filter items where quantity <= minQuantity
    return items.filter((item) => item.quantity <= item.minQuantity);
  }

  async getExpiring(restaurantId?: string, days: number = 7) {
    const today = new Date();
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + days);

    const where: any = {
      expiryDate: {
        gte: today,
        lte: futureDate,
      },
    };

    if (restaurantId) {
      where.restaurantId = restaurantId;
    }

    const items = await prisma.inventory.findMany({
      where,
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { expiryDate: 'asc' },
    });

    return items;
  }

  async getMovements(inventoryId: string, params: { page?: number; limit?: number } = {}) {
    const { page, limit, skip } = parsePagination(params.page, params.limit, 50);

    const item = await prisma.inventory.findUnique({
      where: { id: inventoryId },
    });

    if (!item) {
      throw new ApiError(404, 'Inventory item not found');
    }

    const [total, movements] = await Promise.all([
      prisma.inventoryMovement.count({
        where: { inventoryId },
      }),
      prisma.inventoryMovement.findMany({
        where: { inventoryId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      data: movements,
      pagination: buildPaginationMeta(total, page, limit),
    };
  }

  async getCategories(restaurantId?: string) {
    const where = restaurantId ? { restaurantId } : {};

    const items = await prisma.inventory.findMany({
      where,
      select: {
        category: true,
      },
      distinct: ['category'],
    });

    const categories = items
      .map((item) => item.category)
      .filter((cat) => cat !== null && cat !== undefined);

    return Array.from(new Set(categories)).sort();
  }

  // Auto-deduct inventory based on order items (delegated)
  async deductInventoryForOrder(orderId: string) {
    return deductOrderStock(orderId, this.addMovement.bind(this));
  }

  async tryAutoDeductForOrder(orderId: string) {
    return autoDeductOrderStock(orderId);
  }

  async restoreInventoryForOrder(orderId: string) {
    return restoreOrderStock(orderId);
  }
}
