import crypto from 'crypto';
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
import { generateTablePin } from '../utils/tablePin';
import { InventoryService } from './inventory.service';

const inventoryService = new InventoryService();

export class OrderService {
  async getAll(params: OrderQueryParams = {}) {
    const {
      page = 1,
      limit = 20,
      search,
      branchId,
      status,
      paymentStatus,
      type,
      customerId,
      waiterId,
      startDate,
      endDate,
    } = params;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (search) {
      where.orderNumber = { contains: search, mode: 'insensitive' };
    }

    if (branchId) {
      where.branchId = branchId;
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

    if (customerId) {
      where.customerId = customerId;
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

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        where.createdAt.gte = new Date(startDate);
      }
      if (endDate) {
        where.createdAt.lte = new Date(endDate);
      }
    }

    const total = await prisma.order.count({ where });

    const orders = await prisma.order.findMany({
      where,
      skip,
      take: limit,
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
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
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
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
    });

    return {
      data: orders,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getById(id: string) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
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
          },
        },
        table: {
          select: {
            id: true,
            number: true,
            capacity: true,
          },
        },
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            address: true,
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

    return order;
  }

  private calculateCharges(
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

  private async resolveVerifiedOrderItems(items: OrderItemInput[]) {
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

      // Resolve authoritative base price from variant (if selected) or menu item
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

      // Resolve authoritative add-on prices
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

  async create(data: CreateOrderData, userId: string) {
    // Validate branch
    const branch = await prisma.branch.findUnique({
      where: { id: data.branchId },
      include: {
        restaurant: {
          select: {
            taxRate: true,
            vatRate: true,
            serviceCharge: true,
          },
        },
      },
    });

    if (!branch) {
      throw new ApiError(404, 'Branch not found');
    }

    // Validate table if provided
    if (data.tableId) {
      const table = await prisma.table.findUnique({
        where: { id: data.tableId },
      });

      if (!table) {
        throw new ApiError(404, 'Table not found');
      }

      if (table.branchId !== data.branchId) {
        throw new ApiError(400, 'Table does not belong to this branch');
      }
    }

    // Validate customer if provided
    if (data.customerId) {
      const customer = await prisma.customer.findUnique({
        where: { id: data.customerId },
      });

      if (!customer) {
        throw new ApiError(404, 'Customer not found');
      }
    }

    const { subtotal, orderItems } = await this.resolveVerifiedOrderItems(data.items);
    const discount = data.discount && data.discount > 0 ? data.discount : 0;
    const deliveryFee = data.type === 'DELIVERY' && data.deliveryFee && data.deliveryFee > 0 ? data.deliveryFee : 0;
    const { tax, vat, serviceCharge, total } = this.calculateCharges(
      subtotal,
      branch.restaurant,
      data.type,
      deliveryFee,
      discount
    );

    const orderNumber = await this.generateOrderNumber(data.branchId);
    const isPaidOnCreate =
      data.type !== 'DINE_IN' &&
      data.paymentStatus === 'PAID' &&
      Boolean(data.paymentMethod);

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          orderNumber,
          type: data.type,
          status: 'PENDING',
          branchId: data.branchId,
          tableId: data.tableId,
          customerId: data.customerId,
          customerName: data.customerName,
          customerPhone: data.customerPhone,
          deliveryAddress: data.deliveryAddress,
          pickupTime: data.pickupTime,
          deliveryFee,
          createdById: userId,
          subtotal,
          tax,
          vat,
          serviceCharge,
          discount,
          total,
          notes: data.notes,
          specialInstructions: data.specialInstructions,
          paymentStatus: isPaidOnCreate ? 'PAID' : 'UNPAID',
          paymentMethod: data.paymentMethod || null,
          items: {
            create: orderItems,
          },
          ...(isPaidOnCreate
            ? {
                payments: {
                  create: {
                    amount: total,
                    method: data.paymentMethod as any,
                    status: 'completed',
                    notes: 'Collected immediately at POS checkout',
                  },
                },
              }
            : {}),
        },
        include: {
          items: {
            include: {
              menuItem: {
                select: {
                  id: true,
                  name: true,
                  image: true,
                },
              },
            },
          },
          branch: {
            select: {
              id: true,
              name: true,
            },
          },
          table: {
            select: {
              id: true,
              number: true,
            },
          },
          payments: true,
        },
      });

      if (data.tableId) {
        await tx.table.update({
          where: { id: data.tableId },
          data: { status: 'OCCUPIED' },
        });
      }

      if (data.callId) {
        await tx.waiterCall.updateMany({
          where: { id: data.callId },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
            notes: 'Order confirmed and sent to kitchen',
          },
        });
      }

      return created;
    });

    const restaurantId = branch?.restaurantId || '';
    websocketService.emitOrderCreated(order, data.branchId, restaurantId);

    // Non-blocking recipe inventory deduction (idempotent)
    inventoryService.tryAutoDeductForOrder(order.id).catch((err) => {
      console.error(`[OrderService] Auto inventory deduction failed for ${order.orderNumber}:`, err);
    });

    return order;
  }

  async createOnlinePrepaidOrder(data: CreateOnlinePrepaidOrderData) {
    if (!data.customerName?.trim() || !data.customerPhone?.trim()) {
      throw new ApiError(400, 'Customer name and phone number are required');
    }

    if (data.type === 'DELIVERY' && !data.deliveryAddress?.trim()) {
      throw new ApiError(400, 'Delivery address is required for delivery orders');
    }

    if (!data.proofImageUrl && !data.transactionRef?.trim()) {
      throw new ApiError(
        400,
        'Please provide either a payment screenshot or transaction reference number'
      );
    }

    const branch = data.branchId
      ? await prisma.branch.findUnique({
          where: { id: data.branchId },
          include: { restaurant: true },
        })
      : await prisma.branch.findFirst({
          where: { isActive: true },
          orderBy: { createdAt: 'asc' },
          include: { restaurant: true },
        });

    if (!branch || !branch.isActive) {
      throw new ApiError(400, 'Restaurant branch is currently not accepting online orders');
    }

    const { subtotal, orderItems, maxPrepTime } = await this.resolveVerifiedOrderItems(
      data.items
    );
    const deliveryFee = data.type === 'DELIVERY' ? 100 : 0;
    const { tax, vat, serviceCharge, total } = this.calculateCharges(
      subtotal,
      branch.restaurant,
      data.type,
      deliveryFee,
      0
    );

    const orderNumber = await this.generateOrderNumber(branch.id);
    const trackingToken = crypto.randomBytes(4).toString('hex').toUpperCase();

    let validLat: number | null = null;
    let validLng: number | null = null;
    let resolvedMapUrl: string | null = null;
    if (data.type === 'DELIVERY') {
      const parsedLat =
        data.deliveryLatitude !== undefined && data.deliveryLatitude !== null
          ? Number(data.deliveryLatitude)
          : NaN;
      const parsedLng =
        data.deliveryLongitude !== undefined && data.deliveryLongitude !== null
          ? Number(data.deliveryLongitude)
          : NaN;
      if (
        Number.isFinite(parsedLat) &&
        Number.isFinite(parsedLng) &&
        Math.abs(parsedLat) <= 90 &&
        Math.abs(parsedLng) <= 180
      ) {
        validLat = Number(parsedLat.toFixed(6));
        validLng = Number(parsedLng.toFixed(6));
        resolvedMapUrl = `https://www.google.com/maps/dir/?api=1&destination=${validLat},${validLng}`;
      } else if (
        data.deliveryMapUrl &&
        /^https?:\/\//i.test(data.deliveryMapUrl.trim())
      ) {
        resolvedMapUrl = data.deliveryMapUrl.trim();
      }
    }

    const order = await prisma.$transaction(async (tx) => {
      // Find or create customer profile by phone
      const cleanPhone = data.customerPhone.trim();
      let customer = await tx.customer.findUnique({
        where: { phone: cleanPhone },
      });

      if (!customer) {
        const parts = data.customerName.trim().split(/\s+/);
        customer = await tx.customer.create({
          data: {
            firstName: parts[0] || 'Online',
            lastName: parts.slice(1).join(' ') || 'Guest',
            phone: cleanPhone,
            address: data.deliveryAddress?.trim() || null,
            restaurantId: branch.restaurantId,
          },
        });
      }

      return await tx.order.create({
        data: {
          orderNumber,
          trackingToken,
          type: data.type,
          status: 'AWAITING_VERIFICATION',
          branchId: branch.id,
          customerId: customer.id,
          customerName: data.customerName.trim(),
          customerPhone: cleanPhone,
          deliveryAddress: data.deliveryAddress?.trim() || null,
          deliveryLatitude: validLat,
          deliveryLongitude: validLng,
          deliveryMapUrl: resolvedMapUrl,
          pickupTime: data.pickupTime?.trim() || `~${maxPrepTime + 10} mins`,
          deliveryFee,
          subtotal,
          tax,
          vat,
          serviceCharge,
          discount: 0,
          total,
          notes: data.notes,
          paymentStatus: 'UNPAID',
          paymentMethod: data.paymentMethod,
          items: {
            create: orderItems,
          },
          payments: {
            create: {
              amount: total,
              method: data.paymentMethod,
              proofImageUrl: data.proofImageUrl,
              transactionRef: data.transactionRef?.trim(),
              status: 'pending_verification',
              notes: `Online pre-paid ${data.type} order (${data.customerName.trim()})`,
            },
          },
        },
        include: {
          items: {
            include: {
              menuItem: {
                select: {
                  id: true,
                  name: true,
                  image: true,
                },
              },
            },
          },
          payments: true,
          branch: {
            select: {
              id: true,
              name: true,
              restaurantId: true,
            },
          },
        },
      });
    });

    // Notify Cashiers/Managers (Kitchen does NOT receive until payment is verified)
    websocketService.emitOrderStatusUpdated(
      order,
      branch.id,
      branch.restaurantId
    );

    return {
      ...order,
      estimatedPrepMinutes: maxPrepTime + 10,
    };
  }

  async verifyOnlinePayment(
    orderId: string,
    approved: boolean,
    verifierId: string,
    reason?: string
  ) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        payments: true,
        branch: true,
        items: {
          include: {
            menuItem: {
              select: { id: true, name: true, image: true },
            },
          },
        },
      },
    });

    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    if (order.status !== 'AWAITING_VERIFICATION') {
      throw new ApiError(
        400,
        `Order is already ${order.status.toLowerCase()} and does not require verification`
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (approved) {
        await tx.payment.updateMany({
          where: {
            orderId,
            status: 'pending_verification',
          },
          data: {
            status: 'completed',
            verifiedAt: new Date(),
            verifiedById: verifierId,
          },
        });

        return await tx.order.update({
          where: { id: orderId },
          data: {
            status: 'PENDING',
            paymentStatus: 'PAID',
          },
          include: {
            items: {
              include: {
                menuItem: {
                  select: { id: true, name: true, image: true },
                },
              },
            },
            branch: {
              select: { id: true, name: true, restaurantId: true },
            },
            payments: true,
          },
        });
      } else {
        await tx.payment.updateMany({
          where: {
            orderId,
            status: 'pending_verification',
          },
          data: {
            status: 'rejected',
            verifiedAt: new Date(),
            verifiedById: verifierId,
            notes: reason ? `Rejected: ${reason}` : 'Payment proof rejected',
          },
        });

        return await tx.order.update({
          where: { id: orderId },
          data: {
            status: 'CANCELLED',
            paymentStatus: 'UNPAID',
            notes: reason
              ? `${order.notes || ''}\nPayment rejected: ${reason}`.trim()
              : `${order.notes || ''}\nPayment rejected by cashier`.trim(),
          },
          include: {
            items: {
              include: {
                menuItem: {
                  select: { id: true, name: true, image: true },
                },
              },
            },
            branch: {
              select: { id: true, name: true, restaurantId: true },
            },
            payments: true,
          },
        });
      }
    });

    if (approved) {
      // Deduct recipe inventory once online pre-paid order is verified
      inventoryService.tryAutoDeductForOrder(updated.id).catch((err) => {
        console.error(`[OrderService] Auto inventory deduction failed for verified ${updated.orderNumber}:`, err);
      });

      // Now fire the verified paid order directly to Kitchen Display!
      websocketService.emitOrderCreated(
        updated,
        order.branchId,
        order.branch?.restaurantId || ''
      );
    }
    websocketService.emitOrderStatusUpdated(
      updated,
      order.branchId,
      order.branch?.restaurantId || ''
    );

    return updated;
  }

  async getPublicTracking(tokenOrOrderNumber: string) {
    if (!tokenOrOrderNumber?.trim()) {
      throw new ApiError(400, 'Tracking code is required');
    }

    const code = tokenOrOrderNumber.trim();
    const order = await prisma.order.findFirst({
      where: {
        OR: [
          { trackingToken: code.toUpperCase() },
          { orderNumber: code },
        ],
      },
      include: {
        items: {
          select: {
            id: true,
            quantity: true,
            price: true,
            subtotal: true,
            variantName: true,
            addons: true,
            notes: true,
            menuItem: {
              select: {
                name: true,
                image: true,
                preparationTime: true,
              },
            },
          },
        },
        branch: {
          select: {
            name: true,
            address: true,
            phone: true,
          },
        },
        payments: {
          select: {
            method: true,
            status: true,
            transactionRef: true,
            verifiedAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!order) {
      throw new ApiError(404, 'Order not found for this tracking code');
    }

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      trackingToken: order.trackingToken,
      type: order.type,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      customerName: order.customerName,
      pickupTime: order.pickupTime,
      deliveryAddress: order.deliveryAddress,
      deliveryLatitude: order.deliveryLatitude,
      deliveryLongitude: order.deliveryLongitude,
      deliveryMapUrl: order.deliveryMapUrl,
      deliveryDriverName: order.deliveryDriverName,
      handedOverAt: order.handedOverAt,
      customerConfirmedAt: order.customerConfirmedAt,
      deliveryIssue: order.deliveryIssue,
      deliveryIssueAt: order.deliveryIssueAt,
      deliveryIssueResolved: order.deliveryIssueResolved,
      completedAt: order.completedAt,
      subtotal: order.subtotal,
      tax: order.tax,
      vat: order.vat,
      deliveryFee: order.deliveryFee,
      total: order.total,
      notes: order.notes,
      branch: order.branch,
      items: order.items,
      latestPayment: order.payments[0] || null,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }

  async confirmPublicDelivery(tokenOrOrderNumber: string) {
    if (!tokenOrOrderNumber?.trim()) {
      throw new ApiError(400, 'Tracking code is required');
    }

    const code = tokenOrOrderNumber.trim();
    const existing = await prisma.order.findFirst({
      where: {
        OR: [
          { trackingToken: code.toUpperCase() },
          { orderNumber: code },
        ],
      },
      include: {
        branch: { select: { id: true, restaurantId: true } },
      },
    });

    if (!existing) {
      throw new ApiError(404, 'Order not found for this tracking code');
    }

    if (existing.status === 'CANCELLED') {
      throw new ApiError(400, 'Cancelled orders cannot be confirmed');
    }

    if (!['READY', 'HANDED_OVER', 'SERVED', 'COMPLETED'].includes(existing.status)) {
      throw new ApiError(
        400,
        'Order has not left the kitchen yet'
      );
    }

    const updated = await prisma.order.update({
      where: { id: existing.id },
      data: {
        status: 'COMPLETED',
        completedAt: existing.completedAt || new Date(),
        customerConfirmedAt: existing.customerConfirmedAt || new Date(),
        deliveryIssueResolved: existing.deliveryIssue ? true : existing.deliveryIssueResolved,
      },
    });

    websocketService.cancelOrderNotifications(existing.id);
    websocketService.emitOrderStatusUpdated(
      updated,
      existing.branchId,
      existing.branch?.restaurantId || ''
    );
    websocketService.emitDeliveryConfirmed(
      updated,
      existing.branchId,
      existing.branch?.restaurantId || ''
    );

    return this.getPublicTracking(code);
  }

  async reportPublicDeliveryIssue(tokenOrOrderNumber: string, reason: string) {
    if (!tokenOrOrderNumber?.trim() || !reason?.trim()) {
      throw new ApiError(400, 'Tracking code and issue description are required');
    }

    const code = tokenOrOrderNumber.trim();
    const existing = await prisma.order.findFirst({
      where: {
        OR: [
          { trackingToken: code.toUpperCase() },
          { orderNumber: code },
        ],
      },
      include: {
        branch: { select: { id: true, restaurantId: true } },
      },
    });

    if (!existing) {
      throw new ApiError(404, 'Order not found for this tracking code');
    }

    if (existing.status === 'CANCELLED') {
      throw new ApiError(400, 'Order is already cancelled');
    }

    const cleanReason = reason.trim();
    const updated = await prisma.order.update({
      where: { id: existing.id },
      data: {
        deliveryIssue: cleanReason,
        deliveryIssueAt: new Date(),
        deliveryIssueResolved: false,
      },
    });

    websocketService.emitDeliveryIssue(
      updated,
      cleanReason,
      existing.branchId,
      existing.branch?.restaurantId || ''
    );
    websocketService.emitOrderStatusUpdated(
      updated,
      existing.branchId,
      existing.branch?.restaurantId || ''
    );

    return this.getPublicTracking(code);
  }

  async resolveDeliveryIssue(orderId: string, resolutionNote?: string, user?: any) {
    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      include: { branch: { select: { id: true, restaurantId: true } } },
    });

    if (!existing) {
      throw new ApiError(404, 'Order not found');
    }

    const actor = user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : 'Staff';
    const noteLine = resolutionNote?.trim()
      ? `Delivery issue resolved by ${actor}: ${resolutionNote.trim()}`
      : `Delivery issue resolved by ${actor}`;

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: {
        deliveryIssueResolved: true,
        notes: `${existing.notes ? existing.notes + '\n' : ''}${noteLine}`,
      },
    });

    websocketService.emitOrderStatusUpdated(
      updated,
      existing.branchId,
      existing.branch?.restaurantId || ''
    );

    return updated;
  }

  async update(id: string, data: UpdateOrderData) {
    const existing = await prisma.order.findUnique({
      where: { id },
      include: { branch: { include: { restaurant: true } } },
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

  async updateStatus(id: string, status: string, deliveryDriverName?: string) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        table: true,
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            branchId: true,
            branch: {
              select: {
                restaurantId: true,
              },
            },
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

    if (deliveryDriverName && deliveryDriverName.trim()) {
      updateData.deliveryDriverName = deliveryDriverName.trim();
    }

    if (status === 'COMPLETED') {
      updateData.completedAt = new Date();
      
      // Free up table & close session if it's a table order and no other active orders remain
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
          await prisma.table.update({
            where: { id: order.tableId },
            data: { status: 'AVAILABLE', tablePin: generateTablePin() },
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
      const branchId = order.branchId || order.createdBy?.branchId || '';
      const restaurantId = order.createdBy?.branch?.restaurantId || '';

      websocketService.emitOrderReady(
        {
          ...updated,
          itemsCount,
          itemNames,
        },
        waiterId,
        branchId,
        restaurantId
      );
    }

    // Cancel kitchen reminder notifications once handed off or settled
    if (status === 'HANDED_OVER' || status === 'SERVED' || status === 'COMPLETED') {
      // Restore deducted stock if cancelled before kitchen prep
    if (['AWAITING_VERIFICATION', 'PENDING', 'CONFIRMED'].includes(order.status)) {
      inventoryService.restoreInventoryForOrder(id).catch((err) => {
        console.error(`[OrderService] Failed to restore stock on cancel for ${order.orderNumber}:`, err);
      });
    }

    websocketService.cancelOrderNotifications(id);
    }

    const branchId = order.branchId || order.createdBy?.branchId || '';
    const restaurantId = order.createdBy?.branch?.restaurantId || '';
    websocketService.emitOrderStatusUpdated(updated, branchId, restaurantId);

    return updated;
  }

  async notifyWaiter(id: string) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        table: true,
        createdBy: {
          include: {
            branch: true,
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
    const branchId = order.branchId || order.createdBy?.branchId || '';
    const restaurantId = order.createdBy?.branch?.restaurantId || '';

    websocketService.emitOrderReady(
      {
        ...order,
        itemsCount,
        itemNames,
      },
      waiterId,
      branchId,
      restaurantId
    );

    return { message: 'Waiter re-notified successfully' };
  }

  async addItems(orderId: string, items: OrderItemInput[], callId?: string) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { branch: { include: { restaurant: true } } },
    });

    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    if (['COMPLETED', 'CANCELLED', 'REFUNDED'].includes(order.status)) {
      throw new ApiError(400, `Cannot add items to ${order.status.toLowerCase()} orders`);
    }

    const { subtotal: additionalSubtotal, orderItems } = await this.resolveVerifiedOrderItems(items);
    const newSubtotal = order.subtotal + additionalSubtotal;
    const { tax, vat, serviceCharge, total } = this.calculateCharges(
      newSubtotal,
      order.branch.restaurant,
      order.type,
      order.deliveryFee || 0,
      order.discount
    );

    // If the order had already passed kitchen prep, return it to PREPARING so the new items appear on KDS
    const nextStatus = ['READY', 'HANDED_OVER', 'SERVED'].includes(order.status)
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

    websocketService.emitOrderStatusUpdated(
      updated,
      order.branchId,
      order.branch?.restaurantId || ''
    );
    websocketService.emitOrderCreated(
      updated,
      order.branchId,
      order.branch?.restaurantId || ''
    );

    return updated;
  }

  async removeItem(orderId: string, itemId: string) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { branch: { include: { restaurant: true } }, items: true },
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
    const { tax, vat, serviceCharge, total } = this.calculateCharges(
      newSubtotal,
      order.branch.restaurant,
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

    websocketService.emitOrderStatusUpdated(
      updated,
      order.branchId,
      order.branch?.restaurantId || ''
    );

    return updated;
  }

  async cancel(id: string, reason?: string, user?: any) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        branch: true,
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
    websocketService.emitOrderStatusUpdated(
      cancelled,
      order.branchId,
      order.branch?.restaurantId || ''
    );

    return cancelled;
  }

  async getDailyStats(branchId?: string, date?: string) {
    const targetDate = date ? new Date(date) : new Date();
    const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
    const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

    const where: any = {
      createdAt: {
        gte: startOfDay,
        lte: endOfDay,
      },
      status: { not: 'CANCELLED' },
    };

    if (branchId) {
      where.branchId = branchId;
    }

    const [totalOrders, totalRevenue, paymentStats] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.aggregate({
        where,
        _sum: { total: true },
      }),
      prisma.payment.groupBy({
        by: ['method'],
        where: {
          createdAt: {
            gte: startOfDay,
            lte: endOfDay,
          },
        },
        _sum: { amount: true },
        _count: true,
      }),
    ]);

    return {
      date: targetDate.toISOString().split('T')[0],
      totalOrders,
      totalRevenue: totalRevenue._sum.total || 0,
      paymentMethods: paymentStats.map((stat) => ({
        method: stat.method,
        count: stat._count,
        total: stat._sum.amount || 0,
      })),
    };
  }

  async getWaiterStats(waiterId: string) {
    const now = new Date();

    // Today (00:00:00 to 23:59:59.999)
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    // This Week (Monday 00:00:00 to Sunday 23:59:59.999)
    const dayOfWeek = now.getDay();
    const distanceToMonday = (dayOfWeek + 6) % 7;
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - distanceToMonday, 0, 0, 0, 0);
    const endOfWeek = new Date(startOfWeek.getTime() + 7 * 24 * 60 * 60 * 1000 - 1);

    // This Month (1st day 00:00:00 to last day 23:59:59.999)
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const getPeriodStats = async (start: Date, end: Date) => {
      const orderWhere: any = {
        paymentStatus: 'PAID',
        OR: [
          { createdById: waiterId },
          { table: { assignedWaiterId: waiterId } },
        ],
        createdAt: {
          gte: start,
          lte: end,
        },
      };

      const tipWhere: any = {
        waiterId,
        createdAt: {
          gte: start,
          lte: end,
        },
      };

      const [orderAgg, tipAgg, paidTipsAgg, pendingTipsAgg] = await Promise.all([
        prisma.order.aggregate({
          where: orderWhere,
          _sum: { total: true },
          _count: true,
        }),
        prisma.tip.aggregate({
          where: tipWhere,
          _sum: { amount: true },
          _count: true,
        }),
        prisma.tip.aggregate({
          where: { ...tipWhere, status: 'PAID' },
          _sum: { amount: true },
          _count: true,
        }),
        prisma.tip.aggregate({
          where: { ...tipWhere, status: 'PENDING' },
          _sum: { amount: true },
          _count: true,
        }),
      ]);

      return {
        paidOrdersCount: orderAgg._count || 0,
        totalSales: orderAgg._sum.total || 0,
        totalTips: tipAgg._sum.amount || 0,
        tipsCount: tipAgg._count || 0,
        paidTips: paidTipsAgg._sum.amount || 0,
        pendingTips: pendingTipsAgg._sum.amount || 0,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      };
    };

    const [today, week, month] = await Promise.all([
      getPeriodStats(startOfToday, endOfToday),
      getPeriodStats(startOfWeek, endOfWeek),
      getPeriodStats(startOfMonth, endOfMonth),
    ]);

    return {
      today,
      week,
      month,
    };
  }

  private async generateOrderNumber(branchId: string): Promise<string> {
    const branch = await prisma.branch.findUnique({
      where: { id: branchId },
      select: { code: true },
    });

    const date = new Date();
    const dateStr = date.toISOString().split('T')[0].replace(/-/g, '');
    const branchCode = branch?.code || 'ORD';

    // Try to find the last order number for today
    const startOfDay = new Date(date.setHours(0, 0, 0, 0));
    const lastOrder = await prisma.order.findFirst({
      where: {
        branchId,
        createdAt: { gte: startOfDay },
        orderNumber: { startsWith: `${branchCode}-${dateStr}` },
      },
      orderBy: { createdAt: 'desc' },
      select: { orderNumber: true },
    });

    let sequence = 1;
    if (lastOrder) {
      // Extract sequence number from last order
      const parts = lastOrder.orderNumber.split('-');
      const lastSequence = parseInt(parts[parts.length - 1], 10);
      sequence = lastSequence + 1;
    }

    // Add random suffix to ensure uniqueness in case of race conditions
    const randomSuffix = Math.floor(Math.random() * 100).toString().padStart(2, '0');
    const sequenceStr = sequence.toString().padStart(4, '0');
    
    return `${branchCode}-${dateStr}-${sequenceStr}-${randomSuffix}`;
  }
}
