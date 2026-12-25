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
import { promosApi } from '../../api/promos';
import { paymentsApi } from '../../api/payments';
import { useCustomerCartStore } from '../../store/customerCartStore';
import DeliveryLocationPicker, { type Coordinates } from './DeliveryLocationPicker';

interface LandingOrderModalProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  onOrderComplete: () => void;
}

type OrderMode = 'CHOOSE' | 'DINE_IN_PIN' | 'PREPAID_ONLINE' | 'GATEWAY_SANDBOX' | 'SUCCESS';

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
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountAmount: number } | null>(
    null
  );
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);
  const [paymentMode, setPaymentMode] = useState<'MANUAL_PROOF' | 'GATEWAY'>('MANUAL_PROOF');
  const [gatewayProvider, setGatewayProvider] = useState<'CHAPA' | 'TELEBIRR_API' | 'CBE_BIRR_API'>(
    'CHAPA'
  );
  const [paymentMethod, setPaymentMethod] = useState<'TELEBIRR' | 'CBE_BIRR' | 'BANK_TRANSFER'>('TELEBIRR');
  const [transactionRef, setTransactionRef] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string>('');
  const [isSubmittingOnline, setIsSubmittingOnline] = useState(false);
  const [sandboxSession, setSandboxSession] = useState<{
    txRef: string;
    provider: string;
    total: number;
  } | null>(null);
  const [isSimulatingWebhook, setIsSimulatingWebhook] = useState(false);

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
  const promoDiscount = appliedPromo?.discountAmount ?? 0;
  const onlineTotal = Math.max(0, subtotal + taxAmount + vatAmount + deliveryFee - promoDiscount);

  const handleApplyPromo = async () => {
    const clean = promoCodeInput.trim().toUpperCase();
    if (!clean) {
      setAppliedPromo(null);
      return;
    }
    setIsValidatingPromo(true);
    try {
      const res = await promosApi.validatePromo(clean, subtotal, config?.id);
      setAppliedPromo({ code: res.promo.code || clean, discountAmount: res.discountAmount });
      toast.success(`Promo "${clean}" applied (-${res.discountAmount.toFixed(2)} ETB)`);
    } catch (err: any) {
      setAppliedPromo(null);
      toast.error(err?.response?.data?.message || 'Invalid promo code');
    } finally {
      setIsValidatingPromo(false);
    }
  };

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
    if (paymentMode === 'MANUAL_PROOF' && !proofFile && !transactionRef.trim()) {
      toast.error('Please upload your transfer screenshot or enter the transaction reference');
      return;
    }

    setIsSubmittingOnline(true);
    try {
      let proofImageUrl: string | undefined;
      if (paymentMode === 'MANUAL_PROOF' && proofFile) {
        const uploaded = await ordersApi.uploadPublicProof(proofFile);
        proofImageUrl = uploaded.url;
      }

      const trackingRedirect = `${window.location.origin}/track`;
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
        promoCode: appliedPromo?.code,
        items: cart.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          variantId: item.variant?.id,
          variantName: item.variant?.name,
          addonIds: item.addons?.map((a) => a.id).filter(Boolean) as string[],
          addons: item.addons,
          notes: item.notes,
        })),
        paymentMethod:
          paymentMode === 'GATEWAY'
            ? gatewayProvider === 'TELEBIRR_API'
              ? 'TELEBIRR'
              : gatewayProvider === 'CBE_BIRR_API'
              ? 'CBE_BIRR'
              : 'CARD'
            : paymentMethod,
        proofImageUrl,
        transactionRef: paymentMode === 'MANUAL_PROOF' ? transactionRef.trim() || undefined : undefined,
        paymentMode,
        provider: paymentMode === 'GATEWAY' ? gatewayProvider : undefined,
        returnUrl: trackingRedirect,
      });

      setCreatedOrder(order);
      onOrderComplete();

      if (paymentMode === 'GATEWAY' && order.gateway) {
        if (order.gateway.checkoutUrl) {
          toast.success('Redirecting to payment gateway...');
          window.location.href = order.gateway.checkoutUrl;
          return;
        }
        setSandboxSession({
          txRef: order.gateway.txRef,
          provider: order.gateway.provider,
          total: Number(order.total || onlineTotal),
        });
        setMode('GATEWAY_SANDBOX');
        toast.success('Gateway checkout initialized (Sandbox Mode)');
        return;
      }

      setMode('SUCCESS');
      toast.success('Order submitted! Cashier will verify payment shortly.');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to submit order');
    } finally {
      setIsSubmittingOnline(false);
    }
  };

  const handleSandboxOutcome = async (outcome: 'success' | 'failed') => {
    if (!sandboxSession) return;
    setIsSimulatingWebhook(true);
    try {
      const res = await paymentsApi.simulateSandboxWebhook(
        sandboxSession.txRef,
        outcome,
        sandboxSession.provider
      );
      if (outcome === 'success') {
        setCreatedOrder((prev: any) =>
          prev ? { ...prev, paymentStatus: 'PAID', status: res.status || 'PENDING' } : prev
        );
        toast.success('Webhook verified payment! Order fired straight to Kitchen.');
        setMode('SUCCESS');
      } else {
        toast.error('Gateway reported payment failure. Order stays awaiting verification.');
        setMode('SUCCESS');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Webhook simulation failed');
    } finally {
      setIsSimulatingWebhook(false);
    }
  };

  const resetAndClose = () => {
    setCreatedOrder(null);
    setDeliveryCoords(null);
    setAppliedPromo(null);
    setPromoCodeInput('');
    setSandboxSession(null);
    setMode('CHOOSE');
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={resetAndClose}>
      <DialogContent className="sm:max-w-lg max-h-[92vh] overflow-y-auto bg-[#042417] text-white border border-[#145d3e]">
        {mode === 'CHOOSE' && (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-white text-center">
                Where Are You Ordering From?
              </DialogTitle>
              <DialogDescription className="text-xs text-white/70 text-center">
                Select whether you are dining at a restaurant table or placing a pre-paid pickup/delivery order.
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-3">
              <button
                type="button"
                onClick={() => setMode('DINE_IN_PIN')}
                className="p-4 rounded-2xl border-2 border-[#145d3e] hover:border-[#00e676] bg-[#083a26] text-left transition-all cursor-pointer space-y-2 group"
              >
                <div className="w-11 h-11 rounded-xl bg-[#00e676]/15 border border-[#00e676]/40 flex items-center justify-center text-[#00e676]">
                  <UtensilsCrossed className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white group-hover:text-[#00e676]">
                    Inside Restaurant (Dine-In)
                  </h3>
                  <p className="text-xs text-white/65 mt-1 leading-relaxed">
                    Sitting at a table? Enter your Table # &amp; 4-digit PIN (or scan the table QR). Pay after your meal.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMode('PREPAID_ONLINE')}
                className="p-4 rounded-2xl border-2 border-[#145d3e] hover:border-[#00e676] bg-[#083a26] text-left transition-all cursor-pointer space-y-2 group"
              >
                <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-[#00e676]">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white group-hover:text-[#00e676]">
                    Outside (Pre-Paid Pickup / Delivery)
                  </h3>
                  <p className="text-xs text-white/65 mt-1 leading-relaxed">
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
                  className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <DialogTitle className="text-lg font-bold text-white">
                    Verify Your Table in Restaurant
                  </DialogTitle>
                  <DialogDescription className="text-xs text-white/65">
                    Find the Table Number and 4-digit PIN printed on your table card or ask your waiter.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form onSubmit={handleJoinTableByPin} className="space-y-4 pt-2">
              <div className="p-3 rounded-xl bg-[#083a26]/80 border border-[#145d3e] flex items-center gap-3 text-xs text-white/80">
                <QrCode className="w-5 h-5 text-[#00e676] shrink-0" />
                <span>
                  Tip: You can also point your phone camera at the table QR sticker to skip entering the PIN manually.
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-white/80 mb-1">
                    Table Number
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. T4 or 4"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#031d13] border border-[#145d3e] focus:border-[#00e676] text-white text-sm focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-white/80 mb-1">
                    4-Digit Table PIN
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#00e676] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      maxLength={4}
                      inputMode="numeric"
                      placeholder="1234"
                      value={tablePin}
                      onChange={(e) => setTablePin(e.target.value.replace(/\D/g, ''))}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#031d13] border border-[#145d3e] focus:border-[#00e676] text-white text-sm font-mono tracking-widest focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-white/80 mb-1">
                  Number of Guests
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={guestCount}
                  onChange={(e) => setGuestCount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#031d13] border border-[#145d3e] text-white text-sm focus:outline-none"
                />
              </div>

              <Button
                type="submit"
                disabled={isJoiningTable}
                className="w-full py-3 bg-[#00e676] hover:bg-[#00c853] text-[#032314] font-extrabold rounded-xl cursor-pointer"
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
                  className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <DialogTitle className="text-lg font-bold text-white">
                    Pre-Paid Takeaway / Delivery
                  </DialogTitle>
                  <DialogDescription className="text-xs text-white/65">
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
                      ? 'border-[#00e676] bg-[#00e676]/15 text-white'
                      : 'border-[#145d3e] bg-[#083a26] text-white/75'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4 text-[#00e676]" />
                  <div className="text-left">
                    <p className="font-bold">Self Pickup</p>
                    <p className="text-[10px] text-white/60">Free counter pickup</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillment('DELIVERY')}
                  className={`p-2.5 rounded-xl border-2 flex items-center gap-2 cursor-pointer transition-all ${
                    fulfillment === 'DELIVERY'
                      ? 'border-[#00e676] bg-[#00e676]/15 text-white'
                      : 'border-[#145d3e] bg-[#083a26] text-white/75'
                  }`}
                >
                  <Truck className="w-4 h-4 text-[#00e676]" />
                  <div className="text-left">
                    <p className="font-bold">Delivery</p>
                    <p className="text-[10px] text-white/60">+{config?.deliveryFee ?? 100} ETB fee</p>
                  </div>
                </button>
              </div>

              {/* Contact Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-white/80 mb-1">Full Name *</label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-white/50 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="Your name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#031d13] border border-[#145d3e] text-white focus:border-[#00e676] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-white/80 mb-1">Phone Number *</label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-white/50 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      placeholder="+251 911 ..."
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#031d13] border border-[#145d3e] text-white focus:border-[#00e676] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {fulfillment === 'TAKEAWAY' ? (
                <div>
                  <label className="block font-semibold text-white/80 mb-1">Pickup Time</label>
                  <div className="relative">
                    <Clock className="w-3.5 h-3.5 text-white/50 absolute left-3 top-1/2 -translate-y-1/2" />
                    <select
                      value={pickupTime}
                      onChange={(e) => setPickupTime(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#031d13] border border-[#145d3e] text-white focus:border-[#00e676] focus:outline-none"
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
                    <label className="block font-semibold text-white/80 mb-1">
                      Delivery Address &amp; Landmark *
                    </label>
                    <div className="relative">
                      <MapPin className="w-3.5 h-3.5 text-white/50 absolute left-3 top-2.5" />
                      <textarea
                        required
                        rows={2}
                        placeholder="Bole area, building / street details..."
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#031d13] border border-[#145d3e] text-white focus:border-[#00e676] focus:outline-none resize-none"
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
                <label className="block font-semibold text-white/80 mb-1">Order Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="Extra spicy, cutlery needed, etc."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#031d13] border border-[#145d3e] text-white focus:border-[#00e676] focus:outline-none"
                />
              </div>

              {/* Promo Code Input */}
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Promo code (e.g. WELCOME10)"
                  value={promoCodeInput}
                  onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#031d13] border border-[#145d3e] text-white font-mono uppercase focus:border-[#00e676] focus:outline-none"
                />
                <Button
                  type="button"
                  onClick={handleApplyPromo}
                  disabled={isValidatingPromo}
                  className="px-3.5 bg-[#083a26] hover:bg-[#0c5337] text-[#00e676] border border-[#145d3e] font-bold rounded-xl cursor-pointer text-xs"
                >
                  {isValidatingPromo ? 'Checking...' : appliedPromo ? 'Update' : 'Apply'}
                </Button>
              </div>

              {/* Transparent Price Breakdown */}
              <div className="p-3 rounded-xl bg-[#083a26] border border-[#145d3e] space-y-1">
                <div className="flex justify-between text-white/70">
                  <span>Subtotal ({cart.reduce((s, i) => s + i.quantity, 0)} items)</span>
                  <span>{subtotal.toFixed(2)} ETB</span>
                </div>
                <div className="flex justify-between text-white/70">
                  <span>VAT ({vatRate}%) + Tax ({taxRate}%)</span>
                  <span>{(taxAmount + vatAmount).toFixed(2)} ETB</span>
                </div>
                <div className="flex justify-between text-white/70">
                  <span>Dine-in Service Charge</span>
                  <span className="text-[#00e676]">0.00 ETB (Waived)</span>
                </div>
                {deliveryFee > 0 && (
                  <div className="flex justify-between text-white/70">
                    <span>Delivery Fee</span>
                    <span>{deliveryFee.toFixed(2)} ETB</span>
                  </div>
                )}
                {promoDiscount > 0 && (
                  <div className="flex justify-between text-[#00e676] font-bold">
                    <span>Promo ({appliedPromo?.code})</span>
                    <span>-{promoDiscount.toFixed(2)} ETB</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-extrabold text-white pt-1.5 border-t border-[#145d3e]">
                  <span>Total to Pre-Pay</span>
                  <span className="text-[#00e676]">{onlineTotal.toFixed(2)} ETB</span>
                </div>
              </div>

              {/* Payment Mode Switcher */}
              <div className="p-3 rounded-xl bg-[#083a26] border border-[#145d3e] space-y-2.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMode('MANUAL_PROOF')}
                    className={`py-2 px-2.5 rounded-lg font-bold text-[11px] cursor-pointer border ${
                      paymentMode === 'MANUAL_PROOF'
                        ? 'bg-[#00e676] text-[#032314] border-[#00e676]'
                        : 'bg-[#031d13] text-white/75 border-[#145d3e]'
                    }`}
                  >
                    Upload Transfer Proof
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMode('GATEWAY')}
                    className={`py-2 px-2.5 rounded-lg font-bold text-[11px] cursor-pointer border ${
                      paymentMode === 'GATEWAY'
                        ? 'bg-[#00e676] text-[#032314] border-[#00e676]'
                        : 'bg-[#031d13] text-white/75 border-[#145d3e]'
                    }`}
                  >
                    Instant Gateway (Chapa / API)
                  </button>
                </div>

                {paymentMode === 'GATEWAY' ? (
                  <div className="space-y-2">
                    <div className="flex gap-1.5 flex-wrap">
                      {(['CHAPA', 'TELEBIRR_API', 'CBE_BIRR_API'] as const).map((prov) => (
                        <button
                          key={prov}
                          type="button"
                          onClick={() => setGatewayProvider(prov)}
                          className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                            gatewayProvider === prov
                              ? 'bg-[#00e676] text-[#032314]'
                              : 'bg-[#031d13] text-white/70 border border-[#145d3e]'
                          }`}
                        >
                          {prov.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-white/75 bg-[#031d13] p-2.5 rounded-lg border border-[#145d3e]">
                      Automated webhook confirmation sends your order straight to Kitchen without waiting for manual review.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="font-bold text-white uppercase tracking-wider text-[11px]">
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
                                ? 'bg-[#00e676] text-[#032314]'
                                : 'bg-[#042417] text-white/70 border border-[#145d3e]'
                            }`}
                          >
                            {m.replace('_', ' ')}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#031d13] border border-[#145d3e] text-white/85">
                      {paymentMethod === 'TELEBIRR' && (
                        <p>Send <strong>{onlineTotal.toFixed(2)} ETB</strong> to Telebirr Merchant: <strong className="text-[#00e676]">0911-123-456</strong> (Yoni Restaurant)</p>
                      )}
                      {paymentMethod === 'CBE_BIRR' && (
                        <p>Send <strong>{onlineTotal.toFixed(2)} ETB</strong> to CBE Birr: <strong className="text-[#00e676]">0911-123-456</strong> (Yoni Restaurant)</p>
                      )}
                      {paymentMethod === 'BANK_TRANSFER' && (
                        <p>Transfer <strong>{onlineTotal.toFixed(2)} ETB</strong> to CBE Account: <strong className="text-[#00e676]">1000-4829-19204</strong> (Yoni Restaurant)</p>
                      )}
                    </div>

                    <input
                      type="text"
                      placeholder="Transaction Reference # (or upload screenshot below)"
                      value={transactionRef}
                      onChange={(e) => setTransactionRef(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#031d13] border border-[#145d3e] text-white font-mono focus:border-[#00e676] focus:outline-none"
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
                          className="flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-[#145d3e] hover:border-[#00e676] bg-[#031d13] cursor-pointer text-white/80"
                        >
                          <Upload className="w-4 h-4 text-[#00e676]" />
                          <span>Upload Payment Screenshot (Optional if Ref entered)</span>
                        </label>
                      ) : (
                        <div className="relative">
                          <img src={proofPreview} alt="Proof" className="w-full max-h-36 object-cover rounded-xl border border-[#00e676]" />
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
                  </>
                )}
              </div>

              <Button
                type="submit"
                disabled={isSubmittingOnline}
                className="w-full py-3 bg-[#00e676] hover:bg-[#00c853] text-[#032314] font-extrabold rounded-xl cursor-pointer"
              >
                {isSubmittingOnline ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Processing Order...
                  </>
                ) : paymentMode === 'GATEWAY' ? (
                  `Continue to ${gatewayProvider.replace('_', ' ')} (${onlineTotal.toFixed(2)} ETB)`
                ) : (
                  `Submit Pre-Paid Order (${onlineTotal.toFixed(2)} ETB)`
                )}
              </Button>
            </form>
          </>
        )}

        {mode === 'GATEWAY_SANDBOX' && sandboxSession && (
          <div className="py-3 space-y-4 text-center">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-white text-center">
                {sandboxSession.provider.replace('_', ' ')} Sandbox Checkout
              </DialogTitle>
              <DialogDescription className="text-xs text-white/70 text-center">
                No live merchant secret configured — complete sandbox webhook simulation to confirm your order automatically.
              </DialogDescription>
            </DialogHeader>
            <div className="p-4 rounded-2xl bg-[#083a26] border border-[#145d3e] space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-white/60">Gateway Reference</p>
              <p className="text-sm font-mono font-bold text-[#00e676]">{sandboxSession.txRef}</p>
              <p className="text-2xl font-extrabold text-white pt-1">
                {sandboxSession.total.toFixed(2)} ETB
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                type="button"
                disabled={isSimulatingWebhook}
                onClick={() => handleSandboxOutcome('success')}
                className="flex-1 bg-[#00e676] hover:bg-[#00c853] text-[#032314] font-bold rounded-xl cursor-pointer"
              >
                {isSimulatingWebhook ? 'Verifying Webhook...' : 'Simulate Payment Success'}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isSimulatingWebhook}
                onClick={() => handleSandboxOutcome('failed')}
                className="border-rose-500/50 text-rose-300 hover:bg-rose-500/15 hover:text-white rounded-xl cursor-pointer"
              >
                Simulate Failed
              </Button>
            </div>
          </div>
        )}

        {mode === 'SUCCESS' && createdOrder && (
          <div className="text-center py-4 space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#00e676]/20 border border-[#00e676]/50 flex items-center justify-center mx-auto text-[#00e676]">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Pre-Paid Order Submitted!</h2>
              <p className="text-xs text-white/75 mt-1">
                Our cashier is verifying your payment. Once verified, the kitchen starts cooking right away.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#083a26] border border-[#145d3e] space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-white/60">Your Tracking Code</p>
              <p className="text-2xl font-mono font-extrabold text-[#00e676] tracking-wider">
                {createdOrder.trackingToken || createdOrder.orderNumber}
              </p>
              <p className="text-xs text-white/70">
                Order #{createdOrder.orderNumber} &bull; {Number(createdOrder.total || 0).toFixed(2)} ETB
              </p>
              {createdOrder.deliveryMapUrl && (
                <p className="text-[11px] text-[#00e676] pt-1">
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
                className="flex-1 bg-[#00e676] hover:bg-[#00c853] text-[#032314] font-bold rounded-xl cursor-pointer gap-1.5"
              >
                <ExternalLink className="w-4 h-4" />
                Track Live Status
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={resetAndClose}
                className="border-[#145d3e] text-white hover:bg-white/10 rounded-xl cursor-pointer"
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
