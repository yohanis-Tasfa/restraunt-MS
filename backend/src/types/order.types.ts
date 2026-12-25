export interface CreateOrderData {
  type: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY' | 'ONLINE';
  branchId: string;
  tableId?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  pickupTime?: string;
  deliveryFee?: number;
  items: OrderItemInput[];
  notes?: string;
  specialInstructions?: string;
  discount?: number;
  promoCode?: string;
  loyaltyPointsToRedeem?: number;
  paymentMethod?: 'CASH' | 'CARD' | 'MOBILE' | 'TELEBIRR' | 'CBE_BIRR' | 'BANK_TRANSFER';
  paymentStatus?: 'UNPAID' | 'PAID';
  callId?: string;
  reservationId?: string;
}

export interface CreateOnlinePrepaidOrderData {
  type: 'TAKEAWAY' | 'DELIVERY';
  branchId?: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress?: string;
  deliveryLatitude?: number;
  deliveryLongitude?: number;
  deliveryMapUrl?: string;
  pickupTime?: string;
  notes?: string;
  items: OrderItemInput[];
  paymentMethod: 'TELEBIRR' | 'CBE_BIRR' | 'BANK_TRANSFER' | 'CARD';
  proofImageUrl?: string;
  transactionRef?: string;
  promoCode?: string;
  loyaltyPointsToRedeem?: number;
  paymentMode?: 'MANUAL_PROOF' | 'GATEWAY';
  provider?: 'CHAPA' | 'TELEBIRR_API' | 'CBE_BIRR_API';
  callbackUrl?: string;
  returnUrl?: string;
}

export interface OrderItemInput {
  menuItemId: string;
  quantity: number;
  price?: number;
  variantId?: string;
  variantName?: string;
  addonIds?: string[];
  addons?: Array<{ id?: string; name: string; price?: number }>;
  notes?: string;
  course?: 'APPETIZER' | 'MAIN' | 'DESSERT' | 'BEVERAGE';
  isCourseFired?: boolean;
}

export interface UpdateOrderData {
  type?: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY' | 'ONLINE';
  tableId?: string;
  customerId?: string;
  notes?: string;
  specialInstructions?: string;
  discount?: number;
}

export interface OrderCalculation {
  subtotal: number;
  tax: number;
  vat: number;
  serviceCharge: number;
  deliveryFee: number;
  discount: number;
  total: number;
}

export interface OrderQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  branchId?: string;
  status?: string;
  paymentStatus?: string;
  type?: string;
  customerId?: string;
  waiterId?: string;
  deliveryDriverId?: string;
  kitchenStation?: string;
  startDate?: string;
  endDate?: string;
}
