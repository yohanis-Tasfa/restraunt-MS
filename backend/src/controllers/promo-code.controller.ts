import { Request, Response } from 'express';
import { promoCodeService } from '../services/promo-code.service';
import { ApiResponse } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiError } from '../utils/ApiError';
import { getParam } from '../utils/request';

export const validatePromo = asyncHandler(async (req: Request, res: Response) => {
  const { code, subtotal, restaurantId } = req.body || {};

  if (!code || subtotal === undefined) {
    throw new ApiError(400, 'Promo code and order subtotal are required');
  }

  const result = await promoCodeService.validateCode(
    String(code),
    parseFloat(subtotal),
    restaurantId as string | undefined
  );

  res.status(200).json(new ApiResponse(200, result, 'Promo code validated successfully'));
});

export const getAllPromos = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, search, isActive } = req.query;
  const restaurantId = req.user?.restaurantId || (req.query.restaurantId as string | undefined);

  const result = await promoCodeService.getAll({
    page: page ? parseInt(page as string, 10) : undefined,
    limit: limit ? parseInt(limit as string, 10) : undefined,
    search: search as string | undefined,
    restaurantId,
    isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
  });

  res.status(200).json(new ApiResponse(200, result, 'Promo codes fetched successfully'));
});

export const createPromo = asyncHandler(async (req: Request, res: Response) => {
  const promo = await promoCodeService.create({
    ...req.body,
    restaurantId: req.body.restaurantId || req.user?.restaurantId,
  });

  res.status(201).json(new ApiResponse(201, promo, 'Promo code created successfully'));
});

export const updatePromo = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const promo = await promoCodeService.update(id, req.body);

  res.status(200).json(new ApiResponse(200, promo, 'Promo code updated successfully'));
});

export const deletePromo = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const result = await promoCodeService.delete(id);

  res.status(200).json(new ApiResponse(200, result, result.message));
});
