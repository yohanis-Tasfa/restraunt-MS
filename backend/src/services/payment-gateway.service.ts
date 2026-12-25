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
      const nameParts = (order.customerName || 'Guest Customer').trim().split(/\s+/);
      const firstName = nameParts[0] || 'Guest';
      const lastName = nameParts.slice(1).join(' ') || 'Customer';

      const chapaRes = await fetch('https://api.chapa.co/v1/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: String(Number(order.total.toFixed(2))),
          currency: 'ETB',
          phone_number: order.customerPhone || undefined,
          first_name: firstName,
          last_name: lastName,
          tx_ref: txRef,
          callback_url: callbackUrl,
          return_url: returnUrl,
          customization: {
            title: 'Yoni Restaurant',
            description: `Order ${order.orderNumber}`,
          },
          meta: {
            orderId: order.id,
            orderNumber: order.orderNumber,
          },
        }),
      });

      const chapaJson: any = await chapaRes.json().catch(() => ({}));
      if (!chapaRes.ok || chapaJson.status !== 'success' || !chapaJson.data?.checkout_url) {
        throw new ApiError(
          502,
          chapaJson.message || 'Failed to initialize Chapa payment gateway'
        );
      }

      return {
        provider,
        txRef,
        sandbox: false,
        checkoutUrl: chapaJson.data.checkout_url as string,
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
      await prisma.paymentWebhookLog.update({
        where: { id: log.id },
        data: { status: 'IGNORED', errorMessage: `No matching order for txRef ${txRef}` },
      });
      return { processed: false, reason: 'Order not found for txRef' };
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

    if (!order) {
      throw new ApiError(404, 'Sandbox gateway transaction not found');
    }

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

  async getWebhookLogs(limit = 50) {
    return prisma.paymentWebhookLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}

export const paymentGatewayService = new PaymentGatewayService();
