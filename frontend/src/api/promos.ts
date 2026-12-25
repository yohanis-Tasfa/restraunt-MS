import apiClient, { unwrapData } from './client';

export interface PromoCode {
  id: string;
  code: string;
  description?: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number | null;
  maxUses?: number | null;
  usedCount: number;
  startsAt?: string | null;
  expiresAt?: string | null;
  isActive: boolean;
  restaurantId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePromoData {
  code: string;
  description?: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number | null;
  maxUses?: number | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  isActive?: boolean;
  restaurantId?: string;
}

export const promosApi = {
  validatePromo: async (
    code: string,
    subtotal: number,
    restaurantId?: string
  ): Promise<{ valid: boolean; promo: Partial<PromoCode>; discountAmount: number }> => {
    return unwrapData(
      await apiClient.post('/promos/validate', { code, subtotal, restaurantId })
    );
  },

  getAll: async (params?: {
    search?: string;
    isActive?: boolean;
    page?: number;
    limit?: number;
  }): Promise<{ data: PromoCode[]; pagination: any }> => {
    const qs = new URLSearchParams();
    if (params?.search) qs.append('search', params.search);
    if (params?.isActive !== undefined) qs.append('isActive', String(params.isActive));
    if (params?.page) qs.append('page', String(params.page));
    if (params?.limit) qs.append('limit', String(params.limit));
    const response = await apiClient.get(`/promos${qs.toString() ? `?${qs.toString()}` : ''}`);
    return response.data || { data: [], pagination: {} };
  },

  create: async (data: CreatePromoData): Promise<PromoCode> => {
    return unwrapData<PromoCode>(await apiClient.post('/promos', data));
  },

  update: async (id: string, data: Partial<CreatePromoData>): Promise<PromoCode> => {
    return unwrapData<PromoCode>(await apiClient.put(`/promos/${id}`, data));
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/promos/${id}`);
  },
};
