import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { ApiError } from '../utils/ApiError';

const DB_UNREACHABLE_CODES = new Set(['P1001', 'P1002', 'P1008', 'P1017']);
const DB_UNREACHABLE_PATTERN =
  /Can't reach database server|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|Connection terminated/i;

export const errorHandler = (
  err: Error | ApiError,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  const isDev = process.env.NODE_ENV === 'development';
  let statusCode = 500;
  let message = 'Internal Server Error';
  let isOperational = false;
  let extraData: Record<string, any> | undefined;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    isOperational = err.isOperational;
    extraData = err.data;
  } else if (
    err instanceof Prisma.PrismaClientInitializationError ||
    (err instanceof Prisma.PrismaClientKnownRequestError && DB_UNREACHABLE_CODES.has(err.code)) ||
    DB_UNREACHABLE_PATTERN.test(err.message || '')
  ) {
    statusCode = 503;
    message =
      'Database is temporarily unreachable. Please check that the database server is running and try again.';
    isOperational = true;
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      statusCode = 409;
      message = 'A record with that value already exists.';
      isOperational = true;
    } else if (err.code === 'P2025') {
      statusCode = 404;
      message = 'Requested record was not found.';
      isOperational = true;
    }
  } else if (isDev && err.message) {
    message = err.message;
  }

  // Always log unexpected server or database outages so production failures aren't silent
  if (isDev) {
    console.error('Error:', {
      method: req.method,
      path: req.originalUrl,
      statusCode,
      message: err.message,
      isOperational,
      stack: err.stack,
    });
  } else if (!isOperational || statusCode >= 500) {
    console.error(
      JSON.stringify({
        level: 'error',
        timestamp: new Date().toISOString(),
        method: req.method,
        path: req.originalUrl,
        statusCode,
        errorName: err.name,
        message: err.message,
      })
    );
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(extraData || {}),
    ...(isDev && { stack: err.stack }),
  });
};
