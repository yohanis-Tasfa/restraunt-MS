import prisma from '../config/database';
import { ApiError } from '../utils/ApiError';
import { parsePagination, buildPaginationMeta } from '../utils/pagination';

export interface CreatePromoCodeData {
  code: string;
  description?: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number | null;
  maxUses?: number | null;
  startsAt?: Date | string | null;
  expiresAt?: Date | string | null;
  isActive?: boolean;
  restaurantId?: string;
}

export interface UpdatePromoCodeData extends Partial<CreatePromoCodeData> {}

export class PromoCodeService {
  private computeDiscount(promo: any, subtotal: number): number {
    if (subtotal <= 0) return 0;
    let discount =
      promo.discountType === 'PERCENTAGE'
        ? subtotal * (promo.discountValue / 100)
        : promo.discountValue;

    if (promo.maxDiscountAmount !== null && promo.maxDiscountAmount !== undefined) {
      discount = Math.min(discount, promo.maxDiscountAmount);
    }

    return Math.round(Math.min(discount, subtotal) * 100) / 100;
  }

  private assertPromoEligible(promo: any, subtotal: number, restaurantId?: string) {
    if (!promo || !promo.isActive) {
      throw new ApiError(400, 'Promo code is invalid or inactive');
    }

    if (restaurantId && promo.restaurantId && promo.restaurantId !== restaurantId) {
      throw new ApiError(400, 'Promo code is not valid for this restaurant');
    }

    const now = new Date();
    if (promo.startsAt && new Date(promo.startsAt) > now) {
      throw new ApiError(400, 'This promo code is not active yet');
    }

    if (promo.expiresAt && new Date(promo.expiresAt) < now) {
      throw new ApiError(400, 'This promo code has expired');
    }

    if (promo.maxUses !== null && promo.maxUses !== undefined && promo.usedCount >= promo.maxUses) {
      throw new ApiError(400, 'This promo code has reached its maximum usage limit');
    }

    if (promo.minOrderAmount && subtotal < promo.minOrderAmount) {
      throw new ApiError(
        400,
        `Minimum order subtotal of ${promo.minOrderAmount.toFixed(2)} ETB required for this promo`
      );
    }
  }

  async validateCode(code: string, subtotal: number, restaurantId?: string) {
    const cleanCode = code?.trim().toUpperCase();
    if (!cleanCode) {
      throw new ApiError(400, 'Promo code is required');
    }

    const promo = await prisma.promoCode.findUnique({
      where: { code: cleanCode },
    });

    if (!promo) {
      throw new ApiError(404, `Promo code "${cleanCode}" not found`);
    }

    this.assertPromoEligible(promo, subtotal, restaurantId);
    const discountAmount = this.computeDiscount(promo, subtotal);

    return {
      valid: true,
      promo: {
        id: promo.id,
        code: promo.code,
        description: promo.description,
        discountType: promo.discountType,
        discountValue: promo.discountValue,
        minOrderAmount: promo.minOrderAmount,
        maxDiscountAmount: promo.maxDiscountAmount,
      },
      discountAmount,
    };
  }

  /**
   * Validates and atomically increments usage count inside an active order creation transaction.
   */
  async consumePromoInTx(
    tx: any,
    code: string,
    subtotal: number,
    restaurantId?: string
  ): Promise<{ promoCodeId: string; code: string; discountAmount: number }> {
    const cleanCode = code.trim().toUpperCase();
    const promo = await tx.promoCode.findUnique({
      where: { code: cleanCode },
    });

    if (!promo) {
      throw new ApiError(404, `Promo code "${cleanCode}" not found`);
    }

    this.assertPromoEligible(promo, subtotal, restaurantId);

    const updated = await tx.promoCode.updateMany({
      where: {
        id: promo.id,
        isActive: true,
        ...(promo.maxUses !== null && promo.maxUses !== undefined
          ? { usedCount: { lt: promo.maxUses } }
          : {}),
      },
      data: {
        usedCount: { increment: 1 },
      },
    });

    if (updated.count === 0) {
      throw new ApiError(400, 'Promo code is no longer available or usage limit reached');
    }

    const discountAmount = this.computeDiscount(promo, subtotal);
    return {
      promoCodeId: promo.id,
      code: promo.code,
      discountAmount,
    };
  }

  async getAll(params: {
    page?: number;
    limit?: number;
    search?: string;
    restaurantId?: string;
    isActive?: boolean;
  } = {}) {
    const { page: rawPage, limit: rawLimit, search, restaurantId, isActive } = params;
    const { page, limit, skip } = parsePagination(rawPage, rawLimit, 50);

    const where: any = {};
    if (restaurantId) {
      where.OR = [{ restaurantId }, { restaurantId: null }];
    }
    if (isActive !== undefined) {
      where.isActive = isActive;
    }
    if (search) {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            { code: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const [total, promos] = await Promise.all([
      prisma.promoCode.count({ where }),
      prisma.promoCode.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      data: promos,
      pagination: buildPaginationMeta(total, page, limit),
    };
  }

  async create(data: CreatePromoCodeData) {
    const cleanCode = data.code?.trim().toUpperCase();
    if (!cleanCode) {
      throw new ApiError(400, 'Promo code string is required');
    }

    if (data.discountValue <= 0) {
      throw new ApiError(400, 'Discount value must be greater than 0');
    }

    if (data.discountType === 'PERCENTAGE' && data.discountValue > 100) {
      throw new ApiError(400, 'Percentage discount cannot exceed 100%');
    }

    const existing = await prisma.promoCode.findUnique({ where: { code: cleanCode } });
    if (existing) {
      throw new ApiError(400, `Promo code "${cleanCode}" already exists`);
    }

    return prisma.promoCode.create({
      data: {
        code: cleanCode,
        description: data.description?.trim() || null,
        discountType: data.discountType || 'PERCENTAGE',
        discountValue: Number(data.discountValue),
        minOrderAmount: Number(data.minOrderAmount || 0),
        maxDiscountAmount:
          data.maxDiscountAmount !== undefined && data.maxDiscountAmount !== null
            ? Number(data.maxDiscountAmount)
            : null,
        maxUses:
          data.maxUses !== undefined && data.maxUses !== null ? Number(data.maxUses) : null,
        startsAt: data.startsAt ? new Date(data.startsAt) : null,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        isActive: data.isActive ?? true,
        restaurantId: data.restaurantId || null,
      },
    });
  }

  async update(id: string, data: UpdatePromoCodeData) {
    const existing = await prisma.promoCode.findUnique({ where: { id } });
    if (!existing) {
      throw new ApiError(404, 'Promo code not found');
    }

    const updateData: any = {};
    if (data.code !== undefined) updateData.code = data.code.trim().toUpperCase();
    if (data.description !== undefined) updateData.description = data.description?.trim() || null;
    if (data.discountType !== undefined) updateData.discountType = data.discountType;
    if (data.discountValue !== undefined) updateData.discountValue = Number(data.discountValue);
    if (data.minOrderAmount !== undefined) updateData.minOrderAmount = Number(data.minOrderAmount);
    if (data.maxDiscountAmount !== undefined) {
      updateData.maxDiscountAmount =
        data.maxDiscountAmount !== null ? Number(data.maxDiscountAmount) : null;
    }
    if (data.maxUses !== undefined) {
      updateData.maxUses = data.maxUses !== null ? Number(data.maxUses) : null;
    }
    if (data.startsAt !== undefined) {
      updateData.startsAt = data.startsAt ? new Date(data.startsAt) : null;
    }
    if (data.expiresAt !== undefined) {
      updateData.expiresAt = data.expiresAt ? new Date(data.expiresAt) : null;
    }
    if (data.isActive !== undefined) updateData.isActive = Boolean(data.isActive);

    return prisma.promoCode.update({
      where: { id },
      data: updateData,
    });
  }

  async delete(id: string) {
    const existing = await prisma.promoCode.findUnique({ where: { id } });
    if (!existing) {
      throw new ApiError(404, 'Promo code not found');
    }

    await prisma.promoCode.delete({ where: { id } });
    return { message: 'Promo code deleted successfully' };
  }
}

export const promoCodeService = new PromoCodeService();
