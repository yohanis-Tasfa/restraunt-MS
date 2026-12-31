import { Router } from 'express';
import * as controller from '../controllers/ingredient-request.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get all requests (Kitchen Staff, Managers, Owners, Inventory)
router.get(
  '/',
  authorize('Kitchen Staff', 'Manager', 'Owner', 'Admin', 'Super Admin', 'Inventory Manager'),
  controller.getAll
);

// Create request (Kitchen Staff, Managers, Owners)
router.post(
  '/',
  authorize('Kitchen Staff', 'Manager', 'Owner', 'Admin', 'Super Admin'),
  controller.create
);

// Approve & Issue to kitchen (Managers, Owners, Inventory)
router.post(
  '/:id/approve',
  authorize('Manager', 'Owner', 'Admin', 'Super Admin', 'Inventory Manager'),
  controller.approve
);

// Reject request (Managers, Owners, Inventory)
router.post(
  '/:id/reject',
  authorize('Manager', 'Owner', 'Admin', 'Super Admin', 'Inventory Manager'),
  controller.reject
);

// Cancel request (Kitchen Staff who created it or Managers/Owners)
router.post(
  '/:id/cancel',
  authorize('Kitchen Staff', 'Manager', 'Owner', 'Admin', 'Super Admin'),
  controller.cancel
);

export default router;

