import apiClient from './client';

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
    const response: any = await apiClient.get('/settings');
    const data = response?.data ?? response;
    return Array.isArray(data) ? data : [];
  },

  getAllGrouped: async (): Promise<Record<string, SettingItem[]>> => {
    const response: any = await apiClient.get('/settings?grouped=true');
    return (response?.data ?? response) || {};
  },

  setSetting: async (key: string, value: any): Promise<SettingItem> => {
    const response: any = await apiClient.post('/settings', { key, value });
    return response?.data ?? response;
  },

  setBulk: async (settings: Array<{ key: string; value: any }>): Promise<{ updated: number; message: string }> => {
    const response: any = await apiClient.post('/settings/bulk', { settings });
    return response?.data ?? response;
  },

  initialize: async (): Promise<{ created: number; skipped: number; message: string }> => {
    const response: any = await apiClient.post('/settings/initialize');
    return response?.data ?? response;
  },

  resetAll: async (): Promise<{ reset: number; message: string }> => {
    const response: any = await apiClient.post('/settings/reset-all');
    return response?.data ?? response;
  },

  getRestaurants: async (): Promise<RestaurantProfile[]> => {
    const response: any = await apiClient.get('/restaurants');
    const payload = response?.data ?? response;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    return [];
  },

  getRestaurant: async (id: string): Promise<RestaurantProfile> => {
    const response: any = await apiClient.get(`/restaurants/${id}`);
    return response?.data?.data || response?.data || response;
  },

  updateRestaurant: async (
    id: string,
    data: Partial<Omit<RestaurantProfile, 'id'>>
  ): Promise<RestaurantProfile> => {
    const response: any = await apiClient.put(`/restaurants/${id}`, data);
    return response?.data?.data || response?.data || response;
  },
};

export default settingsApi;
