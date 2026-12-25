import prisma from '../../config/database';
import { ApiError } from '../../utils/ApiError';

export class TableAssignmentService {
  async assignWaiter(tableId: string, waiterId: string) {
    const table = await prisma.table.findUnique({ where: { id: tableId } });
    if (!table) throw new ApiError(404, 'Table not found');

    const waiter = await prisma.user.findUnique({
      where: { id: waiterId },
      include: { role: true, employee: true },
    });

    if (!waiter) throw new ApiError(404, 'Waiter not found');
    if (!waiter.isActive) throw new ApiError(400, 'Waiter account is not active');

    const waiterRoles = ['Waiter', 'Manager', 'Admin', 'Super Admin'];
    if (!waiterRoles.includes(waiter.role.name)) {
      throw new ApiError(400, `User role '${waiter.role.name}' cannot be assigned as waiter`);
    }

    const updated = await prisma.table.update({
      where: { id: tableId },
      data: { assignedWaiterId: waiterId },
      include: {
        assignedWaiter: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: { select: { id: true, name: true } },
          },
        },
      },
    });

    return {
      id: updated.id,
      number: updated.number,
      assignedWaiter: updated.assignedWaiter,
    };
  }

  async unassignWaiter(tableId: string) {
    const table = await prisma.table.findUnique({ where: { id: tableId } });
    if (!table) throw new ApiError(404, 'Table not found');
    if (!table.assignedWaiterId) {
      throw new ApiError(400, 'Table does not have an assigned waiter');
    }

    const updated = await prisma.table.update({
      where: { id: tableId },
      data: { assignedWaiterId: null },
    });

    return {
      id: updated.id,
      number: updated.number,
      message: 'Waiter unassigned successfully',
    };
  }

  async getAssignedTables(waiterId: string) {
    const waiter = await prisma.user.findUnique({
      where: { id: waiterId },
      include: { role: true },
    });

    if (!waiter) throw new ApiError(404, 'Waiter not found');

    const tables = await prisma.table.findMany({
      where: { assignedWaiterId: waiterId },
      include: {
        floor: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        orders: {
          where: {
            status: {
              in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'HANDED_OVER', 'SERVED'],
            },
          },
          select: { id: true, orderNumber: true, status: true, total: true },
        },
        waiterCalls: {
          where: { status: { in: ['PENDING', 'ACKNOWLEDGED'] } },
          select: { id: true, status: true, priority: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: [{ branchId: 'asc' }, { number: 'asc' }],
    });

    return {
      waiter: {
        id: waiter.id,
        name: `${waiter.firstName} ${waiter.lastName}`,
        role: waiter.role.name,
      },
      tables,
    };
  }
}

export const tableAssignmentService = new TableAssignmentService();
