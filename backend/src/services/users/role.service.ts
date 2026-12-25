import prisma from '../../config/database';
import { ApiError } from '../../utils/ApiError';

export class RoleService {
  async getAllRoles() {
    return prisma.role.findMany({
      select: {
        id: true,
        name: true,
        description: true,
        permissions: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: { users: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async getRoleById(id: string) {
    const role = await prisma.role.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        description: true,
        permissions: true,
        createdAt: true,
        updatedAt: true,
        users: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            status: true,
          },
        },
      },
    });

    if (!role) {
      throw new ApiError(404, 'Role not found');
    }

    return role;
  }

  async createRole(data: { name: string; description?: string; permissions?: any }) {
    const existingRole = await prisma.role.findUnique({
      where: { name: data.name },
    });

    if (existingRole) {
      throw new ApiError(400, 'Role name already exists');
    }

    return prisma.role.create({
      data: {
        name: data.name,
        description: data.description,
        permissions: data.permissions || {},
      },
      select: {
        id: true,
        name: true,
        description: true,
        permissions: true,
        createdAt: true,
      },
    });
  }

  async updateRole(
    id: string,
    data: { name?: string; description?: string; permissions?: any }
  ) {
    const role = await prisma.role.findUnique({ where: { id } });

    if (!role) {
      throw new ApiError(404, 'Role not found');
    }

    if (data.name && data.name !== role.name) {
      const existingRole = await prisma.role.findUnique({
        where: { name: data.name },
      });
      if (existingRole) {
        throw new ApiError(400, 'Role name already exists');
      }
    }

    return prisma.role.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        permissions: data.permissions,
      },
      select: {
        id: true,
        name: true,
        description: true,
        permissions: true,
        updatedAt: true,
      },
    });
  }

  async deleteRole(id: string) {
    const role = await prisma.role.findUnique({
      where: { id },
      include: { _count: { select: { users: true } } },
    });

    if (!role) {
      throw new ApiError(404, 'Role not found');
    }

    if (role._count.users > 0) {
      throw new ApiError(
        400,
        `Cannot delete role. ${role._count.users} user(s) are assigned to this role.`
      );
    }

    await prisma.role.delete({ where: { id } });

    return { success: true, message: 'Role deleted successfully' };
  }
}

export const roleService = new RoleService();
