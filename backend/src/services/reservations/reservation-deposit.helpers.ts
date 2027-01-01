import {
  PaymentMethod,
  Prisma,
  ReservationDepositStatus,
  ReservationStatus,
} from '@prisma/client';
import prisma from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { round2 } from '../../utils/units';

const RESERVATION_DEPOSIT_INCLUDE = {
  restaurant: { select: { id: true, name: true, phone: true } },
  table: { select: { id: true, number: true, capacity: true } },
  reservationTables: {
    include: { table: { select: { id: true, number: true, capacity: true } } },
  },
} as const;

export function resolveDepositPaymentMethod(raw?: string | null): PaymentMethod {
  const upper = String(raw || '').toUpperCase();
  if (
    upper === 'CASH' ||
    upper === 'CARD' ||
    upper === 'MOBILE' ||
    upper === 'TELEBIRR' ||
    upper === 'CBE_BIRR' ||
    upper === 'BANK_TRANSFER'
  ) {
    return upper as PaymentMethod;
  }
  return 'TELEBIRR';
}

/**
 * Shared transactional helper: credits a verified PAID reservation deposit onto a dining order.
 */
export async function applyDepositInTx(
  tx: Prisma.TransactionClient,
  reservation: {
    id: string;
    confirmationCode?: string | null;
    depositAmount: number;
    depositStatus: ReservationDepositStatus;
    depositMethod?: string | null;
    depositTxRef?: string | null;
    depositVerifiedAt?: Date | null;
    depositVerifiedById?: string | null;
    appliedOrderId?: string | null;
    status: ReservationStatus;
  },
  order: { id: string; total: number },
  staffId?: string
) {
  if (
    reservation.depositStatus !== 'PAID' ||
    reservation.depositAmount <= 0 ||
    reservation.appliedOrderId
  ) {
    return null;
  }

  const completedPayments = await tx.payment.findMany({
    where: { orderId: order.id, status: 'completed' },
    select: { amount: true },
  });
  const paidSoFar = completedPayments.reduce((sum, p) => sum + p.amount, 0);
  const remainingDue = Math.max(0, round2(order.total - paidSoFar));

  if (remainingDue <= 0.01) {
    return null;
  }

  const creditAmount = round2(Math.min(reservation.depositAmount, remainingDue));
  const method = resolveDepositPaymentMethod(reservation.depositMethod);
  const codeLabel = reservation.confirmationCode || reservation.id.slice(0, 8).toUpperCase();

  const payment = await tx.payment.create({
    data: {
      orderId: order.id,
      amount: creditAmount,
      method,
      status: 'completed',
      reference: reservation.confirmationCode || codeLabel,
      transactionRef: reservation.depositTxRef || codeLabel,
      verifiedById: staffId || reservation.depositVerifiedById || undefined,
      verifiedAt: reservation.depositVerifiedAt || new Date(),
      notes: `Table reservation deposit credit (${codeLabel})`,
    },
  });

  await tx.reservation.update({
    where: { id: reservation.id },
    data: {
      depositStatus: 'APPLIED',
      appliedOrderId: order.id,
      status:
        reservation.status === 'CONFIRMED' || reservation.status === 'PENDING'
          ? 'SEATED'
          : reservation.status,
    },
  });

  const settledInFull = paidSoFar + creditAmount >= order.total - 0.01;
  if (settledInFull) {
    await tx.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: 'PAID',
        paymentMethod: method,
      },
    });
  }

  return { payment, creditAmount, settledInFull };
}

/**
 * Automatically finds and applies an eligible pre-paid deposit for an explicit reservationId or tableId.
 */
export async function findAndApplyEligibleDepositInTx(
  tx: Prisma.TransactionClient,
  params: {
    reservationId?: string;
    tableId?: string;
    restaurantId?: string;
    orderId: string;
    orderTotal: number;
    staffId?: string;
  }
) {
  let candidate: any = null;

  if (params.reservationId) {
    candidate = await tx.reservation.findFirst({
      where: {
        id: params.reservationId,
        ...(params.restaurantId ? { restaurantId: params.restaurantId } : {}),
        depositStatus: 'PAID',
        depositAmount: { gt: 0 },
        appliedOrderId: null,
      },
    });
  } else if (params.tableId) {
    const windowStart = new Date(Date.now() - 6 * 60 * 60 * 1000);
    const windowEnd = new Date(Date.now() + 6 * 60 * 60 * 1000);
    candidate = await tx.reservation.findFirst({
      where: {
        ...(params.restaurantId ? { restaurantId: params.restaurantId } : {}),
        depositStatus: 'PAID',
        depositAmount: { gt: 0 },
        appliedOrderId: null,
        status: { in: ['CONFIRMED', 'SEATED'] },
        reservationDate: { gte: windowStart, lte: windowEnd },
        OR: [
          { tableId: params.tableId },
          { reservationTables: { some: { tableId: params.tableId } } },
        ],
      },
      orderBy: { reservationDate: 'asc' },
    });
  }

  if (!candidate) {
    return null;
  }

  return applyDepositInTx(
    tx,
    candidate,
    { id: params.orderId, total: params.orderTotal },
    params.staffId
  );
}

/**
 * Staff action: verifies or rejects a table reservation pre-payment deposit and optionally assigns tables.
 */
export async function verifyReservationDeposit(
  id: string,
  approved: boolean,
  verifierId: string,
  tableIds?: string[],
  reason?: string
) {
  const reservation = await prisma.reservation.findUnique({
    where: { id },
    include: {
      reservationTables: { select: { tableId: true } },
      restaurant: { select: { id: true, name: true, phone: true } },
    },
  });

  if (!reservation) {
    throw new ApiError(404, 'Reservation not found');
  }

  if (reservation.depositStatus === 'PAID' || reservation.depositStatus === 'APPLIED') {
    throw new ApiError(400, 'Reservation deposit has already been verified');
  }

  const existingTableIds = reservation.reservationTables.map((rt) => rt.tableId);
  if (existingTableIds.length === 0 && reservation.tableId) {
    existingTableIds.push(reservation.tableId);
  }

  const cleanTableIds = Array.isArray(tableIds) ? tableIds.filter(Boolean) : [];
  if (approved && cleanTableIds.length > 0) {
    const validTables = await prisma.table.findMany({
      where: { id: { in: cleanTableIds }, restaurantId: reservation.restaurantId },
    });
    if (validTables.length !== cleanTableIds.length) {
      throw new ApiError(400, 'One or more selected tables are invalid');
    }
  }

  return prisma.$transaction(async (tx) => {
    if (approved) {
      let targetTableIds = existingTableIds;

      if (cleanTableIds.length > 0) {
        await tx.reservationTable.deleteMany({ where: { reservationId: id } });
        await tx.reservationTable.createMany({
          data: cleanTableIds.map((tableId) => ({ reservationId: id, tableId })),
        });
        targetTableIds = cleanTableIds;
      }

      if (targetTableIds.length > 0) {
        await tx.table.updateMany({
          where: { id: { in: targetTableIds } },
          data: { status: 'RESERVED' },
        });
      }

      return tx.reservation.update({
        where: { id },
        data: {
          depositStatus: 'PAID',
          status: reservation.status === 'PENDING' ? 'CONFIRMED' : reservation.status,
          depositVerifiedAt: new Date(),
          depositVerifiedById: verifierId,
          tableId: targetTableIds[0] || reservation.tableId,
          notes: reason
            ? `${reservation.notes ? `${reservation.notes}\n` : ''}Deposit verified: ${reason}`.trim()
            : reservation.notes,
        },
        include: RESERVATION_DEPOSIT_INCLUDE,
      });
    }

    if (existingTableIds.length > 0) {
      await tx.table.updateMany({
        where: { id: { in: existingTableIds } },
        data: { status: 'AVAILABLE' },
      });
    }

    return tx.reservation.update({
      where: { id },
      data: {
        depositStatus: 'NONE',
        status: 'CANCELLED',
        notes: `${reservation.notes ? `${reservation.notes}\n` : ''}Deposit rejected${reason ? `: ${reason}` : ''}`.trim(),
      },
      include: RESERVATION_DEPOSIT_INCLUDE,
    });
  });
}

/**
 * Staff action: manually applies a PAID reservation deposit onto an open unpaid dining order.
 */
export async function applyReservationDepositToOrder(
  reservationId: string,
  orderId: string,
  staffId?: string
) {
  return prisma.$transaction(async (tx) => {
    const reservation = await tx.reservation.findUnique({ where: { id: reservationId } });
    if (!reservation) {
      throw new ApiError(404, 'Reservation not found');
    }
    if (
      reservation.depositStatus !== 'PAID' ||
      reservation.depositAmount <= 0 ||
      reservation.appliedOrderId
    ) {
      throw new ApiError(400, 'Reservation does not have an unapplied paid deposit');
    }

    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new ApiError(404, 'Order not found');
    }
    if (order.restaurantId !== reservation.restaurantId) {
      throw new ApiError(400, 'Reservation and order must belong to the same restaurant');
    }
    if (order.paymentStatus === 'PAID') {
      throw new ApiError(400, 'Order is already fully paid');
    }

    const applied = await applyDepositInTx(
      tx,
      reservation,
      { id: order.id, total: order.total },
      staffId
    );
    if (!applied) {
      throw new ApiError(400, 'Order has no remaining balance to credit deposit against');
    }

    return { ...applied, orderId: order.id };
  });
}
