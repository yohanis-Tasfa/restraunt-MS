import { Router } from 'express';
import * as restaurantController from '../controllers/restaurant.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// Public configuration endpoint (tax rates, currency, hours)
router.get('/public/config', restaurantController.getPublicConfig);

// All remaining routes require authentication
router.use(authenticate);

// Get all restaurants (any authenticated user)
router.get('/', restaurantController.getAll);

// Get single restaurant (any authenticated user)
router.get('/:id', restaurantController.getById);

// Create restaurant (Admin only)
router.post('/', authorize('restaurants.create', 'Owner', 'Admin'), restaurantController.create);

// Update restaurant (Manager/Admin/Owner)
router.put('/:id', authorize('restaurants.update', 'Owner', 'Manager', 'Admin'), restaurantController.update);

// Delete restaurant (Super Admin only)
router.delete('/:id', authorize('restaurants.delete'), restaurantController.remove);

export default router;
