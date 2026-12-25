import { Router } from 'express';
import * as orderController from '../controllers/order.controller';
import * as uploadController from '../controllers/upload.controller';
import { authenticate, authorize } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';

const router = Router();
const publicOrderLimiter = rateLimiter(15 * 60 * 1000, 30);

// Public routes for Landing Page Pre-Paid Takeaway / Delivery & Live Tracking
router.post('/public/prepaid', publicOrderLimiter, orderController.createPublicPrepaid);
router.get('/public/track/:trackingCode', orderController.trackPublicOrder);
router.post(
  '/public/track/:trackingCode/confirm-delivery',
  orderController.confirmPublicDelivery
);
router.post(
  '/public/track/:trackingCode/report-issue',
  publicOrderLimiter,
  orderController.reportPublicDeliveryIssue
);
router.post(
  '/public/upload-proof',
  publicOrderLimiter,
  uploadController.uploadMiddleware,
  uploadController.uploadPaymentProof
);

// All remaining routes require authentication
router.use(authenticate);

// Get all orders (any authenticated user)
router.get('/', orderController.getAll);

// Get daily stats (Manager+)
router.get('/stats/daily', authorize('reports.read'), orderController.getDailyStats);

// Get waiter personal stats (Today, Weekly, Monthly earnings & orders)
router.get('/my-stats', orderController.getMyStats);

// Driver accounts list & assigned deliveries queue
router.get(
  '/drivers',
  authorize('orders.update', 'Kitchen Staff', 'Cashier', 'Waiter', 'Manager', 'Owner', 'Admin'),
  orderController.getDrivers
);
router.get(
  '/my-deliveries',
  authorize('orders.read', 'Driver', 'Waiter', 'Cashier', 'Manager', 'Owner', 'Admin'),
  orderController.getMyDeliveries
);

// Get single order (any authenticated user)
router.get('/:id', orderController.getById);

// Get order receipt (any authenticated user)
router.get('/:id/receipt', orderController.getReceipt);

// Create order (Cashier+)
router.post('/', authorize('orders.create'), orderController.create);

// Update order (Cashier+)
router.put('/:id', authorize('orders.update'), orderController.update);

// Update order status (Cashier+, Kitchen Staff can also update)
router.patch('/:id/status', authorize('orders.update'), orderController.updateStatus);

// Update individual order item status for persisted KDS progress
router.patch('/:id/items/:itemId/status', authorize('orders.update'), orderController.updateOrderItemStatus);

// Fire held course to Kitchen
router.post('/:id/fire-course', authorize('orders.update'), orderController.fireCourse);

// Split bill by selected items onto a separate child check
router.post('/:id/split', authorize('orders.update', 'payments.create', 'Cashier', 'Waiter', 'Manager', 'Owner'), orderController.splitOrder);

// Transfer active dine-in order to another table
router.post('/:id/transfer-table', authorize('orders.update', 'tables.update', 'Waiter', 'Cashier', 'Manager', 'Owner'), orderController.transferTable);

// Driver marks delivery handed over -> completed
router.patch('/:id/delivery-complete', authorize('orders.update', 'Driver', 'Cashier', 'Manager', 'Owner'), orderController.completeDriverDelivery);

// Re-notify waiter that order is ready (Kitchen Staff, Cashier+)
router.post('/:id/notify-waiter', authorize('orders.update'), orderController.notifyWaiter);

// Add items to order (Cashier+, Waiter)
router.post('/:id/items', authorize('orders.update'), orderController.addItems);

// Remove item from order (Cashier+, Waiter)
router.delete('/:id/items/:itemId', authorize('orders.update'), orderController.removeItem);

// Verify online pre-paid payment (Cashier, Manager, Owner)
router.post(
  '/:id/verify-payment',
  authorize('payments.create', 'Cashier', 'Manager', 'Owner'),
  orderController.verifyOnlinePayment
);

// Resolve delivery issue (Cashier, Manager, Owner)
router.post(
  '/:id/resolve-issue',
  authorize('orders.update', 'Cashier', 'Manager', 'Owner'),
  orderController.resolveDeliveryIssue
);

// Cancel order (Waiters/Cashiers for pre-kitchen orders; Manager/Owner for preparing/ready)
router.post(
  '/:id/cancel',
  authorize('orders.cancel', 'Waiter', 'Cashier', 'Manager', 'Owner'),
  orderController.cancel
);

export default router;
