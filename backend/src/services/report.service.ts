import { OrderStatus } from '@prisma/client';
import prisma from '../config/database';

interface DateRange {
  startDate: Date;
  endDate: Date;
}

interface ReportParams {
  restaurantId?: string;
  branchId?: string;
  startDate?: string;
  endDate?: string;
}

const EXCLUDED_REVENUE_STATUSES: OrderStatus[] = [
  OrderStatus.CANCELLED,
  OrderStatus.REFUNDED,
  OrderStatus.AWAITING_VERIFICATION,
];

export class ReportService {
  private getDateRange(params: ReportParams): DateRange {
    const endDate = params.endDate ? new Date(params.endDate) : new Date();
    const startDate = params.startDate
      ? new Date(params.startDate)
      : new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);

    return { startDate, endDate };
  }

  private buildBranchScopedWhere(params: ReportParams) {
    const where: any = {};

    if (params.branchId) {
      where.branchId = params.branchId;
    } else if (params.restaurantId) {
      where.branch = { restaurantId: params.restaurantId };
    }

    return where;
  }

  private buildCustomerWhere(params: ReportParams) {
    const where: any = {};
    if (params.restaurantId) {
      where.restaurantId = params.restaurantId;
    }
    return where;
  }

  private getCustomerSegment(totalOrders: number, totalSpent: number): 'vip' | 'regular' | 'new' {
    if (totalOrders >= 10 || totalSpent >= 5000) return 'vip';
    if (totalOrders >= 3 || totalSpent >= 1000) return 'regular';
    return 'new';
  }

  // ============ SALES REPORTS ============

  async getSalesSummary(params: ReportParams) {
    const { startDate, endDate } = this.getDateRange(params);
    const where = this.buildBranchScopedWhere(params);

    const orders = await prisma.order.findMany({
      where: {
        ...where,
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
        status: {
          notIn: EXCLUDED_REVENUE_STATUSES,
        },
        paymentStatus: 'PAID',
      },
      include: {
        payments: {
          where: {
            status: 'completed',
          },
        },
      },
    });

    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((sum, order) => sum + (order.total || 0), 0);
    const totalTax = orders.reduce((sum, order) => sum + (order.tax || 0), 0);
    const totalVat = orders.reduce((sum, order) => sum + (order.vat || 0), 0);
    const totalServiceCharge = orders.reduce((sum, order) => sum + (order.serviceCharge || 0), 0);
    const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    const ordersByType = orders.reduce((acc, order) => {
      const type = order.type;
      if (!acc[type]) {
        acc[type] = { count: 0, revenue: 0 };
      }
      acc[type].count++;
      acc[type].revenue += order.total || 0;
      return acc;
    }, {} as Record<string, { count: number; revenue: number }>);

    const paymentsByMethod = orders.reduce((acc, order) => {
      order.payments.forEach((payment) => {
        const method = payment.method;
        if (!acc[method]) {
          acc[method] = { count: 0, amount: 0 };
        }
        acc[method].count++;
        acc[method].amount += payment.amount;
      });
      return acc;
    }, {} as Record<string, { count: number; amount: number }>);

    const ordersByStatus = orders.reduce((acc, order) => {
      const status = order.status;
      if (!acc[status]) {
        acc[status] = { count: 0, revenue: 0 };
      }
      acc[status].count++;
      acc[status].revenue += order.total || 0;
      return acc;
    }, {} as Record<string, { count: number; revenue: number }>);

    return {
      period: {
        startDate,
        endDate,
      },
      summary: {
        totalOrders,
        totalRevenue,
        totalTax,
        totalVat,
        totalServiceCharge,
        averageOrderValue,
        netRevenue: Math.max(0, totalRevenue - totalTax - totalVat - totalServiceCharge),
      },
      ordersByType,
      paymentsByMethod,
      ordersByStatus,
    };
  }

  async getSalesByDate(params: ReportParams, groupBy: 'day' | 'week' | 'month' = 'day') {
    const { startDate, endDate } = this.getDateRange(params);
    const where = this.buildBranchScopedWhere(params);

    const orders = await prisma.order.findMany({
      where: {
        ...where,
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
        status: {
          notIn: EXCLUDED_REVENUE_STATUSES,
        },
        paymentStatus: 'PAID',
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    const salesByDate = orders.reduce((acc, order) => {
      let dateKey: string;

      if (groupBy === 'day') {
        dateKey = order.createdAt.toISOString().split('T')[0];
      } else if (groupBy === 'week') {
        const weekStart = new Date(order.createdAt);
        weekStart.setDate(weekStart.getDate() - weekStart.getDay());
        dateKey = weekStart.toISOString().split('T')[0];
      } else {
        dateKey = order.createdAt.toISOString().substring(0, 7);
      }

      if (!acc[dateKey]) {
        acc[dateKey] = {
          date: dateKey,
          orders: 0,
          revenue: 0,
          tax: 0,
          serviceCharge: 0,
        };
      }

      acc[dateKey].orders++;
      acc[dateKey].revenue += order.total || 0;
      acc[dateKey].tax += order.tax || 0;
      acc[dateKey].serviceCharge += order.serviceCharge || 0;

      return acc;
    }, {} as Record<string, any>);

    return {
      period: { startDate, endDate },
      groupBy,
      data: Object.values(salesByDate),
    };
  }

  async getTopSellingItems(params: ReportParams, limit: number = 10) {
    const { startDate, endDate } = this.getDateRange(params);
    const where = this.buildBranchScopedWhere(params);

    const orderItems = await prisma.orderItem.findMany({
      where: {
        order: {
          ...where,
          createdAt: {
            gte: startDate,
            lte: endDate,
          },
          status: {
            notIn: EXCLUDED_REVENUE_STATUSES,
          },
          paymentStatus: 'PAID',
        },
      },
      include: {
        menuItem: {
          select: {
            id: true,
            name: true,
            description: true,
            price: true,
            category: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    const itemStats = orderItems.reduce((acc, item) => {
      const itemId = item.menuItemId;
      if (!acc[itemId]) {
        acc[itemId] = {
          menuItem: item.menuItem,
          quantitySold: 0,
          revenue: 0,
        };
      }
      acc[itemId].quantitySold += item.quantity;
      acc[itemId].revenue += item.subtotal;
      return acc;
    }, {} as Record<string, any>);

    const topItems = Object.values(itemStats)
      .sort((a: any, b: any) => b.quantitySold - a.quantitySold)
      .slice(0, limit);

    return {
      period: { startDate, endDate },
      items: topItems,
    };
  }

  // ============ INVENTORY REPORTS ============

  async getInventorySummary(params: ReportParams) {
    const where = this.buildBranchScopedWhere(params);
    const now = new Date();
    const soonThreshold = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const items = await prisma.inventory.findMany({
      where,
      select: {
        quantity: true,
        minQuantity: true,
        cost: true,
        expiryDate: true,
      },
    });

    const totalItems = items.length;
    const lowStockItems = items.filter((item) => item.quantity <= item.minQuantity).length;
    const outOfStockItems = items.filter((item) => item.quantity <= 0).length;
    const expiringSoonItems = items.filter(
      (item) => item.expiryDate && item.expiryDate >= now && item.expiryDate <= soonThreshold
    ).length;
    const totalValue = items.reduce((sum, item) => sum + item.quantity * item.cost, 0);

    return {
      totalItems,
      lowStockItems,
      outOfStockItems,
      expiringSoonItems,
      totalValue,
    };
  }

  async getInventoryMovements(params: ReportParams) {
    const { startDate, endDate } = this.getDateRange(params);
    const inventoryWhere = this.buildBranchScopedWhere(params);

    const movements = await prisma.inventoryMovement.findMany({
      where: {
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
        ...(Object.keys(inventoryWhere).length > 0 ? { inventory: inventoryWhere } : {}),
      },
      include: {
        inventory: {
          select: {
            name: true,
            unit: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const movementsByType = movements.reduce((acc, movement) => {
      const type = movement.type;
      if (!acc[type]) {
        acc[type] = { count: 0, quantity: 0 };
      }
      acc[type].count++;
      acc[type].quantity += movement.quantity;
      return acc;
    }, {} as Record<string, { count: number; quantity: number }>);

    return {
      period: { startDate, endDate },
      movements,
      summary: movementsByType,
    };
  }

  async getLowStockReport(params: ReportParams) {
    const where = this.buildBranchScopedWhere(params);

    const lowStockItems = await prisma.inventory.findMany({
      where: {
        ...where,
        quantity: {
          lte: prisma.inventory.fields.minQuantity,
        },
      },
      include: {
        branch: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        quantity: 'asc',
      },
    });

    return {
      items: lowStockItems,
      count: lowStockItems.length,
    };
  }

  async getExpiringItemsReport(params: ReportParams, days: number = 7) {
    const where = this.buildBranchScopedWhere(params);
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + days);

    const expiringItems = await prisma.inventory.findMany({
      where: {
        ...where,
        expiryDate: {
          lte: expiryDate,
          gte: new Date(),
        },
      },
      include: {
        branch: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        expiryDate: 'asc',
      },
    });

    return {
      items: expiringItems,
      count: expiringItems.length,
      daysAhead: days,
    };
  }

  // ============ CUSTOMER REPORTS ============

  async getCustomerSummary(params: ReportParams) {
    const { startDate, endDate } = this.getDateRange(params);
    const where = this.buildCustomerWhere(params);

    const [totalCustomers, newCustomers, activeCustomers, allCustomers] = await Promise.all([
      prisma.customer.count({ where }),
      prisma.customer.count({
        where: {
          ...where,
          createdAt: {
            gte: startDate,
            lte: endDate,
          },
        },
      }),
      prisma.customer.count({
        where: {
          ...where,
          orders: {
            some: {
              createdAt: {
                gte: startDate,
                lte: endDate,
              },
            },
          },
        },
      }),
      prisma.customer.findMany({
        where,
        select: {
          totalOrders: true,
          totalSpent: true,
        },
      }),
    ]);

    const segmentCounts = allCustomers.reduce((acc, c) => {
      const segment = this.getCustomerSegment(c.totalOrders, c.totalSpent);
      acc[segment] = (acc[segment] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const segmentStats = Object.entries(segmentCounts).map(([segment, count]) => ({
      segment,
      count,
    }));

    return {
      period: { startDate, endDate },
      totalCustomers,
      newCustomers,
      activeCustomers,
      segmentStats,
    };
  }

  async getTopCustomers(params: ReportParams, limit: number = 10) {
    const { startDate, endDate } = this.getDateRange(params);
    const where = this.buildCustomerWhere(params);

    const customers = await prisma.customer.findMany({
      where,
      include: {
        orders: {
          where: {
            ...(params.branchId ? { branchId: params.branchId } : {}),
            createdAt: {
              gte: startDate,
              lte: endDate,
            },
            status: {
              notIn: EXCLUDED_REVENUE_STATUSES,
            },
            paymentStatus: 'PAID',
          },
        },
      },
    });

    const customerStats = customers
      .map((customer) => {
        const totalSpent = customer.orders.reduce((sum, order) => sum + (order.total || 0), 0);
        const orderCount = customer.orders.length;

        return {
          id: customer.id,
          name: `${customer.firstName} ${customer.lastName}`,
          email: customer.email,
          phone: customer.phone,
          segment: this.getCustomerSegment(customer.totalOrders || orderCount, customer.totalSpent || totalSpent),
          loyaltyPoints: customer.loyaltyPoints,
          totalSpent,
          orderCount,
          averageOrderValue: orderCount > 0 ? totalSpent / orderCount : 0,
        };
      })
      .filter((c) => c.orderCount > 0)
      .sort((a, b) => b.totalSpent - a.totalSpent)
      .slice(0, limit);

    return {
      period: { startDate, endDate },
      customers: customerStats,
    };
  }

  // ============ REVENUE REPORTS ============

  async getRevenueByBranch(params: ReportParams) {
    const { startDate, endDate } = this.getDateRange(params);
    const where = this.buildBranchScopedWhere(params);

    const orders = await prisma.order.findMany({
      where: {
        ...where,
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
        status: {
          notIn: EXCLUDED_REVENUE_STATUSES,
        },
        paymentStatus: 'PAID',
      },
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            address: true,
          },
        },
      },
    });

    const revenueByBranch = orders.reduce((acc, order) => {
      const branchId = order.branchId;
      if (!acc[branchId]) {
        acc[branchId] = {
          branch: order.branch,
          orders: 0,
          revenue: 0,
          tax: 0,
          serviceCharge: 0,
        };
      }
      acc[branchId].orders++;
      acc[branchId].revenue += order.total || 0;
      acc[branchId].tax += order.tax || 0;
      acc[branchId].serviceCharge += order.serviceCharge || 0;
      return acc;
    }, {} as Record<string, any>);

    return {
      period: { startDate, endDate },
      branches: Object.values(revenueByBranch),
    };
  }

  async getRevenueByCategory(params: ReportParams) {
    const { startDate, endDate } = this.getDateRange(params);
    const where = this.buildBranchScopedWhere(params);

    const orderItems = await prisma.orderItem.findMany({
      where: {
        order: {
          ...where,
          createdAt: {
            gte: startDate,
            lte: endDate,
          },
          status: {
            notIn: EXCLUDED_REVENUE_STATUSES,
          },
          paymentStatus: 'PAID',
        },
      },
      include: {
        menuItem: {
          select: {
            category: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    const revenueByCategory = orderItems.reduce((acc, item) => {
      const category = item.menuItem.category;
      const categoryId = category.id;
      if (!acc[categoryId]) {
        acc[categoryId] = {
          category: category.name,
          items: 0,
          revenue: 0,
        };
      }
      acc[categoryId].items += item.quantity;
      acc[categoryId].revenue += item.subtotal;
      return acc;
    }, {} as Record<string, any>);

    return {
      period: { startDate, endDate },
      categories: Object.values(revenueByCategory).sort(
        (a: any, b: any) => b.revenue - a.revenue
      ),
    };
  }

  // ============ DASHBOARD STATS ============

  async getDashboardStats(params: ReportParams) {
    const { startDate, endDate } = this.getDateRange(params);
    const where = this.buildBranchScopedWhere(params);

    const [
      salesSummary,
      inventorySummary,
      customerSummary,
      recentOrders,
      lowStockAlert,
      topSellingItems,
    ] = await Promise.all([
      this.getSalesSummary(params),
      this.getInventorySummary(params),
      this.getCustomerSummary(params),
      prisma.order.findMany({
        where,
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
          branch: {
            select: {
              name: true,
            },
          },
        },
      }),
      this.getLowStockReport(params),
      this.getTopSellingItems(params, 5),
    ]);

    return {
      period: { startDate, endDate },
      sales: salesSummary.summary,
      inventory: inventorySummary,
      customers: customerSummary,
      recentOrders,
      alerts: {
        lowStock: lowStockAlert.count,
      },
      topSellingItems: topSellingItems.items,
    };
  }
}
