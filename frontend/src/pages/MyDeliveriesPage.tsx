import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Truck,
  MapPin,
  Phone,
  Navigation,
  CheckCircle2,
  Clock,
  Package,
  RefreshCw,
  KeyRound,
  AlertTriangle,
} from 'lucide-react';
import { ordersApi, OrderStatus, type Order } from '../api/orders';
import { useAuthStore } from '../store/authStore';
import { useWebSocket } from '../contexts/WebSocketContext';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

export default function MyDeliveriesPage() {
  const { user } = useAuthStore();
  const { socket, isConnected } = useWebSocket();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'ACTIVE' | 'COMPLETED'>('ACTIVE');
  const [pinEntryOrderId, setPinEntryOrderId] = useState<string | null>(null);
  const [pinValue, setPinValue] = useState('');

  const { data: deliveries = [], isLoading, refetch, isFetching } = useQuery({
    queryKey: ['my-deliveries', user?.branch?.id, user?.id],
    queryFn: () => ordersApi.getMyDeliveries(user?.branch?.id),
    refetchInterval: isConnected ? 45_000 : 12_000,
    refetchIntervalInBackground: false,
    enabled: !!user?.id,
  });

  useEffect(() => {
    if (!socket) return;
    const refresh = () => queryClient.invalidateQueries({ queryKey: ['my-deliveries'] });
    socket.on('delivery:assigned', (payload: any) => {
      refresh();
      if (payload?.message) toast.success(payload.message);
    });
    socket.on('order:status_updated', refresh);
    socket.on('delivery:confirmed', refresh);
    return () => {
      socket.off('delivery:assigned');
      socket.off('order:status_updated', refresh);
      socket.off('delivery:confirmed', refresh);
    };
  }, [socket, queryClient]);

  const completeMutation = useMutation({
    mutationFn: ({
      orderId,
      deliveryPin,
      allowUnverifiedFallback,
    }: {
      orderId: string;
      deliveryPin?: string;
      allowUnverifiedFallback?: boolean;
    }) => ordersApi.completeDriverDelivery(orderId, { deliveryPin, allowUnverifiedFallback }),
    onSuccess: (updated) => {
      setPinEntryOrderId(null);
      setPinValue('');
      toast.success(
        updated.customerConfirmedAt
          ? `Order #${updated.orderNumber} verified with Customer PIN!`
          : `Order #${updated.orderNumber} marked delivered (awaiting customer confirm).`
      );
      queryClient.invalidateQueries({ queryKey: ['my-deliveries'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to mark delivery completed');
    },
  });

  const activeDeliveries = deliveries.filter(
    (d: Order) => d.status === OrderStatus.HANDED_OVER || d.status === OrderStatus.READY
  );
  const completedDeliveries = deliveries.filter(
    (d: Order) => d.status === OrderStatus.COMPLETED
  );
  const visible = tab === 'ACTIVE' ? activeDeliveries : completedDeliveries;

  const getMapUrl = (order: Order) => {
    if (order.deliveryMapUrl) return order.deliveryMapUrl;
    if (order.deliveryLatitude != null && order.deliveryLongitude != null) {
      return `https://www.google.com/maps/dir/?api=1&destination=${order.deliveryLatitude},${order.deliveryLongitude}`;
    }
    return null;
  };

  return (
    <div className="p-4 sm:p-6 bg-gray-50 dark:bg-[#0d111a] text-gray-900 dark:text-gray-100 min-h-screen space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Truck className="w-6 h-6 text-amber-600 dark:text-[#eab308]" />
            My Deliveries
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5 flex items-center gap-2">
            <span>{user?.restaurant?.name || 'Yoni Restaurant'}</span>
            <span>•</span>
            <span className={isConnected ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''}>
              {isConnected ? 'Live Updates Connected' : 'Connecting...'}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-gray-200 dark:border-[#283044] bg-white dark:bg-[#0d111a] p-1">
            <button
              type="button"
              onClick={() => setTab('ACTIVE')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                tab === 'ACTIVE'
                  ? 'bg-amber-600 text-white'
                  : 'text-gray-600 dark:text-gray-300'
              }`}
            >
              Active ({activeDeliveries.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('COMPLETED')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                tab === 'COMPLETED'
                  ? 'bg-amber-600 text-white'
                  : 'text-gray-600 dark:text-gray-300'
              }`}
            >
              Delivered ({completedDeliveries.length})
            </button>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-9 px-3 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] rounded-xl p-12 text-center text-gray-500">
          Loading assigned deliveries...
        </div>
      ) : visible.length === 0 ? (
        <div className="bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] rounded-xl p-12 text-center space-y-2">
          <Truck className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto" />
          <h3 className="text-base font-bold text-gray-900 dark:text-white">
            {tab === 'ACTIVE' ? 'No Active Deliveries Right Now' : 'No Completed Deliveries Yet'}
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {tab === 'ACTIVE'
              ? 'Orders handed over to you from Kitchen will appear here immediately.'
              : 'Completed deliveries appear here once delivered to customers.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map((order: Order) => {
            const mapUrl = getMapUrl(order);
            return (
              <div
                key={order.id}
                className="bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] rounded-2xl p-4 flex flex-col justify-between gap-4 shadow-xs"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono font-extrabold text-sm text-gray-900 dark:text-white">
                        #{order.orderNumber}
                      </span>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {order.handedOverAt
                          ? `Picked up ${format(new Date(order.handedOverAt), 'h:mm a')}`
                          : format(new Date(order.createdAt), 'MMM dd, h:mm a')}
                      </p>
                    </div>
                    <Badge
                      className={
                        order.status === OrderStatus.COMPLETED
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-[#1e273b] dark:text-emerald-400'
                          : order.status === OrderStatus.HANDED_OVER
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      }
                    >
                      {order.status === OrderStatus.HANDED_OVER ? 'IN TRANSIT' : order.status}
                    </Badge>
                  </div>

                  <div className="p-3 rounded-xl bg-gray-50 dark:bg-[#141b2b] border border-gray-100 dark:border-[#283044] space-y-2 text-xs">
                    <div className="font-bold text-gray-900 dark:text-white">
                      {order.customerName || 'Delivery Customer'}
                    </div>
                    {order.customerPhone && (
                      <a
                        href={`tel:${order.customerPhone}`}
                        className="inline-flex items-center gap-1.5 text-amber-700 dark:text-[#eab308] font-semibold hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        {order.customerPhone}
                      </a>
                    )}
                    <div className="flex items-start gap-1.5 text-gray-700 dark:text-gray-300">
                      <MapPin className="w-3.5 h-3.5 text-amber-600 dark:text-[#eab308] shrink-0 mt-0.5" />
                      <span>{order.deliveryAddress || 'Address not provided'}</span>
                    </div>
                    {order.deliveryDriverName && (
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">
                        Rider: <strong>{order.deliveryDriverName}</strong>
                      </p>
                    )}
                  </div>

                  <div className="space-y-1 text-xs">
                    <p className="font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1">
                      <Package className="w-3.5 h-3.5" />
                      Items ({order.items?.length || 0}) • {Number(order.total).toFixed(2)} ETB ({order.paymentStatus})
                    </p>
                    <p className="text-gray-700 dark:text-gray-300 line-clamp-2">
                      {(order.items || [])
                        .map((it: any) => `${it.quantity}x ${it.menuItem?.name || 'Dish'}`)
                        .join(', ')}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-gray-100 dark:border-[#283044]">
                  {order.status === OrderStatus.COMPLETED ? (
                    <div
                      className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                        order.customerConfirmedAt
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-amber-200 dark:border-[#283044]'
                          : 'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50'
                      }`}
                    >
                      {order.customerConfirmedAt ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>Customer Approved Handover</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>Delivered — Awaiting Customer Confirm</span>
                        </>
                      )}
                    </div>
                  ) : pinEntryOrderId === order.id ? (
                    <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-[#141b2b] border border-amber-200 dark:border-[#283044] space-y-2.5">
                      <label className="text-xs font-bold text-gray-800 dark:text-white flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-amber-600 dark:text-[#eab308]" />
                        Ask Customer for 4-Digit Delivery PIN
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="e.g. 4829"
                        value={pinValue}
                        onChange={(e) => setPinValue(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#0d111a] text-center font-mono text-base font-extrabold tracking-widest text-gray-900 dark:text-white focus:outline-none focus:border-amber-500"
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          disabled={completeMutation.isPending || pinValue.length < 4}
                          onClick={() =>
                            completeMutation.mutate({
                              orderId: order.id,
                              deliveryPin: pinValue,
                            })
                          }
                          className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          {completeMutation.isPending ? 'Verifying...' : 'Verify PIN & Deliver'}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setPinEntryOrderId(null);
                            setPinValue('');
                          }}
                          className="text-xs cursor-pointer"
                        >
                          Cancel
                        </Button>
                      </div>
                      <button
                        type="button"
                        disabled={completeMutation.isPending}
                        onClick={() =>
                          completeMutation.mutate({
                            orderId: order.id,
                            allowUnverifiedFallback: true,
                          })
                        }
                        className="w-full text-center text-[11px] text-amber-700 dark:text-amber-300 hover:underline cursor-pointer pt-0.5"
                      >
                        Customer has no PIN? Mark delivered (requires customer approval on /track)
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      {mapUrl && (
                        <a
                          href={mapUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#141b2b] text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-[#1e273b] text-xs font-semibold"
                        >
                          <Navigation className="w-3.5 h-3.5 text-amber-600 dark:text-[#eab308]" />
                          Navigate
                        </a>
                      )}

                      <Button
                        type="button"
                        disabled={completeMutation.isPending}
                        onClick={() => {
                          if (order.hasDeliveryPin) {
                            setPinEntryOrderId(order.id);
                            setPinValue('');
                          } else {
                            completeMutation.mutate({
                              orderId: order.id,
                              allowUnverifiedFallback: true,
                            });
                          }
                        }}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {order.hasDeliveryPin ? 'Enter Customer PIN & Deliver' : 'Mark Delivered'}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
