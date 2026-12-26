import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';

export type CallRequestType =
  | 'ASSISTANCE'
  | 'ORDER_READY'
  | 'BILL_REQUEST'
  | 'CANCEL_REQUEST'
  | 'OTHER';

const COOLDOWN_TYPES: CallRequestType[] = [
  'ASSISTANCE',
  'ORDER_READY',
  'BILL_REQUEST',
  'CANCEL_REQUEST',
  'OTHER',
];

function getStorageKey(scopeKey: string, type: CallRequestType): string {
  return `rms_waiter_cooldown_${scopeKey}_${type}`;
}

function readEndTimestamp(scopeKey: string, type: CallRequestType): number {
  try {
    const raw = window.sessionStorage.getItem(getStorageKey(scopeKey, type));
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeEndTimestamp(scopeKey: string, type: CallRequestType, endsAtMs: number) {
  try {
    if (endsAtMs <= Date.now()) {
      window.sessionStorage.removeItem(getStorageKey(scopeKey, type));
    } else {
      window.sessionStorage.setItem(getStorageKey(scopeKey, type), String(endsAtMs));
    }
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}

/**
 * Tracks 60s waiter-call cooldowns per request type with live per-second countdowns
 * and handles HTTP 429 rate-limit / prank-block responses consistently.
 */
export function useWaiterCallCooldown(scopeKey = 'default') {
  const computeRemainingMap = useCallback((): Record<CallRequestType, number> => {
    const now = Date.now();
    const map = {} as Record<CallRequestType, number>;
    for (const t of COOLDOWN_TYPES) {
      const endsAt = readEndTimestamp(scopeKey, t);
      const rem = endsAt > now ? Math.ceil((endsAt - now) / 1000) : 0;
      map[t] = rem;
      if (rem === 0 && endsAt > 0) {
        writeEndTimestamp(scopeKey, t, 0);
      }
    }
    return map;
  }, [scopeKey]);

  const [remainingByType, setRemainingByType] = useState<Record<CallRequestType, number>>(
    computeRemainingMap
  );

  useEffect(() => {
    setRemainingByType(computeRemainingMap());
  }, [computeRemainingMap]);

  useEffect(() => {
    const hasActive = Object.values(remainingByType).some((v) => v > 0);
    if (!hasActive) return;

    const timer = window.setInterval(() => {
      setRemainingByType(computeRemainingMap());
    }, 1000);

    return () => window.clearInterval(timer);
  }, [remainingByType, computeRemainingMap]);

  const startCooldown = useCallback(
    (type: CallRequestType, seconds = 60) => {
      const clamped = Math.max(1, seconds);
      writeEndTimestamp(scopeKey, type, Date.now() + clamped * 1000);
      setRemainingByType(computeRemainingMap());
    },
    [scopeKey, computeRemainingMap]
  );

  const getRemainingSeconds = useCallback(
    (type: CallRequestType): number => remainingByType[type] || 0,
    [remainingByType]
  );

  const handleCallError = useCallback(
    (err: any, type: CallRequestType, fallbackMessage?: string) => {
      const status = err?.response?.status;
      const data = err?.response?.data;
      const message = data?.message || err?.message || fallbackMessage || 'Failed to notify waiter.';

      if (status === 429 && data?.code === 'WAITER_CALL_COOLDOWN') {
        const retrySec = Number(data?.retryAfterSeconds) || 60;
        startCooldown(type, retrySec);
        toast(message, { duration: 4000 });
        return;
      }

      if (status === 429 && data?.code === 'CALLER_BLOCKED') {
        toast.error(message, { duration: 6000 });
        return;
      }

      toast.error(message);
    },
    [startCooldown]
  );

  return {
    remainingByType,
    getRemainingSeconds,
    startCooldown,
    handleCallError,
  };
}
