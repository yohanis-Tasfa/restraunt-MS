import { Router } from 'express';
import { expenseController } from '../controllers/expense.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get stats
router.get('/stats', authorize('expenses.read', 'Manager', 'Owner', 'Admin', 'Super Admin'), expenseController.getStats);

// Get categories
router.get('/categories', authorize('expenses.read', 'Manager', 'Owner', 'Admin', 'Super Admin'), expenseController.getCategories);

// Get all expenses
router.get('/', authorize('expenses.read', 'Manager', 'Owner', 'Admin', 'Super Admin'), expenseController.getAll);

// Get expense by ID
router.get('/:id', authorize('expenses.read', 'Manager', 'Owner', 'Admin', 'Super Admin'), expenseController.getById);

// Create expense
router.post('/', authorize('expenses.create', 'Manager', 'Owner', 'Admin', 'Super Admin'), expenseController.create);

// Update expense
router.put('/:id', authorize('expenses.update', 'Manager', 'Owner', 'Admin', 'Super Admin'), expenseController.update);

// Delete expense (Owner / Super Admin only to preserve financial audit trail)
router.delete('/:id', authorize('expenses.delete', 'Owner', 'Super Admin'), expenseController.delete);

export default router;
