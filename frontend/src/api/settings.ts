import apiClient, { unwrapData, unwrapList } from './client';

export interface SettingItem {
  id: string;
  key: string;
  value: any;
  createdAt?: string;
  updatedAt?: string;
}

export interface RestaurantProfile {
  id: string;
  name: string;
  description?: string;
  logo?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  taxRate: number;
  vatRate: number;
  serviceCharge: number;
  currency: string;
}

export const settingsApi = {
  getAll: async (): Promise<SettingItem[]> => {
    return unwrapList<SettingItem>(await apiClient.get('/settings'));
  },

  getAllGrouped: async (): Promise<Record<string, SettingItem[]>> => {
    return unwrapData<Record<string, SettingItem[]>>(await apiClient.get('/settings?grouped=true')) || {};
  },

  setSetting: async (key: string, value: any): Promise<SettingItem> => {
    return unwrapData<SettingItem>(await apiClient.post('/settings', { key, value }));
  },

  setBulk: async (settings: Array<{ key: string; value: any }>): Promise<{ updated: number; message: string }> => {
    return unwrapData(await apiClient.post('/settings/bulk', { settings }));
  },

  initialize: async (): Promise<{ created: number; skipped: number; message: string }> => {
    return unwrapData(await apiClient.post('/settings/initialize'));
  },

  resetAll: async (): Promise<{ reset: number; message: string }> => {
    return unwrapData(await apiClient.post('/settings/reset-all'));
  },

  getRestaurants: async (): Promise<RestaurantProfile[]> => {
    return unwrapList<RestaurantProfile>(await apiClient.get('/restaurants'));
  },

  getRestaurant: async (id: string): Promise<RestaurantProfile> => {
    return unwrapData<RestaurantProfile>(await apiClient.get(`/restaurants/${id}`));
  },

  updateRestaurant: async (
    id: string,
    data: Partial<Omit<RestaurantProfile, 'id'>>
  ): Promise<RestaurantProfile> => {
    return unwrapData<RestaurantProfile>(await apiClient.put(`/restaurants/${id}`, data));
  },
};

export default settingsApi;
