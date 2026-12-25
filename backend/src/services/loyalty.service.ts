import prisma from '../config/database';
import { ApiError } from '../utils/ApiError';

export interface LoyaltyConfig {
  enabled: boolean;
  pointsRatio: number; // % of order total earned as points (default 10 => 10 pts per 100 ETB)
  redemptionRatio: number; // ETB value per 1 loyalty point (default 0.5 => 100 pts = 50 ETB)
  minOrder: number; // Minimum order total to earn points (default 100 ETB)
}

export class LoyaltyService {
  async getConfig(): Promise<LoyaltyConfig> {
    const keys = [
      'loyalty.enabled',
      'loyalty.pointsRatio',
      'loyalty.redemptionRatio',
      'loyalty.minOrder',
    ];
    const rows = await prisma.setting.findMany({
      where: { key: { in: keys } },
    });

    const map = new Map<string, any>(rows.map((r) => [r.key, r.value]));

    return {
      enabled: map.has('loyalty.enabled') ? Boolean(map.get('loyalty.enabled')) : true,
      pointsRatio:
        typeof map.get('loyalty.pointsRatio') === 'number'
          ? map.get('loyalty.pointsRatio')
          : 10,
      redemptionRatio:
        typeof map.get('loyalty.redemptionRatio') === 'number'
          ? map.get('loyalty.redemptionRatio')
          : 0.5,
      minOrder:
        typeof map.get('loyalty.minOrder') === 'number'
          ? map.get('loyalty.minOrder')
          : 100,
    };
  }

  /**
   * Computes discount preview for redeeming loyalty points against an order amount.
   */
  async previewRedemption(
    customerId: string,
    requestedPoints: number,
    maxDiscountCap: number
  ) {
    const config = await this.getConfig();
    if (!config.enabled) {
      throw new ApiError(400, 'Loyalty program is currently disabled');
    }

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: { id: true, firstName: true, lastName: true, loyaltyPoints: true },
    });

    if (!customer) {
      throw new ApiError(404, 'Customer not found');
    }

    const cleanPoints = Math.max(0, Math.floor(Number(requestedPoints) || 0));
    if (cleanPoints <= 0) {
      return {
        pointsToRedeem: 0,
        discountAmount: 0,
        availablePoints: customer.loyaltyPoints,
        redemptionRatio: config.redemptionRatio,
      };
    }

    if (cleanPoints > customer.loyaltyPoints) {
      throw new ApiError(
        400,
        `Customer only has ${customer.loyaltyPoints} loyalty points available`
      );
    }

    const rawDiscount = cleanPoints * config.redemptionRatio;
    const discountAmount = Math.round(Math.min(rawDiscount, Math.max(0, maxDiscountCap)) * 100) / 100;
    const effectivePoints =
      config.redemptionRatio > 0
        ? Math.min(cleanPoints, Math.ceil(discountAmount / config.redemptionRatio))
        : 0;

    return {
      pointsToRedeem: effectivePoints,
      discountAmount,
      availablePoints: customer.loyaltyPoints,
      redemptionRatio: config.redemptionRatio,
    };
  }

  /**
   * Atomically validates and deducts loyalty points inside an order creation transaction.
   */
  async redeemPointsInTx(
    tx: any,
    customerId: string,
    requestedPoints: number,
    maxDiscountCap: number,
    orderNumber: string,
    orderId?: string
  ): Promise<{ pointsUsed: number; discountAmount: number }> {
    const config = await this.getConfig();
    if (!config.enabled) {
      throw new ApiError(400, 'Loyalty rewards are currently disabled');
    }

    const cleanPoints = Math.max(0, Math.floor(Number(requestedPoints) || 0));
    if (cleanPoints <= 0) {
      return { pointsUsed: 0, discountAmount: 0 };
    }

    const customer = await tx.customer.findUnique({
      where: { id: customerId },
    });
    if (!customer) {
      throw new ApiError(404, 'Customer not found');
    }

    if (customer.loyaltyPoints < cleanPoints) {
      throw new ApiError(
        400,
        `Insufficient loyalty points (available: ${customer.loyaltyPoints})`
      );
    }

    const rawDiscount = cleanPoints * config.redemptionRatio;
    const discountAmount =
      Math.round(Math.min(rawDiscount, Math.max(0, maxDiscountCap)) * 100) / 100;
    const pointsUsed =
      config.redemptionRatio > 0
        ? Math.min(cleanPoints, Math.ceil(discountAmount / config.redemptionRatio))
        : 0;

    if (pointsUsed <= 0) {
      return { pointsUsed: 0, discountAmount: 0 };
    }

    const updated = await tx.customer.updateMany({
      where: {
        id: customerId,
        loyaltyPoints: { gte: pointsUsed },
      },
      data: {
        loyaltyPoints: { decrement: pointsUsed },
      },
    });

    if (updated.count === 0) {
      throw new ApiError(400, 'Insufficient loyalty points balance');
    }

    await tx.loyaltyTransaction.create({
      data: {
        customerId,
        orderId: orderId || null,
        points: -pointsUsed,
        type: 'REDEEMED',
        reason: `Redeemed ${pointsUsed} pts for ${discountAmount.toFixed(2)} ETB on Order #${orderNumber}`,
      },
    });

    return { pointsUsed, discountAmount };
  }

  /**
   * Idempotently awards loyalty points & increments customer stats once an order is settled as PAID.
   */
  async awardPointsForPaidOrder(orderId: string): Promise<number> {
    const config = await this.getConfig();

    return prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        select: {
          id: true,
          orderNumber: true,
          customerId: true,
          paymentStatus: true,
          status: true,
          total: true,
          loyaltyPointsEarned: true,
        },
      });

      if (
        !order ||
        !order.customerId ||
        order.paymentStatus !== 'PAID' ||
        order.status === 'CANCELLED' ||
        order.status === 'REFUNDED' ||
        order.loyaltyPointsEarned > 0
      ) {
        return 0;
      }

      let pointsEarned = 0;
      if (config.enabled && order.total >= config.minOrder && config.pointsRatio > 0) {
        pointsEarned = Math.floor(order.total * (config.pointsRatio / 100));
      }

      // Guard with atomic conditional update so concurrent calls cannot double-award
      const claimed = await tx.order.updateMany({
        where: {
          id: order.id,
          loyaltyPointsEarned: 0,
        },
        data: {
          loyaltyPointsEarned: pointsEarned,
        },
      });

      if (claimed.count === 0) {
        return 0;
      }

      await tx.customer.update({
        where: { id: order.customerId },
        data: {
          totalOrders: { increment: 1 },
          totalSpent: { increment: order.total },
          ...(pointsEarned > 0 ? { loyaltyPoints: { increment: pointsEarned } } : {}),
        },
      });

      if (pointsEarned > 0) {
        await tx.loyaltyTransaction.create({
          data: {
            customerId: order.customerId,
            orderId: order.id,
            points: pointsEarned,
            type: 'EARNED',
            reason: `Earned from Order #${order.orderNumber} (${order.total.toFixed(2)} ETB)`,
          },
        });
      }

      return pointsEarned;
    });
  }

  async getCustomerHistory(customerId: string, limit = 50) {
    return prisma.loyaltyTransaction.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}

export const loyaltyService = new LoyaltyService();
