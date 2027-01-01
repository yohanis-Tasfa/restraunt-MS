import prisma from '../../config/database';
import { attachActiveOrderToCalls } from './waiter-call-state.helpers';

export interface CallStatsFilters {
  waiterId?: string;
  restaurantId?: string;
  startDate?: string;
  endDate?: string;
}

export async function getCallById(id: string) {
  const call = await prisma.waiterCall.findUnique({
    where: { id },
    include: {
      session: {
        select: {
          id: true,
          customerName: true,
          customerPhone: true,
          guestCount: true,
          status: true,
        },
      },
      table: {
        select: {
          id: true,
          number: true,
          capacity: true,
        },
      },
      waiter: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
    },
  });

  if (!call) return null;
  const [enriched] = await attachActiveOrderToCalls([call]);
  return enriched;
}

export async function getCallsForWaiter(
  waiterId: string,
  status?: 'PENDING' | 'ACKNOWLEDGED' | 'COMPLETED' | 'CANCELLED'
) {
  const where: any = { waiterId };
  if (status) {
    where.status = status;
  }

  return prisma.waiterCall.findMany({
    where,
    include: {
      session: {
        select: {
          id: true,
          customerName: true,
          customerPhone: true,
          guestCount: true,
          status: true,
        },
      },
      table: {
        select: {
          id: true,
          number: true,
          capacity: true,
        },
      },
    },
    orderBy: {
      createdAt: 'asc', // FIFO - first in, first out
    },
  });
}

export async function getCallsForSession(sessionId: string) {
  return prisma.waiterCall.findMany({
    where: { sessionId },
    include: {
      table: {
        select: {
          id: true,
          number: true,
        },
      },
      waiter: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
}

export async function getPendingCallsByRestaurant(restaurantId?: string) {
  return prisma.waiterCall.findMany({
    where: {
      status: 'PENDING',
      ...(restaurantId ? { table: { restaurantId } } : {}),
    },
    include: {
      session: {
        select: {
          id: true,
          customerName: true,
          guestCount: true,
        },
      },
      table: {
        select: {
          id: true,
          number: true,
          capacity: true,
        },
      },
      waiter: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
    },
    orderBy: {
      createdAt: 'asc', // FIFO
    },
  });
}

export async function getCallStats(filters: CallStatsFilters) {
  const { waiterId, restaurantId, startDate, endDate } = filters;

  const where: any = {};
  if (waiterId) where.waiterId = waiterId;
  if (restaurantId) where.table = { restaurantId };
  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = new Date(startDate);
    if (endDate) where.createdAt.lte = new Date(endDate);
  }

  const [
    totalCalls,
    pendingCalls,
    acknowledgedCalls,
    completedCalls,
    cancelledCalls,
    acknowledgedCallRecords,
  ] = await Promise.all([
    prisma.waiterCall.count({ where }),
    prisma.waiterCall.count({ where: { ...where, status: 'PENDING' } }),
    prisma.waiterCall.count({ where: { ...where, status: 'ACKNOWLEDGED' } }),
    prisma.waiterCall.count({ where: { ...where, status: 'COMPLETED' } }),
    prisma.waiterCall.count({ where: { ...where, status: 'CANCELLED' } }),
    prisma.waiterCall.findMany({
      where: { ...where, acknowledgedAt: { not: null } },
      select: { createdAt: true, acknowledgedAt: true },
    }),
  ]);

  const averageResponseMinutes =
    acknowledgedCallRecords.length > 0
      ? acknowledgedCallRecords.reduce((sum, item) => {
          if (!item.acknowledgedAt) return sum;
          return sum + (item.acknowledgedAt.getTime() - item.createdAt.getTime()) / 60000;
        }, 0) / acknowledgedCallRecords.length
      : 0;

  const callsByType = await prisma.waiterCall.groupBy({
    by: ['requestType'],
    where,
    _count: true,
  });

  return {
    totalCalls,
    pendingCalls,
    acknowledgedCalls,
    completedCalls,
    cancelledCalls,
    averageResponseMinutes,
    callsByType: callsByType.map((item) => ({
      type: item.requestType,
      count: item._count,
    })),
  };
}

export async function getAllCalls(params: {
  status?: string;
  requestType?: string;
  tableId?: string;
  waiterId?: string;
  restaurantId?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
}) {
  const {
    status,
    requestType,
    tableId,
    waiterId,
    restaurantId,
    startDate,
    endDate,
    limit = 50,
    offset = 0,
  } = params;

  const where: any = {};
  if (status) where.status = status;
  if (requestType) where.requestType = requestType;
  if (tableId) where.tableId = tableId;
  if (waiterId) where.waiterId = waiterId;
  if (restaurantId) where.table = { restaurantId };
  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = new Date(startDate);
    if (endDate) where.createdAt.lte = new Date(endDate);
  }

  const [calls, total] = await Promise.all([
    prisma.waiterCall.findMany({
      where,
      include: {
        session: {
          select: {
            id: true,
            customerName: true,
            guestCount: true,
          },
        },
        table: {
          select: {
            id: true,
            number: true,
            capacity: true,
            status: true,
          },
        },
        waiter: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
      skip: offset,
    }),
    prisma.waiterCall.count({ where }),
  ]);

  const enrichedCalls = await attachActiveOrderToCalls(calls);

  return {
    calls: enrichedCalls,
    total,
    page: Math.floor(offset / limit) + 1,
    limit,
  };
}

export async function getActiveCalls(restaurantId?: string) {
  const where: any = {
    status: {
      in: ['PENDING', 'ACKNOWLEDGED'],
    },
  };
  if (restaurantId) where.table = { restaurantId };

  const calls = await prisma.waiterCall.findMany({
    where,
    include: {
      session: {
        select: {
          id: true,
          customerName: true,
          guestCount: true,
        },
      },
      table: {
        select: {
          id: true,
          number: true,
          capacity: true,
          status: true,
        },
      },
      waiter: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
    },
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
  });

  return attachActiveOrderToCalls(calls);
}

export async function getCallsForTable(tableId: string) {
  return prisma.waiterCall.findMany({
    where: { tableId },
    include: {
      session: {
        select: {
          id: true,
          customerName: true,
          guestCount: true,
        },
      },
      table: {
        select: {
          id: true,
          number: true,
        },
      },
      waiter: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
}

export async function updateCallNotes(id: string, notes: string) {
  return prisma.waiterCall.update({
    where: { id },
    data: { notes },
    include: {
      session: {
        select: {
          id: true,
          customerName: true,
          guestCount: true,
        },
      },
      table: {
        select: {
          id: true,
          number: true,
        },
      },
      waiter: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  });
}
