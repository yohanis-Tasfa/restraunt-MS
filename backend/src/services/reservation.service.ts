import crypto from 'crypto';
import {
  PaymentMethod,
  Prisma,
  ReservationDepositStatus,
  ReservationStatus,
} from '@prisma/client';
import { ApiError } from '../utils/ApiError';
import prisma from '../config/database';
import { parsePagination, buildPaginationMeta } from '../utils/pagination';
import { buildDateRangeFilter } from '../utils/dateRange';
import { websocketService } from './websocket.service';
import emailService from './email.service';
import { GatewayProvider, paymentGatewayService } from './payment-gateway.service';
import { loyaltyService } from './loyalty.service';

const ALLOWED_DEPOSIT_METHODS = ['TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER', 'CARD'] as const;

interface CreateReservationData {
  customerId: string;
  branchId: string;
  tableId?: string; // Deprecated: for backward compatibility
  tableIds?: string[]; // New: support multiple tables
  reservationDate: Date;
  guests: number;
  notes?: string;
  depositAmount?: number;
  depositStatus?: ReservationDepositStatus;
  depositMethod?: string;
  depositTxRef?: string;
}

interface UpdateReservationData extends Partial<Omit<CreateReservationData, 'customerId' | 'branchId'>> {}

interface QueryParams {
  page?: number;
  limit?: number;
  branchId?: string;
  customerId?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
}

export class ReservationService {
  /**
   * Resolves active reservation deposit & grace period settings.
   * Pre-payment is always enforced for public online bookings.
   */
  private async getPolicySettings() {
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

  private resolvePaymentMethod(raw?: string | null): PaymentMethod {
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
  async applyDepositInTx(
    tx: Prisma.TransactionClient,
    reservation: {
      id: string;
      confirmationCode?: string | null;
      depositAmount: number;
      depositStatus: ReservationDepositStatus;
      depositMethod?: string | null;
      depositTxRef?: string | null;
      depositGatewayTxRef?: string | null;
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
    const remainingDue = Math.max(0, Math.round((order.total - paidSoFar) * 100) / 100);

    if (remainingDue <= 0.01) {
      return null;
    }

    const creditAmount = Math.round(Math.min(reservation.depositAmount, remainingDue) * 100) / 100;
    const method = this.resolvePaymentMethod(reservation.depositMethod);
    const codeLabel = reservation.confirmationCode || reservation.id.slice(0, 8).toUpperCase();

    const payment = await tx.payment.create({
      data: {
        orderId: order.id,
        amount: creditAmount,
        method,
        status: 'completed',
        reference: reservation.confirmationCode || codeLabel,
        transactionRef:
          reservation.depositTxRef || reservation.depositGatewayTxRef || codeLabel,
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
  async findAndApplyEligibleDepositInTx(
    tx: Prisma.TransactionClient,
    params: {
      reservationId?: string;
      tableId?: string;
      branchId: string;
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
          branchId: params.branchId,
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
          branchId: params.branchId,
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

    return this.applyDepositInTx(
      tx,
      candidate,
      { id: params.orderId, total: params.orderTotal },
      params.staffId
    );
  }

  async getAll(params: QueryParams = {}) {
    const { page: rawPage, limit: rawLimit, branchId, customerId, status, startDate, endDate } = params;
    const { page, limit, skip } = parsePagination(rawPage, rawLimit, 20);

    const where: any = {};

    if (branchId) {
      where.branchId = branchId;
    }

    if (customerId) {
      where.customerId = customerId;
    }

    if (status) {
      where.status = status;
    }

    const resDateFilter = buildDateRangeFilter(startDate, endDate);
    if (resDateFilter) {
      where.reservationDate = resDateFilter;
    }

    const total = await prisma.reservation.count({ where });

    const reservations = await prisma.reservation.findMany({
      where,
      skip,
      take: limit,
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        branch: {
          select: {
            id: true,
            name: true,
            restaurant: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        table: {
          select: {
            id: true,
            number: true,
            capacity: true,
          },
        },
        reservationTables: {
          include: {
            table: {
              select: {
                id: true,
                number: true,
                capacity: true,
              },
            },
          },
        },
      },
      orderBy: { reservationDate: 'desc' },
    });

    return {
      data: reservations,
      pagination: buildPaginationMeta(total, page, limit),
    };
  }

  async getById(id: string) {
    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            address: true,
          },
        },
        branch: {
          select: {
            id: true,
            name: true,
            phone: true,
            address: true,
            restaurant: {
              select: {
                id: true,
                name: true,
                phone: true,
              },
            },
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
        reservationTables: {
          include: {
            table: {
              select: {
                id: true,
                number: true,
                capacity: true,
                status: true,
              },
            },
          },
        },
      },
    });

    if (!reservation) {
      throw new ApiError(404, 'Reservation not found');
    }

    return reservation;
  }

  async create(data: CreateReservationData) {
    // Validate customer
    const customer = await prisma.customer.findUnique({
      where: { id: data.customerId },
    });

    if (!customer) {
      throw new ApiError(404, 'Customer not found');
    }

    // Validate branch
    const branch = await prisma.branch.findUnique({
      where: { id: data.branchId },
    });

    if (!branch) {
      throw new ApiError(404, 'Branch not found');
    }

    // Handle both single tableId and multiple tableIds
    const tableIds = data.tableIds || (data.tableId ? [data.tableId] : []);

    // Validate tables if provided
    if (tableIds.length > 0) {
      const tables = await prisma.table.findMany({
        where: { id: { in: tableIds } },
      });

      if (tables.length !== tableIds.length) {
        throw new ApiError(404, 'One or more tables not found');
      }

      // Validate all tables belong to the branch
      const invalidTables = tables.filter(t => t.branchId !== data.branchId);
      if (invalidTables.length > 0) {
        throw new ApiError(400, 'One or more tables do not belong to this branch');
      }

      // Check for conflicting reservations on any of the tables
      for (const table of tables) {
        const conflict = await this.checkConflict(
          table.id,
          data.reservationDate,
          data.reservationDate
        );

        if (conflict) {
          throw new ApiError(
            400,
            `Table ${table.number} is already reserved for ${new Date(data.reservationDate).toLocaleString()}`
          );
        }
      }
    }

    // Check if reservation date is in the future
    if (new Date(data.reservationDate) < new Date()) {
      throw new ApiError(400, 'Reservation date must be in the future');
    }

    const confirmationCode = `RES-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const policy = await this.getPolicySettings();
    const resDate = new Date(data.reservationDate);
    const graceExpiresAt = new Date(resDate.getTime() + policy.graceMinutes * 60 * 1000);

    // Create reservation with multiple tables
    const reservation = await prisma.reservation.create({
      data: {
        confirmationCode,
        source: 'STAFF',
        customerId: data.customerId,
        branchId: data.branchId,
        tableId: tableIds[0] || null, // Keep first table for backward compatibility
        reservationDate: resDate,
        graceExpiresAt,
        guests: data.guests,
        notes: data.notes,
        status: 'PENDING',
        depositAmount: data.depositAmount ?? 0,
        depositStatus: data.depositStatus ?? 'NONE',
        depositMethod: data.depositMethod || null,
        depositTxRef: data.depositTxRef || null,
        reservationTables: {
          create: tableIds.map(tableId => ({
            tableId,
          })),
        },
      },
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
        branch: {
          select: {
            id: true,
            name: true,
          },
        },
        table: {
          select: {
            id: true,
            number: true,
            capacity: true,
          },
        },
        reservationTables: {
          include: {
            table: {
              select: {
                id: true,
                number: true,
                capacity: true,
              },
            },
          },
        },
      },
    });

    // Update status of all assigned tables to RESERVED
    if (tableIds.length > 0) {
      await prisma.table.updateMany({
        where: { id: { in: tableIds } },
        data: { status: 'RESERVED' },
      });
    }

    return reservation;
  }

  async update(id: string, data: UpdateReservationData) {
    const existing = await prisma.reservation.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new ApiError(404, 'Reservation not found');
    }

    // Can't edit completed/cancelled reservations
    if (['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(existing.status)) {
      throw new ApiError(400, `Cannot edit ${existing.status.toLowerCase()} reservations`);
    }

    // Validate table if being changed
    if (data.tableId && data.tableId !== existing.tableId) {
      const table = await prisma.table.findUnique({
        where: { id: data.tableId },
      });

      if (!table) {
        throw new ApiError(404, 'Table not found');
      }

      if (table.branchId !== existing.branchId) {
        throw new ApiError(400, 'Table does not belong to this branch');
      }

      // Check capacity
      const guests = data.guests || existing.guests;
      if (guests > table.capacity) {
        throw new ApiError(
          400,
          `Table ${table.number} has capacity of ${table.capacity}, but ${guests} guests requested`
        );
      }

      // Check for conflicts
      const reservationDate = data.reservationDate || existing.reservationDate;
      const conflict = await this.checkConflict(data.tableId, reservationDate, reservationDate, id);

      if (conflict) {
        throw new ApiError(
          400,
          `Table ${table.number} is already reserved for ${new Date(reservationDate).toLocaleString()}`
        );
      }

      // Free up old table if changing tables
      if (existing.tableId && existing.tableId !== data.tableId) {
        await prisma.table.update({
          where: { id: existing.tableId },
          data: { status: 'AVAILABLE' },
        });
      }

      // Reserve new table
      await prisma.table.update({
        where: { id: data.tableId },
        data: { status: 'RESERVED' },
      });
    }

    // Validate reservation date if being changed
    if (data.reservationDate) {
      const newDate = new Date(data.reservationDate);
      if (newDate < new Date()) {
        throw new ApiError(400, 'Reservation date must be in the future');
      }
    }

    const reservation = await prisma.reservation.update({
      where: { id },
      data: {
        ...data,
        reservationDate: data.reservationDate ? new Date(data.reservationDate) : undefined,
      },
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
        branch: {
          select: {
            id: true,
            name: true,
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
    });

    return reservation;
  }

  async updateStatus(id: string, status: string) {
    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: {
        reservationTables: {
          select: {
            tableId: true,
          },
        },
      },
    });

    if (!reservation) {
      throw new ApiError(404, 'Reservation not found');
    }

    const validStatuses = ['PENDING', 'CONFIRMED', 'SEATED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];
    if (!validStatuses.includes(status)) {
      throw new ApiError(400, `Invalid status. Must be one of: ${validStatuses.join(', ')}`);
    }

    let nextDepositStatus = reservation.depositStatus;
    if (status === 'NO_SHOW' && reservation.depositStatus === 'PAID') {
      nextDepositStatus = 'FORFEITED';
    } else if (status === 'CANCELLED' && reservation.depositStatus === 'PENDING_VERIFICATION') {
      nextDepositStatus = 'NONE';
    }

    const updated = await prisma.reservation.update({
      where: { id },
      data: {
        status: status as ReservationStatus,
        depositStatus: nextDepositStatus,
      },
    });

    // Get all table IDs for this reservation
    const tableIds = reservation.reservationTables.map(rt => rt.tableId);
    if (tableIds.length === 0 && reservation.tableId) {
      // Fallback to old single-table format
      tableIds.push(reservation.tableId);
    }

    // Update status of all tables based on reservation status
    if (tableIds.length > 0) {
      let tableStatus: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'CLEANING' = 'AVAILABLE';

      if (status === 'CONFIRMED' || status === 'PENDING') {
        tableStatus = 'RESERVED';
      } else if (status === 'SEATED') {
        tableStatus = 'OCCUPIED';
      } else if (['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(status)) {
        tableStatus = 'AVAILABLE';
      }

      await prisma.table.updateMany({
        where: { id: { in: tableIds } },
        data: { status: tableStatus },
      });
    }

    return updated;
  }

  async cancel(id: string, reason?: string) {
    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: {
        reservationTables: {
          select: {
            tableId: true,
          },
        },
      },
    });

    if (!reservation) {
      throw new ApiError(404, 'Reservation not found');
    }

    if (reservation.status === 'COMPLETED') {
      throw new ApiError(400, 'Cannot cancel completed reservations');
    }

    if (reservation.status === 'CANCELLED') {
      throw new ApiError(400, 'Reservation is already cancelled');
    }

    const cancelled = await prisma.reservation.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        notes: reason ? `${reservation.notes || ''}\nCancellation reason: ${reason}` : reservation.notes,
      },
    });

    // Get all table IDs for this reservation and free them up
    const tableIds = reservation.reservationTables.map(rt => rt.tableId);
    if (tableIds.length === 0 && reservation.tableId) {
      // Fallback to old single-table format
      tableIds.push(reservation.tableId);
    }

    if (tableIds.length > 0) {
      await prisma.table.updateMany({
        where: { id: { in: tableIds } },
        data: { status: 'AVAILABLE' },
      });
    }

    return cancelled;
  }

  async delete(id: string) {
    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: {
        reservationTables: {
          select: {
            tableId: true,
          },
        },
      },
    });

    if (!reservation) {
      throw new ApiError(404, 'Reservation not found');
    }

    // Get all table IDs to free them up
    const tableIds = reservation.reservationTables.map(rt => rt.tableId);
    if (tableIds.length === 0 && reservation.tableId) {
      tableIds.push(reservation.tableId);
    }

    // Delete the reservation (cascades to reservationTables automatically)
    await prisma.reservation.delete({
      where: { id },
    });

    // Free up all tables
    if (tableIds.length > 0) {
      await prisma.table.updateMany({
        where: { id: { in: tableIds } },
        data: { status: 'AVAILABLE' },
      });
    }

    return { message: 'Reservation deleted successfully' };
  }

  async getUpcoming(branchId: string, days: number = 7) {
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + days);

    const reservations = await prisma.reservation.findMany({
      where: {
        branchId,
        reservationDate: {
          gte: startDate,
          lte: endDate,
        },
        status: { in: ['PENDING', 'CONFIRMED'] },
      },
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
        table: {
          select: {
            id: true,
            number: true,
          },
        },
      },
      orderBy: { reservationDate: 'asc' },
    });

    return reservations;
  }

  private async checkConflict(
    tableId: string,
    startTime: Date,
    endTime: Date,
    excludeReservationId?: string
  ): Promise<boolean> {
    // Add buffer time (e.g., 2 hours) for each reservation
    const bufferHours = 2;
    const start = new Date(startTime);
    start.setHours(start.getHours() - bufferHours);
    const end = new Date(endTime);
    end.setHours(end.getHours() + bufferHours);

    const where: any = {
      tableId,
      status: { in: ['PENDING', 'CONFIRMED', 'SEATED'] },
      reservationDate: {
        gte: start,
        lte: end,
      },
    };

    if (excludeReservationId) {
      where.id = { not: excludeReservationId };
    }

    const conflicting = await prisma.reservation.findFirst({ where });

    return !!conflicting;
  }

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
    const tables = await prisma.table.findMany({
      where: { branchId: branch.id },
      select: { id: true, number: true, capacity: true },
    });
    const totalSeats = tables.reduce((s, t) => s + t.capacity, 0) || 40;

    const dateStr = requestedDate.toISOString().slice(0, 10);
    const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
    const dayEnd = new Date(`${dateStr}T23:59:59.999Z`);

    const existingReservations = await prisma.reservation.findMany({
      where: {
        branchId: branch.id,
        status: { in: ['PENDING', 'CONFIRMED', 'SEATED'] },
        reservationDate: { gte: dayStart, lte: dayEnd },
      },
      select: { reservationDate: true, guests: true },
    });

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

    const policy = await this.getPolicySettings();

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
    paymentMode?: 'MANUAL_PROOF' | 'GATEWAY';
    paymentMethod?: 'TELEBIRR' | 'CBE_BIRR' | 'BANK_TRANSFER' | 'CARD';
    proofImageUrl?: string;
    transactionRef?: string;
    provider?: GatewayProvider;
    callbackUrl?: string;
    returnUrl?: string;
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

    const isGateway = data.paymentMode === 'GATEWAY';
    const provider: GatewayProvider = data.provider || 'CHAPA';
    const cleanProof = data.proofImageUrl?.trim() || null;
    const cleanTxRef = data.transactionRef?.trim() || null;

    if (!isGateway && !cleanProof && !cleanTxRef) {
      throw new ApiError(
        400,
        'Table reservation deposit proof or transaction reference is required'
      );
    }

    const resolvedMethod = isGateway
      ? provider === 'TELEBIRR_API'
        ? 'TELEBIRR'
        : provider === 'CBE_BIRR_API'
        ? 'CBE_BIRR'
        : 'CARD'
      : ALLOWED_DEPOSIT_METHODS.includes((data.paymentMethod || 'TELEBIRR') as any)
      ? (data.paymentMethod as string)
      : 'TELEBIRR';

    const branch = data.branchId
      ? await prisma.branch.findUnique({ where: { id: data.branchId } })
      : await prisma.branch.findFirst({
          where: { isActive: true },
          orderBy: { createdAt: 'asc' },
        });

    if (!branch || !branch.isActive) {
      throw new ApiError(404, 'Restaurant branch is not accepting reservations');
    }

    const policy = await this.getPolicySettings();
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

    let gateway: {
      provider: GatewayProvider;
      txRef: string;
      sandbox: boolean;
      checkoutUrl: string | null;
    } | null = null;

    if (isGateway) {
      try {
        gateway = await paymentGatewayService.initializeReservationCheckout(
          reservation,
          provider,
          data.callbackUrl,
          data.returnUrl
        );
      } catch (err) {
        await prisma.reservation.delete({ where: { id: reservation.id } }).catch(() => {});
        throw err;
      }
    }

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

    return {
      ...reservation,
      depositGatewayTxRef: gateway?.txRef || reservation.depositGatewayTxRef,
      gateway,
    };
  }

  /**
   * Staff action: verifies or rejects a table reservation pre-payment deposit and optionally assigns tables.
   */
  async verifyDeposit(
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
        customer: { select: { id: true, firstName: true, lastName: true, phone: true } },
        branch: { select: { id: true, name: true, phone: true, restaurantId: true } },
      },
    });

    if (!reservation) {
      throw new ApiError(404, 'Reservation not found');
    }

    if (reservation.depositStatus === 'PAID' || reservation.depositStatus === 'APPLIED') {
      throw new ApiError(400, 'Reservation deposit has already been verified');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existingTableIds = reservation.reservationTables.map((rt) => rt.tableId);
      if (existingTableIds.length === 0 && reservation.tableId) {
        existingTableIds.push(reservation.tableId);
      }

      if (approved) {
        const cleanTableIds = Array.isArray(tableIds) ? tableIds.filter(Boolean) : [];
        let targetTableIds = existingTableIds;

        if (cleanTableIds.length > 0) {
          const validTables = await tx.table.findMany({
            where: { id: { in: cleanTableIds }, branchId: reservation.branchId },
          });
          if (validTables.length !== cleanTableIds.length) {
            throw new ApiError(400, 'One or more selected tables are invalid for this branch');
          }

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
          include: {
            customer: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
            branch: { select: { id: true, name: true, phone: true } },
            table: { select: { id: true, number: true, capacity: true } },
            reservationTables: {
              include: { table: { select: { id: true, number: true, capacity: true } } },
            },
          },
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
        include: {
          customer: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
          branch: { select: { id: true, name: true, phone: true } },
          table: { select: { id: true, number: true, capacity: true } },
          reservationTables: {
            include: { table: { select: { id: true, number: true, capacity: true } } },
          },
        },
      });
    });

    return updated;
  }

  /**
   * Staff action: manually applies a PAID reservation deposit onto an open unpaid dining order.
   */
  async applyDepositToOrder(reservationId: string, orderId: string, staffId?: string) {
    const result = await prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.findUnique({ where: { id: reservationId } });
      if (!reservation) {
        throw new ApiError(404, 'Reservation not found');
      }
      if (reservation.depositStatus !== 'PAID' || reservation.depositAmount <= 0 || reservation.appliedOrderId) {
        throw new ApiError(400, 'Reservation does not have an unapplied paid deposit');
      }

      const order = await tx.order.findUnique({ where: { id: orderId } });
      if (!order) {
        throw new ApiError(404, 'Order not found');
      }
      if (order.branchId !== reservation.branchId) {
        throw new ApiError(400, 'Reservation and order must belong to the same branch');
      }
      if (order.paymentStatus === 'PAID') {
        throw new ApiError(400, 'Order is already fully paid');
      }

      const applied = await this.applyDepositInTx(
        tx,
        reservation,
        { id: order.id, total: order.total },
        staffId
      );
      if (!applied) {
        throw new ApiError(400, 'Order has no remaining balance to credit deposit against');
      }

      return { ...applied, orderId: order.id, customerId: order.customerId };
    });

    if (result.settledInFull && result.customerId) {
      loyaltyService.awardPointsForPaidOrder(result.orderId).catch(() => {});
    }

    return result;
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
          select: { firstName: true, lastName: true, phone: true },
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
      customerName: `${reservation.customer.firstName} ${reservation.customer.lastName}`.trim(),
      branch: reservation.branch,
      tableNumber: reservation.table?.number || null,
    };
  }
}
