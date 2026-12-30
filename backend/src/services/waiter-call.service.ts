import prisma from '../config/database';
import { ApiError } from '../utils/ApiError';
import { SettingKeys, settingService } from './setting.service';
import { websocketService } from './websocket.service';

const WAITER_CALL_COOLDOWN_SECONDS = 60;
const FAKE_CALL_BLOCK_DURATION_MS = 2 * 60 * 60 * 1000; // 2 hours

interface CallerInfo {
  deviceId?: string;
  ip?: string;
  ua?: string;
}

interface CreateCallData {
  sessionId: string;
  requestType: 'ASSISTANCE' | 'ORDER_READY' | 'BILL_REQUEST' | 'CANCEL_REQUEST' | 'OTHER';
  selectedItems?: any; // JSON data of selected menu items or order metadata
  callerInfo?: CallerInfo;
}

// Track last notification/bump timestamp per active WaiterCall id (no DB migration required)
const lastNotifiedAtByCallId = new Map<string, number>();
// Remember caller fingerprint associated with each WaiterCall & session for 1-tap fake-call blocking
const callCallerMap = new Map<string, CallerInfo>();
// In-memory blocked device/client timestamps (hydrated lazily from SettingKeys.WAITER_CALL_BLOCKED_CALLERS)
let blockedCallersCache: Map<string, number> | null = null;
// Serializes concurrent createCall requests per (tableId, requestType) so rapid taps never insert duplicate PENDING rows
const activeCallLocks = new Map<string, Promise<void>>();

async function withCallLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = activeCallLocks.get(key) ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chain = prev.then(
    () => next,
    () => next
  );
  activeCallLocks.set(key, chain);
  await prev.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (activeCallLocks.get(key) === chain) {
      activeCallLocks.delete(key);
    }
  }
}

function getCallerBlockKey(info?: CallerInfo): string | null {
  if (!info) return null;
  if (info.deviceId && info.deviceId.trim().length > 0) {
    return `dev:${info.deviceId.trim()}`;
  }
  if (info.ip && info.ip !== 'unknown') {
    return `ipua:${info.ip}:${(info.ua || '').slice(0, 60)}`;
  }
  return null;
}

async function getBlockedCallers(): Promise<Map<string, number>> {
  if (!blockedCallersCache) {
    const saved = await settingService.getValue(SettingKeys.WAITER_CALL_BLOCKED_CALLERS, {});
    const map = new Map<string, number>();
    const now = Date.now();
    if (saved && typeof saved === 'object') {
      for (const [key, until] of Object.entries(saved)) {
        if (typeof until === 'number' && until > now) {
          map.set(key, until);
        }
      }
    }
    blockedCallersCache = map;
  }
  return blockedCallersCache;
}

async function persistBlockedCallers(map: Map<string, number>) {
  const now = Date.now();
  const obj: Record<string, number> = {};
  for (const [key, until] of map.entries()) {
    if (until > now) {
      obj[key] = until;
    } else {
      map.delete(key);
    }
  }
  await settingService.set(SettingKeys.WAITER_CALL_BLOCKED_CALLERS, obj).catch((err: any) => {
    console.error('[WaiterCall] Failed to persist blocked callers setting:', err);
  });
}

async function attachActiveOrderToCalls<T extends { tableId: string; selectedItems?: any }>(calls: T[]) {
  if (!calls || calls.length === 0) return calls;

  const tableIds = [...new Set(calls.map((c) => c.tableId).filter(Boolean))];
  const activeOrders = await prisma.order.findMany({
    where: {
      tableId: { in: tableIds },
      paymentStatus: 'UNPAID',
      status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'HANDED_OVER', 'SERVED'] },
    },
    include: {
      items: {
        select: {
          id: true,
          quantity: true,
          price: true,
          subtotal: true,
          variantName: true,
          menuItem: {
            select: { id: true, name: true },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const orderByTable = new Map<string, any>();
  for (const ord of activeOrders) {
    if (ord.tableId && !orderByTable.has(ord.tableId)) {
      orderByTable.set(ord.tableId, ord);
    }
  }

  return calls.map((c) => ({
    ...c,
    activeOrder: orderByTable.get(c.tableId) || null,
  }));
}

interface CallStatsFilters {
  waiterId?: string;
  branchId?: string;
  startDate?: string;
  endDate?: string;
}

export const waiterCallService = {
  // Create a new waiter call (with 1 active pending call dedupe + 60s cooldown + block check)
  async createCall(data: CreateCallData) {
    const { sessionId, requestType, selectedItems, callerInfo } = data;

    // 1. Check whether this device/client is temporarily blocked for prank/fake calls
    const blockKey = getCallerBlockKey(callerInfo);
    if (blockKey) {
      const blocked = await getBlockedCallers();
      const blockedUntil = blocked.get(blockKey);
      if (blockedUntil && blockedUntil > Date.now()) {
        const retryAfterSeconds = Math.max(1, Math.ceil((blockedUntil - Date.now()) / 1000));
        throw new ApiError(
          429,
          'Waiter call privileges for this device are temporarily paused. Please wave a staff member directly.',
          true,
          { code: 'CALLER_BLOCKED', retryAfterSeconds }
        );
      }
    }

    // 2. Get session with table and assigned waiter
    const session = await prisma.customerSession.findUnique({
      where: { id: sessionId },
      include: {
        table: {
          include: {
            assignedWaiter: true,
            branch: {
              select: {
                id: true,
                restaurantId: true,
              },
            },
          },
        },
      },
    });

    if (!session) {
      throw new ApiError(404, 'Session not found');
    }

    if (session.status !== 'ACTIVE') {
      throw new ApiError(
        403,
        'This table session has ended. Please scan the table QR code again or ask staff for help.',
        true,
        { code: 'SESSION_CLOSED' }
      );
    }

    // 3. Serialize per (tableId, requestType) to eliminate race-condition duplicate calls on rapid taps
    return withCallLock(`${session.tableId}:${requestType}`, async () => {
    // Enforce single active PENDING call per (tableId, requestType) & 60s customer cooldown
    const existingPending = await prisma.waiterCall.findFirst({
      where: {
        tableId: session.tableId,
        requestType,
        status: 'PENDING',
      },
      include: {
        session: true,
        table: {
          select: {
            id: true,
            number: true,
            capacity: true,
            branchId: true,
            branch: {
              select: {
                restaurantId: true,
              },
            },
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
      orderBy: { createdAt: 'desc' },
    });

    if (existingPending) {
      const lastPingMs = Math.max(
        lastNotifiedAtByCallId.get(existingPending.id) || 0,
        existingPending.createdAt.getTime()
      );
      const elapsedSec = Math.floor((Date.now() - lastPingMs) / 1000);

      if (elapsedSec < WAITER_CALL_COOLDOWN_SECONDS) {
        const retryAfterSeconds = Math.max(1, WAITER_CALL_COOLDOWN_SECONDS - elapsedSec);
        throw new ApiError(
          429,
          `Waiter was already notified for Table ${session.table.number}. You can call again in ${retryAfterSeconds}s.`,
          true,
          {
            code: 'WAITER_CALL_COOLDOWN',
            retryAfterSeconds,
            existingCallId: existingPending.id,
            cooldownEndsAt: new Date(lastPingMs + WAITER_CALL_COOLDOWN_SECONDS * 1000).toISOString(),
          }
        );
      }

      // >= 60s elapsed while still PENDING: bump priority & re-notify staff instead of creating duplicate rows
      const bumpedCall = await prisma.waiterCall.update({
        where: { id: existingPending.id },
        data: {
          priority: Math.min((existingPending.priority || 0) + 5, 100),
          ...(selectedItems !== undefined ? { selectedItems } : {}),
        },
        include: {
          session: true,
          table: {
            select: {
              id: true,
              number: true,
              capacity: true,
              branchId: true,
              branch: {
                select: {
                  restaurantId: true,
                },
              },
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

      lastNotifiedAtByCallId.set(bumpedCall.id, Date.now());
      if (callerInfo) {
        callCallerMap.set(bumpedCall.id, callerInfo);
      }

      const [enrichedBumped] = await attachActiveOrderToCalls([bumpedCall]);
      if (bumpedCall.table.branchId && bumpedCall.table.branch.restaurantId) {
        websocketService.emitWaiterCallBumped(
          enrichedBumped,
          bumpedCall.table.branchId,
          bumpedCall.table.branch.restaurantId
        );
      }

      return {
        ...enrichedBumped,
        bumped: true,
        cooldownSeconds: WAITER_CALL_COOLDOWN_SECONDS,
      };
    }

    // Check recent ACKNOWLEDGED call (< 30s) so guests don't re-spam a waiter already walking over
    const recentAck = await prisma.waiterCall.findFirst({
      where: {
        tableId: session.tableId,
        requestType,
        status: 'ACKNOWLEDGED',
        acknowledgedAt: { gte: new Date(Date.now() - 30000) },
      },
      orderBy: { acknowledgedAt: 'desc' },
    });
    if (recentAck?.acknowledgedAt) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((recentAck.acknowledgedAt.getTime() + 30000 - Date.now()) / 1000)
      );
      throw new ApiError(
        429,
        `A waiter is already heading to Table ${session.table.number}. You can call again in ${retryAfterSeconds}s.`,
        true,
        {
          code: 'WAITER_CALL_COOLDOWN',
          retryAfterSeconds,
          existingCallId: recentAck.id,
        }
      );
    }

    // If no waiter assigned to table, find any available waiter in the branch
    let waiterId = session.table.assignedWaiter?.id;

    if (!waiterId) {
      // Find any active waiter in the branch
      const availableWaiter = await prisma.user.findFirst({
        where: {
          branchId: session.table.branchId,
          isActive: true,
          role: {
            name: {
              in: ['Waiter', 'Server', 'Manager', 'Admin', 'Super Admin'],
            },
          },
        },
        select: {
          id: true,
        },
      });

      if (!availableWaiter) {
        throw new Error('No waiters available. Please contact staff.');
      }

      waiterId = availableWaiter.id;
    }

    // Create waiter call
    const priority =
      requestType === 'CANCEL_REQUEST'
        ? 25
        : requestType === 'BILL_REQUEST'
        ? 15
        : requestType === 'ORDER_READY'
        ? 10
        : 0;

    const call = await prisma.waiterCall.create({
      data: {
        sessionId,
        tableId: session.tableId,
        waiterId,
        requestType,
        selectedItems,
        priority,
        status: 'PENDING',
      },
      include: {
        session: true,
        table: {
          select: {
            id: true,
            number: true,
            capacity: true,
            branchId: true,
            branch: {
              select: {
                restaurantId: true,
              },
            },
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

    const [enrichedCall] = await attachActiveOrderToCalls([call]);
    lastNotifiedAtByCallId.set(call.id, Date.now());
    if (callerInfo) {
      callCallerMap.set(call.id, callerInfo);
    }

    // Emit WebSocket event
    if (call.table.branchId && call.table.branch.restaurantId) {
      websocketService.emitWaiterCallCreated(
        enrichedCall,
        call.table.branchId,
        call.table.branch.restaurantId
      );
    }

    // If requestType is BILL_REQUEST, check for active order and create a billRequest in queue
    if (requestType === 'BILL_REQUEST') {
      try {
        const orderId = (selectedItems as any)?.orderId;
        const activeOrder = orderId
          ? await prisma.order.findUnique({ where: { id: orderId } })
          : await prisma.order.findFirst({
              where: {
                tableId: session.tableId,
                paymentStatus: 'UNPAID',
                status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'HANDED_OVER', 'SERVED'] },
              },
            });

        if (activeOrder) {
          const existingBillRequest = await prisma.billRequest.findFirst({
            where: {
              orderId: activeOrder.id,
              status: { in: ['PENDING', 'PROCESSING'] },
            },
          });

          if (!existingBillRequest) {
            await prisma.billRequest.create({
              data: {
                orderId: activeOrder.id,
                tableId: session.tableId,
                requestedById: waiterId,
                status: 'PENDING',
                notes: (selectedItems as any)?.notes || 'Customer requested bill via digital table menu',
              },
            });
          }
        }
      } catch (err) {
        console.error('Failed to auto-create bill request for queue:', err);
      }
    }

    return enrichedCall;
    });
  },

  // Get call by ID
  async getCallById(id: string) {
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
  },

  // Get calls for a specific waiter
  async getCallsForWaiter(
    waiterId: string,
    status?: 'PENDING' | 'ACKNOWLEDGED' | 'COMPLETED' | 'CANCELLED'
  ) {
    const where: any = { waiterId };

    if (status) {
      where.status = status;
    }

    const calls = await prisma.waiterCall.findMany({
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

    return calls;
  },

  // Get calls for a session
  async getCallsForSession(sessionId: string) {
    const calls = await prisma.waiterCall.findMany({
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

    return calls;
  },

  // Update call status
  async updateCallStatus(
    id: string,
    status: 'PENDING' | 'ACKNOWLEDGED' | 'COMPLETED' | 'CANCELLED',
    _waiterId?: string,
    notes?: string
  ) {
    const updateData: any = { status };

    if (status === 'ACKNOWLEDGED' && !updateData.acknowledgedAt) {
      updateData.acknowledgedAt = new Date();
    }

    if (status === 'COMPLETED') {
      updateData.completedAt = new Date();
    }

    if (notes) {
      updateData.notes = notes;
    }

    const call = await prisma.waiterCall.update({
      where: { id },
      data: updateData,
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
            branchId: true,
            branch: {
              select: {
                restaurantId: true,
              },
            },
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

    // Emit WebSocket events based on status
    const [enriched] = await attachActiveOrderToCalls([call]);
    if (call.table.branchId && call.table.branch?.restaurantId) {
      if (status === 'ACKNOWLEDGED') {
        websocketService.emitWaiterCallAcknowledged(
          enriched,
          call.table.branchId,
          call.table.branch.restaurantId
        );
      } else if (status === 'COMPLETED') {
        websocketService.emitWaiterCallCompleted(
          enriched,
          call.table.branchId,
          call.table.branch.restaurantId
        );
      } else {
        websocketService.emitWaiterCallUpdated(
          enriched,
          call.table.branchId,
          call.table.branch.restaurantId
        );
      }
    }

    return enriched;
  },

  // Cancel call
  async cancelCall(id: string, reason?: string) {
    const call = await prisma.waiterCall.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        notes: reason,
      },
      include: {
        session: true,
        table: {
          select: {
            id: true,
            number: true,
            branchId: true,
            branch: {
              select: {
                restaurantId: true,
              },
            },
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

    // Emit WebSocket event
    if (call.table.branchId && call.table.branch?.restaurantId) {
      websocketService.emitWaiterCallCancelled(
        call,
        call.table.branchId,
        call.table.branch.restaurantId
      );
    }

    return call;
  },

  // Mark call as fake/prank: cancel call, abandon guest session if no active orders, and block caller for 2h
  async markFakeCall(id: string, staffName?: string, reason?: string) {
    const existing = await prisma.waiterCall.findUnique({
      where: { id },
      include: {
        table: {
          select: {
            id: true,
            number: true,
            branchId: true,
            branch: { select: { restaurantId: true } },
          },
        },
      },
    });

    if (!existing) {
      throw new ApiError(404, 'Waiter call not found');
    }

    const noteText =
      reason?.trim() ||
      `Marked as fake/prank call by ${staffName || 'staff'}`;

    const call = await prisma.waiterCall.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        notes: noteText,
      },
      include: {
        session: true,
        table: {
          select: {
            id: true,
            number: true,
            branchId: true,
            branch: { select: { restaurantId: true } },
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

    // Abandon caller's session if the table currently has no active orders (keeps table AVAILABLE)
    const activeOrdersCount = await prisma.order.count({
      where: {
        tableId: existing.tableId,
        status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'HANDED_OVER', 'SERVED'] },
      },
    });

    if (activeOrdersCount === 0) {
      await prisma.customerSession.updateMany({
        where: { id: existing.sessionId, status: 'ACTIVE' },
        data: { status: 'ABANDONED', endedAt: new Date() },
      });
    }

    // Block caller fingerprint for 2 hours
    const callerInfo = callCallerMap.get(id);
    const blockKey = getCallerBlockKey(callerInfo);
    if (blockKey) {
      const blocked = await getBlockedCallers();
      blocked.set(blockKey, Date.now() + FAKE_CALL_BLOCK_DURATION_MS);
      await persistBlockedCallers(blocked);
    }

    lastNotifiedAtByCallId.delete(id);
    callCallerMap.delete(id);

    if (call.table.branchId && call.table.branch?.restaurantId) {
      websocketService.emitWaiterCallCancelled(
        call,
        call.table.branchId,
        call.table.branch.restaurantId
      );
    }

    return call;
  },

  // Get pending calls for a branch
  async getPendingCallsByBranch(branchId: string) {
    const calls = await prisma.waiterCall.findMany({
      where: {
        status: 'PENDING',
        table: {
          branchId,
        },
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

    return calls;
  },

  // Get call statistics
  async getCallStats(filters: CallStatsFilters) {
    const { waiterId, branchId, startDate, endDate } = filters;

    const where: any = {};

    if (waiterId) {
      where.waiterId = waiterId;
    }

    if (branchId) {
      where.table = {
        branchId,
      };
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

    const [
      totalCalls,
      pendingCalls,
      acknowledgedCalls,
      completedCalls,
      cancelledCalls,
      acknowledgedCallRecords,
    ] = await Promise.all([
      // Total calls
      prisma.waiterCall.count({ where }),

      // Pending calls
      prisma.waiterCall.count({
        where: { ...where, status: 'PENDING' },
      }),

      // Acknowledged calls
      prisma.waiterCall.count({
        where: { ...where, status: 'ACKNOWLEDGED' },
      }),

      // Completed calls
      prisma.waiterCall.count({
        where: { ...where, status: 'COMPLETED' },
      }),

      // Cancelled calls
      prisma.waiterCall.count({
        where: { ...where, status: 'CANCELLED' },
      }),

      // Response times (for acknowledged calls)
      prisma.waiterCall.findMany({
        where: {
          ...where,
          acknowledgedAt: { not: null },
        },
        select: {
          createdAt: true,
          acknowledgedAt: true,
        },
      }),
    ]);

    const averageResponseMinutes =
      acknowledgedCallRecords.length > 0
        ? acknowledgedCallRecords.reduce((sum, item) => {
            if (!item.acknowledgedAt) return sum;
            return sum + (item.acknowledgedAt.getTime() - item.createdAt.getTime()) / 60000;
          }, 0) / acknowledgedCallRecords.length
        : 0;

    // Get calls by request type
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
  },

  // Get all calls with filters
  async getAllCalls(params: {
    status?: string;
    requestType?: string;
    tableId?: string;
    waiterId?: string;
    branchId?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }) {
    const { status, requestType, tableId, waiterId, branchId, startDate, endDate, limit = 50, offset = 0 } = params;

    const where: any = {};

    if (status) where.status = status;
    if (requestType) where.requestType = requestType;
    if (tableId) where.tableId = tableId;
    if (waiterId) where.waiterId = waiterId;
    
    if (branchId) {
      where.table = {
        branchId,
      };
    }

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
  },

  // Get active calls (PENDING or ACKNOWLEDGED)
  async getActiveCalls(branchId?: string) {
    const where: any = {
      status: {
        in: ['PENDING', 'ACKNOWLEDGED'],
      },
    };

    if (branchId) {
      where.table = {
        branchId,
      };
    }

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
      orderBy: [
        {
          priority: 'desc',
        },
        {
          createdAt: 'asc',
        },
      ],
    });

    return await attachActiveOrderToCalls(calls);
  },

  // Get calls for a table
  async getCallsForTable(tableId: string) {
    const calls = await prisma.waiterCall.findMany({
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

    return calls;
  },

  // Update call notes
  async updateNotes(id: string, notes: string) {
    const call = await prisma.waiterCall.update({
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

    return call;
  },
};
