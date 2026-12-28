import apiClient, { unwrapData } from './client';

export interface CustomerSession {
  id: string;
  tableId: string;
  table: {
    id: string;
    number: string;
    capacity: number;
    status: string;
    assignedWaiter?: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
    };
  };
  customerName?: string;
  customerPhone?: string;
  guestCount: number;
  status: 'ACTIVE' | 'COMPLETED' | 'ABANDONED';
  startedAt: string;
  endedAt?: string;
  qrCodeData?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WaiterCall {
  id: string;
  sessionId: string;
  tableId: string;
  table: {
    id: string;
    number: string;
  };
  waiterId: string;
  waiter?: {
    id: string;
    firstName: string;
    lastName: string;
  };
  requestType: 'ASSISTANCE' | 'ORDER_READY' | 'BILL_REQUEST' | 'CANCEL_REQUEST' | 'OTHER';
  selectedItems?: any;
  status: 'PENDING' | 'ACKNOWLEDGED' | 'COMPLETED' | 'TIMEOUT' | 'CANCELLED';
  priority: number;
  createdAt: string;
  acknowledgedAt?: string;
  completedAt?: string;
  notes?: string;
}

export const ACTIVE_TABLE_STORAGE_KEY = 'yoni_active_table_session';

export const customerSessionApi = {
  // Create a new customer session (when customer scans QR code)
  createSession: async (data: {
    qrCodeData: string;
    customerName?: string;
    customerPhone?: string;
    guestCount?: number;
  }): Promise<CustomerSession> => {
    // apiClient already unwraps response.data via interceptor
    return await apiClient.post('/customer-sessions', data);
  },

  // Get session by QR code (public endpoint)
  getSessionByQRCode: async (qrCode: string): Promise<CustomerSession> => {
    // apiClient already unwraps response.data via interceptor
    return await apiClient.get(`/customer-sessions/qr/${qrCode}`);
  },

  // Join a table via 4-digit PIN (for seated guests on landing page)
  joinByPin: async (data: {
    tableNumber: string;
    tablePin: string;
    guestCount?: number;
    customerName?: string;
    customerPhone?: string;
  }): Promise<CustomerSession> => {
    return await apiClient.post('/customer-sessions/join-by-pin', data);
  },

  // Get active unpaid order + cancel request status for a table (public)
  getActiveOrderByTable: async (tableIdentifier: string): Promise<any> => {
    const response: any = await apiClient.get(
      `/customer-sessions/table/${encodeURIComponent(tableIdentifier)}/active-order`
    );
    const order = unwrapData(response);
    return order && typeof order === 'object' && 'id' in order ? order : null;
  },

  // Get session by ID
  getSession: async (id: string): Promise<CustomerSession> => {
    // apiClient already unwraps response.data via interceptor
    return await apiClient.get(`/customer-sessions/${id}`);
  },

  // Get active session for a table
  getActiveSessionByTable: async (tableId: string): Promise<CustomerSession> => {
    // apiClient already unwraps response.data via interceptor
    return await apiClient.get(`/customer-sessions/table/${tableId}/active`);
  },

  // Update session
  updateSession: async (
    id: string,
    data: {
      customerName?: string;
      customerPhone?: string;
      guestCount?: number;
      status?: 'ACTIVE' | 'COMPLETED' | 'ABANDONED';
    }
  ): Promise<CustomerSession> => {
    // apiClient already unwraps response.data via interceptor
    return await apiClient.put(`/customer-sessions/${id}`, data);
  },

  // End session
  endSession: async (id: string): Promise<CustomerSession> => {
    // apiClient already unwraps response.data via interceptor
    return await apiClient.post(`/customer-sessions/${id}/end`);
  },
};

export function getGuestDeviceId(): string {
  const key = 'rms_guest_device_id';
  try {
    let existing = window.localStorage.getItem(key);
    if (!existing) {
      existing =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export const waiterCallApi = {
  // Create a new waiter call (customer calls waiter)
  createCall: async (data: {
    sessionId: string;
    requestType: 'ASSISTANCE' | 'ORDER_READY' | 'BILL_REQUEST' | 'CANCEL_REQUEST' | 'OTHER';
    selectedItems?: any;
    deviceId?: string;
  }): Promise<WaiterCall> => {
    const deviceId = data.deviceId || getGuestDeviceId();
    // apiClient already unwraps response.data via interceptor
    return await apiClient.post('/waiter-calls', { ...data, deviceId });
  },

  // Get call by ID
  getCall: async (id: string): Promise<WaiterCall> => {
    // apiClient already unwraps response.data via interceptor
    return await apiClient.get(`/waiter-calls/${id}`);
  },

  // Get calls for a session
  getCallsForSession: async (sessionId: string): Promise<WaiterCall[]> => {
    // apiClient already unwraps response.data via interceptor
    return await apiClient.get(`/waiter-calls/session/${sessionId}`);
  },

  // Cancel call
  cancelCall: async (id: string, reason?: string): Promise<WaiterCall> => {
    // apiClient already unwraps response.data via interceptor
    return await apiClient.post(`/waiter-calls/${id}/cancel`, { reason });
  },
};
