import { Request, Response } from 'express';
import { PaymentService } from '../services/payment.service';
import { paymentGatewayService } from '../services/payment-gateway.service';
import { ApiResponse } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiError } from '../utils/ApiError';
import { getParam } from '../utils/request';

const paymentService = new PaymentService();

export const getAll = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, orderId, method, startDate, endDate } = req.query;

  const result = await paymentService.getAll({
    page: page ? parseInt(page as string) : undefined,
    limit: limit ? parseInt(limit as string) : undefined,
    orderId: orderId as string,
    method: method as string,
    startDate: startDate as string,
    endDate: endDate as string,
  });

  res.status(200).json(
    new ApiResponse(200, result, 'Payments fetched successfully')
  );
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');

  const payment = await paymentService.getById(id);

  res.status(200).json(
    new ApiResponse(200, payment, 'Payment fetched successfully')
  );
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const { orderId, amount, method, reference, proofImageUrl, transactionRef, notes } = req.body;

  if (!orderId || !amount || !method) {
    throw new ApiError(400, 'OrderId, amount, and method are required');
  }

  const payment = await paymentService.create(
    {
      orderId,
      amount: parseFloat(amount),
      method,
      reference,
      proofImageUrl,
      transactionRef,
      notes,
    },
    req.user?.id
  );

  res.status(201).json(
    new ApiResponse(201, payment, 'Payment processed successfully')
  );
});

export const refund = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req, 'id');
  const { reason, amount } = req.body;

  if (!reason) {
    throw new ApiError(400, 'Refund reason is required');
  }

  const result = await paymentService.refund(id, {
    reason,
    amount: amount ? parseFloat(amount) : undefined,
  });

  res.status(200).json(
    new ApiResponse(200, result, 'Payment refunded successfully')
  );
});

export const getSummary = asyncHandler(async (req: Request, res: Response) => {
  const { branchId, startDate, endDate } = req.query;

  const summary = await paymentService.getSummary(
    branchId as string,
    startDate as string,
    endDate as string
  );

  res.status(200).json(
    new ApiResponse(200, summary, 'Payment summary fetched successfully')
  );
});

/**
 * Collect payment from customer - used by waiters
 * POST /api/payments/collect
 */
export const collectPayment = asyncHandler(async (req: Request, res: Response) => {
  const { orderId, amount, method, amountReceived, proofImageUrl, transactionRef, notes } = req.body;

  if (!orderId || !amount || !method) {
    throw new ApiError(400, 'OrderId, amount, and method are required');
  }

  const result = await paymentService.collectPayment(
    {
      orderId,
      amount: parseFloat(amount),
      method,
      amountReceived: amountReceived ? parseFloat(amountReceived) : undefined,
      proofImageUrl,
      transactionRef,
      notes,
    },
    req.user?.id
  );

  res.status(201).json(
    new ApiResponse(201, result, 'Payment collected successfully')
  );
});

export const handleWebhook = asyncHandler(async (req: Request, res: Response) => {
  const provider = getParam(req, 'provider');
  const result = await paymentGatewayService.handleWebhook(provider, req.body, req.headers);

  res.status(200).json(new ApiResponse(200, result, 'Webhook processed'));
});

export const simulateSandboxWebhook = asyncHandler(async (req: Request, res: Response) => {
  const { txRef, outcome, provider } = req.body || {};
  if (!txRef) {
    throw new ApiError(400, 'txRef is required');
  }

  const result = await paymentGatewayService.simulateSandboxWebhook(
    String(txRef),
    outcome === 'failed' ? 'failed' : 'success',
    provider ? String(provider) : undefined
  );

  res.status(200).json(new ApiResponse(200, result, 'Sandbox payment webhook processed'));
});

export const getGatewayStatus = asyncHandler(async (_req: Request, res: Response) => {
  const status = await paymentGatewayService.getGatewayStatus();
  res.status(200).json(new ApiResponse(200, status, 'Gateway status fetched'));
});

export const getWebhookLogs = asyncHandler(async (req: Request, res: Response) => {
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
  const logs = await paymentGatewayService.getWebhookLogs(limit);
  res.status(200).json(new ApiResponse(200, logs, 'Webhook logs fetched'));
});
