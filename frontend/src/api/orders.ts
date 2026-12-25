import apiClient from './client';

export enum OrderStatus {
  AWAITING_VERIFICATION = 'AWAITING_VERIFICATION',
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  PREPARING = 'PREPARING',
  READY = 'READY',
  HANDED_OVER = 'HANDED_OVER',
  SERVED = 'SERVED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED',
}

export enum OrderType {
  DINE_IN = 'DINE_IN',
  TAKEAWAY = 'TAKEAWAY',
  DELIVERY = 'DELIVERY',
  ONLINE = 'ONLINE',
}

export type KitchenStation = 'MAIN_KITCHEN' | 'GRILL' | 'BAR_COFFEE' | 'DESSERT_PASTRY';
export type OrderCourse = 'APPETIZER' | 'MAIN' | 'DESSERT' | 'BEVERAGE';

export interface OrderItem {
  id?: string;
  menuItemId: string;
  menuItem?: any;
  quantity: number;
  price: number;
  variantName?: string;
  addons?: Array<{ id?: string; name: string; price?: number }>;
  notes?: string;
  status?: string;
  course?: OrderCourse;
  isCourseFired?: boolean;
  subtotal: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  parentOrderId?: string;
  splitOrders?: Array<{
    id: string;
    orderNumber: string;
    total: number;
    paymentStatus: string;
    status: string;
  }>;
  trackingToken?: string;
  gatewayTxRef?: string;
  type: OrderType;
  status: OrderStatus;
  branchId: string;
  branch?: any;
  tableId?: string;
  table?: any;
  customerId?: string;
  customer?: any;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  deliveryLatitude?: number;
  deliveryLongitude?: number;
  deliveryMapUrl?: string;
  deliveryDriverId?: string;
  deliveryDriver?: {
    id: string;
    firstName: string;
    lastName: string;
    phone?: string;
  };
  deliveryDriverName?: string;
  handedOverAt?: string;
  customerConfirmedAt?: string;
  deliveryIssue?: string;
  deliveryIssueAt?: string;
  deliveryIssueResolved?: boolean;
  pickupTime?: string;
  deliveryFee?: number;
  promoCodeText?: string;
  loyaltyPointsUsed?: number;
  loyaltyDiscount?: number;
  loyaltyPointsEarned?: number;
  createdById?: string;
  createdBy?: any;
  items: OrderItem[];
  payments?: any[];
  _count?: {
    items: number;
    payments: number;
  };
  subtotal: number;
  tax: number;
  vat: number;
  serviceCharge: number;
  discount: number;
  total: number;
  notes?: string;
  specialInstructions?: string;
  paymentStatus: string;
  paymentMethod?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface CreateOrderData {
  type: OrderType;
  branchId: string;
  tableId?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  pickupTime?: string;
  deliveryFee?: number;
  promoCode?: string;
  loyaltyPointsToRedeem?: number;
  items: Array<{
    menuItemId: string;
    quantity: number;
    price?: number;
    variantId?: string;
    variantName?: string;
    addonIds?: string[];
    addons?: Array<{ id?: string; name: string; price?: number }>;
    notes?: string;
    course?: OrderCourse;
    isCourseFired?: boolean;
  }>;
  notes?: string;
  specialInstructions?: string;
  discount?: number;
  paymentMethod?: string;
  paymentStatus?: 'UNPAID' | 'PAID';
  callId?: string;
}

export interface PublicRestaurantConfig {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  taxRate: number;
  vatRate: number;
  serviceCharge: number;
  currency: string;
  deliveryFee: number;
  mainBranch?: {
    id: string;
    name: string;
    code: string;
    address?: string;
    phone?: string;
    openingTime?: string;
    closingTime?: string;
    isActive: boolean;
  } | null;
}

export interface CreatePublicPrepaidOrderData {
  type: 'TAKEAWAY' | 'DELIVERY';
  branchId?: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress?: string;
  deliveryLatitude?: number;
  deliveryLongitude?: number;
  deliveryMapUrl?: string;
  deliveryDriverName?: string;
  handedOverAt?: string;
  customerConfirmedAt?: string;
  deliveryIssue?: string;
  deliveryIssueAt?: string;
  deliveryIssueResolved?: boolean;
  pickupTime?: string;
  notes?: string;
  promoCode?: string;
  items: Array<{
    menuItemId: string;
    quantity: number;
    variantId?: string;
    variantName?: string;
    addonIds?: string[];
    addons?: Array<{ id?: string; name: string; price?: number }>;
    notes?: string;
  }>;
  paymentMethod: 'TELEBIRR' | 'CBE_BIRR' | 'BANK_TRANSFER' | 'CARD';
  proofImageUrl?: string;
  transactionRef?: string;
  paymentMode?: 'MANUAL_PROOF' | 'GATEWAY';
  provider?: 'CHAPA' | 'TELEBIRR_API' | 'CBE_BIRR_API';
  returnUrl?: string;
  callbackUrl?: string;
}

export interface WaiterPeriodStats {
  paidOrdersCount: number;
  totalSales: number;
  totalTips: number;
  tipsCount: number;
  paidTips: number;
  pendingTips: number;
  startDate: string;
  endDate: string;
}

export interface WaiterStats {
  today: WaiterPeriodStats;
  week: WaiterPeriodStats;
  month: WaiterPeriodStats;
}

export const ordersApi = {
  // Create order
  createOrder: async (data: CreateOrderData): Promise<Order> => {
    const response = await apiClient.post('/orders', data);
    return response.data;
  },

  // Get orders with filters
  getOrders: async (filters?: {
    branchId?: string;
    status?: OrderStatus;
    paymentStatus?: string;
    type?: OrderType;
    waiterId?: string;
    myOrdersOnly?: boolean;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: Order[]; pagination: any }> => {
    const params = new URLSearchParams();
    if (filters?.branchId) params.append('branchId', filters.branchId);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.paymentStatus) params.append('paymentStatus', filters.paymentStatus);
    if (filters?.type) params.append('type', filters.type);
    if (filters?.waiterId) params.append('waiterId', filters.waiterId);
    if (filters?.myOrdersOnly) params.append('myOrdersOnly', 'true');
    if (filters?.startDate) params.append('startDate', filters.startDate);
    if (filters?.endDate) params.append('endDate', filters.endDate);
    if (filters?.page) params.append('page', filters.page.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());
    
    const response = await apiClient.get(`/orders?${params.toString()}`);
    // Backend: { statusCode, data: { data: orders, pagination }, message, success }
    // Interceptor returns: { data: { data: orders, pagination }, message, success }
    // So we access response.data to get { data: orders, pagination }
    return response.data || { data: [], pagination: {} };
  },

  // Get waiter's personal stats for Today, This Week, and This Month
  getMyStats: async (): Promise<WaiterStats> => {
    const response = await apiClient.get('/orders/my-stats');
    return response.data;
  },

  // Get single order
  getOrder: async (id: string): Promise<Order> => {
    const response = await apiClient.get(`/orders/${id}`);
    return response.data;
  },

  // Update order status
  updateOrderStatus: async (
    id: string,
    status: OrderStatus,
    deliveryDriverName?: string,
    deliveryDriverId?: string
  ): Promise<Order> => {
    const response = await apiClient.patch(`/orders/${id}/status`, {
      status,
      deliveryDriverName,
      deliveryDriverId,
    });
    return response.data;
  },

  // Persisted item status toggle for KDS screens
  updateOrderItemStatus: async (
    orderId: string,
    itemId: string,
    status: 'PENDING' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED'
  ): Promise<OrderItem> => {
    const response = await apiClient.patch(`/orders/${orderId}/items/${itemId}/status`, {
      status,
    });
    return response.data;
  },

  // Fire a held course to kitchen
  fireCourse: async (orderId: string, course: OrderCourse): Promise<any> => {
    const response = await apiClient.post(`/orders/${orderId}/fire-course`, { course });
    return response.data;
  },

  // Split selected items onto a separate check
  splitOrder: async (
    orderId: string,
    items: Array<{ orderItemId: string; quantity?: number }>
  ): Promise<{ parentOrder: Order; splitOrder: Order }> => {
    const response = await apiClient.post(`/orders/${orderId}/split`, { items });
    return response.data;
  },

  // Transfer active dine-in order to another table
  transferTable: async (orderId: string, targetTableId: string): Promise<Order> => {
    const response = await apiClient.post(`/orders/${orderId}/transfer-table`, {
      targetTableId,
    });
    return response.data;
  },

  // Available staff delivery drivers for kitchen handover
  getDrivers: async (
    branchId?: string
  ): Promise<Array<{ id: string; firstName: string; lastName: string; phone?: string; role: { name: string } }>> => {
    const qs = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
    const response = await apiClient.get(`/orders/drivers${qs}`);
    return response.data || [];
  },

  // Assigned deliveries for Driver mobile queue
  getMyDeliveries: async (branchId?: string): Promise<Order[]> => {
    const qs = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
    const response = await apiClient.get(`/orders/my-deliveries${qs}`);
    return response.data || [];
  },

  // Driver marks delivery completed
  completeDriverDelivery: async (orderId: string): Promise<Order> => {
    const response = await apiClient.patch(`/orders/${orderId}/delivery-complete`);
    return response.data;
  },

  // Public customer confirms they actually received delivery / pickup order
  confirmPublicDelivery: async (trackingCode: string): Promise<any> => {
    const response = await apiClient.post(
      `/orders/public/track/${encodeURIComponent(trackingCode)}/confirm-delivery`
    );
    return response.data;
  },

  // Public customer reports delivery not received or late issue
  reportPublicDeliveryIssue: async (
    trackingCode: string,
    reason: string
  ): Promise<any> => {
    const response = await apiClient.post(
      `/orders/public/track/${encodeURIComponent(trackingCode)}/report-issue`,
      { reason }
    );
    return response.data;
  },

  // Staff / Manager resolves an open delivery issue
  resolveDeliveryIssue: async (orderId: string, resolutionNote?: string): Promise<Order> => {
    const response = await apiClient.post(`/orders/${orderId}/resolve-issue`, {
      resolutionNote,
    });
    return response.data;
  },

  // Re-notify waiter that order is ready
  notifyWaiter: async (id: string): Promise<{ message: string }> => {
    const response = await apiClient.post(`/orders/${id}/notify-waiter`);
    return response.data;
  },

  // Cancel order
  cancelOrder: async (id: string, reason?: string): Promise<Order> => {
    const response = await apiClient.post(`/orders/${id}/cancel`, { reason });
    return response.data;
  },

  // Add items to existing active order (new round)
  addItems: async (
    orderId: string,
    items: CreateOrderData['items'],
    callId?: string
  ): Promise<Order> => {
    const response = await apiClient.post(`/orders/${orderId}/items`, { items, callId });
    return response.data;
  },

  // Public restaurant config (tax, vat, serviceCharge, branch hours)
  getPublicConfig: async (): Promise<PublicRestaurantConfig> => {
    const response = await apiClient.get('/restaurants/public/config');
    return response.data;
  },

  // Upload online pre-paid payment proof publicly
  uploadPublicProof: async (file: File): Promise<{ url: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post('/orders/public/upload-proof', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  // Create online pre-paid takeaway / delivery order from landing page
  createPublicPrepaid: async (data: CreatePublicPrepaidOrderData): Promise<Order> => {
    const response = await apiClient.post('/orders/public/prepaid', data);
    return response.data;
  },

  // Public tracking lookup by tracking token or order number
  trackPublicOrder: async (trackingCode: string): Promise<any> => {
    const response = await apiClient.get(`/orders/public/track/${encodeURIComponent(trackingCode)}`);
    return response.data;
  },

  // Cashier / Manager verify or reject online pre-payment proof
  verifyOnlinePayment: async (
    orderId: string,
    approved: boolean,
    reason?: string
  ): Promise<Order> => {
    const response = await apiClient.post(`/orders/${orderId}/verify-payment`, {
      approved,
      reason,
    });
    return response.data;
  },
};
