import { useState, useEffect, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Badge } from '../ui/badge';
import { useCartStore } from '../../store/cartStore';
import { useAuthStore } from '../../store/authStore';
import { ordersApi, OrderType, type CreateOrderData } from '../../api/orders';
import { tablesApi } from '../../api/tables';
import { waiterCallsApi } from '../../api/waiter-calls';
import { customersApi, type Customer } from '../../api/customers';
import { promosApi } from '../../api/promos';
import { CreditCard, Banknote, Smartphone, Printer, CheckCircle, Utensils, Award, Tag } from 'lucide-react';
import toast from 'react-hot-toast';

interface CheckoutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prefillData?: {
    tableNumber?: string;
    orderType?: OrderType;
    callId?: string; // Add callId to track which call this order is for
  };
  onSuccess?: () => void; // Callback when order is successfully created
}

type PaymentMethod = 'CASH' | 'CARD' | 'MOBILE';

export default function CheckoutDialog({ open, onOpenChange, prefillData, onSuccess }: CheckoutDialogProps) {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const { items, rates, getSubtotal, getTaxAndVat, getServiceCharge, getTotal, clearCart } =
    useCartStore();
  
  // Log prefillData when dialog opens
  useEffect(() => {
    if (open && prefillData) {
      console.log('🎯 CheckoutDialog opened with prefillData:', prefillData);
    }
  }, [open, prefillData]);
  
  const [orderType, setOrderType] = useState<OrderType>(prefillData?.orderType || OrderType.DINE_IN);
  const [selectedTable, setSelectedTable] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [deliveryAddress, setDeliveryAddress] = useState<string>('');
  const [pickupTime, setPickupTime] = useState<string>('');
  const [deliveryFeeInput, setDeliveryFeeInput] = useState<string>('100');
  const [discountInput, setDiscountInput] = useState<string>('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [loyaltyPointsInput, setLoyaltyPointsInput] = useState<string>('');
  const [loyaltyDiscountPreview, setLoyaltyDiscountPreview] = useState<number>(0);
  const [promoCodeInput, setPromoCodeInput] = useState<string>('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountAmount: number } | null>(null);
  const [isValidatingPromo, setIsValidatingPromo] = useState<boolean>(false);
  const [courseMode, setCourseMode] = useState<'FIRE_ALL' | 'HOLD_MAINS_DESSERTS'>('FIRE_ALL');
  const [orderNotes, setOrderNotes] = useState<string>('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [orderNumber, setOrderNumber] = useState<string>('');
  const [createdOrderType, setCreatedOrderType] = useState<OrderType>(OrderType.DINE_IN);

  // Fetch all tables (not just available ones, because customer might already be at the table)
  const { data: tablesResponse } = useQuery({
    queryKey: ['tables', user?.branch?.id],
    queryFn: () => tablesApi.getTables(user?.branch?.id),
    enabled: open && !!user?.branch?.id && orderType === OrderType.DINE_IN,
  });

  const tables = tablesResponse?.data || [];

  const { data: customersResp } = useQuery({
    queryKey: ['checkout-customers', user?.restaurant?.id],
    queryFn: () =>
      customersApi.getCustomers({ restaurantId: user?.restaurant?.id, limit: 150 }),
    enabled: open && !!user?.restaurant?.id,
  });

  const customersList: Customer[] = customersResp?.data || [];
  const selectedCustomer = customersList.find((c) => c.id === selectedCustomerId);

  const userRole = user?.role?.name || '';
  const isWaiter = userRole === 'Waiter';

  // For waiters: show only unassigned tables and tables assigned to this waiter. Hide other waiters' tables.
  const visibleTables = useMemo(() => {
    if (!isWaiter) return tables;
    return tables.filter(
      (t: any) => !t.assignedWaiterId || t.assignedWaiterId === user?.id
    );
  }, [tables, isWaiter, user?.id]);

  // Auto-select table when tables are loaded and we have prefill data
  useEffect(() => {
    if (prefillData?.tableNumber && visibleTables.length > 0 && !selectedTable) {
      console.log('🔍 Looking for table:', prefillData.tableNumber);
      console.log('📋 Available tables:', visibleTables.map((t: any) => ({ id: t.id, number: t.number, status: t.status })));
      const targetNum = String(prefillData.tableNumber).trim().toLowerCase().replace(/^t/i, '');
      const matchingTable = visibleTables.find((t: any) => {
        const tableNum = String(t.number || '').trim().toLowerCase().replace(/^t/i, '');
        return tableNum === targetNum || String(t.number) === String(prefillData.tableNumber);
      });
      console.log('✅ Found matching table:', matchingTable);
      if (matchingTable) {
        setSelectedTable(matchingTable.id);
        console.log('🎯 Auto-selected table:', matchingTable.number);
      } else {
        console.log('❌ No matching table found for:', prefillData.tableNumber);
      }
    }
  }, [prefillData?.tableNumber, visibleTables, selectedTable]);

  // Create order mutation
  const createOrderMutation = useMutation({
    mutationFn: ordersApi.createOrder,
    onSuccess: async (data) => {
      console.log('📦 Order created successfully:', data);
      console.log('🔍 Checking for callId in prefillData:', prefillData);
      
      setOrderNumber(data.orderNumber);
      setCreatedOrderType(orderType);
      setIsSuccess(true);
      clearCart();
      
      // If this order was created from a waiter call, ensure call cache updates
      if (prefillData?.callId) {
        try {
          await waiterCallsApi.completeCall(prefillData.callId, 'Order processed at POS');
        } catch {
          // Backend order creation may already mark call completed
        }
        queryClient.invalidateQueries({ queryKey: ['waiter-calls-active'] });
        queryClient.invalidateQueries({ queryKey: ['waiter-calls'] });
      }
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      
      // Call onSuccess callback to clear prefill data
      if (onSuccess) {
        onSuccess();
      }
      
      toast.success(
        orderType === OrderType.DINE_IN 
          ? 'Order sent to kitchen!' 
          : 'Order placed successfully!'
      );
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create order');
    },
  });

  const parsedManualDiscount = Math.max(0, parseFloat(discountInput) || 0);
  const parsedPromoDiscount = appliedPromo?.discountAmount ?? 0;
  const parsedLoyaltyPoints = Math.max(0, parseInt(loyaltyPointsInput, 10) || 0);
  const parsedDiscount = parsedManualDiscount + parsedPromoDiscount + loyaltyDiscountPreview;
  const parsedDeliveryFee =
    orderType === OrderType.DELIVERY ? Math.max(0, parseFloat(deliveryFeeInput) || 0) : 0;

  useEffect(() => {
    if (!selectedCustomerId || parsedLoyaltyPoints <= 0) {
      setLoyaltyDiscountPreview(0);
      return;
    }
    const maxCap = Math.max(0, getTotal(orderType, parsedManualDiscount + parsedPromoDiscount) + parsedDeliveryFee);
    customersApi
      .previewLoyaltyRedemption(selectedCustomerId, parsedLoyaltyPoints, maxCap)
      .then((res) => setLoyaltyDiscountPreview(res.discountAmount || 0))
      .catch(() => setLoyaltyDiscountPreview(0));
  }, [selectedCustomerId, parsedLoyaltyPoints, orderType, parsedManualDiscount, parsedPromoDiscount, parsedDeliveryFee]);

  const handleApplyPromo = async () => {
    const clean = promoCodeInput.trim().toUpperCase();
    if (!clean) {
      setAppliedPromo(null);
      return;
    }
    setIsValidatingPromo(true);
    try {
      const res = await promosApi.validatePromo(clean, getSubtotal(), user?.restaurant?.id);
      setAppliedPromo({ code: res.promo.code || clean, discountAmount: res.discountAmount });
      toast.success(`Promo "${clean}" applied (-${res.discountAmount.toFixed(2)} ብር)`);
    } catch (err: any) {
      setAppliedPromo(null);
      toast.error(err?.response?.data?.message || 'Invalid promo code');
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const handlePlaceOrder = () => {
    if (orderType === OrderType.DINE_IN && !selectedTable) {
      toast.error('Please select a table');
      return;
    }

    if (orderType === OrderType.DELIVERY) {
      if (!customerName.trim() || !customerPhone.trim() || !deliveryAddress.trim()) {
        toast.error('Please fill customer name, phone, and delivery address');
        return;
      }
    }

    const orderData: CreateOrderData = {
      type: orderType,
      branchId: user?.branch?.id || '',
      tableId: orderType === OrderType.DINE_IN ? selectedTable : undefined,
      customerId: selectedCustomerId || undefined,
      customerName:
        orderType !== OrderType.DINE_IN && customerName.trim()
          ? customerName.trim()
          : selectedCustomer
          ? `${selectedCustomer.firstName} ${selectedCustomer.lastName}`.trim()
          : undefined,
      customerPhone:
        orderType !== OrderType.DINE_IN && customerPhone.trim()
          ? customerPhone.trim()
          : selectedCustomer?.phone || undefined,
      deliveryAddress: orderType === OrderType.DELIVERY && deliveryAddress.trim() ? deliveryAddress.trim() : undefined,
      pickupTime: orderType === OrderType.TAKEAWAY && pickupTime.trim() ? pickupTime.trim() : undefined,
      deliveryFee: parsedDeliveryFee > 0 ? parsedDeliveryFee : undefined,
      discount: parsedManualDiscount > 0 ? parsedManualDiscount : undefined,
      promoCode: appliedPromo?.code,
      loyaltyPointsToRedeem: parsedLoyaltyPoints > 0 ? parsedLoyaltyPoints : undefined,
      notes: orderNotes.trim() || undefined,
      items: items.map((item) => {
        const defaultCourse = (item.menuItem as any)?.defaultCourse || 'MAIN';
        const isHeldCourse =
          orderType === OrderType.DINE_IN &&
          courseMode === 'HOLD_MAINS_DESSERTS' &&
          ['MAIN', 'DESSERT'].includes(defaultCourse);
        return {
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          price: item.unitPrice,
          variantId: item.variantId,
          variantName: item.variant?.name,
          addonIds: item.addons?.map((a) => a.addonId).filter(Boolean),
          addons: item.addons?.map((a) => ({
            id: a.addonId,
            name: a.addon.name,
            price: a.price,
          })),
          notes: item.specialInstructions,
          course: defaultCourse,
          isCourseFired: !isHeldCourse,
        };
      }),
      // For dine-in, create order WITHOUT payment (traditional restaurant)
      // For takeaway/delivery, payment is settled immediately
      paymentMethod: orderType === OrderType.DINE_IN ? undefined : paymentMethod,
      paymentStatus: orderType === OrderType.DINE_IN ? 'UNPAID' : 'PAID',
      callId: prefillData?.callId,
    };

    createOrderMutation.mutate(orderData);
  };

  const handleClose = () => {
    if (isSuccess) {
      setIsSuccess(false);
      setOrderNumber('');
      setSelectedTable('');
      setOrderType(OrderType.DINE_IN);
      setPaymentMethod('CASH');
      setCustomerName('');
      setCustomerPhone('');
      setDeliveryAddress('');
      setPickupTime('');
      setDeliveryFeeInput('100');
      setDiscountInput('');
      setSelectedCustomerId('');
      setLoyaltyPointsInput('');
      setLoyaltyDiscountPreview(0);
      setPromoCodeInput('');
      setAppliedPromo(null);
      setCourseMode('FIRE_ALL');
      setOrderNotes('');
    }
    onOpenChange(false);
  };

  const subtotal = getSubtotal();
  const taxAndVat = getTaxAndVat();
  const serviceCharge = getServiceCharge(orderType);
  const total = Math.max(0, getTotal(orderType, parsedDiscount) + parsedDeliveryFee);

  // Success View
  if (isSuccess) {
    const isDineIn = createdOrderType === OrderType.DINE_IN;
    
    return (
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-md bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225]">
          <div className="text-center py-6">
            <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-[#0c2219] flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-10 h-10 text-green-600 dark:text-[#00e676]" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              {isDineIn ? 'Order Sent to Kitchen!' : 'Order Placed!'}
            </h2>
            <p className="text-gray-600 dark:text-gray-400 mb-4">Order #{orderNumber}</p>
            
            {isDineIn ? (
              // Dine-in: Show unpaid status
              <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded-xl p-4 mb-6">
                <p className="text-sm text-blue-800 dark:text-blue-300 font-medium mb-2">Payment Status</p>
                <Badge className="bg-orange-100 dark:bg-amber-950/60 text-orange-700 dark:text-amber-300 border-orange-300 dark:border-amber-800">
                  UNPAID - Collect After Service
                </Badge>
                <p className="text-sm text-blue-700 dark:text-blue-300 mt-3">
                  Order Total: <strong className="text-gray-900 dark:text-white">{total.toFixed(2)} ብር</strong>
                </p>
                <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                  Payment will be collected when customer requests bill
                </p>
              </div>
            ) : (
              // Takeaway/Delivery: Show paid status
              <div className="bg-gray-50 dark:bg-[#071a12] border border-gray-200 dark:border-[#143225] rounded-xl p-4 mb-6">
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Total Amount</p>
                <p className="text-3xl font-extrabold text-green-600 dark:text-[#00e676]">{total.toFixed(2)} ብር</p>
                <Badge className="bg-green-100 dark:bg-[#123627] text-green-700 dark:text-[#00e676] border-green-300 dark:border-[#1a4a35] mt-2">
                  PAID - {paymentMethod}
                </Badge>
              </div>
            )}

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 dark:border-[#143225] dark:text-gray-300 dark:hover:bg-[#0c2219] cursor-pointer"
                onClick={handleClose}
              >
                <Printer className="w-4 h-4 mr-2" />
                Print {isDineIn ? 'Kitchen Ticket' : 'Receipt'}
              </Button>
              <Button
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                onClick={handleClose}
              >
                New Order
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Checkout View
  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg max-h-[92vh] overflow-y-auto" hideCloseButton>
        <DialogHeader>
          <DialogTitle>Checkout</DialogTitle>
          <DialogDescription>Complete order details and send to kitchen</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Order Type */}
          <div>
            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 block">Order Type</label>
            <div className="grid grid-cols-3 gap-2">
              {[OrderType.DINE_IN, OrderType.TAKEAWAY, OrderType.DELIVERY].map((type) => (
                <button
                  key={type}
                  onClick={() => setOrderType(type)}
                  className={`px-4 py-2 rounded-lg border-2 text-sm font-medium transition-colors cursor-pointer ${
                    orderType === type
                      ? 'border-green-600 dark:border-[#00e676] bg-green-50 dark:bg-[#123627] text-green-700 dark:text-[#00e676]'
                      : 'border-gray-200 dark:border-[#143225] bg-white dark:bg-[#0c2219] text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-[#1b3d2e]'
                  }`}
                >
                  {type.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Table Selection */}
          {orderType === OrderType.DINE_IN && (
            <div>
              <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 block">Table</label>
              <Select value={selectedTable} onValueChange={setSelectedTable}>
                <SelectTrigger className="dark:bg-[#071a12] dark:border-[#143225] dark:text-gray-100">
                  <SelectValue placeholder="Select a table" />
                </SelectTrigger>
                <SelectContent className="dark:bg-[#091a13] dark:border-[#143225]">
                  {visibleTables.map((table: any) => {
                    const isMine = table.assignedWaiterId === user?.id;
                    return (
                      <SelectItem key={table.id} value={table.id} className="dark:text-gray-200 dark:focus:bg-[#123627] dark:focus:text-[#00e676]">
                        Table {table.number} ({table.capacity} seats) {isMine ? '• [My Table]' : '• [Unassigned]'}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Takeaway / Delivery Details */}
          {orderType !== OrderType.DINE_IN && (
            <div className="space-y-3 p-3 rounded-lg bg-gray-50 dark:bg-[#071a12] border border-gray-200 dark:border-[#143225]">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                {orderType === OrderType.DELIVERY ? 'Delivery Details' : 'Pickup Details (Optional)'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Customer Name {orderType === OrderType.DELIVERY ? '*' : ''}
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#091a13] text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Phone {orderType === OrderType.DELIVERY ? '*' : ''}
                  </label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="09..."
                    className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#091a13] text-gray-900 dark:text-white"
                  />
                </div>
              </div>
              {orderType === OrderType.DELIVERY && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Delivery Address *
                    </label>
                    <input
                      type="text"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Sub-city, street, house/building..."
                      className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#091a13] text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Delivery Fee (ብር)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={deliveryFeeInput}
                      onChange={(e) => setDeliveryFeeInput(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#091a13] text-gray-900 dark:text-white"
                    />
                  </div>
                </div>
              )}
              {orderType === OrderType.TAKEAWAY && (
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Pickup Time (Optional)
                  </label>
                  <input
                    type="text"
                    value={pickupTime}
                    onChange={(e) => setPickupTime(e.target.value)}
                    placeholder="e.g., 20 mins or 6:30 PM"
                    className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#091a13] text-gray-900 dark:text-white"
                  />
                </div>
              )}
            </div>
          )}

          {/* Loyalty Customer & Promo Code + Course Firing */}
          <div className="p-3 rounded-lg bg-gray-50 dark:bg-[#071a12] border border-gray-200 dark:border-[#143225] space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00e676]" />
                  Loyalty Customer (Optional)
                </label>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => {
                    setSelectedCustomerId(e.target.value);
                    setLoyaltyPointsInput('');
                    setLoyaltyDiscountPreview(0);
                  }}
                  className="w-full px-2.5 py-1.5 text-xs rounded-md border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#091a13] text-gray-900 dark:text-white"
                >
                  <option value="">Walk-in / Guest</option>
                  {customersList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName} ({c.loyaltyPoints} pts)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1">
                  <Tag className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00e676]" />
                  Promo Code
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={promoCodeInput}
                    onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                    placeholder="WELCOME10"
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-md border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#091a13] text-gray-900 dark:text-white font-mono uppercase"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isValidatingPromo}
                    onClick={handleApplyPromo}
                    className="h-7 px-2.5 text-xs font-bold cursor-pointer"
                  >
                    {isValidatingPromo ? '...' : 'Apply'}
                  </Button>
                </div>
              </div>
            </div>

            {selectedCustomer && selectedCustomer.loyaltyPoints > 0 && (
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-gray-200 dark:border-[#143225] text-xs">
                <span className="text-emerald-700 dark:text-[#00e676] font-semibold">
                  Available: {selectedCustomer.loyaltyPoints} pts
                </span>
                <div className="flex items-center gap-1.5">
                  <span>Redeem pts:</span>
                  <input
                    type="number"
                    min={0}
                    max={selectedCustomer.loyaltyPoints}
                    value={loyaltyPointsInput}
                    onChange={(e) => setLoyaltyPointsInput(e.target.value)}
                    placeholder="0"
                    className="w-20 px-2 py-1 text-xs rounded border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#091a13] text-gray-900 dark:text-white"
                  />
                  {loyaltyDiscountPreview > 0 && (
                    <span className="font-bold text-emerald-700 dark:text-[#00e676]">
                      (-{loyaltyDiscountPreview.toFixed(2)} ብር)
                    </span>
                  )}
                </div>
              </div>
            )}

            {orderType === OrderType.DINE_IN && (
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-gray-200 dark:border-[#143225] text-xs">
                <span className="font-semibold text-gray-700 dark:text-gray-300">Course Timing:</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCourseMode('FIRE_ALL')}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                      courseMode === 'FIRE_ALL'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] text-gray-600 dark:text-gray-300'
                    }`}
                  >
                    Fire All Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setCourseMode('HOLD_MAINS_DESSERTS')}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                      courseMode === 'HOLD_MAINS_DESSERTS'
                        ? 'bg-amber-600 text-white'
                        : 'bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] text-gray-600 dark:text-gray-300'
                    }`}
                  >
                    Hold Mains / Desserts
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Optional Discount & Order Note */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Discount (ብር)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#071a12] text-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Kitchen / Order Note
              </label>
              <input
                type="text"
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Optional note..."
                className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#071a12] text-gray-900 dark:text-white"
              />
            </div>
          </div>

          {/* Payment Method - Only for TAKEAWAY and DELIVERY */}
          {orderType !== OrderType.DINE_IN && (
            <div>
              <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 block">Payment Method</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => setPaymentMethod('CASH')}
                  className={`flex flex-col items-center gap-2 px-4 py-3 rounded-lg border-2 transition-colors cursor-pointer ${
                    paymentMethod === 'CASH'
                      ? 'border-green-600 dark:border-[#00e676] bg-green-50 dark:bg-[#123627]'
                      : 'border-gray-200 dark:border-[#143225] bg-white dark:bg-[#0c2219] hover:border-gray-300'
                  }`}
                >
                  <Banknote className={`w-6 h-6 ${paymentMethod === 'CASH' ? 'text-green-600 dark:text-[#00e676]' : 'text-gray-700 dark:text-gray-400'}`} />
                  <span className={`text-xs font-medium ${paymentMethod === 'CASH' ? 'text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-300'}`}>Cash</span>
                </button>
                <button
                  onClick={() => setPaymentMethod('CARD')}
                  className={`flex flex-col items-center gap-2 px-4 py-3 rounded-lg border-2 transition-colors cursor-pointer ${
                    paymentMethod === 'CARD'
                      ? 'border-green-600 dark:border-[#00e676] bg-green-50 dark:bg-[#123627]'
                      : 'border-gray-200 dark:border-[#143225] bg-white dark:bg-[#0c2219] hover:border-gray-300'
                  }`}
                >
                  <CreditCard className={`w-6 h-6 ${paymentMethod === 'CARD' ? 'text-green-600 dark:text-[#00e676]' : 'text-gray-700 dark:text-gray-400'}`} />
                  <span className={`text-xs font-medium ${paymentMethod === 'CARD' ? 'text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-300'}`}>Card</span>
                </button>
                <button
                  onClick={() => setPaymentMethod('MOBILE')}
                  className={`flex flex-col items-center gap-2 px-4 py-3 rounded-lg border-2 transition-colors cursor-pointer ${
                    paymentMethod === 'MOBILE'
                      ? 'border-green-600 dark:border-[#00e676] bg-green-50 dark:bg-[#123627]'
                      : 'border-gray-200 dark:border-[#143225] bg-white dark:bg-[#0c2219] hover:border-gray-300'
                  }`}
                >
                  <Smartphone className={`w-6 h-6 ${paymentMethod === 'MOBILE' ? 'text-green-600 dark:text-[#00e676]' : 'text-gray-700 dark:text-gray-400'}`} />
                  <span className={`text-xs font-medium ${paymentMethod === 'MOBILE' ? 'text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-300'}`}>Mobile</span>
                </button>
              </div>
            </div>
          )}

          {/* Dine-in Notice */}
          {orderType === OrderType.DINE_IN && (
            <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-lg p-3">
              <p className="text-sm text-blue-800 dark:text-blue-300">
                <strong>Note:</strong> Order will be sent to kitchen. Payment will be collected after service.
              </p>
            </div>
          )}

          {/* Order Summary with Meals List */}
          <div className="bg-gray-50 dark:bg-[#071a12] rounded-xl p-4 border border-gray-200/80 dark:border-[#143225] space-y-3">
            <div className="flex items-center justify-between border-b border-gray-200/80 dark:border-[#143225] pb-2">
              <h3 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-1.5">
                <Utensils className="w-4 h-4 text-emerald-600 dark:text-[#00e676]" />
                Ordered Meals ({items.reduce((sum, item) => sum + item.quantity, 0)})
              </h3>
              <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">{items.length} item{items.length !== 1 ? 's' : ''}</span>
            </div>

            {/* List of meals being ordered */}
            <div className="max-h-44 overflow-y-auto space-y-2 pr-1 divide-y divide-gray-100 dark:divide-[#143225]">
              {items.map((item) => (
                <div key={item.id} className="pt-2 first:pt-0 flex items-start justify-between text-xs">
                  <div className="flex-1 pr-2">
                    <div className="font-semibold text-gray-900 dark:text-white flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-md bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-[#00e676] text-[11px] font-bold flex items-center justify-center shrink-0">
                        {item.quantity}x
                      </span>
                      <span>{item.menuItem?.name || 'Dish'}</span>
                      {item.variant?.name && (
                        <span className="text-[10px] text-gray-500 dark:text-gray-400 font-normal">({item.variant.name})</span>
                      )}
                    </div>
                    {item.specialInstructions && (
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 italic pl-6.5 mt-0.5">
                        Note: {item.specialInstructions}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-bold text-gray-900 dark:text-[#00e676]">
                      {item.subtotal.toFixed(2)} ብር
                    </span>
                    <p className="text-[10px] text-gray-400 dark:text-gray-500">
                      {(item.subtotal / item.quantity).toFixed(2)} each
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Pricing breakdown */}
            <div className="border-t border-gray-200/80 dark:border-[#143225] pt-2.5 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400">Subtotal</span>
                <span className="font-medium text-gray-900 dark:text-white">{subtotal.toFixed(2)} ብር</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400">
                  Tax & VAT ({rates.taxRate + rates.vatRate}%)
                </span>
                <span className="font-medium text-gray-900 dark:text-white">{taxAndVat.toFixed(2)} ብር</span>
              </div>
              {serviceCharge > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">
                    Service Charge ({rates.serviceCharge}% Dine-In)
                  </span>
                  <span className="font-medium text-gray-900 dark:text-white">{serviceCharge.toFixed(2)} ብር</span>
                </div>
              )}
              {parsedDeliveryFee > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">Delivery Fee</span>
                  <span className="font-medium text-gray-900 dark:text-white">{parsedDeliveryFee.toFixed(2)} ብር</span>
                </div>
              )}
              {parsedDiscount > 0 && (
                <div className="flex justify-between text-rose-600 dark:text-rose-400">
                  <span>Discount</span>
                  <span className="font-medium">-{parsedDiscount.toFixed(2)} ብር</span>
                </div>
              )}
              <div className="flex justify-between text-base font-extrabold border-t border-gray-200/90 dark:border-[#143225] pt-2 text-gray-900 dark:text-white">
                <span>Total Payable</span>
                <span className="text-emerald-700 dark:text-[#00e676]">{total.toFixed(2)} ብር</span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            <Button variant="outline" className="flex-1 dark:border-[#143225] dark:text-gray-200 dark:hover:bg-[#12281d] cursor-pointer" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              className="flex-1 bg-[#00e676] hover:bg-[#00c853] text-[#032314] font-bold shadow-md cursor-pointer"
              onClick={handlePlaceOrder}
              disabled={createOrderMutation.isPending}
            >
              {createOrderMutation.isPending 
                ? 'Processing...' 
                : orderType === OrderType.DINE_IN 
                  ? 'Send to Kitchen' 
                  : 'Place Order & Pay'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
