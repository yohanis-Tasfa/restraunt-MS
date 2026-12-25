import { EmploymentType, EmployeeStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import emailService from './email.service';
import prisma from '../config/database';
import { parsePagination, buildPaginationMeta } from '../utils/pagination';
import { payrollAndAttendanceService } from './employees/payroll.service';

export const employeeService = {
  // Create a new employee
  async createEmployee(data: {
    email: string;
    username: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    roleId: string;
    restaurantId?: string;
    branchId?: string;
    employeeCode: string;
    department: string;
    position: string;
    employmentType: EmploymentType;
    salary: number;
    hireDate: Date | string;
    contractEndDate?: Date | string;
    emergencyContact?: string;
    emergencyPhone?: string;
    bankAccount?: string;
    taxNumber?: string;
    sendEmail?: boolean;
  }) {
    const hashedPassword = await bcrypt.hash(data.password, 10);

    // Clean branchId
    const cleanBranchId = data.branchId && data.branchId.trim() ? data.branchId.trim() : undefined;

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: data.email.trim().toLowerCase() },
    });
    if (existingUser) {
      throw new Error(`Email ${data.email} is already registered`);
    }

    // Auto-resolve unique username
    let finalUsername = data.username?.trim() || data.email.split('@')[0];
    const existingUsername = await prisma.user.findUnique({
      where: { username: finalUsername },
    });
    if (existingUsername) {
      finalUsername = `${finalUsername}_${Math.floor(Math.random() * 899 + 100)}`;
    }

    // Auto-resolve unique employee code
    let finalCode = data.employeeCode?.trim() || `EMP-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 90 + 10)}`;
    const existingCode = await prisma.employee.findUnique({
      where: { employeeCode: finalCode },
    });
    if (existingCode) {
      finalCode = `EMP-${Date.now().toString().slice(-6)}`;
    }

    // Convert date strings to Date objects
    const hireDate = typeof data.hireDate === 'string' ? new Date(data.hireDate) : data.hireDate;
    const contractEndDate = data.contractEndDate 
      ? (typeof data.contractEndDate === 'string' ? new Date(data.contractEndDate) : data.contractEndDate)
      : undefined;

    // Create user and employee in a transaction
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: data.email.trim().toLowerCase(),
          username: finalUsername,
          password: hashedPassword,
          firstName: data.firstName.trim(),
          lastName: data.lastName.trim(),
          phone: data.phone?.trim() || null,
          roleId: data.roleId,
          restaurantId: data.restaurantId || null,
          branchId: cleanBranchId || null,
        },
      });

      const employee = await tx.employee.create({
        data: {
          userId: user.id,
          employeeCode: finalCode,
          department: data.department,
          position: data.position,
          employmentType: data.employmentType,
          salary: data.salary,
          hireDate: hireDate,
          contractEndDate: contractEndDate,
          emergencyContact: data.emergencyContact,
          emergencyPhone: data.emergencyPhone,
          bankAccount: data.bankAccount,
          taxNumber: data.taxNumber,
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              username: true,
              firstName: true,
              lastName: true,
              phone: true,
              isActive: true,
              role: {
                select: {
                  id: true,
                  name: true,
                },
              },
              branch: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      });

      return employee;
    });

    if (data.sendEmail !== false && result?.user?.email) {
      emailService
        .sendWelcomeCredentials({
          email: result.user.email,
          name: `${result.user.firstName} ${result.user.lastName}`.trim(),
          username: result.user.username,
          password: data.password,
          roleName: result.user.role?.name || data.position || 'Staff',
          branchName: result.user.branch?.name || null,
          restaurantName: null,
        })
        .catch((err) => console.error('[EmployeeService] Error sending welcome email:', err));
    }

    return result;
  },

  // Get all employees
  async getAllEmployees(filters?: {
    department?: string;
    status?: EmployeeStatus;
    employmentType?: EmploymentType;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const { page, limit, skip } = parsePagination(filters?.page, filters?.limit, 50);

    const where: any = {};

    if (filters?.department) {
      where.department = filters.department;
    }

    if (filters?.status) {
      where.status = filters.status;
    }

    if (filters?.employmentType) {
      where.employmentType = filters.employmentType;
    }

    if (filters?.search) {
      where.OR = [
        { employeeCode: { contains: filters.search, mode: 'insensitive' } },
        { position: { contains: filters.search, mode: 'insensitive' } },
        { user: { firstName: { contains: filters.search, mode: 'insensitive' } } },
        { user: { lastName: { contains: filters.search, mode: 'insensitive' } } },
        { user: { email: { contains: filters.search, mode: 'insensitive' } } },
      ];
    }

    const [employees, total] = await Promise.all([
      prisma.employee.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              username: true,
              firstName: true,
              lastName: true,
              phone: true,
              isActive: true,
              role: {
                select: {
                  id: true,
                  name: true,
                },
              },
              branch: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      prisma.employee.count({ where }),
    ]);

    return {
      employees,
      ...buildPaginationMeta(total, page, limit),
    };
  },

  // Get employee by ID
  async getEmployeeById(id: string) {
    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            username: true,
            firstName: true,
            lastName: true,
            phone: true,
            isActive: true,
            role: {
              select: {
                id: true,
                name: true,
              },
            },
            branch: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        payrolls: {
          orderBy: {
            period: 'desc',
          },
          take: 12, // Last 12 months
        },
      },
    });

    if (!employee) {
      throw new Error('Employee not found');
    }

    return employee;
  },

  // Update employee
  async updateEmployee(
    id: string,
    data: {
      department?: string;
      position?: string;
      employmentType?: EmploymentType;
      salary?: number;
      contractEndDate?: Date;
      emergencyContact?: string;
      emergencyPhone?: string;
      bankAccount?: string;
      taxNumber?: string;
      status?: EmployeeStatus;
      // User fields
      firstName?: string;
      lastName?: string;
      phone?: string;
      email?: string;
      isActive?: boolean;
    }
  ) {
    const employee = await prisma.employee.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!employee) {
      throw new Error('Employee not found');
    }

    // Update in transaction
    const result = await prisma.$transaction(async (tx) => {
      // Update user if user fields are provided
      if (
        data.firstName ||
        data.lastName ||
        data.phone ||
        data.email ||
        data.isActive !== undefined
      ) {
        await tx.user.update({
          where: { id: employee.userId },
          data: {
            firstName: data.firstName,
            lastName: data.lastName,
            phone: data.phone,
            email: data.email,
            isActive: data.isActive,
          },
        });
      }

      // Update employee
      const updatedEmployee = await tx.employee.update({
        where: { id },
        data: {
          department: data.department,
          position: data.position,
          employmentType: data.employmentType,
          salary: data.salary,
          contractEndDate: data.contractEndDate,
          emergencyContact: data.emergencyContact,
          emergencyPhone: data.emergencyPhone,
          bankAccount: data.bankAccount,
          taxNumber: data.taxNumber,
          status: data.status,
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              username: true,
              firstName: true,
              lastName: true,
              phone: true,
              isActive: true,
              role: {
                select: {
                  id: true,
                  name: true,
                },
              },
              branch: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      });

      return updatedEmployee;
    });

    return result;
  },

  // Delete employee
  async deleteEmployee(id: string) {
    const employee = await prisma.employee.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!employee) {
      throw new Error('Employee not found');
    }

    // Delete in transaction (user will cascade delete employee)
    await prisma.user.delete({
      where: { id: employee.userId },
    });

    return { message: 'Employee deleted successfully' };
  },

  // Get employee statistics
  async getEmployeeStats() {
    const [total, active, onLeave, byDepartment, byEmploymentType] = await Promise.all([
      prisma.employee.count(),
      prisma.employee.count({ where: { status: 'ACTIVE' } }),
      prisma.employee.count({ where: { status: 'ON_LEAVE' } }),
      prisma.employee.groupBy({
        by: ['department'],
        _count: true,
      }),
      prisma.employee.groupBy({
        by: ['employmentType'],
        _count: true,
      }),
    ]);

    return {
      total,
      active,
      onLeave,
      byDepartment,
      byEmploymentType,
    };
  },

  // Payroll & attendance (delegated)
  createPayroll: payrollAndAttendanceService.createPayroll.bind(payrollAndAttendanceService),
  getPayrolls: payrollAndAttendanceService.getPayrolls.bind(payrollAndAttendanceService),
  updatePayrollStatus: payrollAndAttendanceService.updatePayrollStatus.bind(payrollAndAttendanceService),
  getAttendance: payrollAndAttendanceService.getAttendance.bind(payrollAndAttendanceService),
  markAttendance: payrollAndAttendanceService.markAttendance.bind(payrollAndAttendanceService),
};
