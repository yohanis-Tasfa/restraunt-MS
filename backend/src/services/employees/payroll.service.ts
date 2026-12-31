import { PayrollStatus } from '@prisma/client';
import prisma from '../../config/database';
import { buildDateRangeFilter } from '../../utils/dateRange';
import { parsePagination, buildPaginationMeta } from '../../utils/pagination';

export const payrollAndAttendanceService = {
  async createPayroll(data: {
    employeeId: string;
    period: Date;
    basicSalary: number;
    allowances?: number;
    deductions?: number;
    overtime?: number;
    notes?: string;
  }) {
    const netSalary =
      data.basicSalary +
      (data.allowances || 0) +
      (data.overtime || 0) -
      (data.deductions || 0);

    return prisma.payroll.create({
      data: {
        employeeId: data.employeeId,
        period: data.period,
        basicSalary: data.basicSalary,
        allowances: data.allowances || 0,
        deductions: data.deductions || 0,
        overtime: data.overtime || 0,
        netSalary,
        notes: data.notes,
      },
      include: {
        employee: {
          include: {
            user: {
              select: { firstName: true, lastName: true, email: true },
            },
          },
        },
      },
    });
  },

  async getPayrolls(filters?: {
    employeeId?: string;
    period?: Date;
    status?: PayrollStatus;
    page?: number;
    limit?: number;
  }) {
    const { page, limit, skip } = parsePagination(filters?.page, filters?.limit, 50);

    const where: any = {};
    if (filters?.employeeId) where.employeeId = filters.employeeId;
    if (filters?.period) where.period = filters.period;
    if (filters?.status) where.status = filters.status;

    const [payrolls, total] = await Promise.all([
      prisma.payroll.findMany({
        where,
        skip,
        take: limit,
        include: {
          employee: {
            include: {
              user: { select: { firstName: true, lastName: true, email: true } },
            },
          },
        },
        orderBy: { period: 'desc' },
      }),
      prisma.payroll.count({ where }),
    ]);

    return {
      payrolls,
      ...buildPaginationMeta(total, page, limit),
    };
  },

  async updatePayrollStatus(id: string, status: PayrollStatus, managerId?: string) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.payroll.findUnique({ where: { id } });
      if (!existing) {
        throw new Error('Payroll record not found');
      }

      const payroll = await tx.payroll.update({
        where: { id },
        data: {
          status,
          paidAt: status === 'PAID' ? existing.paidAt || new Date() : null,
        },
        include: {
          employee: {
            include: {
              user: { select: { id: true, firstName: true, lastName: true, email: true } },
            },
          },
        },
      });

      if (status === 'PAID' && existing.status !== 'PAID') {
        let expenseUserId = managerId;
        if (!expenseUserId) {
          const adminOrManager = await tx.user.findFirst({
            where: {
              role: { name: { in: ['Manager', 'Admin', 'Owner', 'Super Admin'] } },
            },
            select: { id: true },
          });
          expenseUserId = adminOrManager?.id || payroll.employee.userId;
        }

        const employeeName = payroll.employee?.user
          ? `${payroll.employee.user.firstName} ${payroll.employee.user.lastName}`
          : 'Staff';
        const periodStr = payroll.period
          ? new Date(payroll.period).toISOString().slice(0, 7)
          : '';
        const reference = `PAY-${payroll.id.slice(-6).toUpperCase()}`;

        const existingExpense = await tx.expense.findFirst({
          where: { reference, category: 'Payroll' },
          select: { id: true },
        });

        if (!existingExpense) {
          await tx.expense.create({
            data: {
              category: 'Payroll',
              amount: payroll.netSalary,
              description: `Salary payout: ${employeeName} (${periodStr})`,
              reference,
              date: new Date(),
              status: 'APPROVED',
              userId: expenseUserId,
            },
          });
        }
      }

      return payroll;
    });
  },

  async getAttendance(filters?: {
    userId?: string;
    startDate?: Date;
    endDate?: Date;
    page?: number;
    limit?: number;
  }) {
    const { page, limit, skip } = parsePagination(filters?.page, filters?.limit, 50);

    const where: any = {};
    if (filters?.userId) where.userId = filters.userId;
    const dateFilter = buildDateRangeFilter(filters?.startDate, filters?.endDate);
    if (dateFilter) where.date = dateFilter;

    const [attendance, total] = await Promise.all([
      prisma.attendance.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
        orderBy: { date: 'desc' },
      }),
      prisma.attendance.count({ where }),
    ]);

    return {
      attendance,
      ...buildPaginationMeta(total, page, limit),
    };
  },

  async markAttendance(data: {
    userId: string;
    date: Date;
    checkIn?: Date;
    checkOut?: Date;
    status: string;
    notes?: string;
  }) {
    return prisma.attendance.upsert({
      where: {
        userId_date: { userId: data.userId, date: data.date },
      },
      update: {
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        status: data.status as any,
        notes: data.notes,
      },
      create: {
        userId: data.userId,
        date: data.date,
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        status: data.status as any,
        notes: data.notes,
      },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
  },
};
