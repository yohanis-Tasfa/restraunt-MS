import apiClient from './client';

export interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  restaurantId: string;
  loyaltyPoints: number;
  totalOrders: number;
  totalSpent: number;
  segment?: 'vip' | 'regular' | 'new' | string;
  birthday?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  _count?: {
    orders: number;
    reservations: number;
  };
}

export interface CustomerStats {
  totalCustomers: number;
  activeCustomers: number;
  totalLoyaltyPoints: number;
  averageOrderValue: number;
  segments: {
    vip: number;
    regular: number;
    new: number;
  };
}

export interface CreateCustomerData {
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  restaurantId: string;
  birthday?: string;
  notes?: string;
}

export const customersApi = {
  // Get all customers
  getCustomers: async (params?: {
    restaurantId?: string;
    search?: string;
    page?: number;
    limit?: number;
  } | string): Promise<{ data: Customer[]; pagination: any }> => {
    const qs = new URLSearchParams();
    if (typeof params === 'string') {
      if (params) qs.append('restaurantId', params);
    } else if (params) {
      if (params.restaurantId) qs.append('restaurantId', params.restaurantId);
      if (params.search) qs.append('search', params.search);
      if (params.page) qs.append('page', String(params.page));
      if (params.limit) qs.append('limit', String(params.limit));
    }
    const query = qs.toString();
    const response: any = await apiClient.get(`/customers${query ? `?${query}` : ''}`);
    const payload = response?.data ?? response;
    if (Array.isArray(payload)) {
      return { data: payload, pagination: {} };
    }
    return payload || { data: [], pagination: {} };
  },

  // Get customer stats
  getStats: async (restaurantId?: string): Promise<CustomerStats> => {
    const qs = restaurantId ? `?restaurantId=${restaurantId}` : '';
    const response: any = await apiClient.get(`/customers/stats${qs}`);
    return response?.data?.data || response?.data || response;
  },

  // Get single customer
  getCustomer: async (id: string): Promise<Customer> => {
    const response: any = await apiClient.get(`/customers/${id}`);
    return response?.data?.data || response?.data || response;
  },

  // Get customer order history
  getCustomerOrders: async (id: string, page = 1, limit = 20): Promise<{ data: any[]; pagination: any }> => {
    const response: any = await apiClient.get(`/customers/${id}/orders?page=${page}&limit=${limit}`);
    return response?.data ?? { data: [], pagination: {} };
  },

  // Get customer reservations
  getCustomerReservations: async (id: string, page = 1, limit = 20): Promise<{ data: any[]; pagination: any }> => {
    const response: any = await apiClient.get(`/customers/${id}/reservations?page=${page}&limit=${limit}`);
    return response?.data ?? { data: [], pagination: {} };
  },

  // Adjust loyalty points (+/-)
  manageLoyaltyPoints: async (
    id: string,
    points: number,
    reason: string
  ): Promise<{
    customerId: string;
    previousPoints: number;
    pointsChanged: number;
    currentPoints: number;
    reason: string;
  }> => {
    const response: any = await apiClient.post(`/customers/${id}/loyalty-points`, { points, reason });
    return response?.data?.data || response?.data || response;
  },

  // Create customer
  createCustomer: async (data: CreateCustomerData): Promise<Customer> => {
    const response: any = await apiClient.post('/customers', data);
    return response?.data?.data || response?.data || response;
  },

  // Update customer
  updateCustomer: async (id: string, data: Partial<CreateCustomerData>): Promise<Customer> => {
    const response: any = await apiClient.put(`/customers/${id}`, data);
    return response?.data?.data || response?.data || response;
  },

  // Delete customer
  deleteCustomer: async (id: string): Promise<void> => {
    await apiClient.delete(`/customers/${id}`);
  },
};
