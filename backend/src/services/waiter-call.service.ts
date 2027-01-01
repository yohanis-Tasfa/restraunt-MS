import prisma from '../config/database';
import { ApiError } from '../utils/ApiError';
import { websocketService } from './websocket.service';
import {
  attachActiveOrderToCalls,
  callCallerMap,
  CallerInfo,
  FAKE_CALL_BLOCK_DURATION_MS,
  getBlockedCallers,
  getCallerBlockKey,
  lastNotifiedAtByCallId,
  persistBlockedCallers,
  WAITER_CALL_COOLDOWN_SECONDS,
  WAITER_CALL_CREATE_INCLUDE,
  withCallLock,
} from './waiter-calls/waiter-call-state.helpers';
import {
  getActiveCalls,
  getAllCalls,
  getCallById,
  getCallsForSession,
  getCallsForTable,
  getCallsForWaiter,
  getCallStats,
  getPendingCallsByRestaurant,
  updateCallNotes,
} from './waiter-calls/waiter-call-queries';

interface CreateCallData {
  sessionId: string;
  requestType: 'ASSISTANCE' | 'ORDER_READY' | 'BILL_REQUEST' | 'CANCEL_REQUEST' | 'OTHER';
  selectedItems?: any; // JSON data of selected menu items or order metadata
  callerInfo?: CallerInfo;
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
        include: WAITER_CALL_CREATE_INCLUDE,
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
          include: WAITER_CALL_CREATE_INCLUDE,
        });

        lastNotifiedAtByCallId.set(bumpedCall.id, Date.now());
        if (callerInfo) {
          callCallerMap.set(bumpedCall.id, callerInfo);
        }

        const [enrichedBumped] = await attachActiveOrderToCalls([bumpedCall]);
        websocketService.emitWaiterCallBumped(enrichedBumped, bumpedCall.table.restaurantId);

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

      // If no waiter assigned to table, find any available waiter
      let waiterId = session.table.assignedWaiter?.id;

      if (!waiterId) {
        const availableWaiter = await prisma.user.findFirst({
          where: {
            restaurantId: session.table.restaurantId,
            isActive: true,
            role: {
              name: {
                in: ['Waiter', 'Server', 'Manager', 'Admin', 'Super Admin'],
              },
            },
          },
          select: { id: true },
        });

        if (!availableWaiter) {
          throw new Error('No waiters available. Please contact staff.');
        }

        waiterId = availableWaiter.id;
      }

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
        include: WAITER_CALL_CREATE_INCLUDE,
      });

      const [enrichedCall] = await attachActiveOrderToCalls([call]);
      lastNotifiedAtByCallId.set(call.id, Date.now());
      if (callerInfo) {
        callCallerMap.set(call.id, callerInfo);
      }

      websocketService.emitWaiterCallCreated(enrichedCall, call.table.restaurantId);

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
                  status: {
                    in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'HANDED_OVER', 'SERVED'],
                  },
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
                  notes:
                    (selectedItems as any)?.notes || 'Customer requested bill via digital table menu',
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

  getCallById,
  getCallsForWaiter,
  getCallsForSession,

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
            restaurantId: true,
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

    const [enriched] = await attachActiveOrderToCalls([call]);
    if (status === 'ACKNOWLEDGED') {
      websocketService.emitWaiterCallAcknowledged(enriched, call.table.restaurantId);
    } else if (status === 'COMPLETED') {
      websocketService.emitWaiterCallCompleted(enriched, call.table.restaurantId);
    } else {
      websocketService.emitWaiterCallUpdated(enriched, call.table.restaurantId);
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
            restaurantId: true,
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

    websocketService.emitWaiterCallCancelled(call, call.table.restaurantId);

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
            restaurantId: true,
          },
        },
      },
    });

    if (!existing) {
      throw new ApiError(404, 'Waiter call not found');
    }

    const noteText =
      reason?.trim() || `Marked as fake/prank call by ${staffName || 'staff'}`;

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
            restaurantId: true,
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

    websocketService.emitWaiterCallCancelled(call, call.table.restaurantId);

    return call;
  },

  getPendingCallsByRestaurant,
  getCallStats,
  getAllCalls,
  getActiveCalls,
  getCallsForTable,
  updateNotes: updateCallNotes,
};
