import bcrypt from 'bcryptjs';
import prisma from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import emailService from '../email.service';

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export class UserAccountService {
  async changePassword(id: string, data: ChangePasswordInput) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: { password: true },
    });

    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    const isPasswordValid = await bcrypt.compare(data.currentPassword, user.password);
    if (!isPasswordValid) {
      throw new ApiError(400, 'Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(data.newPassword, 10);
    await prisma.user.update({
      where: { id },
      data: { password: hashedPassword },
    });

    return { success: true, message: 'Password changed successfully' };
  }

  async resetPassword(id: string, newPassword?: string, sendEmail: boolean = true) {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    const effectivePassword =
      newPassword?.trim() || `RMS@${Math.floor(100000 + Math.random() * 900000)}`;
    const hashedPassword = await bcrypt.hash(effectivePassword, 10);

    await prisma.user.update({
      where: { id },
      data: { password: hashedPassword },
    });

    if (sendEmail !== false) {
      emailService
        .sendPasswordReset({
          email: user.email,
          name: `${user.firstName} ${user.lastName}`.trim(),
          username: user.username,
          newPassword: effectivePassword,
        })
        .catch((err) => console.error('[UserService] Error sending reset password email:', err));
    }

    return {
      success: true,
      message: 'Password reset successfully',
      temporaryPassword: effectivePassword,
    };
  }

  async resendCredentials(id: string, tempPassword?: string) {
    const user = await prisma.user.findUnique({
      where: { id },
      include: { role: true, branch: true, restaurant: true },
    });

    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    const effectivePassword =
      tempPassword?.trim() || `RMS@${Math.floor(100000 + Math.random() * 900000)}`;
    const hashedPassword = await bcrypt.hash(effectivePassword, 10);

    await prisma.user.update({
      where: { id },
      data: { password: hashedPassword },
    });

    const emailResult = await emailService.sendWelcomeCredentials({
      email: user.email,
      name: `${user.firstName} ${user.lastName}`.trim(),
      username: user.username,
      password: effectivePassword,
      roleName: user.role?.name || 'Staff',
      branchName: user.branch?.name || null,
      restaurantName: user.restaurant?.name || null,
    });

    return {
      success: true,
      message: emailResult.simulated
        ? 'Credentials regenerated and logged to server console (simulation mode)'
        : `Login credentials dispatched to ${user.email}`,
      temporaryPassword: effectivePassword,
      simulated: emailResult.simulated,
    };
  }

  async updateStatus(id: string, status: string) {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    let isActive = user.isActive;
    let isLocked = user.isLocked;

    if (status === 'ACTIVE') {
      isActive = true;
      isLocked = false;
    } else if (status === 'INACTIVE') {
      isActive = false;
    } else if (status === 'LOCKED') {
      isLocked = true;
    } else if (status === 'UNLOCKED') {
      isLocked = false;
    }

    await prisma.user.update({
      where: { id },
      data: { isActive, isLocked },
    });

    return { success: true, message: `User status updated to ${status}` };
  }

  async getStats(restaurantId?: string) {
    const where: any = restaurantId ? { restaurantId } : {};

    const [totalUsers, activeUsers, inactiveUsers, lockedUsers, usersByRole] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.count({ where: { ...where, isActive: true, isLocked: false } }),
      prisma.user.count({ where: { ...where, isActive: false } }),
      prisma.user.count({ where: { ...where, isLocked: true } }),
      prisma.user.groupBy({ by: ['roleId'], where, _count: true }),
    ]);

    const roleIds = usersByRole.map((r) => r.roleId);
    const roles = await prisma.role.findMany({
      where: { id: { in: roleIds } },
      select: { id: true, name: true },
    });

    const usersByRoleWithNames = usersByRole.map((item) => {
      const role = roles.find((r) => r.id === item.roleId);
      return {
        roleId: item.roleId,
        roleName: role?.name || 'Unknown',
        count: item._count,
      };
    });

    return {
      totalUsers,
      activeUsers,
      inactiveUsers,
      suspendedUsers: lockedUsers,
      usersByRole: usersByRoleWithNames,
    };
  }
}

export const userAccountService = new UserAccountService();
