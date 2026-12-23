import apiClient from './client';

export interface Supplier {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  contactPerson?: string;
  restaurantId: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
  restaurant?: {
    id: string;
    name: string;
  };
  _count?: {
    purchaseOrders: number;
  };
}

export interface CreateSupplierData {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  contactPerson?: string;
  restaurantId: string;
  isActive?: boolean;
}

export const suppliersApi = {
  getAll: async (params?: { search?: string; isActive?: boolean; restaurantId?: string }): Promise<Supplier[]> => {
    try {
      const qs = new URLSearchParams();
      if (params?.search) qs.append('search', params.search);
      if (params?.isActive !== undefined) qs.append('isActive', String(params.isActive));
      if (params?.restaurantId) qs.append('restaurantId', params.restaurantId);
      qs.append('limit', '200');
      const res: any = await apiClient.get(`/suppliers?${qs.toString()}`);
      const payload = res?.data ?? res;
      if (Array.isArray(payload)) return payload;
      if (Array.isArray(payload?.data)) return payload.data;
      return [];
    } catch {
      return [];
    }
  },

  create: async (data: CreateSupplierData): Promise<Supplier> => {
    const res: any = await apiClient.post('/suppliers', data);
    return res?.data?.data || res?.data || res;
  },

  update: async (id: string, data: Partial<Omit<CreateSupplierData, 'restaurantId'>>): Promise<Supplier> => {
    const res: any = await apiClient.put(`/suppliers/${id}`, data);
    return res?.data?.data || res?.data || res;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/suppliers/${id}`);
  },
};

export default suppliersApi;

