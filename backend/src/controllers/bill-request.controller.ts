import { Request, Response } from 'express';
import { BillRequestService } from '../services/bill-request.service';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiError } from '../utils/ApiError';
import { getParam } from '../utils/request';
import { BillRequestQueryParams, CreateBillRequestData, ProcessBillRequestData } from '../types/bill-request.types';

const billRequestService = new BillRequestService();

export const getBillRequests = asyncHandler(async (req: Request, res: Response) => {
  const params: BillRequestQueryParams = {
    page: req.query.page ? parseInt(req.query.page as string) : undefined,
    limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
    status: req.query.status as any,
    requestedById: req.query.requestedById as string,
    processedById: req.query.processedById as string,
    restaurantId: (req.query.restaurantId as string) || req.user?.restaurantId,
    startDate: req.query.startDate as string,
    endDate: req.query.endDate as string,
  };

  console.log('Bill requests query params:', params);

  const result = await billRequestService.getAll(params);

  console.log('Bill requests service result:', {
    dataLength: result.data.length,
    pagination: result.pagination,
  });

  res.json({
    success: true,
    data: result.data,
    pagination: result.pagination,
  });
});

export const getBillRequest = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');

  const billRequest = await billRequestService.getById(id);

  res.json({
    success: true,
    data: billRequest,
  });
});

export const createBillRequest = asyncHandler(async (req: Request, res: Response) => {
  const data: CreateBillRequestData = req.body;
  const user = req.user!;

  // Explicit check: Cashiers cannot request bills
  if (user.role?.name === 'Cashier') {
    throw new ApiError(403, 'Cashiers cannot request bills. Only waiters can request bills.');
  }

  const billRequest = await billRequestService.create(data, user.id);

  res.status(201).json({
    success: true,
    message: 'Bill request created successfully',
    data: billRequest,
  });
});

export const processBillRequest = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const data: ProcessBillRequestData = req.body;
  const user = req.user!;

  // Explicit check: Waiters cannot process bills
  if (user.role?.name === 'Waiter') {
    throw new ApiError(403, 'Waiters cannot process bills. Only cashiers can generate and complete bills.');
  }

  const billRequest = await billRequestService.process(id, user.id, data);

  res.json({
    success: true,
    message: 'Bill request is now being processed',
    data: billRequest,
  });
});

export const completeBillRequest = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const { billId } = req.body;
  const user = req.user!;

  // Explicit check: Waiters cannot complete bills
  if (user.role?.name === 'Waiter') {
    throw new ApiError(403, 'Waiters cannot complete bills. Only cashiers can complete bills.');
  }

  const billRequest = await billRequestService.complete(id, billId);

  res.json({
    success: true,
    message: 'Bill request completed successfully',
    data: billRequest,
  });
});

export const cancelBillRequest = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const { reason } = req.body;

  const billRequest = await billRequestService.cancel(id, reason);

  res.json({
    success: true,
    message: 'Bill request cancelled',
    data: billRequest,
  });
});

export const getPendingCount = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.query.userId as string | undefined;

  const count = await billRequestService.getPendingCount(userId);

  res.json({
    success: true,
    data: { count },
  });
});
