import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { Button } from '../ui/button';
import {
  UtensilsCrossed,
  ShoppingBag,
  Truck,
  KeyRound,
  Upload,
  CheckCircle2,
  Loader2,
  ArrowLeft,
  X,
  QrCode,
  Phone,
  User,
  MapPin,
  Clock,
  ExternalLink,
} from 'lucide-react';
import toast from 'react-hot-toast';
import type { CartItem } from './FloatingCart';
import {
  customerSessionApi,
  waiterCallApi,
  ACTIVE_TABLE_STORAGE_KEY,
} from '../../api/customer-session';
import { ordersApi, type PublicRestaurantConfig } from '../../api/orders';
import { useCustomerCartStore } from '../../store/customerCartStore';
import DeliveryLocationPicker, { type Coordinates } from './DeliveryLocationPicker';

interface LandingOrderModalProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  onOrderComplete: () => void;
}

type OrderMode = 'CHOOSE' | 'DINE_IN_PIN' | 'PREPAID_ONLINE' | 'SUCCESS';

export default function LandingOrderModal({
  open,
  onClose,
  cart,
  onOrderComplete,
}: LandingOrderModalProps) {
  const navigate = useNavigate();
  const setCustomerCart = useCustomerCartStore((s) => s.setCustomerCart);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<OrderMode>('CHOOSE');
  const [config, setConfig] = useState<PublicRestaurantConfig | null>(null);

  // Dine-In Table PIN state
  const [tableNumber, setTableNumber] = useState('');
  const [tablePin, setTablePin] = useState('');
  const [guestCount, setGuestCount] = useState(2);
  const [isJoiningTable, setIsJoiningTable] = useState(false);

  // Pre-Paid Online state
  const [fulfillment, setFulfillment] = useState<'TAKEAWAY' | 'DELIVERY'>('TAKEAWAY');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryCoords, setDeliveryCoords] = useState<Coordinates | null>(null);
  const [pickupTime, setPickupTime] = useState('ASAP (20-25 mins)');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'TELEBIRR' | 'CBE_BIRR' | 'BANK_TRANSFER'>('TELEBIRR');
  const [transactionRef, setTransactionRef] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string>('');
  const [isSubmittingOnline, setIsSubmittingOnline] = useState(false);

  // Created tracking result
  const [createdOrder, setCreatedOrder] = useState<any>(null);

  useEffect(() => {
    if (open) {
      ordersApi
        .getPublicConfig()
        .then(setConfig)
        .catch(() => {});
    } else {
      // Reset back to choose view when closed (unless just closed from success)
      setTimeout(() => {
        if (!open) {
          setMode('CHOOSE');
        }
      }, 200);
    }
  }, [open]);

  const subtotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
  const taxRate = config?.taxRate ?? 2;
  const vatRate = config?.vatRate ?? 15;
  const deliveryFee = fulfillment === 'DELIVERY' ? (config?.deliveryFee ?? 100) : 0;
  const taxAmount = subtotal * (taxRate / 100);
  const vatAmount = subtotal * (vatRate / 100);
  const onlineTotal = Math.max(0, subtotal + taxAmount + vatAmount + deliveryFee);

  const handleJoinTableByPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableNumber.trim() || !tablePin.trim()) {
      toast.error('Please enter both your Table Number and 4-digit Table PIN');
      return;
    }

    setIsJoiningTable(true);
    try {
      const session = await customerSessionApi.joinByPin({
        tableNumber: tableNumber.trim(),
        tablePin: tablePin.trim(),
        guestCount,
      });

      const qrTarget = session.table.qrCodeData || session.table.number;
      localStorage.setItem(
        ACTIVE_TABLE_STORAGE_KEY,
        JSON.stringify({
          qrCode: qrTarget,
          tableNumber: session.table.number,
          sessionId: session.id,
          savedAt: Date.now(),
        })
      );

      // Prepare cart payload and dispatch Waiter Call right away
      const cartData = {
        sessionId: session.id,
        tableId: session.table.id,
        tableNumber: session.table.number,
        items: cart.map((item) => ({
          menuItemId: item.menuItemId,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          subtotal: item.subtotal,
          image: item.image,
          variantId: item.variant?.id,
          variantName: item.variant?.name,
          variant: item.variant,
          addons: item.addons,
          notes: item.notes,
        })),
        total: subtotal,
        totalItems: cart.reduce((sum, i) => sum + i.quantity, 0),
        orderType: 'DINE_IN',
        guestCount,
      };

      setCustomerCart(session.id, {
        sessionId: session.id,
        tableId: session.table.id,
        tableNumber: session.table.number,
        items: cartData.items,
        total: subtotal,
        guestCount,
        timestamp: Date.now(),
      });

      await waiterCallApi.createCall({
        sessionId: session.id,
        requestType: 'ORDER_READY',
        selectedItems: cartData,
      });

      toast.success(
        `Verified Table ${session.table.number}! Waiter has been notified to confirm your order.`,
        { duration: 5000 }
      );
      onOrderComplete();
      onClose();
      navigate(`/menu/table/${qrTarget}`);
    } catch (error: any) {
      toast.error(
        error.response?.data?.message ||
          'Invalid Table Number or 4-digit PIN. Please check the table card or ask your waiter.'
      );
    } finally {
      setIsJoiningTable(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file (PNG or JPG)');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be under 5MB');
      return;
    }
    setProofFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setProofPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSubmitPrepaid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) {
      toast.error('Please enter your name and phone number');
      return;
    }
    if (fulfillment === 'DELIVERY' && !deliveryAddress.trim()) {
      toast.error('Please enter your delivery address');
      return;
    }
    if (!proofFile) {
      toast.error('Please upload your payment receipt screenshot');
      return;
    }

    setIsSubmittingOnline(true);
    try {
      const uploaded = await ordersApi.uploadPublicProof(proofFile);
      const proofImageUrl = uploaded.url;

      const order: any = await ordersApi.createPublicPrepaid({
        type: fulfillment,
        branchId: config?.mainBranch?.id,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        deliveryAddress: fulfillment === 'DELIVERY' ? deliveryAddress.trim() : undefined,
        deliveryLatitude: fulfillment === 'DELIVERY' ? deliveryCoords?.latitude : undefined,
        deliveryLongitude: fulfillment === 'DELIVERY' ? deliveryCoords?.longitude : undefined,
        pickupTime: fulfillment === 'TAKEAWAY' ? pickupTime : undefined,
        notes: notes.trim() || undefined,
        items: cart.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          variantId: item.variant?.id,
          variantName: item.variant?.name,
          addonIds: item.addons?.map((a) => a.id).filter(Boolean) as string[],
          addons: item.addons,
          notes: item.notes,
        })),
        paymentMethod,
        proofImageUrl,
        transactionRef: transactionRef.trim() || undefined,
      });

      setCreatedOrder(order);
      onOrderComplete();
      setMode('SUCCESS');
      toast.success('Order submitted! Cashier will verify payment shortly.');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to submit order');
    } finally {
      setIsSubmittingOnline(false);
    }
  };

  const resetAndClose = () => {
    setCreatedOrder(null);
    setDeliveryCoords(null);
    setMode('CHOOSE');
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={resetAndClose}>
      <DialogContent className="sm:max-w-lg max-h-[92vh] overflow-y-auto bg-white text-gray-900 border border-gray-200 dark:bg-[#0d111a] dark:text-white dark:border-[#283044]">
        {mode === 'CHOOSE' && (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-gray-900 dark:text-white text-center">
                Where Are You Ordering From?
              </DialogTitle>
              <DialogDescription className="text-xs text-gray-500 dark:text-white/70 text-center">
                Select whether you are dining at a restaurant table or placing a pre-paid pickup/delivery order.
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-3">
              <button
                type="button"
                onClick={() => setMode('DINE_IN_PIN')}
                className="p-4 rounded-2xl border-2 border-gray-200 hover:border-amber-500 bg-gray-50 dark:border-[#283044] dark:hover:border-[#eab308] dark:bg-[#141b2b] text-left transition-all cursor-pointer space-y-2 group"
              >
                <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 dark:bg-[#eab308]/15 dark:border-[#eab308]/40 flex items-center justify-center dark:text-[#eab308]">
                  <UtensilsCrossed className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-gray-900 group-hover:text-amber-700 dark:text-white dark:group-hover:text-[#eab308]">
                    Inside Restaurant (Dine-In)
                  </h3>
                  <p className="text-xs text-gray-600 dark:text-white/65 mt-1 leading-relaxed">
                    Sitting at a table? Enter your Table # &amp; 4-digit PIN (or scan the table QR). Pay after your meal.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMode('PREPAID_ONLINE')}
                className="p-4 rounded-2xl border-2 border-gray-200 hover:border-amber-500 bg-gray-50 dark:border-[#283044] dark:hover:border-[#eab308] dark:bg-[#141b2b] text-left transition-all cursor-pointer space-y-2 group"
              >
                <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 dark:bg-[#eab308]/15 dark:border-[#eab308]/40 flex items-center justify-center dark:text-[#eab308]">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-gray-900 group-hover:text-amber-700 dark:text-white dark:group-hover:text-[#eab308]">
                    Outside (Pre-Paid Pickup / Delivery)
                  </h3>
                  <p className="text-xs text-gray-600 dark:text-white/65 mt-1 leading-relaxed">
                    Pre-pay with Telebirr or CBE Birr. Kitchen starts cooking once our cashier confirms payment.
                  </p>
                </div>
              </button>
            </div>
          </>
        )}

        {mode === 'DINE_IN_PIN' && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMode('CHOOSE')}
                  className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600 hover:text-gray-900 dark:hover:bg-white/10 dark:text-white/70 dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <DialogTitle className="text-lg font-bold text-gray-900 dark:text-white">
                    Verify Your Table in Restaurant
                  </DialogTitle>
                  <DialogDescription className="text-xs text-gray-500 dark:text-white/65">
                    Find the Table Number and 4-digit PIN printed on your table card or ask your waiter.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form onSubmit={handleJoinTableByPin} className="space-y-4 pt-2">
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-gray-700 dark:bg-[#141b2b]/80 dark:border-[#283044] flex items-center gap-3 text-xs dark:text-white/80">
                <QrCode className="w-5 h-5 text-amber-700 dark:text-[#eab308] shrink-0" />
                <span>
                  Tip: You can also point your phone camera at the table QR sticker to skip entering the PIN manually.
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-white/80 mb-1">
                    Table Number
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. T4 or 4"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:focus:border-[#eab308] dark:text-white dark:placeholder:text-white/40 text-sm focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-white/80 mb-1">
                    4-Digit Table PIN
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-amber-700 dark:text-[#eab308] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      maxLength={4}
                      inputMode="numeric"
                      placeholder="1234"
                      value={tablePin}
                      onChange={(e) => setTablePin(e.target.value.replace(/\D/g, ''))}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:focus:border-[#eab308] dark:text-white dark:placeholder:text-white/40 text-sm font-mono tracking-widest focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-white/80 mb-1">
                  Number of Guests
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={guestCount}
                  onChange={(e) => setGuestCount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-3.5 py-2 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:text-white dark:focus:border-[#eab308] text-sm focus:outline-none"
                />
              </div>

              <Button
                type="submit"
                disabled={isJoiningTable}
                className="w-full py-3 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-extrabold rounded-xl cursor-pointer"
              >
                {isJoiningTable ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Verifying Table...
                  </>
                ) : (
                  `Verify & Send ${cart.reduce((s, i) => s + i.quantity, 0)} Items to Waiter`
                )}
              </Button>
            </form>
          </>
        )}

        {mode === 'PREPAID_ONLINE' && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMode('CHOOSE')}
                  className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600 hover:text-gray-900 dark:hover:bg-white/10 dark:text-white/70 dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <DialogTitle className="text-lg font-bold text-gray-900 dark:text-white">
                    Pre-Paid Takeaway / Delivery
                  </DialogTitle>
                  <DialogDescription className="text-xs text-gray-500 dark:text-white/65">
                    Transfer payment and attach screenshot or reference. Cashier verifies before cooking starts.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form onSubmit={handleSubmitPrepaid} className="space-y-3.5 pt-1 text-xs">
              {/* Fulfillment Switch */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFulfillment('TAKEAWAY')}
                  className={`p-2.5 rounded-xl border-2 flex items-center gap-2 cursor-pointer transition-all ${
                    fulfillment === 'TAKEAWAY'
                      ? 'border-amber-500 bg-amber-50 text-gray-900 dark:border-[#eab308] dark:bg-[#eab308]/15 dark:text-white'
                      : 'border-gray-200 bg-gray-50 text-gray-700 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white/75'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4 text-amber-700 dark:text-[#eab308]" />
                  <div className="text-left">
                    <p className="font-bold">Self Pickup</p>
                    <p className="text-[10px] text-gray-500 dark:text-white/60">Free counter pickup</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillment('DELIVERY')}
                  className={`p-2.5 rounded-xl border-2 flex items-center gap-2 cursor-pointer transition-all ${
                    fulfillment === 'DELIVERY'
                      ? 'border-amber-500 bg-amber-50 text-gray-900 dark:border-[#eab308] dark:bg-[#eab308]/15 dark:text-white'
                      : 'border-gray-200 bg-gray-50 text-gray-700 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white/75'
                  }`}
                >
                  <Truck className="w-4 h-4 text-amber-700 dark:text-[#eab308]" />
                  <div className="text-left">
                    <p className="font-bold">Delivery</p>
                    <p className="text-[10px] text-gray-500 dark:text-white/60">+{config?.deliveryFee ?? 100} ETB fee</p>
                  </div>
                </button>
              </div>

              {/* Contact Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-gray-700 dark:text-white/80 mb-1">Full Name *</label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-gray-400 dark:text-white/50 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="Your name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:text-white dark:placeholder:text-white/40 dark:focus:border-[#eab308] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 dark:text-white/80 mb-1">Phone Number *</label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-gray-400 dark:text-white/50 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      placeholder="+251 911 ..."
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:text-white dark:placeholder:text-white/40 dark:focus:border-[#eab308] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {fulfillment === 'TAKEAWAY' ? (
                <div>
                  <label className="block font-semibold text-gray-700 dark:text-white/80 mb-1">Pickup Time</label>
                  <div className="relative">
                    <Clock className="w-3.5 h-3.5 text-gray-400 dark:text-white/50 absolute left-3 top-1/2 -translate-y-1/2" />
                    <select
                      value={pickupTime}
                      onChange={(e) => setPickupTime(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:text-white dark:focus:border-[#eab308] focus:outline-none"
                    >
                      <option value="ASAP (20-25 mins)">ASAP (Ready in ~20-25 mins)</option>
                      <option value="In 45 Minutes">In 45 Minutes</option>
                      <option value="In 1 Hour">In 1 Hour</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block font-semibold text-gray-700 dark:text-white/80 mb-1">
                      Delivery Address &amp; Landmark *
                    </label>
                    <div className="relative">
                      <MapPin className="w-3.5 h-3.5 text-gray-400 dark:text-white/50 absolute left-3 top-2.5" />
                      <textarea
                        required
                        rows={2}
                        placeholder="Bole area, building / street details..."
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:text-white dark:placeholder:text-white/40 dark:focus:border-[#eab308] focus:outline-none resize-none"
                      />
                    </div>
                  </div>

                  <DeliveryLocationPicker
                    value={deliveryCoords}
                    onChange={setDeliveryCoords}
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-gray-700 dark:text-white/80 mb-1">Order Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="Extra spicy, cutlery needed, etc."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:text-white dark:placeholder:text-white/40 dark:focus:border-[#eab308] focus:outline-none"
                />
              </div>

              {/* Transparent Price Breakdown */}
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 dark:bg-[#141b2b] dark:border-[#283044] space-y-1">
                <div className="flex justify-between text-gray-600 dark:text-white/70">
                  <span>Subtotal ({cart.reduce((s, i) => s + i.quantity, 0)} items)</span>
                  <span>{subtotal.toFixed(2)} ETB</span>
                </div>
                <div className="flex justify-between text-gray-600 dark:text-white/70">
                  <span>VAT ({vatRate}%) + Tax ({taxRate}%)</span>
                  <span>{(taxAmount + vatAmount).toFixed(2)} ETB</span>
                </div>
                <div className="flex justify-between text-gray-600 dark:text-white/70">
                  <span>Dine-in Service Charge</span>
                  <span className="text-amber-700 dark:text-[#eab308]">0.00 ETB (Waived)</span>
                </div>
                {deliveryFee > 0 && (
                  <div className="flex justify-between text-gray-600 dark:text-white/70">
                    <span>Delivery Fee</span>
                    <span>{deliveryFee.toFixed(2)} ETB</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-extrabold text-gray-900 dark:text-white pt-1.5 border-t border-gray-200 dark:border-[#283044]">
                  <span>Total to Pre-Pay</span>
                  <span className="text-amber-700 dark:text-[#eab308]">{onlineTotal.toFixed(2)} ETB</span>
                </div>
              </div>

              {/* Pre-Payment Transfer Box */}
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 dark:bg-[#141b2b] dark:border-[#283044] space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-bold text-gray-900 dark:text-white uppercase tracking-wider text-[11px]">
                    Transfer Method
                  </span>
                  <div className="flex gap-1.5">
                    {(['TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                          paymentMethod === m
                            ? 'bg-[#eab308] text-[#1a1203]'
                            : 'bg-white text-gray-700 border border-gray-200 hover:border-gray-300 dark:bg-[#0d111a] dark:text-white/70 dark:border-[#283044]'
                        }`}
                      >
                        {m.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-white border border-gray-200 text-gray-700 dark:bg-[#121622] dark:border-[#283044] dark:text-white/85">
                  {paymentMethod === 'TELEBIRR' && (
                    <p>Send <strong>{onlineTotal.toFixed(2)} ETB</strong> to Telebirr Merchant: <strong className="text-amber-700 dark:text-[#eab308]">0911-123-456</strong> (Yoni Restaurant)</p>
                  )}
                  {paymentMethod === 'CBE_BIRR' && (
                    <p>Send <strong>{onlineTotal.toFixed(2)} ETB</strong> to CBE Birr: <strong className="text-amber-700 dark:text-[#eab308]">0911-123-456</strong> (Yoni Restaurant)</p>
                  )}
                  {paymentMethod === 'BANK_TRANSFER' && (
                    <p>Transfer <strong>{onlineTotal.toFixed(2)} ETB</strong> to CBE Account: <strong className="text-amber-700 dark:text-[#eab308]">1000-4829-19204</strong> (Yoni Restaurant)</p>
                  )}
                </div>

                <input
                  type="text"
                  placeholder="Transaction Reference # (Optional)"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:text-white dark:placeholder:text-white/40 font-mono dark:focus:border-[#eab308] focus:outline-none"
                />

                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                    id="public-proof-file"
                  />
                  {!proofPreview ? (
                    <label
                      htmlFor="public-proof-file"
                      className="flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-amber-500/60 hover:border-amber-600 bg-white text-gray-800 dark:border-[#eab308]/60 dark:hover:border-[#eab308] dark:bg-[#121622] cursor-pointer dark:text-white/90"
                    >
                      <Upload className="w-4 h-4 text-amber-700 dark:text-[#eab308]" />
                      <span>Upload Payment Receipt Screenshot * (Required)</span>
                    </label>
                  ) : (
                    <div className="relative">
                      <img src={proofPreview} alt="Proof" className="w-full max-h-36 object-cover rounded-xl border border-[#eab308]" />
                      <button
                        type="button"
                        onClick={() => {
                          setProofFile(null);
                          setProofPreview('');
                        }}
                        className="absolute top-1.5 right-1.5 p-1 rounded-full bg-red-600 text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <Button
                type="submit"
                disabled={isSubmittingOnline}
                className="w-full py-3 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-extrabold rounded-xl cursor-pointer"
              >
                {isSubmittingOnline ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Processing Order...
                  </>
                ) : (
                  `Submit Pre-Paid Order (${onlineTotal.toFixed(2)} ETB)`
                )}
              </Button>
            </form>
          </>
        )}

        {mode === 'SUCCESS' && createdOrder && (
          <div className="text-center py-4 space-y-4">
            <div className="w-16 h-16 rounded-full bg-amber-50 border border-amber-200 text-amber-700 dark:bg-[#eab308]/20 dark:border-[#eab308]/50 flex items-center justify-center mx-auto dark:text-[#eab308]">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Pre-Paid Order Submitted!</h2>
              <p className="text-xs text-gray-600 dark:text-white/75 mt-1">
                Our cashier is verifying your payment. Once verified, the kitchen starts cooking right away.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 dark:bg-[#141b2b] dark:border-[#283044] space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-gray-500 dark:text-white/60">Your Tracking Code</p>
              <p className="text-2xl font-mono font-extrabold text-amber-700 dark:text-[#eab308] tracking-wider">
                {createdOrder.trackingToken || createdOrder.orderNumber}
              </p>
              <p className="text-xs text-gray-600 dark:text-white/70">
                Order #{createdOrder.orderNumber} &bull; {Number(createdOrder.total || 0).toFixed(2)} ETB
              </p>
              {createdOrder.deliveryPin && (
                <div className="mt-2 pt-2 border-t border-gray-200 dark:border-[#283044]">
                  <p className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-white/60">
                    Delivery Confirmation PIN (Give to Rider Only on Arrival)
                  </p>
                  <p className="text-xl font-mono font-extrabold text-amber-700 dark:text-amber-300 tracking-widest">
                    {createdOrder.deliveryPin}
                  </p>
                </div>
              )}
              {createdOrder.deliveryMapUrl && (
                <p className="text-[11px] text-amber-700 dark:text-[#eab308] pt-1">
                  Delivery map pin attached for the rider
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                type="button"
                onClick={() => {
                  const code = createdOrder.trackingToken || createdOrder.orderNumber;
                  resetAndClose();
                  navigate(`/track/${code}`);
                }}
                className="flex-1 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold rounded-xl cursor-pointer gap-1.5"
              >
                <ExternalLink className="w-4 h-4" />
                Track Live Status
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={resetAndClose}
                className="border-gray-300 text-gray-700 hover:bg-gray-100 dark:border-[#283044] dark:text-white dark:hover:bg-white/10 rounded-xl cursor-pointer"
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
