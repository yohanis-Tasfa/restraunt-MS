import { Router } from 'express';
import * as reservationController from '../controllers/reservation.controller';
import { authenticate, authorize } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';

const router = Router();
const publicReservationLimiter = rateLimiter(15 * 60 * 1000, 30);

// Public reservation availability, online booking & confirmation lookup
router.get('/public/availability', reservationController.getPublicAvailability);
router.post('/public', publicReservationLimiter, reservationController.createPublicReservation);
router.get('/public/:confirmationCode', reservationController.lookupPublicReservation);

// All remaining routes require authentication
router.use(authenticate);

// Get all reservations (front-of-house & management)
router.get(
  '/',
  authorize('reservations.read', 'Owner', 'Manager', 'Cashier', 'Waiter', 'Super Admin', 'Admin'),
  reservationController.getAll
);

// Get upcoming reservations (front-of-house & management)
router.get(
  '/upcoming',
  authorize('reservations.read', 'Owner', 'Manager', 'Cashier', 'Waiter', 'Super Admin', 'Admin'),
  reservationController.getUpcoming
);

// Get single reservation (front-of-house & management)
router.get(
  '/:id',
  authorize('reservations.read', 'Owner', 'Manager', 'Cashier', 'Waiter', 'Super Admin', 'Admin'),
  reservationController.getById
);

// Create reservation (Manager, Owner, Cashier / Front-desk)
router.post(
  '/',
  authorize('reservations.create', 'Owner', 'Manager', 'Cashier', 'Super Admin', 'Admin'),
  reservationController.create
);

// Update reservation details (Manager, Owner, Cashier)
router.put(
  '/:id',
  authorize('reservations.update', 'Owner', 'Manager', 'Cashier', 'Super Admin', 'Admin'),
  reservationController.update
);

// Update reservation status (Manager, Cashier, Waiter can seat arriving guests or mark complete)
router.patch(
  '/:id/status',
  authorize('reservations.update', 'Owner', 'Manager', 'Cashier', 'Waiter', 'Super Admin', 'Admin'),
  reservationController.updateStatus
);

// Cancel reservation (Manager, Owner, Cashier)
router.post(
  '/:id/cancel',
  authorize('reservations.cancel', 'Owner', 'Manager', 'Cashier', 'Super Admin', 'Admin'),
  reservationController.cancel
);

// Verify or reject reservation pre-payment deposit (Manager, Owner, Cashier)
router.post(
  '/:id/verify-deposit',
  authorize('reservations.update', 'payments.create', 'Owner', 'Manager', 'Cashier', 'Super Admin', 'Admin'),
  reservationController.verifyDeposit
);

// Apply verified PAID reservation deposit onto an open Dine-In order (Waiter, Cashier, Manager)
router.post(
  '/:id/apply-to-order',
  authorize('reservations.update', 'payments.create', 'Owner', 'Manager', 'Cashier', 'Waiter', 'Super Admin', 'Admin'),
  reservationController.applyDepositToOrder
);

// Delete reservation (Manager, Owner only)
router.delete(
  '/:id',
  authorize('reservations.delete', 'Owner', 'Manager', 'Super Admin', 'Admin'),
  reservationController.deleteReservation
);

export default router;
