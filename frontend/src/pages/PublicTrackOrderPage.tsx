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
} from 'lucide-react';
import { Button } from '../components/ui/button';

export default function PublicTrackOrderPage() {
  const { trackingCode: paramCode } = useParams<{ trackingCode?: string }>();
  const navigate = useNavigate();

  const [inputCode, setInputCode] = useState(paramCode || '');
  const [order, setOrder] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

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
              ? 'Kitchen handed your order to the delivery driver — on the way to you!'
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
    <div className="min-h-screen bg-[#040c08] text-white p-4 sm:p-6">
      <div className="max-w-2xl mx-auto space-y-6 pt-4">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#00e676] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Restaurant Menu
          </Link>
          <span className="font-serif italic font-bold text-lg text-white">Yoni Restaurant</span>
        </div>

        <div className="bg-[#042417] border border-[#145d3e] rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">Track Online Order</h1>
            <p className="text-xs text-white/70 mt-1">
              Enter your 8-character Tracking Code or Order Number to check real-time preparation progress.
            </p>
          </div>

          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value)}
                placeholder="e.g. A4F9B2C1 or MAIN-2026..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#031d13] border border-[#145d3e] text-white text-sm font-mono focus:border-[#00e676] focus:outline-none"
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
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-xs text-red-300">
              {error}
            </div>
          )}

          {order && stepInfo && (
            <div className="space-y-4 pt-2 border-t border-[#145d3e]">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <span className="text-xs text-white/60">Order #{order.orderNumber}</span>
                  <h2 className="text-lg font-bold text-[#00e676]">{stepInfo.label}</h2>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#083a26] border border-[#145d3e] text-white">
                  {order.type} &bull; {order.paymentStatus}
                </span>
              </div>

              <p className="text-xs text-white/80 bg-[#083a26] border border-[#145d3e] rounded-xl p-3">
                {stepInfo.desc}
              </p>

              {order.type === 'DELIVERY' &&
                (order.deliveryAddress ||
                  order.deliveryMapUrl ||
                  (order.deliveryLatitude != null && order.deliveryLongitude != null)) && (
                  <div className="bg-[#083a26] border border-[#145d3e] rounded-xl p-3 flex items-center justify-between gap-2 flex-wrap text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-bold text-[#00e676] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        Delivery Location
                      </p>
                      {order.deliveryAddress && (
                        <p className="text-white/85 break-words">{order.deliveryAddress}</p>
                      )}
                      {order.deliveryLatitude != null && order.deliveryLongitude != null && (
                        <p className="text-[11px] font-mono text-white/60">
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

              {stepInfo.idx >= 0 && (
                <div className="grid grid-cols-6 gap-1 text-center text-[10px] sm:text-[11px]">
                  {steps.map((lbl, idx) => (
                    <div key={lbl} className="space-y-1">
                      <div
                        className={`h-2 rounded-full ${
                          idx <= stepInfo.idx ? 'bg-[#00e676]' : 'bg-[#083a26]'
                        }`}
                      />
                      <span className={idx <= stepInfo.idx ? 'text-[#00e676] font-bold' : 'text-white/40'}>
                        {lbl}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="bg-[#083a26] border border-[#145d3e] rounded-xl p-3.5 space-y-2 text-xs">
                <p className="font-bold uppercase tracking-wider text-white/60">Items Summary</p>
                {(order.items || []).map((item: any, idx: number) => (
                  <div key={idx} className="flex justify-between">
                    <span>
                      {item.quantity}x {item.menuItem?.name || 'Dish'}
                      {item.variantName ? ` (${item.variantName})` : ''}
                    </span>
                    <span className="font-semibold text-[#00e676]">
                      {Number(item.subtotal).toFixed(2)} ETB
                    </span>
                  </div>
                ))}
                <div className="border-t border-[#145d3e] pt-2 flex justify-between font-bold text-sm">
                  <span>Total ({order.paymentMethod || 'Pre-Paid'})</span>
                  <span className="text-[#00e676]">{Number(order.total).toFixed(2)} ETB</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
