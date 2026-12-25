import crypto from 'crypto';
import prisma from '../config/database';
import { ApiError } from '../utils/ApiError';
import { websocketService } from './websocket.service';
import { InventoryService } from './inventory.service';
import { loyaltyService } from './loyalty.service';

const inventoryService = new InventoryService();

export type GatewayProvider = 'CHAPA' | 'TELEBIRR_API' | 'CBE_BIRR_API';

export class PaymentGatewayService {
  private getProviderMethod(provider: GatewayProvider): 'TELEBIRR' | 'CBE_BIRR' | 'CARD' {
    if (provider === 'TELEBIRR_API') return 'TELEBIRR';
    if (provider === 'CBE_BIRR_API') return 'CBE_BIRR';
    return 'CARD';
  }

  async getGatewayStatus() {
    const chapaLive = Boolean(process.env.CHAPA_SECRET_KEY);
    const telebirrLive = Boolean(process.env.TELEBIRR_API_KEY);
    const cbeLive = Boolean(process.env.CBE_BIRR_API_KEY);

    const testModeSetting = await prisma.setting.findUnique({
      where: { key: 'payment.gatewayTestMode' },
    });

    const isSandboxEnabled =
      testModeSetting?.value !== undefined
        ? Boolean(testModeSetting.value)
        : !chapaLive && !telebirrLive && !cbeLive;

    return {
      sandboxMode: isSandboxEnabled,
      providers: {
        CHAPA: { liveConfigured: chapaLive },
        TELEBIRR_API: { liveConfigured: telebirrLive },
        CBE_BIRR_API: { liveConfigured: cbeLive },
      },
      webhookEndpoints: {
        chapa: '/api/payments/webhooks/chapa',
        telebirr: '/api/payments/webhooks/telebirr',
        cbe: '/api/payments/webhooks/cbe',
      },
    };
  }

  /**
   * Shared Chapa checkout initialization helper for both online orders and table reservations.
   */
  private async initializeChapaSession(params: {
    amount: number;
    txRef: string;
    customerName?: string | null;
    customerPhone?: string | null;
    description: string;
    meta: Record<string, any>;
    callbackUrl?: string;
    returnUrl?: string;
  }) {
    const nameParts = (params.customerName || 'Guest Customer').trim().split(/\s+/);
    const firstName = nameParts[0] || 'Guest';
    const lastName = nameParts.slice(1).join(' ') || 'Customer';

    const chapaRes = await fetch('https://api.chapa.co/v1/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: String(Number(params.amount.toFixed(2))),
        currency: 'ETB',
        phone_number: params.customerPhone || undefined,
        first_name: firstName,
        last_name: lastName,
        tx_ref: params.txRef,
        callback_url: params.callbackUrl,
        return_url: params.returnUrl,
        customization: {
          title: 'Yoni Restaurant',
          description: params.description,
        },
        meta: params.meta,
      }),
    });

    const chapaJson: any = await chapaRes.json().catch(() => ({}));
    if (!chapaRes.ok || chapaJson.status !== 'success' || !chapaJson.data?.checkout_url) {
      throw new ApiError(
        502,
        chapaJson.message || 'Failed to initialize Chapa payment gateway'
      );
    }

    return chapaJson.data.checkout_url as string;
  }

  /**
   * Initializes an automated payment gateway session for an online order.
   * Uses Chapa API if CHAPA_SECRET_KEY is configured, otherwise provisions a sandbox gateway session.
   */
  async initializeCheckout(
    order: {
      id: string;
      orderNumber: string;
      total: number;
      customerName?: string | null;
      customerPhone?: string | null;
      trackingToken?: string | null;
    },
    provider: GatewayProvider,
    callbackUrl?: string,
    returnUrl?: string
  ) {
    const txRef = `RMS-GW-${order.orderNumber}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    await prisma.order.update({
      where: { id: order.id },
      data: {
        gatewayTxRef: txRef,
        paymentMethod: this.getProviderMethod(provider),
      },
    });

    await prisma.payment.updateMany({
      where: { orderId: order.id, status: 'pending_verification' },
      data: {
        gatewayProvider: provider,
        gatewayStatus: 'INITIALIZED',
        reference: txRef,
      },
    });

    if (provider === 'CHAPA' && process.env.CHAPA_SECRET_KEY) {
      const checkoutUrl = await this.initializeChapaSession({
        amount: order.total,
        txRef,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        description: `Order ${order.orderNumber}`,
        meta: { orderId: order.id, orderNumber: order.orderNumber },
        callbackUrl,
        returnUrl,
      });

      return {
        provider,
        txRef,
        sandbox: false,
        checkoutUrl,
      };
    }

    return {
      provider,
      txRef,
      sandbox: true,
      checkoutUrl: null,
    };
  }

  /**
   * Initializes an automated payment gateway session for a prepaid table reservation deposit.
   */
  async initializeReservationCheckout(
    reservation: {
      id: string;
      confirmationCode?: string | null;
      depositAmount: number;
      customer?: {
        firstName?: string | null;
        lastName?: string | null;
        phone?: string | null;
      } | null;
    },
    provider: GatewayProvider,
    callbackUrl?: string,
    returnUrl?: string
  ) {
    const codePart = reservation.confirmationCode || reservation.id.slice(0, 8).toUpperCase();
    const txRef = `RMS-RES-${codePart}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    await prisma.reservation.update({
      where: { id: reservation.id },
      data: {
        depositGatewayTxRef: txRef,
        depositMethod: this.getProviderMethod(provider),
      },
    });

    if (provider === 'CHAPA' && process.env.CHAPA_SECRET_KEY) {
      const fullName = reservation.customer
        ? `${reservation.customer.firstName || ''} ${reservation.customer.lastName || ''}`.trim()
        : 'Guest Customer';

      const checkoutUrl = await this.initializeChapaSession({
        amount: reservation.depositAmount,
        txRef,
        customerName: fullName,
        customerPhone: reservation.customer?.phone,
        description: `Table Reservation Deposit ${codePart}`,
        meta: {
          type: 'RESERVATION_DEPOSIT',
          reservationId: reservation.id,
          confirmationCode: codePart,
        },
        callbackUrl,
        returnUrl,
      });

      return {
        provider,
        txRef,
        sandbox: false,
        checkoutUrl,
      };
    }

    return {
      provider,
      txRef,
      sandbox: true,
      checkoutUrl: null,
    };
  }

  private verifyWebhookSignature(
    provider: string,
    headers: Record<string, any>,
    rawPayload: any
  ): string | null {
    const cleanProvider = provider.toUpperCase();
    const signatureHeader =
      headers['x-chapa-signature'] ||
      headers['chapa-signature'] ||
      headers['x-webhook-signature'] ||
      null;

    const secret =
      cleanProvider === 'CHAPA'
        ? process.env.CHAPA_WEBHOOK_SECRET
        : cleanProvider === 'TELEBIRR'
        ? process.env.TELEBIRR_WEBHOOK_SECRET
        : process.env.CBE_WEBHOOK_SECRET;

    if (secret) {
      if (!signatureHeader || typeof signatureHeader !== 'string') {
        throw new ApiError(401, 'Missing webhook signature header');
      }
      const bodyStr =
        typeof rawPayload === 'string' ? rawPayload : JSON.stringify(rawPayload || {});
      const expectedHex = crypto
        .createHmac('sha256', secret)
        .update(bodyStr)
        .digest('hex');

      const sigBuf = Buffer.from(signatureHeader);
      const expectedBuf = Buffer.from(expectedHex);
      if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        throw new ApiError(401, 'Invalid webhook signature');
      }
    }

    return typeof signatureHeader === 'string' ? signatureHeader : null;
  }

  /**
   * Processes incoming automated gateway webhooks (Chapa / Telebirr / CBE) idempotently.
   * When payment is confirmed, transitions the order straight to PENDING for Kitchen execution.
   */
  async handleWebhook(
    providerParam: string,
    payload: any,
    headers: Record<string, any> = {},
    isTrustedSandboxSimulation = false
  ) {
    const provider = providerParam.toUpperCase();
    let signature: string | null = null;

    if (!isTrustedSandboxSimulation) {
      signature = this.verifyWebhookSignature(provider, headers, payload);
    }

    const txRef: string | undefined =
      payload?.tx_ref ||
      payload?.txRef ||
      payload?.reference ||
      payload?.data?.tx_ref ||
      payload?.merch_order_id;

    const eventType: string =
      payload?.event || payload?.status || payload?.data?.status || 'charge.success';

    const rawStatus = String(
      payload?.status || payload?.data?.status || payload?.event || ''
    ).toLowerCase();

    const isSuccess =
      rawStatus === 'success' ||
      rawStatus === 'completed' ||
      rawStatus === 'charge.success' ||
      rawStatus === 'paid';

    const paidAmount = Number(
      payload?.amount ?? payload?.data?.amount ?? payload?.total_amount ?? 0
    );

    const externalReference =
      payload?.ref_id || payload?.reference || payload?.data?.reference || txRef || null;

    const log = await prisma.paymentWebhookLog.create({
      data: {
        provider,
        eventType,
        txRef: txRef || null,
        signature,
        payload: payload || {},
        status: 'RECEIVED',
      },
    });

    if (!txRef) {
      await prisma.paymentWebhookLog.update({
        where: { id: log.id },
        data: { status: 'FAILED', errorMessage: 'Missing tx_ref in webhook payload' },
      });
      throw new ApiError(400, 'Missing transaction reference (tx_ref)');
    }

    const order = await prisma.order.findFirst({
      where: {
        OR: [{ gatewayTxRef: txRef }, { orderNumber: txRef }],
      },
      include: {
        items: {
          include: { menuItem: { select: { id: true, name: true, image: true } } },
        },
        branch: { select: { id: true, name: true, restaurantId: true } },
        payments: true,
      },
    });

    if (!order) {
      const reservation = await prisma.reservation.findFirst({
        where: {
          OR: [{ depositGatewayTxRef: txRef }, { confirmationCode: txRef }],
        },
        include: {
          customer: {
            select: { id: true, firstName: true, lastName: true, phone: true, email: true },
          },
          branch: {
            select: { id: true, name: true, address: true, phone: true, restaurantId: true },
          },
          table: {
            select: { id: true, number: true, capacity: true },
          },
        },
      });

      if (reservation) {
        return this.handleReservationWebhook(
          reservation,
          log.id,
          provider,
          isSuccess,
          rawStatus,
          paidAmount,
          externalReference
        );
      }

      await prisma.paymentWebhookLog.update({
        where: { id: log.id },
        data: { status: 'IGNORED', errorMessage: `No matching order or reservation for txRef ${txRef}` },
      });
      return { processed: false, reason: 'Transaction not found for txRef' };
    }

    if (order.paymentStatus === 'PAID') {
      await prisma.paymentWebhookLog.update({
        where: { id: log.id },
        data: { orderId: order.id, status: 'IGNORED', errorMessage: 'Already settled' },
      });
      return { processed: true, alreadyProcessed: true, orderId: order.id };
    }

    if (!isSuccess) {
      await prisma.payment.updateMany({
        where: { orderId: order.id, status: 'pending_verification' },
        data: {
          gatewayStatus: rawStatus.toUpperCase() || 'FAILED',
          notes: `Gateway webhook reported ${rawStatus || 'failure'}`,
        },
      });
      await prisma.paymentWebhookLog.update({
        where: { id: log.id },
        data: { orderId: order.id, status: 'FAILED', errorMessage: `Payment status: ${rawStatus}` },
      });
      return { processed: false, status: rawStatus, orderId: order.id };
    }

    if (paidAmount > 0 && paidAmount < order.total - 0.01) {
      await prisma.paymentWebhookLog.update({
        where: { id: log.id },
        data: {
          orderId: order.id,
          status: 'FAILED',
          errorMessage: `Paid amount ${paidAmount} is less than order total ${order.total}`,
        },
      });
      throw new ApiError(400, 'Paid gateway amount is less than order total');
    }

    const settledOrder = await prisma.$transaction(async (tx) => {
      await tx.payment.updateMany({
        where: { orderId: order.id, status: 'pending_verification' },
        data: {
          status: 'completed',
          gatewayStatus: 'VERIFIED',
          reference: externalReference,
          transactionRef: externalReference,
          verifiedAt: new Date(),
          notes: `Auto-verified via ${provider} webhook`,
        },
      });

      return tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: 'PAID',
          status: order.status === 'AWAITING_VERIFICATION' ? 'PENDING' : order.status,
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

    await prisma.paymentWebhookLog.update({
      where: { id: log.id },
      data: { orderId: order.id, status: 'VERIFIED' },
    });

    // Notify Kitchen & award loyalty + auto-deduct inventory
    websocketService.emitOrderCreated(
      settledOrder,
      order.branchId,
      order.branch?.restaurantId || ''
    );
    websocketService.emitOrderStatusUpdated(
      settledOrder,
      order.branchId,
      order.branch?.restaurantId || ''
    );

    loyaltyService.awardPointsForPaidOrder(order.id).catch((err) => {
      console.error('[GatewayWebhook] Failed to award loyalty points:', err);
    });
    inventoryService.tryAutoDeductForOrder(order.id).catch((err) => {
      console.error('[GatewayWebhook] Auto inventory deduction failed:', err);
    });

    return {
      processed: true,
      orderId: settledOrder.id,
      orderNumber: settledOrder.orderNumber,
      trackingToken: settledOrder.trackingToken,
      status: settledOrder.status,
    };
  }

  /**
   * Handles automated webhook settlement for table reservation deposits.
   */
  private async handleReservationWebhook(
    reservation: any,
    logId: string,
    provider: string,
    isSuccess: boolean,
    rawStatus: string,
    paidAmount: number,
    externalReference: string | null
  ) {
    if (reservation.depositStatus === 'PAID' || reservation.depositStatus === 'APPLIED') {
      await prisma.paymentWebhookLog.update({
        where: { id: logId },
        data: {
          reservationId: reservation.id,
          status: 'IGNORED',
          errorMessage: 'Reservation deposit already paid',
        },
      });
      return {
        processed: true,
        alreadyProcessed: true,
        type: 'RESERVATION_DEPOSIT',
        reservationId: reservation.id,
        confirmationCode: reservation.confirmationCode,
        status: reservation.status,
        depositStatus: reservation.depositStatus,
      };
    }

    if (!isSuccess) {
      await prisma.paymentWebhookLog.update({
        where: { id: logId },
        data: {
          reservationId: reservation.id,
          status: 'FAILED',
          errorMessage: `Deposit gateway reported ${rawStatus || 'failure'}`,
        },
      });
      return {
        processed: false,
        type: 'RESERVATION_DEPOSIT',
        status: rawStatus,
        reservationId: reservation.id,
        confirmationCode: reservation.confirmationCode,
      };
    }

    if (paidAmount > 0 && paidAmount < reservation.depositAmount - 0.01) {
      await prisma.paymentWebhookLog.update({
        where: { id: logId },
        data: {
          reservationId: reservation.id,
          status: 'FAILED',
          errorMessage: `Paid deposit ${paidAmount} is less than required ${reservation.depositAmount}`,
        },
      });
      throw new ApiError(400, 'Paid gateway deposit amount is less than required deposit');
    }

    const updatedReservation = await prisma.reservation.update({
      where: { id: reservation.id },
      data: {
        depositStatus: 'PAID',
        depositVerifiedAt: new Date(),
        depositTxRef: externalReference || reservation.depositGatewayTxRef,
        status: reservation.status === 'PENDING' ? 'CONFIRMED' : reservation.status,
        notes: `${reservation.notes ? `${reservation.notes}\n` : ''}Pre-paid deposit settled via ${provider}`.trim(),
      },
      include: {
        customer: {
          select: { id: true, firstName: true, lastName: true, phone: true, email: true },
        },
        branch: {
          select: { id: true, name: true, address: true, phone: true, restaurantId: true },
        },
        table: {
          select: { id: true, number: true, capacity: true },
        },
      },
    });

    await prisma.paymentWebhookLog.update({
      where: { id: logId },
      data: { reservationId: reservation.id, status: 'VERIFIED' },
    });

    websocketService.emitReservationCreated(
      updatedReservation,
      reservation.branchId,
      reservation.branch?.restaurantId || ''
    );

    return {
      processed: true,
      type: 'RESERVATION_DEPOSIT',
      reservationId: updatedReservation.id,
      confirmationCode: updatedReservation.confirmationCode,
      status: updatedReservation.status,
      depositStatus: updatedReservation.depositStatus,
    };
  }

  /**
   * Exercises the real handleWebhook pipeline in Sandbox Test Mode when no live merchant secret is active.
   */
  async simulateSandboxWebhook(
    txRef: string,
    outcome: 'success' | 'failed' = 'success',
    providerParam?: string
  ) {
    const gatewayStatus = await this.getGatewayStatus();
    if (!gatewayStatus.sandboxMode) {
      throw new ApiError(403, 'Sandbox simulation is disabled when live payment gateway is active');
    }

    const order = await prisma.order.findFirst({
      where: { gatewayTxRef: txRef },
      include: { payments: true },
    });

    if (order) {
      const payment = order.payments.find((p) => p.gatewayProvider);
      const provider = (providerParam || payment?.gatewayProvider || 'CHAPA').toLowerCase();

      return this.handleWebhook(
        provider,
        {
          event: outcome === 'success' ? 'charge.success' : 'charge.failed',
          status: outcome === 'success' ? 'success' : 'failed',
          tx_ref: txRef,
          amount: order.total,
          reference: `SANDBOX-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        },
        {},
        true
      );
    }

    const reservation = await prisma.reservation.findFirst({
      where: { depositGatewayTxRef: txRef },
    });

    if (!reservation) {
      throw new ApiError(404, 'Sandbox gateway transaction not found');
    }

    const inferredProvider =
      reservation.depositMethod === 'TELEBIRR'
        ? 'telebirr'
        : reservation.depositMethod === 'CBE_BIRR'
        ? 'cbe'
        : 'chapa';
    const provider = (providerParam || inferredProvider).toLowerCase();

    return this.handleWebhook(
      provider,
      {
        event: outcome === 'success' ? 'charge.success' : 'charge.failed',
        status: outcome === 'success' ? 'success' : 'failed',
        tx_ref: txRef,
        amount: reservation.depositAmount,
        reference: `SANDBOX-RES-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      },
      {},
      true
    );
  }

  async getWebhookLogs(limit = 50) {
    return prisma.paymentWebhookLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}

export const paymentGatewayService = new PaymentGatewayService();
