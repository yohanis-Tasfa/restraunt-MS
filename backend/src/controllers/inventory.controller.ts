import { Request, Response } from 'express';
import { InventoryService } from '../services/inventory.service';
import { ApiResponse } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiError } from '../utils/ApiError';
import { getParam } from '../utils/request';

const inventoryService = new InventoryService();

export const getAll = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, search, restaurantId, category, lowStock, expiring, expiringDays } = req.query;

  const result = await inventoryService.getAll({
    page: page ? parseInt(page as string) : undefined,
    limit: limit ? parseInt(limit as string) : undefined,
    search: search as string,
    restaurantId: (restaurantId as string) || req.user?.restaurantId,
    category: category as string,
    lowStock: lowStock === 'true',
    expiring: expiring === 'true',
    expiringDays: expiringDays ? parseInt(expiringDays as string) : undefined,
  });

  res.status(200).json(
    new ApiResponse(200, result, 'Inventory items fetched successfully')
  );
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');

  const item = await inventoryService.getById(id);

  res.status(200).json(
    new ApiResponse(200, item, 'Inventory item fetched successfully')
  );
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const {
    name,
    description,
    sku,
    category,
    unit,
    quantity,
    minQuantity,
    maxQuantity,
    cost,
    restaurantId,
    expiryDate,
    batchNumber,
  } = req.body;

  if (!name || !unit || cost === undefined) {
    throw new ApiError(400, 'Name, unit, and cost are required');
  }

  const item = await inventoryService.create({
    name,
    description,
    sku,
    category,
    unit,
    quantity: quantity ? parseFloat(quantity) : undefined,
    minQuantity: minQuantity ? parseFloat(minQuantity) : undefined,
    maxQuantity: maxQuantity ? parseFloat(maxQuantity) : undefined,
    cost: parseFloat(cost),
    restaurantId: restaurantId || req.user?.restaurantId,
    expiryDate,
    batchNumber,
  });

  res.status(201).json(
    new ApiResponse(201, item, 'Inventory item created successfully')
  );
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const data = { ...req.body };

  // Convert numeric strings (allow 0 explicitly)
  if (data.quantity !== undefined && data.quantity !== '') data.quantity = parseFloat(data.quantity);
  if (data.minQuantity !== undefined && data.minQuantity !== '') data.minQuantity = parseFloat(data.minQuantity);
  if (data.maxQuantity !== undefined && data.maxQuantity !== '') data.maxQuantity = parseFloat(data.maxQuantity);
  if (data.cost !== undefined && data.cost !== '') data.cost = parseFloat(data.cost);

  const item = await inventoryService.update(id, data);

  res.status(200).json(
    new ApiResponse(200, item, 'Inventory item updated successfully')
  );
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');

  const result = await inventoryService.delete(id);

  res.status(200).json(
    new ApiResponse(200, result, 'Inventory item deleted successfully')
  );
});

export const addMovement = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const { 
    type, 
    quantity, 
    reference, 
    notes,
    costPerUnit,
    totalCost,
    supplier,
    paymentMethod,
    expiryDate,
  } = req.body;

  if (!type || quantity === undefined || quantity === null || quantity === '') {
    throw new ApiError(400, 'Type and quantity are required');
  }

  const parsedQty = parseFloat(String(quantity));
  if (!Number.isFinite(parsedQty)) {
    throw new ApiError(400, 'Quantity must be a valid number');
  }

  const result = await inventoryService.addMovement({
    inventoryId: id,
    type,
    quantity: parsedQty,
    reference,
    notes,
    costPerUnit: costPerUnit !== undefined && costPerUnit !== '' ? parseFloat(String(costPerUnit)) : undefined,
    totalCost: totalCost !== undefined && totalCost !== '' ? parseFloat(String(totalCost)) : undefined,
    supplier,
    paymentMethod,
    expiryDate: expiryDate || undefined,
    userId: req.user.id,
  });

  res.status(200).json(
    new ApiResponse(200, result, 'Inventory movement added successfully')
  );
});

export const getLowStock = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId } = req.query;

  const items = await inventoryService.getLowStock(
    (restaurantId as string) || req.user?.restaurantId
  );

  res.status(200).json(
    new ApiResponse(200, items, 'Low stock items fetched successfully')
  );
});

export const getExpiring = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, days } = req.query;

  const items = await inventoryService.getExpiring(
    (restaurantId as string) || req.user?.restaurantId,
    days ? parseInt(days as string) : undefined
  );

  res.status(200).json(
    new ApiResponse(200, items, 'Expiring items fetched successfully')
  );
});

export const getMovements = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const { page, limit } = req.query;

  const result = await inventoryService.getMovements(id, {
    page: page ? parseInt(page as string) : undefined,
    limit: limit ? parseInt(limit as string) : undefined,
  });

  res.status(200).json(
    new ApiResponse(200, result, 'Inventory movements fetched successfully')
  );
});

export const getCategories = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId } = req.query;

  const categories = await inventoryService.getCategories(
    (restaurantId as string) || req.user?.restaurantId
  );

  res.status(200).json(
    new ApiResponse(200, categories, 'Inventory categories fetched successfully')
  );
});
