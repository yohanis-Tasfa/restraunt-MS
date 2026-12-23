import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import prisma from '../config/database';

interface JwtPayload {
  userId: string;
  email: string;
  roleId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: any;
    }
  }
}

export const authenticate = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.replace('Bearer ', '');

  if (!token) {
    throw new ApiError(401, 'Access token is required');
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as JwtPayload;

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        role: true,
        restaurant: true,
        branch: true,
      },
    });

    if (!user) {
      throw new ApiError(401, 'User not found');
    }

    if (!user.isActive) {
      throw new ApiError(403, 'User account is inactive');
    }

    if (user.isLocked) {
      throw new ApiError(403, 'User account is locked');
    }

    req.user = user;
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new ApiError(401, 'Invalid token');
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new ApiError(401, 'Token expired');
    }
    throw error;
  }
});

// Export verifyToken for WebSocket authentication
export const verifyToken = (token: string) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET!);
  } catch (error) {
    throw new ApiError(401, 'Invalid token');
  }
};

export const authorize = (...permissionsOrRoles: (string | string[])[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      throw new ApiError(401, 'Unauthorized');
    }

    const userRoleName = req.user.role?.name;
    const userPermissions = (req.user.role?.permissions as string[]) || [];

    // Owner, Super Admin, or wildcard permission '*' always has access
    if (
      userRoleName === 'Owner' ||
      userRoleName === 'Super Admin' ||
      userPermissions.includes('*')
    ) {
      return next();
    }

    const items = (permissionsOrRoles as any[]).flat();

    const hasAccess = items.some((item) => {
      if (!item || typeof item !== 'string') return false;
      // 1. Check if item matches the user's role name (case-insensitive)
      if (userRoleName && item.toLowerCase() === userRoleName.toLowerCase()) {
        return true;
      }
      // 2. Check if item matches any user permission
      if (userPermissions.includes(item)) {
        return true;
      }
      return false;
    });

    if (!hasAccess) {
      throw new ApiError(403, 'Insufficient permissions');
    }

    next();
  };
};

export const requireRole = (...allowedRoles: (string | string[])[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      throw new ApiError(401, 'Unauthorized');
    }

    const roleName = req.user.role?.name;
    const userPermissions = (req.user.role?.permissions as string[]) || [];

    // Owner, Super Admin, or wildcard '*' always has access
    if (
      roleName === 'Owner' ||
      roleName === 'Super Admin' ||
      userPermissions.includes('*')
    ) {
      return next();
    }

    const flatRoles = (allowedRoles as any[]).flat().map((r: any) => String(r).toLowerCase());

    if (roleName && flatRoles.includes(roleName.toLowerCase())) {
      return next();
    }

    throw new ApiError(
      403,
      `Access denied for role '${roleName}'. Allowed roles: ${(allowedRoles as any[]).flat().join(', ')}`
    );
  };
};
