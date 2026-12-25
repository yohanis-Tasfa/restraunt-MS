import { Request, Response } from 'express';
import { OrderService } from '../services/order.service';
import { ApiResponse } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiError } from '../utils/ApiError';

const orderService = new OrderService();

export const getAll = asyncHandler(async (req: Request, res: Response) => {
  const {
    page,
    limit,
    search,
    branchId,
    status,
    paymentStatus,
    type,
    customerId,
    waiterId,
    startDate,
    endDate,
  } = req.query;

  // Strict role isolation: Waiters can ONLY see their own orders, Drivers see their assigned deliveries
  let effectiveWaiterId = waiterId as string | undefined;
  let effectiveDeliveryDriverId = req.query.deliveryDriverId as string | undefined;
  let effectiveBranchId = branchId as string | undefined;

  if (req.user?.role?.name === 'Waiter') {
    effectiveWaiterId = req.user.id;
    effectiveBranchId = req.user.branchId || undefined;
  } else if (req.user?.role?.name === 'Driver') {
    effectiveDeliveryDriverId = req.user.id;
    effectiveBranchId = req.user.branchId || undefined;
  }

  const result = await orderService.getAll({
    page: page ? parseInt(page as string) : undefined,
    limit: limit ? parseInt(limit as string) : undefined,
    search: search as string,
    branchId: effectiveBranchId,
    status: status as string,
    paymentStatus: paymentStatus as string,
    type: type as string,
    customerId: customerId as string,
    waiterId: effectiveWaiterId,
    deliveryDriverId: effectiveDeliveryDriverId,
    startDate: startDate as string,
    endDate: endDate as string,
  });

  res.status(200).json(
    new ApiResponse(200, result, 'Orders fetched successfully')
  );
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;

  const order = await orderService.getById(id);

  res.status(200).json(
    new ApiResponse(200, order, 'Order fetched successfully')
  );
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const {
    type,
    branchId,
    tableId,
    customerId,
    customerName,
    customerPhone,
    deliveryAddress,
    pickupTime,
    deliveryFee,
    items,
    notes,
    specialInstructions,
    discount,
    promoCode,
    loyaltyPointsToRedeem,
    paymentMethod,
    paymentStatus,
    callId,
    reservationId,
  } = req.body;

  if (!type || !branchId || !items || items.length === 0) {
    throw new ApiError(400, 'Type, branchId, and items are required');
  }

  const order = await orderService.create(
    {
      type,
      branchId,
      tableId,
      customerId,
      customerName,
      customerPhone,
      deliveryAddress,
      pickupTime,
      deliveryFee: deliveryFee !== undefined && deliveryFee !== '' ? parseFloat(deliveryFee) : undefined,
      items,
      notes,
      specialInstructions,
      discount: discount !== undefined && discount !== '' ? parseFloat(discount) : undefined,
      promoCode: promoCode ? String(promoCode) : undefined,
      loyaltyPointsToRedeem:
        loyaltyPointsToRedeem !== undefined && loyaltyPointsToRedeem !== ''
          ? parseInt(loyaltyPointsToRedeem, 10)
          : undefined,
      paymentMethod,
      paymentStatus,
      callId,
      reservationId,
    },
    req.user.id
  );

  res.status(201).json(
    new ApiResponse(201, order, 'Order created successfully')
  );
});

export const createPublicPrepaid = asyncHandler(async (req: Request, res: Response) => {
  const order = await orderService.createOnlinePrepaidOrder(req.body);

  res.status(201).json(
    new ApiResponse(
      201,
      order,
      'Online pre-paid order submitted for payment verification'
    )
  );
});

export const trackPublicOrder = asyncHandler(async (req: Request, res: Response) => {
  const trackingCode = req.params.trackingCode as string;
  const order = await orderService.getPublicTracking(trackingCode);

  res.status(200).json(
    new ApiResponse(200, order, 'Order status fetched successfully')
  );
});

export const confirmPublicDelivery = asyncHandler(async (req: Request, res: Response) => {
  const trackingCode = req.params.trackingCode as string;
  const order = await orderService.confirmPublicDelivery(trackingCode);

  res.status(200).json(
    new ApiResponse(200, order, 'Delivery receipt confirmed by customer')
  );
});

export const reportPublicDeliveryIssue = asyncHandler(async (req: Request, res: Response) => {
  const trackingCode = req.params.trackingCode as string;
  const { reason } = req.body || {};

  if (!reason || !String(reason).trim()) {
    throw new ApiError(400, 'Please describe the issue with your delivery');
  }

  const order = await orderService.reportPublicDeliveryIssue(trackingCode, String(reason));

  res.status(200).json(
    new ApiResponse(200, order, 'Delivery issue reported to restaurant management')
  );
});

export const resolveDeliveryIssue = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { resolutionNote } = req.body || {};

  const order = await orderService.resolveDeliveryIssue(id, resolutionNote, req.user);

  res.status(200).json(
    new ApiResponse(200, order, 'Delivery issue marked as resolved')
  );
});

export const verifyOnlinePayment = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { approved, reason } = req.body;

  if (typeof approved !== 'boolean') {
    throw new ApiError(400, 'approved (boolean) is required');
  }

  const order = await orderService.verifyOnlinePayment(id, approved, req.user.id, reason);

  res.status(200).json(
    new ApiResponse(
      200,
      order,
      approved ? 'Payment verified and sent to kitchen' : 'Online payment rejected'
    )
  );
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const data = { ...req.body };

  if (data.discount) data.discount = parseFloat(data.discount);

  const order = await orderService.update(id, data);

  res.status(200).json(
    new ApiResponse(200, order, 'Order updated successfully')
  );
});

export const updateStatus = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { status, deliveryDriverName, deliveryDriverId } = req.body;

  if (!status) {
    throw new ApiError(400, 'Status is required');
  }

  const order = await orderService.updateStatus(id, status, deliveryDriverName, deliveryDriverId);

  res.status(200).json(
    new ApiResponse(200, order, `Order status updated to ${status}`)
  );
});

export const updateOrderItemStatus = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const itemId = req.params.itemId as string;
  const { status } = req.body;

  if (!status) {
    throw new ApiError(400, 'Item status is required');
  }

  const item = await orderService.updateOrderItemStatus(id, itemId, status);
  res.status(200).json(new ApiResponse(200, item, `Order item updated to ${status}`));
});

export const fireCourse = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { course } = req.body;

  if (!course) {
    throw new ApiError(400, 'Course is required');
  }

  const result = await orderService.fireCourse(id, course);
  res.status(200).json(new ApiResponse(200, result, `${course} course fired to kitchen`));
});

export const splitOrder = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { items } = req.body;

  const result = await orderService.splitOrderByItems(id, items, req.user?.id);
  res.status(201).json(new ApiResponse(201, result, 'Order split onto separate check successfully'));
});

export const transferTable = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { targetTableId } = req.body;

  if (!targetTableId) {
    throw new ApiError(400, 'Target table ID is required');
  }

  const order = await orderService.transferOrderTable(id, targetTableId);
  res.status(200).json(new ApiResponse(200, order, 'Order transferred to new table successfully'));
});

export const getDrivers = asyncHandler(async (req: Request, res: Response) => {
  const branchId = (req.query.branchId as string) || req.user?.branchId;
  const drivers = await orderService.getAvailableDrivers(branchId);
  res.status(200).json(new ApiResponse(200, drivers, 'Available drivers fetched successfully'));
});

export const getMyDeliveries = asyncHandler(async (req: Request, res: Response) => {
  const branchId = (req.query.branchId as string) || req.user?.branchId;
  const deliveries = await orderService.getMyDeliveries(req.user, branchId);
  res.status(200).json(new ApiResponse(200, deliveries, 'Deliveries fetched successfully'));
});

export const completeDriverDelivery = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const order = await orderService.completeDriverDelivery(id, req.user);
  res.status(200).json(new ApiResponse(200, order, 'Delivery marked completed'));
});

export const notifyWaiter = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const result = await orderService.notifyWaiter(id);

  res.status(200).json(
    new ApiResponse(200, result, 'Waiter notified successfully')
  );
});

export const addItems = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { items, callId } = req.body;

  if (!items || items.length === 0) {
    throw new ApiError(400, 'Items array is required');
  }

  const order = await orderService.addItems(id, items, callId);

  res.status(200).json(
    new ApiResponse(200, order, 'Items added to order successfully')
  );
});

export const removeItem = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const itemId = req.params.itemId as string;

  const order = await orderService.removeItem(id, itemId);

  res.status(200).json(
    new ApiResponse(200, order, 'Item removed from order successfully')
  );
});

export const cancel = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { reason } = req.body || {};

  const order = await orderService.cancel(id, reason, req.user);

  res.status(200).json(
    new ApiResponse(200, order, 'Order cancelled successfully')
  );
});

export const getDailyStats = asyncHandler(async (req: Request, res: Response) => {
  const { branchId, date } = req.query;

  const stats = await orderService.getDailyStats(branchId as string, date as string);

  res.status(200).json(
    new ApiResponse(200, stats, 'Daily statistics fetched successfully')
  );
});

export const getMyStats = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    throw new ApiError(401, 'Unauthorized');
  }

  const stats = await orderService.getWaiterStats(userId);

  res.status(200).json(
    new ApiResponse(200, stats, 'Waiter personal statistics fetched successfully')
  );
});

export const getReceipt = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;

  const order = await orderService.getById(id);

  // Format receipt data
  const receipt = {
    restaurant: {
      name: order.branch.restaurant.name,
      logo: order.branch.restaurant.logo,
      phone: order.branch.restaurant.phone,
      address: order.branch.restaurant.address,
    },
    branch: {
      name: order.branch.name,
    },
    order: {
      number: order.orderNumber,
      type: order.type,
      date: order.createdAt,
      table: order.table?.number,
    },
    customer: order.customer
      ? {
          name: `${order.customer.firstName} ${order.customer.lastName}`,
          phone: order.customer.phone,
        }
      : null,
    items: order.items.map((item) => ({
      name: item.menuItem.name,
      quantity: item.quantity,
      price: item.price,
      subtotal: item.subtotal,
    })),
    totals: {
      subtotal: order.subtotal,
      tax: order.tax,
      vat: order.vat,
      serviceCharge: order.serviceCharge,
      discount: order.discount,
      total: order.total,
    },
    payments: order.payments.map((payment) => ({
      method: payment.method,
      amount: payment.amount,
      reference: payment.reference,
      date: payment.createdAt,
    })),
    cashier: {
      name: order.createdBy
        ? `${order.createdBy.firstName} ${order.createdBy.lastName}`
        : order.customerName || 'Online Pre-Paid Order',
    },
  };

  res.status(200).json(
    new ApiResponse(200, receipt, 'Receipt generated successfully')
  );
});
