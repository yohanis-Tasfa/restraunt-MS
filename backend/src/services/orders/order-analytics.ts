import prisma from '../../config/database';

/**
 * Computes daily order count, revenue, and payment method breakdown for the restaurant.
 */
export async function getDailyOrderStats(restaurantId?: string, date?: string) {
  const targetDate = date ? new Date(date) : new Date();
  const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
  const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

  const where: any = {
    createdAt: { gte: startOfDay, lte: endOfDay },
    status: { not: 'CANCELLED' },
  };

  if (restaurantId) {
    where.restaurantId = restaurantId;
  }

  const [totalOrders, totalRevenue, paymentStats] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.aggregate({ where, _sum: { total: true } }),
    prisma.payment.groupBy({
      by: ['method'],
      where: { createdAt: { gte: startOfDay, lte: endOfDay } },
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

/**
 * Computes today, week, and month sales + tips aggregations for a given waiter.
 */
export async function getWaiterOrderStats(waiterId: string) {
  const now = new Date();

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  const dayOfWeek = now.getDay();
  const distanceToMonday = (dayOfWeek + 6) % 7;
  const startOfWeek = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - distanceToMonday,
    0,
    0,
    0,
    0
  );
  const endOfWeek = new Date(startOfWeek.getTime() + 7 * 24 * 60 * 60 * 1000 - 1);

  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  const getPeriodStats = async (start: Date, end: Date) => {
    const orderWhere: any = {
      paymentStatus: 'PAID',
      OR: [{ createdById: waiterId }, { table: { assignedWaiterId: waiterId } }],
      createdAt: { gte: start, lte: end },
    };

    const tipWhere: any = {
      waiterId,
      createdAt: { gte: start, lte: end },
    };

    const [orderAgg, tipAgg, paidTipsAgg, pendingTipsAgg] = await Promise.all([
      prisma.order.aggregate({ where: orderWhere, _sum: { total: true }, _count: true }),
      prisma.tip.aggregate({ where: tipWhere, _sum: { amount: true }, _count: true }),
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

  return { today, week, month };
}
