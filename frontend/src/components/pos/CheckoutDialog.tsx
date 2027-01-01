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
import { useCartStore } from '../../store/cartStore';
import { useAuthStore } from '../../store/authStore';
import { ordersApi, OrderType, type CreateOrderData } from '../../api/orders';
import { tablesApi } from '../../api/tables';
import { waiterCallsApi } from '../../api/waiter-calls';
import uploadApi from '../../api/upload';
import { round2 } from '../../utils/format';
import { Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { CheckoutSuccessView } from './checkout/CheckoutSuccessView';
import {
  CheckoutPaymentSection,
  type PosPaymentMethod,
} from './checkout/CheckoutPaymentSection';
import { CheckoutOrderSummary } from './checkout/CheckoutOrderSummary';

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
  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>('CASH');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [deliveryAddress, setDeliveryAddress] = useState<string>('');
  const [pickupTime, setPickupTime] = useState<string>('');
  const [deliveryFeeInput, setDeliveryFeeInput] = useState<string>('100');
  const [discountInput, setDiscountInput] = useState<string>('');
  const [orderNotes, setOrderNotes] = useState<string>('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [orderNumber, setOrderNumber] = useState<string>('');
  const [createdOrderType, setCreatedOrderType] = useState<OrderType>(OrderType.DINE_IN);
  const [dineInPaymentTiming, setDineInPaymentTiming] = useState<'POST_PAID' | 'PRE_PAID'>('POST_PAID');
  const [createdOrder, setCreatedOrder] = useState<any>(null);
  const [createdTotal, setCreatedTotal] = useState<number>(0);
  const [createdPaidStatus, setCreatedPaidStatus] = useState<'UNPAID' | 'PAID'>('UNPAID');
  const [cashReceivedInput, setCashReceivedInput] = useState<string>('');
  const [transactionRef, setTransactionRef] = useState<string>('');
  const [proofImage, setProofImage] = useState<File | null>(null);
  const [proofImagePreview, setProofImagePreview] = useState<string>('');
  const [isUploadingProof, setIsUploadingProof] = useState<boolean>(false);
  const [settledCashSummary, setSettledCashSummary] = useState<{ received: number; change: number } | null>(null);

  const { data: publicConfig } = useQuery({
    queryKey: ['public-restaurant-config'],
    queryFn: () => ordersApi.getPublicConfig(),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (open && publicConfig?.defaultDineInPayment) {
      setDineInPaymentTiming(publicConfig.defaultDineInPayment);
    }
  }, [open, publicConfig?.defaultDineInPayment]);

  // Fetch all tables (not just available ones, because customer might already be at the table)
  const { data: tablesResponse } = useQuery({
    queryKey: ['tables'],
    queryFn: () => tablesApi.getTables(),
    enabled: open && !!user && orderType === OrderType.DINE_IN,
  });

  const tables = tablesResponse?.data || [];

  const userRole = user?.role?.name || '';
  const isWaiter = userRole === 'Waiter';

  // For waiters: show only unassigned tables and tables assigned to this waiter. Hide other waiters' tables.
  const visibleTables = useMemo(() => {
    if (!isWaiter) return tables;
    return tables.filter((t: any) => t.assignedWaiterId === user?.id);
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
      setCreatedOrder(data);
      setCreatedTotal((prev) => Number(data?.total ?? prev ?? 0));
      setCreatedPaidStatus(data.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID');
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

  const parsedDiscount = Math.max(0, parseFloat(discountInput) || 0);
  const parsedDeliveryFee =
    orderType === OrderType.DELIVERY ? Math.max(0, parseFloat(deliveryFeeInput) || 0) : 0;

  const isImmediatePayment = orderType !== OrderType.DINE_IN || dineInPaymentTiming === 'PRE_PAID';
  const isDigitalTransfer = ['TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER'].includes(paymentMethod);

  const handlePlaceOrder = async () => {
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

    const orderTotalSnapshot = Math.max(0, getTotal(orderType, parsedDiscount) + parsedDeliveryFee);

    let parsedCashReceived: number | undefined;
    if (isImmediatePayment && paymentMethod === 'CASH') {
      const cashVal = parseFloat(cashReceivedInput);
      if (!cashReceivedInput.trim() || Number.isNaN(cashVal) || cashVal < orderTotalSnapshot - 0.01) {
        toast.error('Please enter the cash amount received (at least equal to Total Payable)');
        return;
      }
      parsedCashReceived = round2(cashVal);
      setSettledCashSummary({
        received: parsedCashReceived,
        change: Math.max(0, round2(parsedCashReceived - orderTotalSnapshot)),
      });
    } else {
      setSettledCashSummary(null);
    }

    if (isImmediatePayment && isDigitalTransfer && !proofImage) {
      toast.error('Please upload the payment screenshot proof for digital/bank transfers');
      return;
    }

    let uploadedProofUrl: string | undefined;
    if (isImmediatePayment && paymentMethod !== 'CASH' && proofImage) {
      setIsUploadingProof(true);
      try {
        const uploadRes = await uploadApi.uploadPaymentProof(proofImage);
        uploadedProofUrl = uploadRes.url;
      } catch (err: any) {
        toast.error(err?.response?.data?.message || 'Failed to upload payment screenshot');
        setIsUploadingProof(false);
        return;
      } finally {
        setIsUploadingProof(false);
      }
    }

    setCreatedTotal(orderTotalSnapshot);

    const orderData: CreateOrderData = {
      type: orderType,
      tableId: orderType === OrderType.DINE_IN ? selectedTable : undefined,
      customerName: orderType !== OrderType.DINE_IN && customerName.trim() ? customerName.trim() : undefined,
      customerPhone: orderType !== OrderType.DINE_IN && customerPhone.trim() ? customerPhone.trim() : undefined,
      deliveryAddress: orderType === OrderType.DELIVERY && deliveryAddress.trim() ? deliveryAddress.trim() : undefined,
      pickupTime: orderType === OrderType.TAKEAWAY && pickupTime.trim() ? pickupTime.trim() : undefined,
      deliveryFee: parsedDeliveryFee > 0 ? parsedDeliveryFee : undefined,
      discount: parsedDiscount > 0 ? parsedDiscount : undefined,
      notes: orderNotes.trim() || undefined,
      items: items.map((item) => ({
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
      })),
      // Dine-in can be Post-Paid (traditional open tab) OR Pre-Paid at Counter
      paymentMethod: isImmediatePayment ? paymentMethod : undefined,
      paymentStatus: isImmediatePayment ? 'PAID' : 'UNPAID',
      amountReceived: parsedCashReceived,
      transactionRef:
        isImmediatePayment && paymentMethod !== 'CASH' && transactionRef.trim()
          ? transactionRef.trim()
          : undefined,
      proofImageUrl: uploadedProofUrl,
      clientOrigin:
        typeof window !== 'undefined' && window.innerWidth < 1024 ? 'MOBILE' : 'DESKTOP',
      callId: prefillData?.callId,
    };

    createOrderMutation.mutate(orderData);
  };

  const handleClose = () => {
    if (isUploadingProof || createOrderMutation.isPending) return;
    if (isSuccess) {
      setIsSuccess(false);
      setOrderNumber('');
      setCreatedOrder(null);
      setCreatedTotal(0);
      setCreatedPaidStatus('UNPAID');
      setSelectedTable('');
      setOrderType(OrderType.DINE_IN);
      setDineInPaymentTiming(publicConfig?.defaultDineInPayment || 'POST_PAID');
      setPaymentMethod('CASH');
      setCashReceivedInput('');
      setTransactionRef('');
      setProofImage(null);
      setProofImagePreview('');
      setSettledCashSummary(null);
      setCustomerName('');
      setCustomerPhone('');
      setDeliveryAddress('');
      setPickupTime('');
      setDeliveryFeeInput('100');
      setDiscountInput('');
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
    return (
      <CheckoutSuccessView
        open={open}
        orderNumber={orderNumber}
        createdOrderType={createdOrderType}
        createdOrder={createdOrder}
        createdTotal={createdTotal}
        createdPaidStatus={createdPaidStatus}
        paymentMethod={paymentMethod}
        settledCashSummary={settledCashSummary}
        transactionRef={transactionRef}
        restaurantName={user?.restaurant?.name || 'Yoni Restaurant'}
        onClose={handleClose}
      />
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
                      ? 'border-amber-600 dark:border-[#eab308] bg-amber-50 dark:bg-[#1e273b] text-amber-700 dark:text-[#eab308]'
                      : 'border-gray-200 dark:border-[#283044] bg-white dark:bg-[#141b2b] text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-[#283044]'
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
                <SelectTrigger className="dark:bg-[#141b2b] dark:border-[#283044] dark:text-gray-100">
                  <SelectValue placeholder="Select a table" />
                </SelectTrigger>
                <SelectContent className="dark:bg-[#0d111a] dark:border-[#283044]">
                  {visibleTables.map((table: any) => {
                    const isMine = table.assignedWaiterId === user?.id;
                    return (
                      <SelectItem key={table.id} value={table.id} className="dark:text-gray-200 dark:focus:bg-[#1e273b] dark:focus:text-[#eab308]">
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
            <div className="space-y-3 p-3 rounded-lg bg-gray-50 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044]">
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
                    className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white"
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
                    className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white"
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
                      className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white"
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
                      className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white"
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
                    className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white"
                  />
                </div>
              )}
            </div>
          )}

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
                className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white"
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
                className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white"
              />
            </div>
          </div>

          {/* Dine-In Counter Payment Timing */}
          {orderType === OrderType.DINE_IN && (
            <div>
              <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 block">
                Dine-In Payment Timing
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDineInPaymentTiming('POST_PAID')}
                  className={`px-3 py-2 rounded-lg border-2 text-xs font-semibold transition-colors cursor-pointer ${
                    dineInPaymentTiming === 'POST_PAID'
                      ? 'border-amber-600 dark:border-[#eab308] bg-amber-50 dark:bg-[#1e273b] text-amber-800 dark:text-[#eab308]'
                      : 'border-gray-200 dark:border-[#283044] bg-white dark:bg-[#141b2b] text-gray-700 dark:text-gray-300'
                  }`}
                >
                  Pay Later (After Dining)
                </button>
                <button
                  type="button"
                  onClick={() => setDineInPaymentTiming('PRE_PAID')}
                  className={`px-3 py-2 rounded-lg border-2 text-xs font-semibold transition-colors cursor-pointer ${
                    dineInPaymentTiming === 'PRE_PAID'
                      ? 'border-amber-600 dark:border-[#eab308] bg-amber-50 dark:bg-[#1e273b] text-amber-800 dark:text-[#eab308]'
                      : 'border-gray-200 dark:border-[#283044] bg-white dark:bg-[#141b2b] text-gray-700 dark:text-gray-300'
                  }`}
                >
                  Pay Now (Counter Pre-Paid)
                </button>
              </div>
            </div>
          )}

          {/* Payment Method & Settlement Details - Takeaway/Delivery or Pre-Paid Dine-In */}
          {isImmediatePayment && (
            <CheckoutPaymentSection
              total={total}
              paymentMethod={paymentMethod}
              setPaymentMethod={setPaymentMethod}
              isDigitalTransfer={isDigitalTransfer}
              cashReceivedInput={cashReceivedInput}
              setCashReceivedInput={setCashReceivedInput}
              transactionRef={transactionRef}
              setTransactionRef={setTransactionRef}
              proofImagePreview={proofImagePreview}
              onProofSelected={(file, previewUrl) => {
                setProofImage(file);
                setProofImagePreview(previewUrl);
              }}
            />
          )}

          {/* Dine-in Notice */}
          {orderType === OrderType.DINE_IN && (
            <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-lg p-3">
              <p className="text-sm text-blue-800 dark:text-blue-300">
                {dineInPaymentTiming === 'PRE_PAID' ? (
                  <>
                    <strong>Pre-Paid Counter Order:</strong> Payment ({paymentMethod}) is settled now and the order goes straight to the kitchen.
                  </>
                ) : (
                  <>
                    <strong>Pay Later Tab:</strong> Order will be sent to kitchen. Payment will be collected after service.
                  </>
                )}
              </p>
            </div>
          )}

          {/* Order Summary with Meals List */}
          <CheckoutOrderSummary
            items={items}
            rates={rates}
            subtotal={subtotal}
            taxAndVat={taxAndVat}
            serviceCharge={serviceCharge}
            parsedDeliveryFee={parsedDeliveryFee}
            parsedDiscount={parsedDiscount}
            total={total}
          />

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            <Button variant="outline" className="flex-1 dark:border-[#283044] dark:text-gray-200 dark:hover:bg-[#1e273b] cursor-pointer" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              className="flex-1 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold shadow-md cursor-pointer"
              onClick={handlePlaceOrder}
              disabled={createOrderMutation.isPending || isUploadingProof}
            >
              {isUploadingProof ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Uploading Proof...
                </span>
              ) : createOrderMutation.isPending ? (
                'Processing...'
              ) : orderType === OrderType.DINE_IN && dineInPaymentTiming === 'POST_PAID' ? (
                'Send to Kitchen'
              ) : (
                'Place Order & Pay'
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
