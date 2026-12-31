import { Request, Response } from 'express';
import { ReservationService } from '../services/reservation.service';
import { ApiResponse } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiError } from '../utils/ApiError';
import { getParam } from '../utils/request';

const reservationService = new ReservationService();

export const getAll = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, restaurantId, customerId, status, startDate, endDate } = req.query;

  const result = await reservationService.getAll({
    page: page ? parseInt(page as string) : undefined,
    limit: limit ? parseInt(limit as string) : undefined,
    restaurantId: (restaurantId as string) || req.user?.restaurantId,
    customerId: customerId as string,
    status: status as string,
    startDate: startDate as string,
    endDate: endDate as string,
  });

  res.status(200).json(
    new ApiResponse(200, result, 'Reservations fetched successfully')
  );
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');

  const reservation = await reservationService.getById(id);

  res.status(200).json(
    new ApiResponse(200, reservation, 'Reservation fetched successfully')
  );
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const {
    customerId,
    guestName,
    guestPhone,
    guestEmail,
    restaurantId,
    tableId,
    tableIds,
    reservationDate,
    guests,
    notes,
    depositAmount,
    depositStatus,
    depositMethod,
    depositTxRef,
  } = req.body;

  if (!customerId || !reservationDate || !guests) {
    throw new ApiError(400, 'CustomerId, reservationDate, and guests are required');
  }

  const reservation = await reservationService.create({
    customerId,
    guestName: guestName ? String(guestName).trim() : undefined,
    guestPhone: guestPhone ? String(guestPhone).trim() : undefined,
    guestEmail: guestEmail ? String(guestEmail).trim() : undefined,
    restaurantId: restaurantId || req.user?.restaurantId,
    tableId, // Keep for backward compatibility
    tableIds, // New: array of table IDs
    reservationDate: new Date(reservationDate),
    guests: parseInt(guests),
    notes,
    depositAmount: depositAmount !== undefined ? parseFloat(depositAmount) : undefined,
    depositStatus,
    depositMethod,
    depositTxRef,
  });

  res.status(201).json(
    new ApiResponse(201, reservation, 'Reservation created successfully')
  );
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const data = { ...req.body };

  if (data.reservationDate) data.reservationDate = new Date(data.reservationDate);
  if (data.guests) data.guests = parseInt(data.guests);

  const reservation = await reservationService.update(id, data);

  res.status(200).json(
    new ApiResponse(200, reservation, 'Reservation updated successfully')
  );
});

export const updateStatus = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const { status } = req.body;

  if (!status) {
    throw new ApiError(400, 'Status is required');
  }

  const reservation = await reservationService.updateStatus(id, status);

  res.status(200).json(
    new ApiResponse(200, reservation, `Reservation status updated to ${status}`)
  );
});

export const cancel = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const { reason } = req.body;

  const reservation = await reservationService.cancel(id, reason);

  res.status(200).json(
    new ApiResponse(200, reservation, 'Reservation cancelled successfully')
  );
});

export const deleteReservation = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');

  const result = await reservationService.delete(id);

  res.status(200).json(
    new ApiResponse(200, result, result.message)
  );
});

export const getUpcoming = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, days } = req.query;

  const reservations = await reservationService.getUpcoming(
    (restaurantId as string) || req.user?.restaurantId,
    days ? parseInt(days as string) : undefined
  );

  res.status(200).json(
    new ApiResponse(200, reservations, 'Upcoming reservations fetched successfully')
  );
});

export const getPublicAvailability = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, date, guests } = req.query;
  const availability = await reservationService.getPublicAvailability({
    restaurantId: restaurantId as string | undefined,
    date: (date as string) || new Date().toISOString().slice(0, 10),
    guests: guests ? parseInt(guests as string, 10) : 2,
  });

  res.status(200).json(
    new ApiResponse(200, availability, 'Reservation availability fetched successfully')
  );
});

export const createPublicReservation = asyncHandler(async (req: Request, res: Response) => {
  const reservation = await reservationService.createPublicReservation(req.body);
  res.status(201).json(
    new ApiResponse(201, reservation, 'Table reservation request submitted successfully')
  );
});

export const lookupPublicReservation = asyncHandler(async (req: Request, res: Response) => {
  const confirmationCode = getParam(req, 'confirmationCode');
  const reservation = await reservationService.lookupPublicReservation(confirmationCode);
  res.status(200).json(
    new ApiResponse(200, reservation, 'Reservation lookup successful')
  );
});

export const verifyDeposit = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const { approved, tableIds, reason } = req.body;

  if (typeof approved !== 'boolean') {
    throw new ApiError(400, 'approved boolean is required');
  }

  const reservation = await reservationService.verifyDeposit(
    id,
    approved,
    req.user.id,
    Array.isArray(tableIds) ? tableIds : undefined,
    reason
  );

  res.status(200).json(
    new ApiResponse(
      200,
      reservation,
      approved
        ? 'Reservation deposit verified and confirmed'
        : 'Reservation deposit rejected and booking cancelled'
    )
  );
});

export const applyDepositToOrder = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const { orderId } = req.body;

  if (!orderId) {
    throw new ApiError(400, 'orderId is required');
  }

  const result = await reservationService.applyDepositToOrder(id, orderId, req.user.id);

  res.status(200).json(
    new ApiResponse(200, result, 'Reservation deposit credited to dining order')
  );
});
