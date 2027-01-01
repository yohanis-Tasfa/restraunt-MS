import { ApiError } from '../utils/ApiError';
import prisma from '../config/database';
import { CreatePaymentData, RefundPaymentData, PaymentQueryParams } from '../types/payment.types';
import { websocketService } from './websocket.service';
import { parsePagination, buildPaginationMeta } from '../utils/pagination';
import { buildDateRangeFilter } from '../utils/dateRange';

export class PaymentService {
  async getAll(params: PaymentQueryParams = {}) {
    const { page: rawPage, limit: rawLimit, orderId, method, startDate, endDate } = params;
    const { page, limit, skip } = parsePagination(rawPage, rawLimit, 20);

    const where: any = {};

    if (orderId) {
      where.orderId = orderId;
    }

    if (method) {
      where.method = method;
    }

    const createdAtFilter = buildDateRangeFilter(startDate, endDate);
    if (createdAtFilter) {
      where.createdAt = createdAtFilter;
    }

    const [total, payments] = await Promise.all([
      prisma.payment.count({ where }),
      prisma.payment.findMany({
        where,
        skip,
        take: limit,
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              total: true,
              type: true,
              restaurant: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      data: payments,
      pagination: buildPaginationMeta(total, page, limit),
    };
  }

  async getById(id: string) {
    const payment = await prisma.payment.findUnique({
      where: { id },
      include: {
        order: {
          include: {
            restaurant: {
              select: {
                id: true,
                name: true,
              },
            },
            items: {
              include: {
                menuItem: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!payment) {
      throw new ApiError(404, 'Payment not found');
    }

    return payment;
  }

  private async resolveWaiterId(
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
      if (order?.restaurantId && explicitUser.restaurantId && explicitUser.restaurantId !== order.restaurantId) {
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

    // Do NOT silently fall back to Manager/Cashier/Admin
    return null;
  }

  /**
   * Synchronizes order, bill requests, active customer sessions, and table availability once an order is settled.
   */
  private async finalizeOrderSettlement(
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

    // Close active waiter calls for this table when settled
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

      // Only release table & close session if no other active unpaid orders exist for this table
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
        // Keep table status OCCUPIED after payment so staff manually mark it AVAILABLE once guests leave
      }
    }

    return updatedOrder;
  }

  async create(data: CreatePaymentData, recordedById?: string) {
    if (!Number.isFinite(data.amount) || data.amount <= 0) {
      throw new ApiError(400, 'Payment amount must be greater than 0');
    }

    const { payment, updatedOrder, tipRecord, orderRestaurantId } =
      await prisma.$transaction(async (tx) => {
        // Validate order inside transaction to prevent duplicate/raced payment & tip creation
        const order = await tx.order.findUnique({
          where: { id: data.orderId },
          include: {
            payments: true,
            table: true,
          },
        });

        if (!order) {
          throw new ApiError(404, 'Order not found');
        }

        if (order.status === 'CANCELLED') {
          throw new ApiError(400, 'Cannot process payment for cancelled order');
        }

        // Calculate total paid so far (ignore pending verification or rejected attempts)
        const totalPaid = order.payments
          .filter((p) => p.status === 'completed')
          .reduce((sum, p) => sum + p.amount, 0);
        const remaining = Math.round((order.total - totalPaid) * 100) / 100;

        if (order.paymentStatus === 'PAID' || remaining <= 0.01) {
          throw new ApiError(400, 'This order is already fully paid');
        }

        // Allow overpayment for tips - only validate it's not unreasonably high
        if (data.amount > order.total * 3) {
          throw new ApiError(
            400,
            `Payment amount (${data.amount} ETB) seems unreasonably high`
          );
        }

        const tipAmount =
          data.amount > remaining
            ? Math.round((data.amount - remaining) * 100) / 100
            : 0;

        let waiterId: string | null = null;
        if (tipAmount > 0) {
          waiterId = await this.resolveWaiterId(
            tx,
            recordedById,
            order,
            data.tipRecipientId
          );
          if (!waiterId) {
            throw new ApiError(
              400,
              'Please select which waiter or staff member should receive this tip'
            );
          }
        }

        // Amount applied to the order balance
        const paymentAmountTowardOrder =
          Math.round(Math.min(data.amount, remaining) * 100) / 100;

        // Create payment (store only order-applied amount so overpayment tips don't inflate revenue)
        const createdPayment = await tx.payment.create({
          data: {
            orderId: data.orderId,
            amount: paymentAmountTowardOrder,
            method: data.method,
            reference: data.reference,
            proofImageUrl: data.proofImageUrl,
            transactionRef: data.transactionRef,
            notes:
              tipAmount > 0
                ? `${data.notes || ''}\nTotal received: ${data.amount.toFixed(2)} ETB (includes ${tipAmount.toFixed(2)} ETB tip)`.trim()
                : data.notes,
            status: 'completed',
          },
          include: {
            order: {
              select: {
                id: true,
                orderNumber: true,
                total: true,
                table: true,
                createdById: true,
              },
            },
          },
        });

        const newTotalPaid = totalPaid + paymentAmountTowardOrder;
        const paymentStatus: 'UNPAID' | 'PAID' =
          newTotalPaid >= order.total - 0.01 ? 'PAID' : 'UNPAID';

        const settledOrder = await this.finalizeOrderSettlement(
          order,
          data.method,
          paymentStatus,
          tx
        );

        let createdTip: any = null;
        if (tipAmount > 0 && waiterId) {
          createdTip = await tx.tip.create({
            data: {
              orderId: data.orderId,
              paymentId: createdPayment.id,
              waiterId,
              amount: tipAmount,
              method: data.method,
              status: data.method === 'CASH' ? 'PAID' : 'PENDING',
              notes: `Tip from ${data.method} payment (${data.amount.toFixed(2)} ETB received for ${order.total.toFixed(2)} ETB bill)`,
            },
            include: {
              waiter: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  restaurantId: true,
                },
              },
            },
          });
        }

        return {
          payment: createdPayment,
          updatedOrder: settledOrder,
          tipRecord: createdTip,
          orderRestaurantId: order.restaurantId,
        };
      });

    if (updatedOrder) {
      websocketService.cancelOrderNotifications(data.orderId);
      websocketService.emitOrderStatusUpdated(updatedOrder, orderRestaurantId);
    }

    if (tipRecord) {
      websocketService.emitTipReceived(
        tipRecord,
        tipRecord.waiterId,
        tipRecord.waiter?.restaurantId || undefined
      );
    }

    return payment;
  }

  /**
   * Collect payment from customer - used by waiters and managers
   * Handles cash and transfer with photo upload
   * Returns change amount for cash payments
   */
  async collectPayment(
    data: CreatePaymentData & { amountReceived?: number },
    collectedById?: string
  ) {
    if (!Number.isFinite(data.amount) || data.amount <= 0) {
      throw new ApiError(400, 'Payment amount must be greater than 0');
    }

    // For CASH, calculate change
    let change = 0;
    if (data.method === 'CASH' && data.amountReceived) {
      if (data.amountReceived < data.amount) {
        throw new ApiError(400, 'Amount received is less than payment amount');
      }
      change = Math.round((data.amountReceived - data.amount) * 100) / 100;
    }

    // For TRANSFER, require proof image
    if (
      (data.method === 'BANK_TRANSFER' ||
        data.method === 'MOBILE' ||
        data.method === 'TELEBIRR' ||
        data.method === 'CBE_BIRR') &&
      !data.proofImageUrl
    ) {
      throw new ApiError(400, 'Transfer proof image is required for digital payments');
    }

    const {
      payment,
      tipAmount,
      tipRecord,
      remainingAfter,
      newTotalPaid,
      paymentStatus,
      updatedOrder,
      orderRestaurantId,
    } = await prisma.$transaction(async (tx) => {
      // Validate order inside transaction to prevent duplicate/raced payment & tip creation
      const order = await tx.order.findUnique({
        where: { id: data.orderId },
        include: {
          payments: true,
          table: true,
        },
      });

      if (!order) {
        throw new ApiError(404, 'Order not found');
      }

      if (order.status === 'CANCELLED') {
        throw new ApiError(400, 'Cannot process payment for cancelled order');
      }

      // Calculate total paid so far (ignore pending verification or rejected attempts)
      const totalPaid = order.payments
        .filter((p) => p.status === 'completed')
        .reduce((sum, p) => sum + p.amount, 0);
      const remaining = Math.round((order.total - totalPaid) * 100) / 100;

      if (order.paymentStatus === 'PAID' || remaining <= 0.01) {
        throw new ApiError(400, 'This order is already fully paid');
      }

      if (data.amount > order.total * 3) {
        throw new ApiError(
          400,
          `Payment amount (${data.amount} ETB) seems unreasonably high`
        );
      }

      const calculatedTip =
        data.amount > remaining
          ? Math.round((data.amount - remaining) * 100) / 100
          : 0;

      let waiterId: string | null = null;
      if (calculatedTip > 0) {
        waiterId = await this.resolveWaiterId(
          tx,
          collectedById,
          order,
          data.tipRecipientId
        );
        if (!waiterId) {
          throw new ApiError(
            400,
            'Please select which waiter or staff member should receive this tip'
          );
        }
      }

      // Actual payment amount toward order (excluding tip)
      const paymentAmountTowardOrder =
        Math.round(Math.min(data.amount, remaining) * 100) / 100;

      const createdPayment = await tx.payment.create({
        data: {
          orderId: data.orderId,
          amount: paymentAmountTowardOrder,
          method: data.method,
          reference: data.reference,
          proofImageUrl: data.proofImageUrl,
          transactionRef: data.transactionRef,
          notes:
            calculatedTip > 0
              ? `${data.notes || ''}\nTotal received: ${data.amount.toFixed(2)} ETB (includes ${calculatedTip.toFixed(2)} ETB tip)`.trim()
              : data.notes,
          status: 'completed',
        },
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              total: true,
              table: true,
              createdById: true,
            },
          },
        },
      });

      let createdTip: any = null;
      if (calculatedTip > 0 && waiterId) {
        createdTip = await tx.tip.create({
          data: {
            orderId: data.orderId,
            paymentId: createdPayment.id,
            waiterId,
            amount: calculatedTip,
            method: data.method,
            status: data.method === 'CASH' ? 'PAID' : 'PENDING',
            notes: `Tip from ${data.method} payment (${data.amount.toFixed(2)} ETB received for ${order.total.toFixed(2)} ETB bill)`,
          },
          include: {
            waiter: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                restaurantId: true,
              },
            },
          },
        });
      }

      const nextPaidTotal = totalPaid + paymentAmountTowardOrder;
      const nextStatus: 'UNPAID' | 'PAID' =
        nextPaidTotal >= order.total - 0.01 ? 'PAID' : 'UNPAID';

      const settledOrder = await this.finalizeOrderSettlement(
        order,
        data.method,
        nextStatus,
        tx
      );

      return {
        payment: createdPayment,
        tipAmount: calculatedTip,
        tipRecord: createdTip,
        remainingAfter: Math.max(0, Math.round((remaining - paymentAmountTowardOrder) * 100) / 100),
        newTotalPaid: nextPaidTotal,
        paymentStatus: nextStatus,
        updatedOrder: settledOrder,
        orderRestaurantId: order.restaurantId,
      };
    });

    if (updatedOrder) {
      websocketService.cancelOrderNotifications(data.orderId);
      websocketService.emitOrderStatusUpdated(updatedOrder, orderRestaurantId);
    }

    if (tipRecord) {
      websocketService.emitTipReceived(
        tipRecord,
        tipRecord.waiterId,
        tipRecord.waiter?.restaurantId || undefined
      );
    }

    return {
      payment,
      change,
      tip: tipAmount,
      tipId: tipRecord?.id,
      remaining: remainingAfter,
      totalPaid: newTotalPaid,
      isFullyPaid: paymentStatus === 'PAID',
    };
  }

  async refund(id: string, data: RefundPaymentData) {
    const payment = await prisma.payment.findUnique({
      where: { id },
      include: {
        order: true,
      },
    });

    if (!payment) {
      throw new ApiError(404, 'Payment not found');
    }

    if (payment.status === 'refunded') {
      throw new ApiError(400, 'Payment is already refunded');
    }

    const refundAmount = data.amount || payment.amount;

    if (refundAmount > payment.amount) {
      throw new ApiError(400, 'Refund amount cannot exceed original payment amount');
    }

    // Update payment status
    const updated = await prisma.payment.update({
      where: { id },
      data: {
        status: refundAmount === payment.amount ? 'refunded' : 'completed',
      },
    });

    // Update order status
    await prisma.order.update({
      where: { id: payment.orderId },
      data: {
        status: 'REFUNDED',
        paymentStatus: 'REFUNDED',
        notes: `${payment.order.notes || ''}\nRefund reason: ${data.reason}`,
      },
    });

    // Free up table if applicable
    if (payment.order.tableId) {
      await prisma.table.update({
        where: { id: payment.order.tableId },
        data: { status: 'AVAILABLE' },
      });
    }

    return {
      ...updated,
      refundAmount,
      refundReason: data.reason,
    };
  }

  async getSummary(restaurantId?: string, startDate?: string, endDate?: string) {
    const where: any = {};

    if (restaurantId) {
      where.order = { restaurantId };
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

    const [totalPayments, paymentsByMethod, recentPayments] = await Promise.all([
      prisma.payment.aggregate({
        where,
        _sum: { amount: true },
        _count: true,
      }),
      prisma.payment.groupBy({
        by: ['method'],
        where,
        _sum: { amount: true },
        _count: true,
      }),
      prisma.payment.findMany({
        where,
        take: 10,
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              type: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      totalAmount: totalPayments._sum.amount || 0,
      totalCount: totalPayments._count,
      byMethod: paymentsByMethod.map((stat) => ({
        method: stat.method,
        count: stat._count,
        total: stat._sum.amount || 0,
      })),
      recentPayments,
    };
  }
}
