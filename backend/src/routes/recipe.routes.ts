import { Router } from 'express';
import { recipeController } from '../controllers/recipe.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get all menu items with recipe information
router.get(
  '/menu-items',
  authorize('recipes.read', 'menu.read', 'Kitchen Staff', 'Manager', 'Owner', 'Admin', 'Super Admin'),
  recipeController.getAllMenuItems
);

// Get recipe for a specific menu item
router.get(
  '/menu-items/:menuItemId',
  authorize('recipes.read', 'menu.read', 'Kitchen Staff', 'Manager', 'Owner', 'Admin', 'Super Admin'),
  recipeController.getByMenuItemId
);

// Add a recipe item to a menu item
router.post(
  '/items',
  authorize('menu.update', 'Manager', 'Owner', 'Admin', 'Super Admin'),
  recipeController.addRecipeItem
);

// Update a recipe item
router.put(
  '/items/:id',
  authorize('menu.update', 'Manager', 'Owner', 'Admin', 'Super Admin'),
  recipeController.updateRecipeItem
);

// Delete a recipe item
router.delete(
  '/items/:id',
  authorize('menu.update', 'Manager', 'Owner', 'Admin', 'Super Admin'),
  recipeController.deleteRecipeItem
);

// Duplicate recipe
router.post(
  '/duplicate',
  authorize('menu.update', 'Manager', 'Owner', 'Admin', 'Super Admin'),
  recipeController.duplicateRecipe
);

export default router;
