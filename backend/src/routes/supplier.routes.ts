import { Router } from 'express';
import * as supplierController from '../controllers/supplier.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get all suppliers (Inventory Manager+)
router.get('/', authorize('suppliers.read', 'Owner', 'Manager', 'Admin', 'Inventory Manager'), supplierController.getAll);

// Get single supplier (Inventory Manager+)
router.get('/:id', authorize('suppliers.read', 'Owner', 'Manager', 'Admin', 'Inventory Manager'), supplierController.getById);

// Create supplier (Inventory Manager+)
router.post('/', authorize('suppliers.create', 'Owner', 'Manager', 'Admin', 'Inventory Manager'), supplierController.create);

// Update supplier (Inventory Manager+)
router.put('/:id', authorize('suppliers.update', 'Owner', 'Manager', 'Admin', 'Inventory Manager'), supplierController.update);

// Delete supplier (Admin/Manager+)
router.delete('/:id', authorize('suppliers.update', 'Owner', 'Manager', 'Admin'), supplierController.remove);

export default router;
