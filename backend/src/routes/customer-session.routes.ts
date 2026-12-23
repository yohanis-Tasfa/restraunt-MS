import { Router } from 'express';
import { customerSessionController } from '../controllers/customer-session.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

// Public routes (for customers scanning QR codes)

// Create or get session by table number + 4-digit Table PIN (for seated guests on landing page)
router.post('/by-table', customerSessionController.createOrGetSessionByTableNumber);
router.post('/join-by-pin', customerSessionController.createOrGetSessionByTableNumber);

// Create a new session (when customer scans QR code)
router.post('/', customerSessionController.createSession);

// Get session by QR code (for customer to check their session)
router.get('/qr/:qrCode', customerSessionController.getSessionByQRCode);

// Get active order for a table (public for customers to track order & bill)
router.get('/by-table/:tableIdentifier/active-order', customerSessionController.getActiveOrderByTable);
router.get('/table/:tableIdentifier/active-order', customerSessionController.getActiveOrderByTable);

// Cancel active order for a table (public for table customers before cooking starts)
router.post('/by-table/:tableIdentifier/cancel-active-order', customerSessionController.cancelActiveOrderByTable);
router.post('/table/:tableIdentifier/cancel-active-order', customerSessionController.cancelActiveOrderByTable);

// Protected routes (for staff)
router.use(authenticate);

// Get all sessions with filters (staff only)
router.get('/', customerSessionController.getSessions);

// Get session statistics (staff only)
router.get('/stats', customerSessionController.getSessionStats);

// Get session by ID
router.get('/:id', customerSessionController.getSession);

// Get active session for a table
router.get('/table/:tableId/active', customerSessionController.getActiveSessionByTable);

// Update session
router.put('/:id', customerSessionController.updateSession);

// End session
router.post('/:id/end', customerSessionController.endSession);

export default router;
