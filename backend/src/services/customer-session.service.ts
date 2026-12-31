import prisma from '../config/database';
import { extractTableIdFromQRCode } from '../utils/qrcode';
import { ApiError } from '../utils/ApiError';
import { generateTablePin } from '../utils/tablePin';
import { parsePagination, buildPaginationMeta } from '../utils/pagination';
import { buildDateRangeFilter } from '../utils/dateRange';

interface CreateSessionData {
  qrCodeData: string;
  customerName?: string;
  customerPhone?: string;
  guestCount: number;
}

interface UpdateSessionData {
  customerName?: string;
  customerPhone?: string;
  guestCount?: number;
  status?: 'ACTIVE' | 'COMPLETED' | 'ABANDONED';
}

interface SessionFilters {
  tableId?: string;
  status?: 'ACTIVE' | 'COMPLETED' | 'ABANDONED';
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

interface SessionStatsFilters {
  restaurantId?: string;
  startDate?: string;
  endDate?: string;
}

export const customerSessionService = {
  // Create or verify session using Table Number + 4-digit Table PIN (for seated guests via landing page)
  async createOrGetSessionByTableNumber(data: {
    tableNumber: string;
    tablePin?: string;
    restaurantId?: string;
    customerName?: string;
    customerPhone?: string;
    guestCount: number;
  }) {
    const { tableNumber, tablePin, restaurantId, customerName, customerPhone, guestCount } = data;
    const cleaned = String(tableNumber || '').trim();
    const numericOnly = cleaned.replace(/^t/i, '');

    // Find table by number (supports both "4" and "T4")
    const table = await prisma.table.findFirst({
      where: {
        ...(restaurantId && { restaurantId }),
        OR: [
          { number: { equals: cleaned, mode: 'insensitive' } },
          { number: { equals: numericOnly, mode: 'insensitive' } },
          { number: { equals: `T${numericOnly}`, mode: 'insensitive' } },
        ],
      },
      include: {
        assignedWaiter: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    if (!table) {
      throw new ApiError(404, `Table "${tableNumber}" not found`);
    }

    // Security guard: require valid 4-digit Table PIN so remote users cannot spoof table sessions
    if (!tablePin || !table.tablePin || tablePin.trim() !== table.tablePin.trim()) {
      throw new ApiError(
        403,
        'Invalid Table PIN. Please check the 4-digit PIN on your table card or ask your waiter.'
      );
    }

    // Check if there's already an active session for this table
    const activeSession = await prisma.customerSession.findFirst({
      where: {
        tableId: table.id,
        status: 'ACTIVE',
      },
      include: {
        table: {
          include: {
            assignedWaiter: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (activeSession) {
      return activeSession;
    }

    // Create new session
    const session = await prisma.customerSession.create({
      data: {
        tableId: table.id,
        customerName,
        customerPhone,
        guestCount: Math.max(1, guestCount || 1),
        status: 'ACTIVE',
        startedAt: new Date(),
      },
      include: {
        table: {
          include: {
            assignedWaiter: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
      },
    });

    // Table remains AVAILABLE until a waiter confirms the order and fires it to the kitchen
    return session;
  },

  // Create a new customer session
  async createSession(data: CreateSessionData) {
    const { qrCodeData, customerName, customerPhone, guestCount } = data;

    // Extract table ID from QR code
    const tableId = extractTableIdFromQRCode(qrCodeData);
    if (!tableId) {
      throw new ApiError(400, 'Invalid QR code. Please scan a valid table QR code.');
    }

    // Verify table exists by ID, QR code data, or table number
    let table = await prisma.table.findFirst({
      where: {
        OR: [
          { id: tableId },
          { qrCodeData: qrCodeData },
          { number: tableId },
          { number: tableId.replace(/^t/i, '') },
        ],
      },
      include: {
        assignedWaiter: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    if (!table) {
      throw new ApiError(
        404,
        'Table not found for this QR code. It may be from a previous database or regenerated — please generate a fresh QR code in Tables.'
      );
    }

    // Check if there's already an active session for this table
    const activeSession = await prisma.customerSession.findFirst({
      where: {
        tableId: table.id,
        status: 'ACTIVE',
      },
      include: {
        table: {
          include: {
            assignedWaiter: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (activeSession) {
      // Return existing active session instead of creating a new one
      return activeSession;
    }

    // Create new session
    const session = await prisma.customerSession.create({
      data: {
        tableId: table.id,
        customerName,
        customerPhone,
        guestCount,
        status: 'ACTIVE',
        startedAt: new Date(),
      },
      include: {
        table: {
          include: {
            assignedWaiter: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
      },
    });

    // Table remains AVAILABLE until a waiter confirms the order and fires it to the kitchen
    return session;
  },

  // Get session by ID
  async getSessionById(id: string) {
    const session = await prisma.customerSession.findUnique({
      where: { id },
      include: {
        table: {
          include: {
            assignedWaiter: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
        waiterCalls: {
          orderBy: {
            createdAt: 'desc',
          },
          include: {
            waiter: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    });

    return session;
  },

  // Get session by QR code
  async getSessionByQRCode(qrCodeData: string) {
    const tableId = extractTableIdFromQRCode(qrCodeData);
    if (!tableId) {
      throw new Error('Invalid QR code');
    }

    // Find table by ID, qrCodeData, or table number
    const table = await prisma.table.findFirst({
      where: {
        OR: [
          { id: tableId },
          { qrCodeData: qrCodeData },
          { number: tableId },
          { number: tableId.replace(/^t/i, '') },
        ],
      },
    });

    if (!table) {
      return null;
    }

    const session = await prisma.customerSession.findFirst({
      where: {
        tableId: table.id,
        status: 'ACTIVE',
      },
      include: {
        table: {
          include: {
            assignedWaiter: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
        waiterCalls: {
          orderBy: {
            createdAt: 'desc',
          },
          include: {
            waiter: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    });

    return session;
  },

  // Get active unpaid order for a table (public endpoint for customers)
  async getActiveOrderByTable(tableIdentifier: string) {
    if (!tableIdentifier) return null;

    // Check if tableIdentifier is tableId or table number
    const table = await prisma.table.findFirst({
      where: {
        OR: [
          { id: tableIdentifier },
          { number: tableIdentifier },
          { number: tableIdentifier.replace(/^t/i, '') },
          { number: `T${tableIdentifier}` },
        ],
      },
      include: {
        assignedWaiter: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    if (!table) {
      return null;
    }

    // Find active unpaid order for this table
    const order = await prisma.order.findFirst({
      where: {
        tableId: table.id,
        paymentStatus: 'UNPAID',
        status: {
          in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'HANDED_OVER', 'SERVED'],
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
                price: true,
                category: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
        table: {
          select: {
            id: true,
            number: true,
            assignedWaiter: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    if (!order) {
      return null;
    }

    // Include any active or recently declined cancel request call for this table
    const latestCancelCall = await prisma.waiterCall.findFirst({
      where: {
        tableId: table.id,
        requestType: 'CANCEL_REQUEST',
        createdAt: { gte: order.createdAt },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        status: true,
        notes: true,
        createdAt: true,
        waiter: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    return {
      ...order,
      cancelRequest: latestCancelCall || null,
    };
  },

  // Direct customer self-cancel is disabled by policy: customers call their waiter instead
  async cancelActiveOrderByTable(_tableIdentifier: string, _reason?: string) {
    throw new ApiError(
      403,
      'Direct order deletion is disabled. Please tap "Call Waiter to Cancel" so your waiter can check kitchen status and cancel for you.'
    );
  },

  // Get active session for a table
  async getActiveSessionByTable(tableId: string) {
    const session = await prisma.customerSession.findFirst({
      where: {
        tableId,
        status: 'ACTIVE',
      },
      include: {
        table: {
          include: {
            assignedWaiter: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
        waiterCalls: {
          orderBy: {
            createdAt: 'desc',
          },
          include: {
            waiter: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    });

    return session;
  },

  // Update session
  async updateSession(id: string, data: UpdateSessionData) {
    const session = await prisma.customerSession.update({
      where: { id },
      data,
      include: {
        table: {
          include: {
            assignedWaiter: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
      },
    });

    return session;
  },

  // End session
  async endSession(id: string) {
    const session = await prisma.customerSession.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        endedAt: new Date(),
      },
      include: {
        table: true,
      },
    });

    // Check if there are any other active sessions for this table
    const otherActiveSessions = await prisma.customerSession.findFirst({
      where: {
        tableId: session.tableId,
        status: 'ACTIVE',
        id: { not: id },
      },
    });

    // If no other active sessions, mark table as available and rotate Table PIN
    if (!otherActiveSessions) {
      await prisma.table.update({
        where: { id: session.tableId },
        data: {
          status: 'AVAILABLE',
          tablePin: generateTablePin(),
        },
      });
    }

    return session;
  },

  // Get sessions with filters and pagination
  async getSessions(filters: SessionFilters) {
    const {
      tableId,
      status,
      startDate,
      endDate,
      page: rawPage,
      limit: rawLimit,
    } = filters;
    const { page, limit, skip } = parsePagination(rawPage, rawLimit, 20);

    const where: any = {};

    if (tableId) {
      where.tableId = tableId;
    }

    if (status) {
      where.status = status;
    }

    const startedAtFilter = buildDateRangeFilter(startDate, endDate);
    if (startedAtFilter) {
      where.startedAt = startedAtFilter;
    }

    const [sessions, total] = await Promise.all([
      prisma.customerSession.findMany({
        where,
        include: {
          table: {
            select: {
              id: true,
              number: true,
              capacity: true,
              assignedWaiter: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
          waiterCalls: {
            select: {
              id: true,
              status: true,
              createdAt: true,
            },
          },
        },
        orderBy: {
          startedAt: 'desc',
        },
        skip,
        take: limit,
      }),
      prisma.customerSession.count({ where }),
    ]);

    return {
      sessions,
      ...buildPaginationMeta(total, page, limit),
    };
  },

  // Get session statistics
  async getSessionStats(filters: SessionStatsFilters) {
    const { restaurantId, startDate, endDate } = filters;

    const where: any = {};

    if (restaurantId) {
      where.table = {
        restaurantId,
      };
    }

    if (startDate || endDate) {
      where.startedAt = {};
      if (startDate) {
        where.startedAt.gte = new Date(startDate);
      }
      if (endDate) {
        where.startedAt.lte = new Date(endDate);
      }
    }

    const [
      totalSessions,
      activeSessions,
      completedSessions,
      abandonedSessions,
      averageGuestCount,
      completedSessionDurations,
    ] = await Promise.all([
      // Total sessions
      prisma.customerSession.count({ where }),

      // Active sessions
      prisma.customerSession.count({
        where: { ...where, status: 'ACTIVE' },
      }),

      // Completed sessions
      prisma.customerSession.count({
        where: { ...where, status: 'COMPLETED' },
      }),

      // Abandoned sessions
      prisma.customerSession.count({
        where: { ...where, status: 'ABANDONED' },
      }),

      // Average guest count
      prisma.customerSession.aggregate({
        where,
        _avg: {
          guestCount: true,
        },
      }),

      // Session durations (for completed sessions with endedAt)
      prisma.customerSession.findMany({
        where: {
          ...where,
          status: 'COMPLETED',
          endedAt: { not: null },
        },
        select: {
          startedAt: true,
          endedAt: true,
        },
      }),
    ]);

    const averageDurationMinutes =
      completedSessionDurations.length > 0
        ? completedSessionDurations.reduce((sum, s) => {
            if (!s.endedAt) return sum;
            return sum + (s.endedAt.getTime() - s.startedAt.getTime()) / 60000;
          }, 0) / completedSessionDurations.length
        : 0;

    return {
      totalSessions,
      activeSessions,
      completedSessions,
      abandonedSessions,
      averageGuestCount: averageGuestCount._avg.guestCount || 0,
      averageDurationMinutes,
    };
  },
};
