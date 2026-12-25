import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';
import {
  validatePromo,
  getAllPromos,
  createPromo,
  updatePromo,
  deletePromo,
} from '../controllers/promo-code.controller';

const router = Router();
const publicPromoLimiter = rateLimiter(15 * 60 * 1000, 60);

// Public / Checkout validation endpoint (also usable by public takeaway/delivery checkout)
router.post('/validate', publicPromoLimiter, validatePromo);

// Staff & Admin promo code management
router.use(authenticate);

router.get(
  '/',
  authorize('customers.read', 'Owner', 'Manager', 'Cashier', 'Waiter', 'Admin', 'Super Admin'),
  getAllPromos
);
router.post(
  '/',
  authorize('Owner', 'Manager', 'Admin', 'Super Admin'),
  createPromo
);
router.put(
  '/:id',
  authorize('Owner', 'Manager', 'Admin', 'Super Admin'),
  updatePromo
);
router.delete(
  '/:id',
  authorize('Owner', 'Manager', 'Admin', 'Super Admin'),
  deletePromo
);

export default router;
