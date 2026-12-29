import crypto from 'crypto';
import { ApiError } from '../../utils/ApiError';
import prisma from '../../config/database';
import { websocketService } from '../websocket.service';
import emailService from '../email.service';

const ALLOWED_DEPOSIT_METHODS = ['TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER', 'CARD'] as const;

export interface ReservationPolicySettings {
  depositRequired: boolean;
  depositAmount: number;
  graceMinutes: number;
}

/**
 * Resolves active reservation deposit & grace period settings.
 * Pre-payment is always enforced for public online bookings.
 */
export async function getReservationPolicySettings(): Promise<ReservationPolicySettings> {
  const rows = await prisma.setting.findMany({
    where: {
      key: {
        in: [
          'reservation.depositRequired',
          'reservation.depositAmount',
          'reservation.graceMinutes',
        ],
      },
    },
  });
  const map = new Map<string, any>();
  rows.forEach((r) => map.set(r.key, r.value));

  const rawAmount = Number(map.get('reservation.depositAmount'));
  const depositAmount = Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : 200;

  const rawGrace = Number(map.get('reservation.graceMinutes'));
  const graceMinutes =
    Number.isFinite(rawGrace) && rawGrace >= 5 ? Math.round(rawGrace) : 15;

  return {
    depositRequired: true,
    depositAmount,
    graceMinutes,
  };
}

export class ReservationPublicService {
  /**
   * Public endpoint: returns branch seat availability across hourly dining slots for a date.
   */
  async getPublicAvailability(params: {
    branchId?: string;
    date: string;
    guests?: number;
  }) {
    const requestedDate = params.date ? new Date(params.date) : new Date();
    if (isNaN(requestedDate.getTime())) {
      throw new ApiError(400, 'Valid reservation date (YYYY-MM-DD) is required');
    }

    const branch = params.branchId
      ? await prisma.branch.findUnique({ where: { id: params.branchId } })
      : await prisma.branch.findFirst({
          where: { isActive: true },
          orderBy: { createdAt: 'asc' },
        });

    if (!branch || !branch.isActive) {
      throw new ApiError(404, 'No active restaurant branch available');
    }

    const guests = Math.max(1, Math.min(20, Number(params.guests || 2)));
    const dateStr = requestedDate.toISOString().slice(0, 10);
    const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
    const dayEnd = new Date(`${dateStr}T23:59:59.999Z`);

    // Run independent table, reservation, and policy lookups in parallel
    const [tables, existingReservations, policy] = await Promise.all([
      prisma.table.findMany({
        where: { branchId: branch.id },
        select: { id: true, number: true, capacity: true },
      }),
      prisma.reservation.findMany({
        where: {
          branchId: branch.id,
          status: { in: ['PENDING', 'CONFIRMED', 'SEATED'] },
          reservationDate: { gte: dayStart, lte: dayEnd },
        },
        select: { reservationDate: true, guests: true },
      }),
      getReservationPolicySettings(),
    ]);

    const totalSeats = tables.reduce((s, t) => s + t.capacity, 0) || 40;
    const openHour = parseInt((branch.openingTime || '08:00').split(':')[0], 10) || 8;
    const closeHour = parseInt((branch.closingTime || '22:00').split(':')[0], 10) || 22;

    const now = new Date();
    const slots: Array<{
      time: string;
      label: string;
      available: boolean;
      remainingSeats: number;
    }> = [];

    for (let hour = openHour; hour < closeHour; hour++) {
      const hh = String(hour).padStart(2, '0');
      const slotDate = new Date(`${dateStr}T${hh}:00:00`);
      const bookedSeats = existingReservations
        .filter((r) => Math.abs(new Date(r.reservationDate).getTime() - slotDate.getTime()) < 90 * 60 * 1000)
        .reduce((sum, r) => sum + r.guests, 0);

      const remainingSeats = Math.max(0, totalSeats - bookedSeats);
      const isFuture = slotDate.getTime() > now.getTime() + 15 * 60 * 1000;

      const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
      const suffix = hour >= 12 ? 'PM' : 'AM';

      slots.push({
        time: `${hh}:00`,
        label: `${displayHour}:00 ${suffix}`,
        available: isFuture && remainingSeats >= guests,
        remainingSeats,
      });
    }

    return {
      branch: {
        id: branch.id,
        name: branch.name,
        address: branch.address,
        phone: branch.phone,
        openingTime: branch.openingTime || '08:00',
        closingTime: branch.closingTime || '22:00',
      },
      depositRequired: policy.depositRequired,
      depositAmount: policy.depositAmount,
      graceMinutes: policy.graceMinutes,
      date: dateStr,
      guests,
      slots,
    };
  }

  /**
   * Public endpoint: creates a table reservation with mandatory pre-payment deposit.
   * No per-phone duplicate limits or repeat no-show blocks apply as long as deposit is submitted.
   */
  async createPublicReservation(data: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    branchId?: string;
    reservationDate: string;
    guests: number;
    notes?: string;
    paymentMethod?: 'TELEBIRR' | 'CBE_BIRR' | 'BANK_TRANSFER' | 'CARD';
    proofImageUrl?: string;
    transactionRef?: string;
  }) {
    if (!data.customerName?.trim() || !data.customerPhone?.trim()) {
      throw new ApiError(400, 'Full name and phone number are required');
    }

    const resDate = new Date(data.reservationDate);
    if (isNaN(resDate.getTime()) || resDate.getTime() <= Date.now()) {
      throw new ApiError(400, 'Reservation date & time must be in the future');
    }

    const guests = parseInt(String(data.guests), 10);
    if (!Number.isFinite(guests) || guests < 1 || guests > 20) {
      throw new ApiError(400, 'Party size must be between 1 and 20 guests');
    }

    const cleanProof = data.proofImageUrl?.trim() || null;
    const cleanTxRef = data.transactionRef?.trim() || null;

    if (!cleanProof && !cleanTxRef) {
      throw new ApiError(
        400,
        'Table reservation deposit proof or transaction reference is required'
      );
    }

    const resolvedMethod = ALLOWED_DEPOSIT_METHODS.includes(
      (data.paymentMethod || 'TELEBIRR') as any
    )
      ? (data.paymentMethod as string)
      : 'TELEBIRR';

    const [branch, policy] = await Promise.all([
      data.branchId
        ? prisma.branch.findUnique({ where: { id: data.branchId } })
        : prisma.branch.findFirst({
            where: { isActive: true },
            orderBy: { createdAt: 'asc' },
          }),
      getReservationPolicySettings(),
    ]);

    if (!branch || !branch.isActive) {
      throw new ApiError(404, 'Restaurant branch is not accepting reservations');
    }

    const graceExpiresAt = new Date(resDate.getTime() + policy.graceMinutes * 60 * 1000);
    const cleanPhone = data.customerPhone.trim();
    const cleanEmail = data.customerEmail?.trim() || undefined;
    const confirmationCode = `RES-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const reservation = await prisma.$transaction(async (tx) => {
      let customer = await tx.customer.findUnique({
        where: { phone: cleanPhone },
      });

      if (!customer && cleanEmail) {
        customer = await tx.customer.findUnique({
          where: { email: cleanEmail },
        });
      }

      if (!customer) {
        const parts = data.customerName.trim().split(/\s+/);
        customer = await tx.customer.create({
          data: {
            firstName: parts[0] || 'Guest',
            lastName: parts.slice(1).join(' ') || 'Reservation',
            phone: cleanPhone,
            email: cleanEmail,
            restaurantId: branch.restaurantId,
          },
        });
      }

      return tx.reservation.create({
        data: {
          confirmationCode,
          source: 'ONLINE',
          customerId: customer.id,
          guestName: data.customerName.trim(),
          guestPhone: cleanPhone,
          guestEmail: cleanEmail || null,
          branchId: branch.id,
          reservationDate: resDate,
          graceExpiresAt,
          guests,
          notes: data.notes?.trim() || null,
          status: 'PENDING',
          depositAmount: policy.depositAmount,
          depositStatus: 'PENDING_VERIFICATION',
          depositMethod: resolvedMethod,
          depositProofUrl: cleanProof,
          depositTxRef: cleanTxRef,
        },
        include: {
          customer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
              email: true,
            },
          },
          branch: {
            select: {
              id: true,
              name: true,
              address: true,
              phone: true,
              restaurantId: true,
            },
          },
        },
      });
    });

    websocketService.emitReservationCreated(
      reservation,
      branch.id,
      branch.restaurantId
    );

    if (cleanEmail && typeof (emailService as any).sendReservationEmail === 'function') {
      (emailService as any)
        .sendReservationEmail(cleanEmail, reservation)
        .catch(() => {});
    }

    return reservation;
  }

  /**
   * Public endpoint: checks booking status by confirmation code (read-only; no self-cancellation).
   */
  async lookupPublicReservation(confirmationCode: string) {
    const cleanCode = confirmationCode?.trim().toUpperCase();
    if (!cleanCode) {
      throw new ApiError(400, 'Confirmation code is required');
    }

    const reservation = await prisma.reservation.findFirst({
      where: { confirmationCode: cleanCode },
      include: {
        customer: {
          select: { firstName: true, lastName: true, phone: true, email: true },
        },
        branch: {
          select: { name: true, address: true, phone: true },
        },
        table: {
          select: { number: true },
        },
      },
    });

    if (!reservation) {
      throw new ApiError(404, 'No reservation found for this confirmation code');
    }

    return {
      confirmationCode: reservation.confirmationCode,
      status: reservation.status,
      source: reservation.source,
      reservationDate: reservation.reservationDate,
      graceExpiresAt: reservation.graceExpiresAt,
      guests: reservation.guests,
      notes: reservation.notes,
      depositAmount: reservation.depositAmount,
      depositStatus: reservation.depositStatus,
      depositMethod: reservation.depositMethod,
      depositTxRef: reservation.depositTxRef,
      depositVerifiedAt: reservation.depositVerifiedAt,
      appliedOrderId: reservation.appliedOrderId,
      guestName: reservation.guestName || null,
      guestPhone: reservation.guestPhone || null,
      guestEmail: reservation.guestEmail || null,
      customerName:
        reservation.guestName?.trim() ||
        `${reservation.customer.firstName} ${reservation.customer.lastName}`.trim(),
      customerPhone: reservation.guestPhone || reservation.customer.phone || null,
      customerEmail: reservation.guestEmail || reservation.customer.email || null,
      branch: reservation.branch,
      tableNumber: reservation.table?.number || null,
    };
  }
}

export const reservationPublicService = new ReservationPublicService();
