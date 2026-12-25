import apiClient, { unwrapData, unwrapList } from './client';

export type KitchenStation = 'MAIN_KITCHEN' | 'GRILL' | 'BAR_COFFEE' | 'DESSERT_PASTRY';
export type OrderCourse = 'APPETIZER' | 'MAIN' | 'DESSERT' | 'BEVERAGE';

export interface MenuCategory {
  id: string;
  name: string;
  description?: string;
  kitchenStation?: KitchenStation;
  displayOrder: number;
  isActive: boolean;
  restaurantId: string;
}

export interface MenuVariant {
  id: string;
  name: string;
  price: number;
  menuItemId?: string;
  isActive?: boolean;
  isAvailable?: boolean;
}

export interface MenuAddon {
  id: string;
  name: string;
  price: number;
  menuItemId?: string;
  isActive?: boolean;
  isAvailable?: boolean;
}

export interface MenuItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  image?: string;
  categoryId: string;
  category?: MenuCategory;
  kitchenStation?: KitchenStation;
  defaultCourse?: OrderCourse;
  isAvailable: boolean;
  preparationTime?: number;
  isVegetarian?: boolean;
  isSpicy?: boolean;
  displayOrder?: number;
  variants?: MenuVariant[];
  addons?: MenuAddon[];
}

export interface CreateCategoryInput {
  name: string;
  description?: string;
  restaurantId: string;
  parentId?: string;
  kitchenStation?: KitchenStation;
  isActive?: boolean;
  sortOrder?: number;
}

export interface UpdateCategoryInput {
  name?: string;
  description?: string;
  parentId?: string;
  kitchenStation?: KitchenStation;
  isActive?: boolean;
  sortOrder?: number;
}

export interface CreateMenuItemInput {
  name: string;
  description?: string;
  image?: string;
  price: number;
  cost?: number;
  categoryId: string;
  kitchenStation?: KitchenStation | null;
  defaultCourse?: OrderCourse;
  preparationTime?: number;
  isAvailable?: boolean;
  isVegetarian?: boolean;
  isSpicy?: boolean;
  allergens?: string[];
  nutritionInfo?: any;
}

export interface UpdateMenuItemInput {
  name?: string;
  description?: string;
  image?: string;
  price?: number;
  cost?: number;
  categoryId?: string;
  kitchenStation?: KitchenStation | null;
  defaultCourse?: OrderCourse;
  preparationTime?: number;
  isAvailable?: boolean;
  isVegetarian?: boolean;
  isSpicy?: boolean;
  displayOrder?: number;
  allergens?: string[];
  nutritionInfo?: any;
}

export const menuApi = {
  getCategories: async (restaurantId?: string): Promise<MenuCategory[]> => {
    const params = new URLSearchParams();
    if (restaurantId) params.append('restaurantId', restaurantId);
    const response = await apiClient.get(`/menu/categories?${params.toString()}`);
    return unwrapList<MenuCategory>(response, 'categories');
  },

  getCategory: async (id: string): Promise<MenuCategory> => {
    return unwrapData<MenuCategory>(await apiClient.get(`/menu/categories/${id}`));
  },

  createCategory: async (data: CreateCategoryInput): Promise<MenuCategory> => {
    const response = await apiClient.post('/menu/categories', data);
    return response.data;
  },

  updateCategory: async (id: string, data: UpdateCategoryInput): Promise<MenuCategory> => {
    const response = await apiClient.put(`/menu/categories/${id}`, data);
    return response.data;
  },

  deleteCategory: async (id: string): Promise<void> => {
    await apiClient.delete(`/menu/categories/${id}`);
  },

  getMenuItems: async (filters?: {
    categoryId?: string;
    restaurantId?: string;
    branchId?: string;
    isAvailable?: boolean;
  }): Promise<MenuItem[]> => {
    const params = new URLSearchParams();
    if (filters?.categoryId) params.append('categoryId', filters.categoryId);
    if (filters?.restaurantId) params.append('restaurantId', filters.restaurantId);
    if (filters?.branchId) params.append('branchId', filters.branchId);
    if (filters?.isAvailable !== undefined) params.append('isAvailable', String(filters.isAvailable));

    const response = await apiClient.get(`/menu/items?${params.toString()}`);
    return unwrapList<MenuItem>(response, 'menuItems');
  },

  getMenuItem: async (id: string): Promise<MenuItem> => {
    return unwrapData<MenuItem>(await apiClient.get(`/menu/items/${id}`));
  },

  createMenuItem: async (data: CreateMenuItemInput): Promise<MenuItem> => {
    return unwrapData<MenuItem>(await apiClient.post('/menu/items', data));
  },

  updateMenuItem: async (id: string, data: UpdateMenuItemInput): Promise<MenuItem> => {
    return unwrapData<MenuItem>(await apiClient.put(`/menu/items/${id}`, data));
  },

  toggleMenuItemAvailability: async (id: string, isAvailable: boolean): Promise<MenuItem> => {
    return unwrapData<MenuItem>(
      await apiClient.patch(`/menu/items/${id}/availability`, { isAvailable })
    );
  },

  deleteMenuItem: async (id: string): Promise<void> => {
    await apiClient.delete(`/menu/items/${id}`);
  },

  getVariants: async (menuItemId: string): Promise<MenuVariant[]> => {
    return unwrapList<MenuVariant>(
      await apiClient.get(`/menu/variants?menuItemId=${menuItemId}`),
      'variants'
    );
  },

  createVariant: async (data: {
    name: string;
    price: number;
    menuItemId: string;
    isActive?: boolean;
  }): Promise<MenuVariant> => {
    return unwrapData<MenuVariant>(await apiClient.post('/menu/variants', data));
  },

  updateVariant: async (
    id: string,
    data: { name?: string; price?: number; isActive?: boolean }
  ): Promise<MenuVariant> => {
    return unwrapData<MenuVariant>(await apiClient.put(`/menu/variants/${id}`, data));
  },

  deleteVariant: async (id: string): Promise<void> => {
    await apiClient.delete(`/menu/variants/${id}`);
  },

  getAddons: async (menuItemId: string): Promise<MenuAddon[]> => {
    return unwrapList<MenuAddon>(
      await apiClient.get(`/menu/addons?menuItemId=${menuItemId}`),
      'addons'
    );
  },

  createAddon: async (data: {
    name: string;
    price: number;
    menuItemId: string;
    isActive?: boolean;
  }): Promise<MenuAddon> => {
    return unwrapData<MenuAddon>(await apiClient.post('/menu/addons', data));
  },

  updateAddon: async (
    id: string,
    data: { name?: string; price?: number; isActive?: boolean }
  ): Promise<MenuAddon> => {
    return unwrapData<MenuAddon>(await apiClient.put(`/menu/addons/${id}`, data));
  },

  deleteAddon: async (id: string): Promise<void> => {
    await apiClient.delete(`/menu/addons/${id}`);
  },
};
