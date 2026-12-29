import { Router } from 'express';
import * as menuItemController from '../controllers/menu-item.controller';
import { authenticate, authorize } from '../middleware/auth';
import { publicReadCache } from '../middleware/compressResponse';

const router = Router();
const menuCache = publicReadCache(15, 60);

// Public routes (no authentication required)
// Get all items (public - for customers viewing menu)
router.get('/', menuCache, menuItemController.getAll);

// Get single item (public - for customers viewing menu)
router.get('/:id', menuCache, menuItemController.getById);

// Get item variants (public - for customers viewing menu)
router.get('/:id/variants', menuCache, menuItemController.getVariants);

// Get item addons (public - for customers viewing menu)
router.get('/:id/addons', menuCache, menuItemController.getAddons);

// Protected routes (authentication required)
router.use(authenticate);

// Create item (Manager+)
router.post('/', authorize('menu.create'), menuItemController.create);

// Update item (Manager+)
router.put('/:id', authorize('menu.update'), menuItemController.update);

// Toggle availability (Manager+)
router.patch('/:id/availability', authorize('menu.update'), menuItemController.toggleAvailability);

// Delete item (Admin only)
router.delete('/:id', authorize('menu.delete'), menuItemController.remove);

export default router;
