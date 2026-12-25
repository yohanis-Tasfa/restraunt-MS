import { Router } from 'express';
import * as paymentController from '../controllers/payment.controller';
import { authenticate, authorize } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';

const router = Router();
const webhookLimiter = rateLimiter(5 * 60 * 1000, 120);

// Public automated payment gateway webhooks & sandbox completion
router.post('/webhooks/:provider', webhookLimiter, paymentController.handleWebhook);
router.post(
  '/gateway/sandbox-complete',
  webhookLimiter,
  paymentController.simulateSandboxWebhook
);

// All remaining routes require authentication
router.use(authenticate);

// Gateway status & webhook logs (Manager+)
router.get(
  '/gateway/status',
  authorize('payments.create', 'Manager', 'Admin', 'Owner', 'Cashier'),
  paymentController.getGatewayStatus
);
router.get(
  '/webhooks/logs',
  authorize('Manager', 'Admin', 'Owner'),
  paymentController.getWebhookLogs
);

// Get all payments (Cashier+)
router.get('/', authorize('payments.create'), paymentController.getAll);

// Get payment summary (Manager+)
router.get('/stats/summary', authorize('reports.read'), paymentController.getSummary);

// Get single payment (Cashier+)
router.get('/:id', authorize('payments.create'), paymentController.getById);

// Process payment (Cashier+)
router.post('/', authorize('payments.create'), paymentController.create);

// Collect payment from customer (Waiter/Cashier+)
router.post('/collect', authorize('payments.create'), paymentController.collectPayment);

// Refund payment (Manager+)
router.post('/:id/refund', authorize('orders.cancel', 'Manager', 'Admin', 'Owner'), paymentController.refund);

export default router;
