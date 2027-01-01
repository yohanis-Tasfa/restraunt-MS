import prisma from '../../config/database';
import { SettingKeys, settingService } from '../setting.service';

export const WAITER_CALL_COOLDOWN_SECONDS = 60;
export const FAKE_CALL_BLOCK_DURATION_MS = 2 * 60 * 60 * 1000; // 2 hours

export interface CallerInfo {
  deviceId?: string;
  ip?: string;
  ua?: string;
}

export const WAITER_CALL_CREATE_INCLUDE = {
  session: true,
  table: {
    select: {
      id: true,
      number: true,
      capacity: true,
      restaurantId: true,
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
} as const;

// Track last notification/bump timestamp per active WaiterCall id (no DB migration required)
export const lastNotifiedAtByCallId = new Map<string, number>();
// Remember caller fingerprint associated with each WaiterCall & session for 1-tap fake-call blocking
export const callCallerMap = new Map<string, CallerInfo>();
// In-memory blocked device/client timestamps (hydrated lazily from SettingKeys.WAITER_CALL_BLOCKED_CALLERS)
let blockedCallersCache: Map<string, number> | null = null;
// Serializes concurrent createCall requests per (tableId, requestType) so rapid taps never insert duplicate PENDING rows
const activeCallLocks = new Map<string, Promise<void>>();

export async function withCallLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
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

export function getCallerBlockKey(info?: CallerInfo): string | null {
  if (!info) return null;
  if (info.deviceId && info.deviceId.trim().length > 0) {
    return `dev:${info.deviceId.trim()}`;
  }
  if (info.ip && info.ip !== 'unknown') {
    return `ipua:${info.ip}:${(info.ua || '').slice(0, 60)}`;
  }
  return null;
}

export async function getBlockedCallers(): Promise<Map<string, number>> {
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

export async function persistBlockedCallers(map: Map<string, number>) {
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

export async function attachActiveOrderToCalls<T extends { tableId: string; selectedItems?: any }>(
  calls: T[]
) {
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
