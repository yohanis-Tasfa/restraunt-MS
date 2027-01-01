import { format } from 'date-fns';
import {
  ReservationStatus,
  type Reservation,
  type ReservationDepositStatus,
} from '../../api/reservations';

export interface ReservationFormState {
  customerFirstName: string;
  customerLastName: string;
  customerPhone: string;
  customerEmail: string;
  reservationDateTime: string;
  guests: string;
  tableIds: string[];
  notes: string;
  depositAmount: string;
  depositMethod: string;
  depositTxRef: string;
}

export function getGraceTimerInfo(reservation: Reservation, nowMs: number) {
  if (
    reservation.status !== ReservationStatus.PENDING &&
    reservation.status !== ReservationStatus.CONFIRMED
  ) {
    return null;
  }

  const resMs = new Date(reservation.reservationDate).getTime();
  if (Number.isNaN(resMs)) return null;

  const graceMs = reservation.graceExpiresAt
    ? new Date(reservation.graceExpiresAt).getTime()
    : resMs + 15 * 60 * 1000;

  if (nowMs < resMs) {
    const minsUntil = Math.ceil((resMs - nowMs) / 60000);
    return {
      phase: 'UPCOMING' as const,
      graceDeadlineMs: graceMs,
      label:
        minsUntil <= 60
          ? `Arrives in ${minsUntil}m`
          : `Hold until ${format(new Date(graceMs), 'HH:mm')}`,
      badgeClass:
        'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300 border border-sky-200 dark:border-sky-800/40',
    };
  }

  if (nowMs <= graceMs) {
    const minsLeft = Math.max(1, Math.ceil((graceMs - nowMs) / 60000));
    return {
      phase: 'IN_GRACE' as const,
      graceDeadlineMs: graceMs,
      label: `15m Hold: ${minsLeft}m left`,
      badgeClass:
        'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700 animate-pulse',
    };
  }

  const minsOverdue = Math.max(1, Math.floor((nowMs - graceMs) / 60000));
  return {
    phase: 'EXPIRED' as const,
    graceDeadlineMs: graceMs,
    label: `Grace Overdue +${minsOverdue}m — Call Guest`,
    badgeClass:
      'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300 dark:border-rose-700 animate-pulse',
  };
}

export function getDepositBadgeClass(status?: ReservationDepositStatus) {
  switch (status) {
    case 'PAID':
      return 'bg-emerald-100 text-emerald-800 dark:bg-[#1e273b] dark:text-emerald-400 border border-amber-200 dark:border-[#283044]';
    case 'PENDING_VERIFICATION':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700';
    case 'APPLIED':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800';
    case 'FORFEITED':
      return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800';
    default:
      return 'bg-gray-100 text-gray-700 dark:bg-[#141b2b] dark:text-gray-400 border border-gray-200 dark:border-[#283044]';
  }
}
