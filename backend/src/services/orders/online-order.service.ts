import crypto from 'crypto';
import prisma from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import type { CreateOnlinePrepaidOrderData } from '../../types/order.types';
import { websocketService } from '../websocket.service';
import { InventoryService } from '../inventory.service';
import { promoCodeService } from '../promo-code.service';
import { loyaltyService } from '../loyalty.service';
import { paymentGatewayService, type GatewayProvider } from '../payment-gateway.service';
import {
  calculateCharges,
  generateOrderNumber,
  resolveVerifiedOrderItems,
} from './order-pricing';

const inventoryService = new InventoryService();

const TRACKING_CODE_NOT_FOUND = 'Order not found for this tracking code';

async function findOrderByTrackingCode(tokenOrOrderNumber: string) {
  if (!tokenOrOrderNumber?.trim()) {
    throw new ApiError(400, 'Tracking code is required');
  }
  const code = tokenOrOrderNumber.trim();
  return prisma.order.findFirst({
    where: {
      OR: [{ trackingToken: code.toUpperCase() }, { orderNumber: code }],
    },
    include: {
      branch: { select: { id: true, restaurantId: true } },
    },
  });
}

export class OnlineOrderService {
  /**
   * Creates a public pre-paid takeaway or delivery order awaiting cashier verification
   * or gateway webhook settlement.
   */
  async createOnlinePrepaidOrder(data: CreateOnlinePrepaidOrderData) {
    if (!data.customerName?.trim() || !data.customerPhone?.trim()) {
      throw new ApiError(400, 'Customer name and phone number are required');
    }

    if (data.type === 'DELIVERY' && !data.deliveryAddress?.trim()) {
      throw new ApiError(400, 'Delivery address is required for delivery orders');
    }

    const isGatewayMode = data.paymentMode === 'GATEWAY';
    if (!isGatewayMode && !data.proofImageUrl && !data.transactionRef?.trim()) {
      throw new ApiError(
        400,
        'Please provide either a payment screenshot or transaction reference number'
      );
    }

    const branch = data.branchId
      ? await prisma.branch.findUnique({
          where: { id: data.branchId },
          include: { restaurant: true },
        })
      : await prisma.branch.findFirst({
          where: { isActive: true },
          orderBy: { createdAt: 'asc' },
          include: { restaurant: true },
        });

    if (!branch || !branch.isActive) {
      throw new ApiError(400, 'Restaurant branch is currently not accepting online orders');
    }

    const { subtotal, orderItems, maxPrepTime } = await resolveVerifiedOrderItems(data.items);
    const deliveryFee = data.type === 'DELIVERY' ? 100 : 0;

    const orderNumber = await generateOrderNumber(branch.id);
    const trackingToken = crypto.randomBytes(4).toString('hex').toUpperCase();

    let validLat: number | null = null;
    let validLng: number | null = null;
    let resolvedMapUrl: string | null = null;
    if (data.type === 'DELIVERY') {
      const parsedLat =
        data.deliveryLatitude !== undefined && data.deliveryLatitude !== null
          ? Number(data.deliveryLatitude)
          : NaN;
      const parsedLng =
        data.deliveryLongitude !== undefined && data.deliveryLongitude !== null
          ? Number(data.deliveryLongitude)
          : NaN;
      if (
        Number.isFinite(parsedLat) &&
        Number.isFinite(parsedLng) &&
        Math.abs(parsedLat) <= 90 &&
        Math.abs(parsedLng) <= 180
      ) {
        validLat = Number(parsedLat.toFixed(6));
        validLng = Number(parsedLng.toFixed(6));
        resolvedMapUrl = `https://www.google.com/maps/dir/?api=1&destination=${validLat},${validLng}`;
      } else if (data.deliveryMapUrl && /^https?:\/\//i.test(data.deliveryMapUrl.trim())) {
        resolvedMapUrl = data.deliveryMapUrl.trim();
      }
    }

    const order = await prisma.$transaction(async (tx) => {
      const cleanPhone = data.customerPhone.trim();
      let customer = await tx.customer.findUnique({
        where: { phone: cleanPhone },
      });

      if (!customer) {
        const parts = data.customerName.trim().split(/\s+/);
        customer = await tx.customer.create({
          data: {
            firstName: parts[0] || 'Online',
            lastName: parts.slice(1).join(' ') || 'Guest',
            phone: cleanPhone,
            address: data.deliveryAddress?.trim() || null,
            restaurantId: branch.restaurantId,
          },
        });
      }

      let promoCodeId: string | null = null;
      let promoCodeText: string | null = null;
      let promoDiscount = 0;

      if (data.promoCode?.trim()) {
        const consumed = await promoCodeService.consumePromoInTx(
          tx,
          data.promoCode,
          subtotal,
          branch.restaurantId
        );
        promoCodeId = consumed.promoCodeId;
        promoCodeText = consumed.code;
        promoDiscount = consumed.discountAmount;
      }

      const chargesBeforeLoyalty = calculateCharges(
        subtotal,
        branch.restaurant,
        data.type,
        deliveryFee,
        promoDiscount
      );

      let loyaltyPointsUsed = 0;
      let loyaltyDiscount = 0;
      if (data.loyaltyPointsToRedeem && data.loyaltyPointsToRedeem > 0) {
        const redeemed = await loyaltyService.redeemPointsInTx(
          tx,
          customer.id,
          data.loyaltyPointsToRedeem,
          chargesBeforeLoyalty.total,
          orderNumber
        );
        loyaltyPointsUsed = redeemed.pointsUsed;
        loyaltyDiscount = redeemed.discountAmount;
      }

      const totalDiscount = Math.round((promoDiscount + loyaltyDiscount) * 100) / 100;
      const { tax, vat, serviceCharge, total } = calculateCharges(
        subtotal,
        branch.restaurant,
        data.type,
        deliveryFee,
        totalDiscount
      );

      const resolvedMethod =
        data.paymentMethod ||
        (data.provider === 'TELEBIRR_API'
          ? 'TELEBIRR'
          : data.provider === 'CBE_BIRR_API'
          ? 'CBE_BIRR'
          : 'CARD');

      return tx.order.create({
        data: {
          orderNumber,
          trackingToken,
          type: data.type,
          status: 'AWAITING_VERIFICATION',
          branchId: branch.id,
          customerId: customer.id,
          customerName: data.customerName.trim(),
          customerPhone: cleanPhone,
          deliveryAddress: data.deliveryAddress?.trim() || null,
          deliveryLatitude: validLat,
          deliveryLongitude: validLng,
          deliveryMapUrl: resolvedMapUrl,
          pickupTime: data.pickupTime?.trim() || `~${maxPrepTime + 10} mins`,
          deliveryFee,
          promoCodeId,
          promoCodeText,
          loyaltyPointsUsed,
          loyaltyDiscount,
          subtotal,
          tax,
          vat,
          serviceCharge,
          discount: totalDiscount,
          total,
          notes: data.notes,
          paymentStatus: 'UNPAID',
          paymentMethod: resolvedMethod,
          items: { create: orderItems },
          payments: {
            create: {
              amount: total,
              method: resolvedMethod,
              proofImageUrl: data.proofImageUrl,
              transactionRef: data.transactionRef?.trim(),
              status: 'pending_verification',
              gatewayProvider: isGatewayMode ? data.provider || 'CHAPA' : null,
              gatewayStatus: isGatewayMode ? 'INITIALIZED' : null,
              notes: isGatewayMode
                ? `Online gateway ${data.type} order (${data.customerName.trim()})`
                : `Online pre-paid ${data.type} order (${data.customerName.trim()})`,
            },
          },
        },
        include: {
          items: {
            include: {
              menuItem: { select: { id: true, name: true, image: true } },
            },
          },
          payments: true,
          branch: { select: { id: true, name: true, restaurantId: true } },
        },
      });
    });

    if (isGatewayMode) {
      const provider: GatewayProvider = data.provider || 'CHAPA';
      const gateway = await paymentGatewayService.initializeCheckout(
        order,
        provider,
        data.callbackUrl,
        data.returnUrl
      );

      websocketService.emitOrderStatusUpdated(order, branch.id, branch.restaurantId);

      return {
        ...order,
        gatewayTxRef: gateway.txRef,
        gateway,
        estimatedPrepMinutes: maxPrepTime + 10,
      };
    }

    websocketService.emitOrderStatusUpdated(order, branch.id, branch.restaurantId);

    return {
      ...order,
      estimatedPrepMinutes: maxPrepTime + 10,
    };
  }

  /**
   * Verifies or rejects payment proof on an online pre-paid order and routes approved orders to kitchen.
   */
  async verifyOnlinePayment(
    orderId: string,
    approved: boolean,
    verifierId: string,
    reason?: string
  ) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        payments: true,
        branch: true,
        items: {
          include: {
            menuItem: { select: { id: true, name: true, image: true } },
          },
        },
      },
    });

    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    if (order.status !== 'AWAITING_VERIFICATION') {
      throw new ApiError(
        400,
        `Order is already ${order.status.toLowerCase()} and does not require verification`
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (approved) {
        await tx.payment.updateMany({
          where: { orderId, status: 'pending_verification' },
          data: { status: 'completed', verifiedAt: new Date(), verifiedById: verifierId },
        });

        return tx.order.update({
          where: { id: orderId },
          data: { status: 'PENDING', paymentStatus: 'PAID' },
          include: {
            items: {
              include: { menuItem: { select: { id: true, name: true, image: true } } },
            },
            branch: { select: { id: true, name: true, restaurantId: true } },
            payments: true,
          },
        });
      }

      await tx.payment.updateMany({
        where: { orderId, status: 'pending_verification' },
        data: {
          status: 'rejected',
          verifiedAt: new Date(),
          verifiedById: verifierId,
          notes: reason ? `Rejected: ${reason}` : 'Payment proof rejected',
        },
      });

      return tx.order.update({
        where: { id: orderId },
        data: {
          status: 'CANCELLED',
          paymentStatus: 'UNPAID',
          notes: reason
            ? `${order.notes || ''}\nPayment rejected: ${reason}`.trim()
            : `${order.notes || ''}\nPayment rejected by cashier`.trim(),
        },
        include: {
          items: {
            include: { menuItem: { select: { id: true, name: true, image: true } } },
          },
          branch: { select: { id: true, name: true, restaurantId: true } },
          payments: true,
        },
      });
    });

    if (approved) {
      loyaltyService.awardPointsForPaidOrder(updated.id).catch((err) => {
        console.error(`[OrderService] Failed to award loyalty points for ${updated.orderNumber}:`, err);
      });

      inventoryService.tryAutoDeductForOrder(updated.id).catch((err) => {
        console.error(
          `[OrderService] Auto inventory deduction failed for verified ${updated.orderNumber}:`,
          err
        );
      });

      websocketService.emitOrderCreated(
        updated,
        order.branchId,
        order.branch?.restaurantId || ''
      );
    }

    websocketService.emitOrderStatusUpdated(
      updated,
      order.branchId,
      order.branch?.restaurantId || ''
    );

    return updated;
  }

  /**
   * Returns sanitized order tracking snapshot for public tracking code lookup.
   */
  async getPublicTracking(tokenOrOrderNumber: string) {
    if (!tokenOrOrderNumber?.trim()) {
      throw new ApiError(400, 'Tracking code is required');
    }

    const code = tokenOrOrderNumber.trim();
    const order = await prisma.order.findFirst({
      where: {
        OR: [{ trackingToken: code.toUpperCase() }, { orderNumber: code }],
      },
      include: {
        items: {
          select: {
            id: true,
            quantity: true,
            price: true,
            subtotal: true,
            variantName: true,
            addons: true,
            notes: true,
            menuItem: { select: { name: true, image: true, preparationTime: true } },
          },
        },
        branch: { select: { name: true, address: true, phone: true } },
        payments: {
          select: {
            method: true,
            status: true,
            transactionRef: true,
            verifiedAt: true,
            gatewayProvider: true,
            gatewayStatus: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!order) {
      throw new ApiError(404, TRACKING_CODE_NOT_FOUND);
    }

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      trackingToken: order.trackingToken,
      gatewayTxRef: order.gatewayTxRef,
      type: order.type,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      customerName: order.customerName,
      pickupTime: order.pickupTime,
      deliveryAddress: order.deliveryAddress,
      deliveryLatitude: order.deliveryLatitude,
      deliveryLongitude: order.deliveryLongitude,
      deliveryMapUrl: order.deliveryMapUrl,
      deliveryDriverName: order.deliveryDriverName,
      handedOverAt: order.handedOverAt,
      customerConfirmedAt: order.customerConfirmedAt,
      deliveryIssue: order.deliveryIssue,
      deliveryIssueAt: order.deliveryIssueAt,
      deliveryIssueResolved: order.deliveryIssueResolved,
      completedAt: order.completedAt,
      promoCodeText: order.promoCodeText,
      loyaltyPointsEarned: order.loyaltyPointsEarned,
      discount: order.discount,
      subtotal: order.subtotal,
      tax: order.tax,
      vat: order.vat,
      deliveryFee: order.deliveryFee,
      total: order.total,
      notes: order.notes,
      branch: order.branch,
      items: order.items,
      latestPayment: order.payments[0] || null,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }

  /**
   * Marks an online order as received/confirmed by the customer.
   */
  async confirmPublicDelivery(tokenOrOrderNumber: string) {
    const existing = await findOrderByTrackingCode(tokenOrOrderNumber);
    if (!existing) throw new ApiError(404, TRACKING_CODE_NOT_FOUND);
    if (existing.status === 'CANCELLED') {
      throw new ApiError(400, 'Cancelled orders cannot be confirmed');
    }
    if (!['READY', 'HANDED_OVER', 'SERVED', 'COMPLETED'].includes(existing.status)) {
      throw new ApiError(400, 'Order has not left the kitchen yet');
    }

    const updated = await prisma.order.update({
      where: { id: existing.id },
      data: {
        status: 'COMPLETED',
        completedAt: existing.completedAt || new Date(),
        customerConfirmedAt: existing.customerConfirmedAt || new Date(),
        deliveryIssueResolved: existing.deliveryIssue ? true : existing.deliveryIssueResolved,
      },
    });

    websocketService.cancelOrderNotifications(existing.id);
    websocketService.emitOrderStatusUpdated(
      updated,
      existing.branchId,
      existing.branch?.restaurantId || ''
    );
    websocketService.emitDeliveryConfirmed(
      updated,
      existing.branchId,
      existing.branch?.restaurantId || ''
    );

    return this.getPublicTracking(tokenOrOrderNumber);
  }

  /**
   * Records a customer-reported delivery issue and alerts restaurant staff over WebSockets.
   */
  async reportPublicDeliveryIssue(tokenOrOrderNumber: string, reason: string) {
    if (!reason?.trim()) {
      throw new ApiError(400, 'Tracking code and issue description are required');
    }

    const existing = await findOrderByTrackingCode(tokenOrOrderNumber);
    if (!existing) throw new ApiError(404, TRACKING_CODE_NOT_FOUND);
    if (existing.status === 'CANCELLED') {
      throw new ApiError(400, 'Order is already cancelled');
    }

    const cleanReason = reason.trim();
    const updated = await prisma.order.update({
      where: { id: existing.id },
      data: {
        deliveryIssue: cleanReason,
        deliveryIssueAt: new Date(),
        deliveryIssueResolved: false,
      },
    });

    websocketService.emitDeliveryIssue(
      updated,
      cleanReason,
      existing.branchId,
      existing.branch?.restaurantId || ''
    );
    websocketService.emitOrderStatusUpdated(
      updated,
      existing.branchId,
      existing.branch?.restaurantId || ''
    );

    return this.getPublicTracking(tokenOrOrderNumber);
  }

  /**
   * Resolves a flagged customer delivery issue with an optional staff audit note.
   */
  async resolveDeliveryIssue(orderId: string, resolutionNote?: string, user?: any) {
    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      include: { branch: { select: { id: true, restaurantId: true } } },
    });

    if (!existing) throw new ApiError(404, 'Order not found');

    const actor = user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : 'Staff';
    const noteLine = resolutionNote?.trim()
      ? `Delivery issue resolved by ${actor}: ${resolutionNote.trim()}`
      : `Delivery issue resolved by ${actor}`;

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: {
        deliveryIssueResolved: true,
        notes: `${existing.notes ? existing.notes + '\n' : ''}${noteLine}`,
      },
    });

    websocketService.emitOrderStatusUpdated(
      updated,
      existing.branchId,
      existing.branch?.restaurantId || ''
    );

    return updated;
  }
}

export const onlineOrderService = new OnlineOrderService();
