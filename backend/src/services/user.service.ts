import prisma from '../config/database';
import bcrypt from 'bcrypt';
import { ApiError } from '../utils/ApiError';
import emailService from './email.service';
import { parsePagination } from '../utils/pagination';
import { roleService } from './users/role.service';
import { userAccountService } from './users/user-account.service';
import { invalidateAuthUserCache } from '../middleware/auth';

interface GetAllUsersParams {
  page?: number;
  limit?: number;
  search?: string;
  restaurantId?: string;
  branchId?: string;
  roleId?: string;
  status?: string;
}

interface CreateUserData {
  email: string;
  username?: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  roleId: string;
  restaurantId: string;
  branchId?: string;
  isActive?: boolean;
  isLocked?: boolean;
  bankAccount?: string;
  salary?: number;
  employeeCode?: string;
  sendEmail?: boolean;
}

interface UpdateUserData {
  email?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  roleId?: string;
  branchId?: string;
  isActive?: boolean;
  isLocked?: boolean;
  bankAccount?: string;
  salary?: number;
  employeeCode?: string;
  sendEmail?: boolean;
}

interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
}

export class UserService {
  async getAll(params: GetAllUsersParams = {}) {
    const {
      page: rawPage,
      limit: rawLimit,
      search = '',
      restaurantId,
      branchId,
      roleId,
      status,
    } = params;

    const { page, limit, skip } = parsePagination(rawPage, rawLimit, 50);

    const where: any = {};

    // Search filter
    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { username: { contains: search, mode: 'insensitive' } },
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Restaurant filter
    if (restaurantId) {
      where.restaurantId = restaurantId;
    }

    // Branch filter
    if (branchId) {
      where.branchId = branchId;
    }

    // Role filter
    if (roleId) {
      where.roleId = roleId;
    }

    // Status filter
    if (status === 'ACTIVE') {
      where.isActive = true;
      where.isLocked = false;
    } else if (status === 'INACTIVE') {
      where.isActive = false;
    } else if (status === 'LOCKED') {
      where.isLocked = true;
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true,
          email: true,
          username: true,
          firstName: true,
          lastName: true,
          phone: true,
          isActive: true,
          isLocked: true,
          lastLogin: true,
          createdAt: true,
          updatedAt: true,
          role: {
            select: {
              id: true,
              name: true,
              description: true,
            },
          },
          restaurant: {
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
          employee: {
            select: {
              id: true,
              employeeCode: true,
              position: true,
              department: true,
              salary: true,
              bankAccount: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.count({ where }),
    ]);

    return {
      users,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  async getById(id: string) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        username: true,
        firstName: true,
        lastName: true,
        phone: true,
        isActive: true,
        isLocked: true,
        lastLogin: true,
        createdAt: true,
        updatedAt: true,
        role: {
          select: {
            id: true,
            name: true,
            description: true,
            permissions: true,
          },
        },
        restaurant: {
          select: {
            id: true,
            name: true,
            address: true,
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
          },
        },
        employee: {
          select: {
            id: true,
            employeeCode: true,
            position: true,
            department: true,
            salary: true,
            bankAccount: true,
          },
        },
      },
    });

    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    return user;
  }

  async create(data: CreateUserData) {
    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      throw new ApiError(400, 'Email already exists');
    }

    // Auto-generate username if not provided
    const baseUsername = data.username?.trim() || data.email.split('@')[0];
    let finalUsername = baseUsername;
    const existingUsername = await prisma.user.findUnique({
      where: { username: finalUsername },
    });
    if (existingUsername) {
      finalUsername = `${baseUsername}_${Math.floor(Math.random() * 899 + 100)}`;
    }

    // Verify role exists
    const role = await prisma.role.findUnique({
      where: { id: data.roleId },
    });

    if (!role) {
      throw new ApiError(404, 'Role not found');
    }

    // Verify restaurant exists
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: data.restaurantId },
    });

    if (!restaurant) {
      throw new ApiError(404, 'Restaurant not found');
    }

    // Verify branch exists if provided
    const cleanBranchId = data.branchId?.trim();
    if (cleanBranchId) {
      const branch = await prisma.branch.findUnique({
        where: { id: cleanBranchId },
      });

      if (!branch) {
        throw new ApiError(404, 'Selected branch not found');
      }

      // Automatically align restaurantId to the branch's restaurant
      if (branch.restaurantId) {
        data.restaurantId = branch.restaurantId;
      }
      data.branchId = cleanBranchId;
    } else {
      data.branchId = undefined;
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(data.password, 10);

    const user = await prisma.user.create({
      data: {
        email: data.email.trim().toLowerCase(),
        username: finalUsername,
        password: hashedPassword,
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        phone: data.phone?.trim() || null,
        roleId: data.roleId,
        restaurantId: data.restaurantId,
        branchId: data.branchId || null,
        isActive: data.isActive !== undefined ? data.isActive : true,
        isLocked: data.isLocked !== undefined ? data.isLocked : false,
      },
      select: {
        id: true,
        email: true,
        username: true,
        firstName: true,
        lastName: true,
        phone: true,
        isActive: true,
        isLocked: true,
        createdAt: true,
        role: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
        restaurant: {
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
        employee: {
          select: {
            id: true,
            employeeCode: true,
            position: true,
            department: true,
            salary: true,
            bankAccount: true,
          },
        },
      },
    });

    // If bankAccount or salary or employeeCode is provided, create linked Employee record
    if (data.bankAccount || data.salary || data.employeeCode) {
      try {
        let finalEmpCode = data.employeeCode?.trim();
        if (!finalEmpCode) {
          finalEmpCode = `EMP-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 90 + 10)}`;
        }
        // Ensure unique employee code
        const existingCode = await prisma.employee.findUnique({ where: { employeeCode: finalEmpCode } });
        if (existingCode) {
          finalEmpCode = `EMP-${Date.now().toString().slice(-6)}`;
        }

        await prisma.employee.create({
          data: {
            userId: user.id,
            employeeCode: finalEmpCode,
            department: role.name || 'General',
            position: role.name || 'Staff',
            salary: Number(data.salary) || 10000,
            hireDate: new Date(),
            bankAccount: data.bankAccount?.trim() || null,
          },
        });
      } catch (err) {
        console.error('Error creating linked employee profile:', err);
      }
    }

    // Send welcome credentials email if requested (default is true)
    if (data.sendEmail !== false) {
      emailService
        .sendWelcomeCredentials({
          email: user.email,
          name: `${user.firstName} ${user.lastName}`.trim(),
          username: user.username,
          password: data.password,
          roleName: user.role?.name || role.name || 'Staff',
          branchName: user.branch?.name || null,
          restaurantName: user.restaurant?.name || restaurant.name || null,
        })
        .catch((err) => console.error('[UserService] Error sending welcome email:', err));
    }

    return user;
  }

  async update(id: string, data: UpdateUserData) {
    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { id },
    });

    if (!existingUser) {
      throw new ApiError(404, 'User not found');
    }

    // Check if email is being updated and if it already exists
    if (data.email && data.email !== existingUser.email) {
      const emailExists = await prisma.user.findUnique({
        where: { email: data.email },
      });

      if (emailExists) {
        throw new ApiError(400, 'Email already exists');
      }
    }

    // Verify role exists if being updated
    if (data.roleId) {
      const role = await prisma.role.findUnique({
        where: { id: data.roleId },
      });

      if (!role) {
        throw new ApiError(404, 'Role not found');
      }
    }

    // Verify branch exists if being updated
    if (data.branchId) {
      const branch = await prisma.branch.findUnique({
        where: { id: data.branchId },
      });

      if (!branch) {
        throw new ApiError(404, 'Branch not found');
      }

      // Verify branch belongs to user's restaurant
      if (branch.restaurantId !== existingUser.restaurantId) {
        throw new ApiError(400, 'Branch does not belong to the user\'s restaurant');
      }
    }

    const updatePayload: any = {};
    if (data.email) updatePayload.email = data.email.trim().toLowerCase();
    if (data.username) updatePayload.username = data.username.trim();
    if (data.firstName) updatePayload.firstName = data.firstName.trim();
    if (data.lastName) updatePayload.lastName = data.lastName.trim();
    if (data.phone !== undefined) updatePayload.phone = data.phone?.trim() || null;
    if (data.roleId) updatePayload.roleId = data.roleId;
    if (data.branchId !== undefined) updatePayload.branchId = data.branchId || null;
    if (data.isActive !== undefined) updatePayload.isActive = data.isActive;
    if (data.isLocked !== undefined) updatePayload.isLocked = data.isLocked;

    const user = await prisma.user.update({
      where: { id },
      data: updatePayload,
      select: {
        id: true,
        email: true,
        username: true,
        firstName: true,
        lastName: true,
        phone: true,
        isActive: true,
        isLocked: true,
        updatedAt: true,
        role: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
        restaurant: {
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
        employee: {
          select: {
            id: true,
            employeeCode: true,
            position: true,
            department: true,
            salary: true,
            bankAccount: true,
          },
        },
      },
    });

    // Update or create linked Employee record if bankAccount or salary or employeeCode provided
    if (data.bankAccount !== undefined || data.salary !== undefined || data.employeeCode !== undefined) {
      try {
        const existingEmp = await prisma.employee.findUnique({ where: { userId: id } });
        if (existingEmp) {
          await prisma.employee.update({
            where: { id: existingEmp.id },
            data: {
              bankAccount: data.bankAccount !== undefined ? (data.bankAccount?.trim() || null) : existingEmp.bankAccount,
              salary: data.salary !== undefined ? Number(data.salary) : existingEmp.salary,
              employeeCode: data.employeeCode !== undefined ? (data.employeeCode?.trim() || existingEmp.employeeCode) : existingEmp.employeeCode,
            },
          });
        } else if (data.bankAccount || data.salary) {
          const roleIdToUse = user.role?.id || existingUser.roleId;
          const userRole = await prisma.role.findUnique({ where: { id: roleIdToUse } });
          await prisma.employee.create({
            data: {
              userId: id,
              employeeCode: data.employeeCode?.trim() || `EMP-${Date.now().toString().slice(-4)}`,
              department: userRole?.name || 'General',
              position: userRole?.name || 'Staff',
              salary: Number(data.salary) || 10000,
              hireDate: new Date(),
              bankAccount: data.bankAccount?.trim() || null,
            },
          });
        }
      } catch (err) {
        console.error('Error syncing employee bankAccount:', err);
      }
    }

    invalidateAuthUserCache(id);
    return user;
  }

  async delete(id: string) {
    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    // Check if user has orders
    const ordersCount = await prisma.order.count({
      where: { createdById: id },
    });

    if (ordersCount > 0) {
      // Soft delete - deactivate the user instead
      await prisma.user.update({
        where: { id },
        data: { isActive: false },
      });
      invalidateAuthUserCache(id);

      return {
        success: true,
        message: `User deactivated (has ${ordersCount} orders). User active status set to false.`,
      };
    }

    // Hard delete if no orders
    await prisma.user.delete({
      where: { id },
    });
    invalidateAuthUserCache(id);

    return {
      success: true,
      message: 'User deleted successfully',
    };
  }

  async changePassword(id: string, data: ChangePasswordData) {
    return userAccountService.changePassword(id, data);
  }

  async resetPassword(id: string, newPassword?: string, sendEmail: boolean = true) {
    return userAccountService.resetPassword(id, newPassword, sendEmail);
  }

  async resendCredentials(id: string, tempPassword?: string) {
    return userAccountService.resendCredentials(id, tempPassword);
  }

  async updateStatus(id: string, status: string) {
    return userAccountService.updateStatus(id, status);
  }

  async getStats(restaurantId?: string) {
    return userAccountService.getStats(restaurantId);
  }

  // Role management methods (delegated)
  async getAllRoles() {
    return roleService.getAllRoles();
  }

  async getRoleById(id: string) {
    return roleService.getRoleById(id);
  }

  async createRole(data: { name: string; description?: string; permissions?: any }) {
    return roleService.createRole(data);
  }

  async updateRole(id: string, data: { name?: string; description?: string; permissions?: any }) {
    return roleService.updateRole(id, data);
  }

  async deleteRole(id: string) {
    return roleService.deleteRole(id);
  }
}
