import { POStatus } from '@prisma/client';
import { ApiError } from '../utils/ApiError';
import prisma from '../config/database';
import { parsePagination, buildPaginationMeta } from '../utils/pagination';
import { buildDateRangeFilter } from '../utils/dateRange';
import { round2 } from '../utils/units';

interface CreatePurchaseOrderData {
  supplierId: string;
  items: PurchaseOrderItemInput[];
  notes?: string;
  expectedDate?: Date;
}

interface PurchaseOrderItemInput {
  inventoryId: string;
  quantity: number;
  price: number;
}

interface UpdatePurchaseOrderData {
  notes?: string;
  expectedDate?: Date;
}

interface QueryParams {
  page?: number;
  limit?: number;
  supplierId?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
}

export class PurchaseOrderService {
  async getAll(params: QueryParams = {}) {
    const { page: rawPage, limit: rawLimit, supplierId, status, startDate, endDate } = params;
    const { page, limit, skip } = parsePagination(rawPage, rawLimit, 20);

    const where: any = {};

    if (supplierId) {
      where.supplierId = supplierId;
    }

    if (status) {
      where.status = status;
    }

    const createdAtFilter = buildDateRangeFilter(startDate, endDate);
    if (createdAtFilter) {
      where.createdAt = createdAtFilter;
    }

    const [total, orders] = await Promise.all([
      prisma.purchaseOrder.count({ where }),
      prisma.purchaseOrder.findMany({
        where,
        skip,
        take: limit,
        include: {
          supplier: {
            select: {
              id: true,
              name: true,
              phone: true,
              email: true,
            },
          },
          items: {
            include: {
              inventory: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                  unit: true,
                },
              },
            },
            orderBy: { createdAt: 'asc' },
          },
          _count: {
            select: {
              items: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      data: orders,
      pagination: buildPaginationMeta(total, page, limit),
    };
  }

  async getById(id: string) {
    const order = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            address: true,
            contactPerson: true,
          },
        },
        items: {
          include: {
            inventory: {
              select: {
                id: true,
                name: true,
                sku: true,
                unit: true,
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!order) {
      throw new ApiError(404, 'Purchase order not found');
    }

    return order;
  }

  async create(data: CreatePurchaseOrderData) {
    // Validate supplier
    const supplier = await prisma.supplier.findUnique({
      where: { id: data.supplierId },
    });

    if (!supplier) {
      throw new ApiError(404, 'Supplier not found');
    }

    // Validate inventory items
    const inventoryIds = data.items.map((item) => item.inventoryId);
    const inventoryItems = await prisma.inventory.findMany({
      where: { id: { in: inventoryIds } },
    });

    if (inventoryItems.length !== inventoryIds.length) {
      throw new ApiError(400, 'One or more inventory items not found');
    }

    // Calculate totals
    let subtotal = 0;
    const orderItems: any[] = [];

    for (const item of data.items) {
      const inventory = inventoryItems.find((inv) => inv.id === item.inventoryId);
      if (!inventory) continue;

      const itemSubtotal = item.price * item.quantity;
      subtotal += itemSubtotal;

      orderItems.push({
        inventoryId: item.inventoryId,
        quantity: item.quantity,
        price: item.price,
        subtotal: itemSubtotal,
        receivedQty: 0,
      });
    }

    const tax = 0; // You can add tax calculation here
    const total = subtotal + tax;

    // Generate order number
    const orderNumber = await this.generateOrderNumber();

    // Create purchase order
    const order = await prisma.purchaseOrder.create({
      data: {
        orderNumber,
        supplierId: data.supplierId,
        status: 'DRAFT',
        subtotal,
        tax,
        total,
        notes: data.notes,
        expectedDate: data.expectedDate ? new Date(data.expectedDate) : undefined,
        items: {
          create: orderItems,
        },
      },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
          },
        },
        items: {
          include: {
            inventory: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    return order;
  }

  async update(id: string, data: UpdatePurchaseOrderData) {
    const existing = await prisma.purchaseOrder.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new ApiError(404, 'Purchase order not found');
    }

    // Can't edit received/cancelled orders
    if (['RECEIVED', 'CANCELLED'].includes(existing.status)) {
      throw new ApiError(400, `Cannot edit ${existing.status.toLowerCase()} purchase orders`);
    }

    const updateData: any = { ...data };
    if (data.expectedDate) {
      updateData.expectedDate = new Date(data.expectedDate);
    }

    const order = await prisma.purchaseOrder.update({
      where: { id },
      data: updateData,
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
          },
        },
        items: {
          include: {
            inventory: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    return order;
  }

  async updateStatus(id: string, status: string) {
    const order = await prisma.purchaseOrder.findUnique({
      where: { id },
    });

    if (!order) {
      throw new ApiError(404, 'Purchase order not found');
    }

    const validStatuses = ['DRAFT', 'SUBMITTED', 'APPROVED', 'CANCELLED'];
    if (status === 'RECEIVED') {
      throw new ApiError(
        400,
        'Use receive goods endpoint to mark a purchase order as RECEIVED so stock, cost, and expenses update accurately'
      );
    }
    if (!validStatuses.includes(status)) {
      throw new ApiError(400, `Invalid status. Must be one of: ${validStatuses.join(', ')}`);
    }

    if (['RECEIVED', 'CANCELLED'].includes(order.status)) {
      throw new ApiError(400, `Cannot change status of a ${order.status.toLowerCase()} purchase order`);
    }

    const updated = await prisma.purchaseOrder.update({
      where: { id },
      data: { status: status as POStatus },
    });

    return updated;
  }

  async receiveGoods(
    id: string,
    receivedItems: { itemId: string; receivedQty: number; expiryDate?: string }[],
    userId?: string
  ) {
    const order = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
          },
        },
        items: {
          include: {
            inventory: true,
          },
        },
      },
    });

    if (!order) {
      throw new ApiError(404, 'Purchase order not found');
    }

    if (order.status === 'RECEIVED') {
      throw new ApiError(400, 'Purchase order has already been received');
    }

    if (order.status === 'CANCELLED') {
      throw new ApiError(400, 'Cannot receive cancelled purchase order');
    }

    if (order.status !== 'APPROVED') {
      throw new ApiError(400, 'Only approved purchase orders can be received. Please approve this PO first.');
    }

    if (!Array.isArray(receivedItems) || receivedItems.length === 0) {
      throw new ApiError(400, 'At least one received item is required');
    }

    // Resolve user ID for auto-logged expense before starting transaction
    let expenseUserId = userId;
    if (!expenseUserId) {
      const adminOrManager = await prisma.user.findFirst({
        where: {
          role: {
            name: { in: ['Manager', 'Admin', 'Owner', 'Super Admin'] },
          },
        },
        select: { id: true },
      });
      expenseUserId = adminOrManager?.id;
    }

    // Execute all stock, movement, weighted-average cost, PO status, and expense writes atomically
    const updated = await prisma.$transaction(async (tx) => {
      let actualReceivedTotal = 0;

      for (const receivedItem of receivedItems) {
        const receivedQty = Number(receivedItem.receivedQty);
        if (!Number.isFinite(receivedQty) || receivedQty < 0) {
          throw new ApiError(400, 'Received quantity must be a valid non-negative number');
        }

        const orderItem = order.items.find((item) => item.id === receivedItem.itemId);
        if (!orderItem) {
          throw new ApiError(404, `Purchase order item ${receivedItem.itemId} not found`);
        }

        await tx.purchaseOrderItem.update({
          where: { id: receivedItem.itemId },
          data: { receivedQty },
        });

        if (receivedQty === 0) continue;

        actualReceivedTotal += receivedQty * orderItem.price;

        // Set inventory unit cost to the exact latest PO unit price entered
        const updateData: {
          quantity: { increment: number };
          cost?: number;
          expiryDate?: Date;
        } = {
          quantity: { increment: receivedQty },
        };
        if (orderItem.price > 0) {
          updateData.cost = round2(orderItem.price);
        }
        if (receivedItem.expiryDate) {
          const parsedExpiry = new Date(receivedItem.expiryDate);
          if (!Number.isNaN(parsedExpiry.getTime())) {
            updateData.expiryDate = parsedExpiry;
          }
        }

        await tx.inventory.update({
          where: { id: orderItem.inventoryId },
          data: updateData,
        });

        await tx.inventoryMovement.create({
          data: {
            inventoryId: orderItem.inventoryId,
            type: 'IN',
            quantity: receivedQty,
            reference: `PO ${order.orderNumber}`,
            notes: `Received from ${order.supplier?.name || 'supplier'} @ ${orderItem.price}`,
          },
        });
      }

      const poUpdated = await tx.purchaseOrder.update({
        where: { id },
        data: {
          status: 'RECEIVED',
          receivedDate: new Date(),
        },
        include: {
          supplier: { select: { id: true, name: true } },
          items: { include: { inventory: { select: { id: true, name: true } } } },
        },
      });

      // Record expense using actual received value (not ordered total if short-shipped)
      if (expenseUserId && actualReceivedTotal > 0) {
        await tx.expense.create({
          data: {
            category: 'Ingredients',
            amount: round2(actualReceivedTotal),
            description: `Auto-recorded: PO #${order.orderNumber} received from ${order.supplier?.name || 'Supplier'}`,
            reference: order.orderNumber,
            date: new Date(),
            status: 'APPROVED',
            userId: expenseUserId,
          },
        });
      }

      return poUpdated;
    });

    return updated;
  }

  async cancel(id: string, reason?: string) {
    const order = await prisma.purchaseOrder.findUnique({
      where: { id },
    });

    if (!order) {
      throw new ApiError(404, 'Purchase order not found');
    }

    if (order.status === 'RECEIVED') {
      throw new ApiError(400, 'Cannot cancel received purchase orders');
    }

    if (order.status === 'CANCELLED') {
      throw new ApiError(400, 'Purchase order is already cancelled');
    }

    const cancelled = await prisma.purchaseOrder.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        notes: reason ? `${order.notes || ''}\nCancellation reason: ${reason}` : order.notes,
      },
    });

    return cancelled;
  }

  private async generateOrderNumber(): Promise<string> {
    const date = new Date();
    const dateStr = date.toISOString().split('T')[0].replace(/-/g, '');

    // Count orders today
    const startOfDay = new Date(date.setHours(0, 0, 0, 0));
    const count = await prisma.purchaseOrder.count({
      where: {
        createdAt: { gte: startOfDay },
      },
    });

    const sequence = (count + 1).toString().padStart(4, '0');
    return `PO-${dateStr}-${sequence}`;
  }
}
