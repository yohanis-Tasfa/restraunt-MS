import { Request, Response } from 'express';
import { TableService } from '../services/table.service';
import { ApiResponse } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiError } from '../utils/ApiError';
import { getParam } from '../utils/request';
import { generateQRCodeBuffer } from '../utils/qrcode';

const tableService = new TableService();

export const getAll = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, search, restaurantId, floorId, status } = req.query;

  const result = await tableService.getAll({
    page: page ? parseInt(page as string) : undefined,
    limit: limit ? parseInt(limit as string) : undefined,
    search: search as string,
    restaurantId: (restaurantId as string) || req.user?.restaurantId,
    floorId: floorId as string,
    status: status as string,
    user: req.user,
  });

  res.status(200).json(
    new ApiResponse(200, result, 'Tables fetched successfully')
  );
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');

  const table = await tableService.getById(id);

  res.status(200).json(
    new ApiResponse(200, table, 'Table fetched successfully')
  );
});

export const getByRestaurant = asyncHandler(async (req: Request, res: Response) => {
  const restaurantId = (req.params.restaurantId as string) || req.user?.restaurantId;

  const tables = await tableService.getByRestaurant(restaurantId, req.user);

  res.status(200).json(
    new ApiResponse(200, tables, 'Tables fetched successfully')
  );
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const { number, capacity, floorId, restaurantId, status } = req.body;

  if (!number || !capacity) {
    throw new ApiError(400, 'Number and capacity are required');
  }

  const table = await tableService.create({
    number,
    capacity: parseInt(capacity),
    floorId,
    restaurantId: restaurantId || req.user?.restaurantId,
    status,
  });

  res.status(201).json(
    new ApiResponse(201, table, 'Table created successfully')
  );
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const data = { ...req.body };

  if (data.capacity) data.capacity = parseInt(data.capacity);

  const table = await tableService.update(id, data);

  res.status(200).json(
    new ApiResponse(200, table, 'Table updated successfully')
  );
});

export const updateStatus = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const { status } = req.body;

  if (!status) {
    throw new ApiError(400, 'Status is required');
  }

  const table = await tableService.updateStatus(id, status);

  res.status(200).json(
    new ApiResponse(200, table, `Table status updated to ${status}`)
  );
});

export const rotatePin = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const table = await tableService.rotatePin(id);
  res.status(200).json(
    new ApiResponse(200, table, 'Table PIN rotated successfully')
  );
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');

  const result = await tableService.delete(id);

  res.status(200).json(
    new ApiResponse(200, result, 'Table deleted successfully')
  );
});

export const merge = asyncHandler(async (req: Request, res: Response) => {
  const { tableIds, mergedNumber } = req.body;

  if (!tableIds || !Array.isArray(tableIds) || tableIds.length < 2) {
    throw new ApiError(400, 'At least 2 table IDs are required');
  }

  if (!mergedNumber) {
    throw new ApiError(400, 'Merged table number is required');
  }

  const result = await tableService.mergeTables(tableIds, mergedNumber);

  res.status(200).json(
    new ApiResponse(200, result, 'Tables merged successfully')
  );
});

export const unmerge = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');

  const result = await tableService.unmerge(id);

  res.status(200).json(
    new ApiResponse(200, result, 'Table unmerged successfully')
  );
});

export const getAvailability = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, date } = req.query;

  const availability = await tableService.getAvailability(
    (restaurantId as string) || req.user?.restaurantId,
    date as string
  );

  res.status(200).json(
    new ApiResponse(200, availability, 'Table availability fetched successfully')
  );
});

// QR Code Ordering Endpoints

export const generateQRCode = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');

  const result = await tableService.generateQRCode(id);

  res.status(200).json(
    new ApiResponse(200, result, 'QR code generated successfully')
  );
});

export const regenerateQRCode = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');

  const result = await tableService.regenerateQRCode(id);

  res.status(200).json(
    new ApiResponse(200, result, 'QR code regenerated successfully')
  );
});

export const getQRCodeImage = asyncHandler(async (req: Request, res: Response) => {
  const qrCodeData = getParam(req, 'qrCodeData');

  if (!qrCodeData || !/^table_[a-zA-Z0-9_-]{1,120}$/.test(qrCodeData)) {
    throw new ApiError(400, 'Invalid QR code identifier');
  }

  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  const menuUrl = `${frontendUrl}/menu/table/${qrCodeData}`;
  const buffer = await generateQRCodeBuffer(menuUrl);

  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
  res.send(buffer);
});

export const downloadQRCode = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');

  const { buffer, filename } = await tableService.downloadQRCode(id);

  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
});

export const assignWaiter = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const { waiterId } = req.body;

  if (!waiterId) {
    throw new ApiError(400, 'Waiter ID is required');
  }

  const result = await tableService.assignWaiter(id, waiterId);

  res.status(200).json(
    new ApiResponse(200, result, 'Waiter assigned to table successfully')
  );
});

export const unassignWaiter = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');

  const result = await tableService.unassignWaiter(id);

  res.status(200).json(
    new ApiResponse(200, result, 'Waiter unassigned from table successfully')
  );
});

export const getAssignedTables = asyncHandler(async (req: Request, res: Response) => {
  const waiterId = getParam(req, 'waiterId');

  const tables = await tableService.getAssignedTables(waiterId);

  res.status(200).json(
    new ApiResponse(200, tables, 'Assigned tables fetched successfully')
  );
});
