import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ordersApi } from '../api/orders';
import {
  Search,
  Clock,
  CheckCircle2,
  ChefHat,
  PackageCheck,
  XCircle,
  Loader2,
  ArrowLeft,
  ShieldCheck,
  MapPin,
  Navigation,
  AlertTriangle,
  Truck,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import toast from 'react-hot-toast';
import { ThemeToggle } from '../components/ui/ThemeToggle';

const DELIVERY_ISSUE_REASONS = [
  'Order has not arrived yet (very late)',
  'Marked delivered but I did not receive it',
  'Missing items or damaged packaging',
  'Cannot contact delivery driver',
];

export default function PublicTrackOrderPage() {
  const { trackingCode: paramCode } = useParams<{ trackingCode?: string }>();
  const navigate = useNavigate();

  const [inputCode, setInputCode] = useState(paramCode || '');
  const [order, setOrder] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [isConfirmingDelivery, setIsConfirmingDelivery] = useState(false);
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [issueReason, setIssueReason] = useState(DELIVERY_ISSUE_REASONS[0]);
  const [customIssue, setCustomIssue] = useState('');
  const [isReportingIssue, setIsReportingIssue] = useState(false);

  const handleConfirmDelivery = async () => {
    const code = order?.trackingToken || order?.orderNumber || paramCode;
    if (!code) return;
    setIsConfirmingDelivery(true);
    try {
      const updated = await ordersApi.confirmPublicDelivery(code);
      setOrder(updated);
      toast.success('Thank you! Receipt confirmed.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to confirm receipt');
    } finally {
      setIsConfirmingDelivery(false);
    }
  };

  const handleReportIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = order?.trackingToken || order?.orderNumber || paramCode;
    const finalReason = customIssue.trim() || issueReason;
    if (!code || !finalReason) return;
    setIsReportingIssue(true);
    try {
      const updated = await ordersApi.reportPublicDeliveryIssue(code, finalReason);
      setOrder(updated);
      setShowIssueForm(false);
      setCustomIssue('');
      toast.success('Issue sent urgently to our restaurant manager. We will call you shortly.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to send issue report');
    } finally {
      setIsReportingIssue(false);
    }
  };

  const fetchOrder = async (code: string) => {
    if (!code.trim()) return;
    setIsLoading(true);
    setError('');
    try {
      const data = await ordersApi.trackPublicOrder(code.trim());
      setOrder(data);
    } catch (err: any) {
      setOrder(null);
      setError(err.response?.data?.message || 'Order not found for this tracking code');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (paramCode) {
      setInputCode(paramCode);
      fetchOrder(paramCode);
      const timer = setInterval(() => fetchOrder(paramCode), 8000);
      return () => clearInterval(timer);
    }
  }, [paramCode]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputCode.trim()) return;
    navigate(`/track/${encodeURIComponent(inputCode.trim())}`);
  };

  const getStepInfo = (status: string) => {
    switch (status) {
      case 'AWAITING_VERIFICATION':
        return {
          idx: 0,
          label: 'Verifying Pre-Payment',
          desc: 'Cashier is checking your transfer proof before sending your ticket to the kitchen.',
          icon: ShieldCheck,
        };
      case 'PENDING':
      case 'CONFIRMED':
        return {
          idx: 1,
          label: 'Payment Verified & Queued',
          desc: 'Your order is confirmed and in the kitchen queue.',
          icon: Clock,
        };
      case 'PREPARING':
        return {
          idx: 2,
          label: 'Cooking in Kitchen',
          desc: 'Our chefs are actively preparing your dishes.',
          icon: ChefHat,
        };
      case 'READY':
        return {
          idx: 3,
          label: 'Packed at Kitchen Pass',
          desc:
            order?.type === 'DELIVERY'
              ? 'Packed and ready in the kitchen — waiting for your delivery driver to pick it up.'
              : 'Packed and ready in the kitchen — heading to the pickup counter.',
          icon: PackageCheck,
        };
      case 'HANDED_OVER':
        return {
          idx: 4,
          label: order?.type === 'DELIVERY' ? 'Out for Delivery' : 'Ready at Pickup Counter',
          desc:
            order?.type === 'DELIVERY'
              ? `Kitchen handed your order to ${
                  order?.deliveryDriverName
                    ? `driver ${order.deliveryDriverName}`
                    : 'the delivery driver'
                } — on the way to you!`
              : 'Kitchen handed your order to our front counter — ready for you to collect!',
          icon: PackageCheck,
        };
      case 'SERVED':
      case 'COMPLETED':
        return {
          idx: 5,
          label: order?.type === 'DELIVERY' ? 'Delivered' : 'Picked Up',
          desc:
            order?.type === 'DELIVERY'
              ? 'Delivered to you! Thank you for choosing Yoni Restaurant.'
              : 'Picked up! Enjoy your meal from Yoni Restaurant.',
          icon: CheckCircle2,
        };
      default:
        return {
          idx: -1,
          label: 'Cancelled',
          desc: 'This order was cancelled or payment could not be verified.',
          icon: XCircle,
        };
    }
  };

  const steps =
    order?.type === 'DELIVERY'
      ? ['Verify', 'Queued', 'Cooking', 'Packed', 'Out for Delivery', 'Delivered']
      : ['Verify', 'Queued', 'Cooking', 'Packed', 'At Counter', 'Picked Up'];
  const stepInfo = order ? getStepInfo(order.status) : null;

  return (
    <div className="min-h-screen bg-base-100 text-base-content dark:bg-[#040c08] dark:text-white p-4 sm:p-6">
      <div className="max-w-2xl mx-auto space-y-6 pt-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-[#00e676] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Restaurant Menu
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle variant="pill" size="sm" />
            <span className="font-serif italic font-bold text-lg text-gray-900 dark:text-white">Yoni Restaurant</span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#042417] border border-gray-200 dark:border-[#145d3e] rounded-2xl p-5 sm:p-6 space-y-4 shadow-lg dark:shadow-2xl">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Track Online Order</h1>
            <p className="text-xs text-gray-500 dark:text-white/70 mt-1">
              Enter your 8-character Tracking Code or Order Number to check real-time preparation progress.
            </p>
          </div>

          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gray-400 dark:text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value)}
                placeholder="e.g. A4F9B2C1 or MAIN-2026..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-gray-50 dark:bg-[#031d13] border border-gray-200 dark:border-[#145d3e] text-gray-900 dark:text-white text-sm font-mono focus:border-emerald-500 dark:focus:border-[#00e676] focus:outline-none"
              />
            </div>
            <Button
              type="submit"
              disabled={isLoading}
              className="bg-[#00e676] hover:bg-[#00c853] text-[#032314] font-bold px-5 rounded-xl cursor-pointer"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Track'}
            </Button>
          </form>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/40 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {order && stepInfo && (
            <div className="space-y-4 pt-2 border-t border-gray-200 dark:border-[#145d3e]">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <span className="text-xs text-gray-500 dark:text-white/60">Order #{order.orderNumber}</span>
                  <h2 className="text-lg font-bold text-emerald-600 dark:text-[#00e676]">{stepInfo.label}</h2>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-gray-100 dark:bg-[#083a26] border border-gray-200 dark:border-[#145d3e] text-gray-800 dark:text-white">
                  {order.type} &bull; {order.paymentStatus}
                </span>
              </div>

              <p className="text-xs text-gray-700 dark:text-white/80 bg-gray-50 dark:bg-[#083a26] border border-gray-200 dark:border-[#145d3e] rounded-xl p-3">
                {stepInfo.desc}
              </p>

              {order.type === 'DELIVERY' && order.deliveryPin && !order.customerConfirmedAt && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-400/40 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-amber-700 dark:text-amber-300">Delivery Confirmation PIN</p>
                    <p className="text-[11px] text-gray-600 dark:text-white/75">
                      Share this code with your rider ONLY after you receive your food.
                    </p>
                  </div>
                  <span className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#031d13] border border-amber-300 dark:border-amber-400/50 font-mono text-lg font-extrabold text-amber-700 dark:text-amber-300 tracking-widest shrink-0">
                    {order.deliveryPin}
                  </span>
                </div>
              )}

              {order.type === 'DELIVERY' &&
                (order.deliveryAddress ||
                  order.deliveryMapUrl ||
                  (order.deliveryLatitude != null && order.deliveryLongitude != null)) && (
                  <div className="bg-gray-50 dark:bg-[#083a26] border border-gray-200 dark:border-[#145d3e] rounded-xl p-3 flex items-center justify-between gap-2 flex-wrap text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-bold text-emerald-600 dark:text-[#00e676] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        Delivery Location
                      </p>
                      {order.deliveryAddress && (
                        <p className="text-gray-800 dark:text-white/85 break-words">{order.deliveryAddress}</p>
                      )}
                      {order.deliveryLatitude != null && order.deliveryLongitude != null && (
                        <p className="text-[11px] font-mono text-gray-500 dark:text-white/60">
                          Pin: {Number(order.deliveryLatitude).toFixed(6)},{' '}
                          {Number(order.deliveryLongitude).toFixed(6)}
                        </p>
                      )}
                    </div>
                    {(order.deliveryMapUrl ||
                      (order.deliveryLatitude != null && order.deliveryLongitude != null)) && (
                      <a
                        href={
                          order.deliveryMapUrl ||
                          `https://www.google.com/maps/dir/?api=1&destination=${order.deliveryLatitude},${order.deliveryLongitude}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00e676] hover:bg-[#00c853] text-[#032314] font-bold shrink-0"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        View Pin
                      </a>
                    )}
                  </div>
                )}

              {/* Driver Assigned + Customer Confirmation / Report Issue */}
              {(order.type === 'DELIVERY' || order.type === 'TAKEAWAY') &&
                ['READY', 'HANDED_OVER', 'SERVED', 'COMPLETED'].includes(order.status) && (
                  <div className="bg-gray-50 dark:bg-[#083a26] border border-gray-200 dark:border-[#145d3e] rounded-xl p-3.5 space-y-3 text-xs">
                    {order.deliveryDriverName && (
                      <div className="flex items-center gap-2 text-gray-700 dark:text-white/90">
                        <Truck className="w-4 h-4 text-emerald-600 dark:text-[#00e676] shrink-0" />
                        <span>
                          Assigned Driver: <strong className="text-gray-900 dark:text-white">{order.deliveryDriverName}</strong>
                        </span>
                      </div>
                    )}

                    {order.customerConfirmedAt ? (
                      <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-[#00e676]/15 border border-emerald-200 dark:border-[#00e676]/40 text-emerald-700 dark:text-[#00e676] font-semibold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>You confirmed receipt of this order. Enjoy your meal!</span>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {order.status === 'COMPLETED' && (
                          <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-400/50 text-amber-800 dark:text-amber-200 text-[11px] font-medium">
                            Rider marked this order as delivered. Please tap{' '}
                            <strong>I Received My Order</strong> if it arrived, or report an issue immediately if you did not receive it.
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            onClick={handleConfirmDelivery}
                            disabled={isConfirmingDelivery}
                            className="flex-1 bg-[#00e676] hover:bg-[#00c853] text-[#032314] font-bold rounded-xl cursor-pointer"
                          >
                            {isConfirmingDelivery ? (
                              <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4 mr-1.5" />
                            )}
                            I Received My Order
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setShowIssueForm((prev) => !prev)}
                            className="border-rose-300 dark:border-rose-500/50 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-700 dark:hover:text-white rounded-xl cursor-pointer"
                          >
                            <AlertTriangle className="w-4 h-4 mr-1.5 text-rose-500 dark:text-rose-400" />
                            Not Received / Issue
                          </Button>
                        </div>
                      </div>
                    )}

                    {order.deliveryIssue && (
                      <div
                        className={`p-2.5 rounded-lg border text-[11px] ${
                          order.deliveryIssueResolved
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-[#145d3e] text-emerald-700 dark:text-[#00e676]'
                            : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-200'
                        }`}
                      >
                        {order.deliveryIssueResolved
                          ? 'Your reported delivery issue was reviewed & resolved by the manager.'
                          : `Reported issue: "${order.deliveryIssue}" — Management has been alerted urgently.`}
                      </div>
                    )}

                    {showIssueForm && !order.customerConfirmedAt && (
                      <form
                        onSubmit={handleReportIssue}
                        className="p-3 rounded-xl bg-white dark:bg-[#042417] border border-rose-200 dark:border-rose-500/40 space-y-2.5"
                      >
                        <p className="font-bold text-gray-900 dark:text-white">Report Non-Delivery or Issue</p>
                        <div className="flex flex-wrap gap-1.5">
                          {DELIVERY_ISSUE_REASONS.map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => {
                                setIssueReason(r);
                                setCustomIssue('');
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer ${
                                issueReason === r && !customIssue.trim()
                                  ? 'bg-rose-50 border-rose-400 text-rose-700 dark:bg-rose-500/25 dark:border-rose-400 dark:text-white'
                                  : 'bg-gray-50 border-gray-200 text-gray-700 dark:bg-[#083a26] dark:border-[#145d3e] dark:text-white/75'
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={customIssue}
                          onChange={(e) => setCustomIssue(e.target.value)}
                          placeholder="Or describe what happened..."
                          className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-[#031d13] border border-gray-200 dark:border-[#145d3e] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/40 focus:border-rose-400 focus:outline-none"
                        />
                        <Button
                          type="submit"
                          disabled={isReportingIssue}
                          className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg cursor-pointer"
                        >
                          {isReportingIssue ? (
                            <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 mr-1.5" />
                          )}
                          Alert Restaurant Manager Now
                        </Button>
                      </form>
                    )}
                  </div>
                )}

              {stepInfo.idx >= 0 && (
                <div className="grid grid-cols-6 gap-1 text-center text-[10px] sm:text-[11px]">
                  {steps.map((lbl, idx) => (
                    <div key={lbl} className="space-y-1">
                      <div
                        className={`h-2 rounded-full ${
                          idx <= stepInfo.idx ? 'bg-emerald-500 dark:bg-[#00e676]' : 'bg-gray-200 dark:bg-[#083a26]'
                        }`}
                      />
                      <span className={idx <= stepInfo.idx ? 'text-emerald-600 dark:text-[#00e676] font-bold' : 'text-gray-400 dark:text-white/40'}>
                        {lbl}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="bg-gray-50 dark:bg-[#083a26] border border-gray-200 dark:border-[#145d3e] rounded-xl p-3.5 space-y-2 text-xs">
                <p className="font-bold uppercase tracking-wider text-gray-500 dark:text-white/60">Items Summary</p>
                {(order.items || []).map((item: any, idx: number) => (
                  <div key={idx} className="flex justify-between">
                    <span>
                      {item.quantity}x {item.menuItem?.name || 'Dish'}
                      {item.variantName ? ` (${item.variantName})` : ''}
                    </span>
                    <span className="font-semibold text-emerald-600 dark:text-[#00e676]">
                      {Number(item.subtotal).toFixed(2)} ETB
                    </span>
                  </div>
                ))}
                {Number(order.discount || 0) > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-[#00e676]">
                    <span>Discount</span>
                    <span>-{Number(order.discount).toFixed(2)} ETB</span>
                  </div>
                )}
                <div className="border-t border-gray-200 dark:border-[#145d3e] pt-2 flex justify-between font-bold text-sm">
                  <span>Total ({order.paymentMethod || 'Pre-Paid'})</span>
                  <span className="text-emerald-600 dark:text-[#00e676]">{Number(order.total).toFixed(2)} ETB</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
