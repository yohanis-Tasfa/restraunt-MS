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
import {
  getReservationPolicySettings,
  reservationPublicService,
} from './reservations/reservation-public.service';

interface CreateReservationData {
  customerId: string;
  guestName?: string;
  guestPhone?: string;
  guestEmail?: string;
  restaurantId?: string;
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

interface UpdateReservationData extends Partial<Omit<CreateReservationData, 'customerId' | 'restaurantId'>> {}

interface QueryParams {
  page?: number;
  limit?: number;
  restaurantId?: string;
  customerId?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
}

export class ReservationService {
  private async getPolicySettings() {
    return getReservationPolicySettings();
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
  async findAndApplyEligibleDepositInTx(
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

    return this.applyDepositInTx(
      tx,
      candidate,
      { id: params.orderId, total: params.orderTotal },
      params.staffId
    );
  }

  async getAll(params: QueryParams = {}) {
    const { page: rawPage, limit: rawLimit, restaurantId, customerId, status, startDate, endDate } = params;
    const { page, limit, skip } = parsePagination(rawPage, rawLimit, 20);

    const where: any = {};

    if (restaurantId) {
      where.restaurantId = restaurantId;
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

    const [total, reservations] = await Promise.all([
      prisma.reservation.count({ where }),
      prisma.reservation.findMany({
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
          restaurant: {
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
        orderBy: { reservationDate: 'desc' },
      }),
    ]);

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
        restaurant: {
          select: {
            id: true,
            name: true,
            phone: true,
            address: true,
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

    // Resolve restaurant
    const restaurant = data.restaurantId
      ? await prisma.restaurant.findUnique({ where: { id: data.restaurantId } })
      : await prisma.restaurant.findFirst({ orderBy: { createdAt: 'asc' } });

    if (!restaurant) {
      throw new ApiError(404, 'Restaurant not found');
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

      // Validate all tables belong to the restaurant
      const invalidTables = tables.filter(t => t.restaurantId !== restaurant.id);
      if (invalidTables.length > 0) {
        throw new ApiError(400, 'One or more tables do not belong to this restaurant');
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
        guestName:
          data.guestName?.trim() ||
          `${customer.firstName} ${customer.lastName}`.trim(),
        guestPhone: data.guestPhone?.trim() || customer.phone || null,
        guestEmail: data.guestEmail?.trim() || customer.email || null,
        restaurantId: restaurant.id,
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
        restaurant: {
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

      if (table.restaurantId !== existing.restaurantId) {
        throw new ApiError(400, 'Table does not belong to this restaurant');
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
        restaurant: {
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

  async getUpcoming(restaurantId?: string, days: number = 7) {
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + days);

    const reservations = await prisma.reservation.findMany({
      where: {
        ...(restaurantId ? { restaurantId } : {}),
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

  async getPublicAvailability(params: {
    restaurantId?: string;
    date: string;
    guests?: number;
  }) {
    return reservationPublicService.getPublicAvailability(params);
  }

  async createPublicReservation(data: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    restaurantId?: string;
    reservationDate: string;
    guests: number;
    notes?: string;
    paymentMethod?: 'TELEBIRR' | 'CBE_BIRR' | 'BANK_TRANSFER' | 'CARD';
    proofImageUrl?: string;
    transactionRef?: string;
  }) {
    return reservationPublicService.createPublicReservation(data);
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

    const updated = await prisma.$transaction(async (tx) => {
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
          include: {
            customer: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
            restaurant: { select: { id: true, name: true, phone: true } },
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
          restaurant: { select: { id: true, name: true, phone: true } },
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
      if (order.restaurantId !== reservation.restaurantId) {
        throw new ApiError(400, 'Reservation and order must belong to the same restaurant');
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

    return result;
  }

  async lookupPublicReservation(confirmationCode: string) {
    return reservationPublicService.lookupPublicReservation(confirmationCode);
  }
}
