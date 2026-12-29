import { ApiError } from '../utils/ApiError';
import prisma from '../config/database';
import { parsePagination, buildPaginationMeta } from '../utils/pagination';
import { SettingKeys, settingService } from './setting.service';

interface CreateRestaurantData {
  name: string;
  description?: string;
  logo?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  taxRate?: number;
  vatRate?: number;
  serviceCharge?: number;
  currency?: string;
}

interface UpdateRestaurantData extends Partial<CreateRestaurantData> {}

interface QueryParams {
  page?: number;
  limit?: number;
  search?: string;
  city?: string;
}

export class RestaurantService {
  async getPublicConfig() {
    const restaurant = await prisma.restaurant.findFirst({
      include: {
        branches: {
          where: { isActive: true },
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            name: true,
            code: true,
            address: true,
            phone: true,
            openingTime: true,
            closingTime: true,
            isActive: true,
          },
        },
      },
    });

    if (!restaurant) {
      throw new ApiError(404, 'Restaurant configuration not found');
    }

    const [kitchenMode, autoPrintKitchen, defaultDineInPayment] = await Promise.all([
      settingService.getValue(SettingKeys.KITCHEN_MODE, 'TABLET_KDS'),
      settingService.getValue(SettingKeys.AUTO_PRINT_KITCHEN, true),
      settingService.getValue(SettingKeys.DEFAULT_DINE_IN_PAYMENT, 'POST_PAID'),
    ]);

    return {
      id: restaurant.id,
      name: restaurant.name,
      phone: restaurant.phone,
      email: restaurant.email,
      address: restaurant.address,
      city: restaurant.city,
      taxRate: restaurant.taxRate,
      vatRate: restaurant.vatRate,
      serviceCharge: restaurant.serviceCharge,
      currency: restaurant.currency,
      deliveryFee: 100,
      kitchenMode: kitchenMode === 'PAPER_KOT' ? 'PAPER_KOT' : 'TABLET_KDS',
      autoPrintKitchen: Boolean(autoPrintKitchen),
      defaultDineInPayment: defaultDineInPayment === 'PRE_PAID' ? 'PRE_PAID' : 'POST_PAID',
      mainBranch: restaurant.branches[0] || null,
    };
  }

  async getAll(params: QueryParams = {}) {
    const { page: rawPage, limit: rawLimit, search, city } = params;
    const { page, limit, skip } = parsePagination(rawPage, rawLimit, 10);

    // Build where clause
    const where: any = {};
    
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (city) {
      where.city = { contains: city, mode: 'insensitive' };
    }

    const [total, restaurants] = await Promise.all([
      prisma.restaurant.count({ where }),
      prisma.restaurant.findMany({
        where,
        skip,
        take: limit,
        include: {
          _count: {
            select: {
              branches: true,
              users: true,
              menuCategories: true,
              customers: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      data: restaurants,
      pagination: buildPaginationMeta(total, page, limit),
    };
  }

  async getById(id: string) {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id },
      include: {
        branches: {
          select: {
            id: true,
            name: true,
            code: true,
            address: true,
            phone: true,
            isActive: true,
          },
        },
        _count: {
          select: {
            users: true,
            menuCategories: true,
            customers: true,
            suppliers: true,
          },
        },
      },
    });

    if (!restaurant) {
      throw new ApiError(404, 'Restaurant not found');
    }

    return restaurant;
  }

  async create(data: CreateRestaurantData) {
    // Check if restaurant with same name exists
    const existing = await prisma.restaurant.findFirst({
      where: { name: data.name },
    });

    if (existing) {
      throw new ApiError(400, 'Restaurant with this name already exists');
    }

    const restaurant = await prisma.restaurant.create({
      data: {
        ...data,
        country: data.country || 'Ethiopia',
        currency: data.currency || 'ETB',
        taxRate: data.taxRate || 0,
        vatRate: data.vatRate || 15,
        serviceCharge: data.serviceCharge || 0,
      },
      include: {
        _count: {
          select: { branches: true, users: true },
        },
      },
    });

    return restaurant;
  }

  async update(id: string, data: UpdateRestaurantData) {
    // Check if restaurant exists
    const existing = await prisma.restaurant.findUnique({ where: { id } });

    if (!existing) {
      throw new ApiError(404, 'Restaurant not found');
    }

    // Check if name is being changed to an existing name
    if (data.name && data.name !== existing.name) {
      const nameExists = await prisma.restaurant.findFirst({
        where: { name: data.name, id: { not: id } },
      });

      if (nameExists) {
        throw new ApiError(400, 'Restaurant with this name already exists');
      }
    }

    const restaurant = await prisma.restaurant.update({
      where: { id },
      data,
      include: {
        _count: {
          select: { branches: true, users: true },
        },
      },
    });

    return restaurant;
  }

  async delete(id: string) {
    // Check if restaurant exists
    const existing = await prisma.restaurant.findUnique({
      where: { id },
      include: {
        _count: {
          select: { branches: true, users: true },
        },
      },
    });

    if (!existing) {
      throw new ApiError(404, 'Restaurant not found');
    }

    // Check if restaurant has branches
    if (existing._count.branches > 0) {
      throw new ApiError(
        400,
        'Cannot delete restaurant with existing branches. Delete branches first.'
      );
    }

    // Check if restaurant has users
    if (existing._count.users > 0) {
      throw new ApiError(
        400,
        'Cannot delete restaurant with existing users. Reassign users first.'
      );
    }

    await prisma.restaurant.delete({ where: { id } });

    return { message: 'Restaurant deleted successfully' };
  }

  async getBranches(restaurantId: string, params: QueryParams = {}) {
    // Check if restaurant exists
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant) {
      throw new ApiError(404, 'Restaurant not found');
    }

    const { page, limit, skip } = parsePagination(params.page, params.limit, 10);
    const { search } = params;

    const where: any = { restaurantId };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [total, branches] = await Promise.all([
      prisma.branch.count({ where }),
      prisma.branch.findMany({
        where,
        skip,
        take: limit,
        include: {
          _count: {
            select: {
              users: true,
              tables: true,
              orders: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      data: branches,
      pagination: buildPaginationMeta(total, page, limit),
    };
  }
}
