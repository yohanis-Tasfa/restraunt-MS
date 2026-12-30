import { Router } from 'express';
import * as paymentController from '../controllers/payment.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// All payment routes require authentication
router.use(authenticate);

// Get all payments (Cashier, Manager+)
router.get('/', authorize('payments.read', 'payments.create', 'Cashier', 'Manager', 'Owner', 'Admin', 'Super Admin'), paymentController.getAll);

// Get payment summary (Manager+)
router.get('/stats/summary', authorize('reports.read', 'Manager', 'Owner', 'Admin', 'Super Admin'), paymentController.getSummary);

// Get single payment (Cashier, Manager+)
router.get('/:id', authorize('payments.read', 'payments.create', 'Cashier', 'Manager', 'Owner', 'Admin', 'Super Admin'), paymentController.getById);

// Process payment (Cashier, Manager+)
router.post('/', authorize('payments.create', 'Cashier', 'Manager', 'Owner', 'Admin', 'Super Admin'), paymentController.create);

// Collect payment from customer (Waiter/Cashier/Manager+)
router.post('/collect', authorize('payments.create', 'Cashier', 'Manager', 'Owner', 'Admin', 'Super Admin'), paymentController.collectPayment);

// Refund payment (Manager+)
router.post('/:id/refund', authorize('orders.cancel', 'Manager', 'Admin', 'Owner', 'Super Admin'), paymentController.refund);

export default router;
