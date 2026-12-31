import apiClient from './client';

export enum ReservationStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  SEATED = 'SEATED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  NO_SHOW = 'NO_SHOW',
}

export type ReservationDepositStatus =
  | 'NONE'
  | 'PENDING_VERIFICATION'
  | 'PAID'
  | 'APPLIED'
  | 'FORFEITED'
  | 'REFUNDED';

export interface Reservation {
  id: string;
  confirmationCode?: string;
  source?: 'STAFF' | 'ONLINE' | string;
  customerId: string;
  guestName?: string | null;
  guestPhone?: string | null;
  guestEmail?: string | null;
  customer: {
    id: string;
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
  };
  restaurantId: string;
  restaurant?: any;
  tableId?: string;
  table?: {
    id: string;
    number: string;
    capacity: number;
  };
  reservationTables?: Array<{
    id: string;
    table: {
      id: string;
      number: string;
      capacity: number;
    };
  }>;
  reservationDate: string;
  graceExpiresAt?: string | null;
  guests: number;
  status: ReservationStatus;
  notes?: string;
  depositAmount?: number;
  depositStatus?: ReservationDepositStatus;
  depositMethod?: string | null;
  depositProofUrl?: string | null;
  depositTxRef?: string | null;
  depositVerifiedAt?: string | null;
  appliedOrderId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReservationData {
  customerId: string;
  guestName?: string;
  guestPhone?: string;
  guestEmail?: string;
  restaurantId?: string;
  tableId?: string; // Deprecated: for backward compatibility
  tableIds?: string[]; // New: support multiple tables
  reservationDate: string;
  guests: number;
  notes?: string;
  depositAmount?: number;
  depositStatus?: ReservationDepositStatus;
  depositMethod?: string;
  depositTxRef?: string;
}

export function getReservationGuestName(
  reservation: Pick<Reservation, 'guestName' | 'customer'>
): string {
  if (reservation.guestName?.trim()) return reservation.guestName.trim();
  return `${reservation.customer?.firstName || ''} ${reservation.customer?.lastName || ''}`.trim();
}

export function getReservationGuestPhone(
  reservation: Pick<Reservation, 'guestPhone' | 'customer'>
): string {
  return reservation.guestPhone?.trim() || reservation.customer?.phone || '';
}

export function getReservationGuestEmail(
  reservation: Pick<Reservation, 'guestEmail' | 'customer'>
): string {
  return reservation.guestEmail?.trim() || reservation.customer?.email || '';
}

export const reservationsApi = {
  // Get all reservations
  getReservations: async (filters?: {
    restaurantId?: string;
    customerId?: string;
    status?: ReservationStatus;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: Reservation[]; pagination: any }> => {
    const params = new URLSearchParams();
    if (filters?.restaurantId) params.append('restaurantId', filters.restaurantId);
    if (filters?.customerId) params.append('customerId', filters.customerId);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.startDate) params.append('startDate', filters.startDate);
    if (filters?.endDate) params.append('endDate', filters.endDate);
    if (filters?.page) params.append('page', filters.page.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());

    const response = await apiClient.get(`/reservations?${params.toString()}`);
    return response.data || { data: [], pagination: {} };
  },

  // Get upcoming reservations
  getUpcomingReservations: async (restaurantId?: string, days: number = 7): Promise<Reservation[]> => {
    const qs = new URLSearchParams();
    if (restaurantId) qs.append('restaurantId', restaurantId);
    qs.append('days', String(days));
    const response = await apiClient.get(`/reservations/upcoming?${qs.toString()}`);
    return response.data || [];
  },

  // Get single reservation
  getReservation: async (id: string): Promise<Reservation> => {
    const response = await apiClient.get(`/reservations/${id}`);
    return response.data;
  },

  // Create reservation
  createReservation: async (data: CreateReservationData): Promise<Reservation> => {
    const response = await apiClient.post('/reservations', data);
    return response.data;
  },

  // Update reservation
  updateReservation: async (id: string, data: Partial<CreateReservationData>): Promise<Reservation> => {
    const response = await apiClient.put(`/reservations/${id}`, data);
    return response.data;
  },

  // Update reservation status
  updateReservationStatus: async (id: string, status: ReservationStatus): Promise<Reservation> => {
    const response = await apiClient.patch(`/reservations/${id}/status`, { status });
    return response.data;
  },

  // Cancel reservation
  cancelReservation: async (id: string, reason?: string): Promise<Reservation> => {
    const response = await apiClient.post(`/reservations/${id}/cancel`, { reason });
    return response.data;
  },

  // Delete reservation
  deleteReservation: async (id: string): Promise<void> => {
    await apiClient.delete(`/reservations/${id}`);
  },

  // Public online table booking APIs
  getPublicAvailability: async (params: {
    restaurantId?: string;
    date: string;
    guests?: number;
  }): Promise<{
    restaurant: {
      id: string;
      name: string;
      address?: string;
      phone?: string;
      openingTime: string;
      closingTime: string;
    };
    depositRequired: boolean;
    depositAmount: number;
    graceMinutes: number;
    date: string;
    guests: number;
    slots: Array<{
      time: string;
      label: string;
      available: boolean;
      remainingSeats: number;
    }>;
  }> => {
    const qs = new URLSearchParams();
    if (params.restaurantId) qs.append('restaurantId', params.restaurantId);
    qs.append('date', params.date);
    if (params.guests) qs.append('guests', String(params.guests));
    const response = await apiClient.get(`/reservations/public/availability?${qs.toString()}`);
    return response.data;
  },

  createPublicReservation: async (data: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    restaurantId?: string;
    reservationDate: string;
    guests: number;
    notes?: string;
    paymentMethod?: 'TELEBIRR' | 'CBE_BIRR' | 'BANK_TRANSFER' | 'CARD';
    proofImageUrl?: string;
    transactionRef?: string;
  }): Promise<Reservation> => {
    const response = await apiClient.post('/reservations/public', data);
    return response.data;
  },

  lookupPublicReservation: async (confirmationCode: string): Promise<any> => {
    const response = await apiClient.get(
      `/reservations/public/${encodeURIComponent(confirmationCode)}`
    );
    return response.data;
  },

  verifyDeposit: async (
    id: string,
    approved: boolean,
    tableIds?: string[],
    reason?: string
  ): Promise<Reservation> => {
    const response = await apiClient.post(`/reservations/${id}/verify-deposit`, {
      approved,
      tableIds,
      reason,
    });
    return response.data;
  },

  applyDepositToOrder: async (id: string, orderId: string): Promise<any> => {
    const response = await apiClient.post(`/reservations/${id}/apply-to-order`, { orderId });
    return response.data;
  },
};
