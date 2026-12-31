import { useState, useEffect, useRef, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ordersApi, type Order, OrderStatus } from '../api/orders';
import { useAuthStore } from '../store/authStore';
import { useWebSocket } from '../contexts/WebSocketContext';
import { useSmartPollInterval } from '../hooks/useSmartPollInterval';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import {
  KitchenHistoryModal,
  DeliveryHandoverModal,
  KitchenPrintModal,
} from '../components/kitchen/KitchenModals';
import {
  Clock,
  ChefHat,
  CheckCircle,
  Bell,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Printer,
  AlertTriangle,
  User,
  CheckCircle2,
  Sparkles,
  Utensils,
  History,
  RotateCcw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

const STATUS_COLORS = {
  [OrderStatus.PENDING]: 'bg-rose-50/70 border-rose-300 shadow-rose-100/50',
  [OrderStatus.PREPARING]: 'bg-amber-50/70 border-amber-300 shadow-amber-100/50',
  [OrderStatus.READY]: 'bg-emerald-50/70 border-emerald-300 shadow-emerald-100/50',
};

const STATUS_HEADER_COLORS = {
  [OrderStatus.PENDING]: 'bg-rose-600',
  [OrderStatus.PREPARING]: 'bg-amber-600',
  [OrderStatus.READY]: 'bg-emerald-600',
};

const STATUS_LABELS = {
  [OrderStatus.PENDING]: 'New Orders (Incoming)',
  [OrderStatus.PREPARING]: 'In Prep (Cooking)',
  [OrderStatus.READY]: 'Ready for Pickup (Pass)',
};

export default function KitchenPage() {
  const { user } = useAuthStore();
  const { socket, isConnected } = useWebSocket();
  const queryClient = useQueryClient();

  const [currentTime, setCurrentTime] = useState(new Date());
  const [deliveryHandoverOrder, setDeliveryHandoverOrder] = useState<Order | null>(null);
  const [driverNameInput, setDriverNameInput] = useState('');
  const [driverIdInput, setDriverIdInput] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [printOrder, setPrintOrder] = useState<Order | null>(null);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'DINE_IN' | 'TAKEAWAY'>('ALL');

  const previousPendingCount = useRef(0);

  // Self-contained high-quality restaurant audio chime
  const playKitchenChime = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      // Dual-tone restaurant bell chime (A5 -> E6)
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1320, now + 0.12);

      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.65);
    } catch (err) {
      console.warn('Audio chime could not be played:', err);
    }
  }, [soundEnabled]);

  // Update clock every 10 seconds for live ticking timers
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const kitchenPollInterval = useSmartPollInterval(45_000, 10_000);

  // Fetch active kitchen orders
  const { data, isLoading } = useQuery({
    queryKey: ['kitchen-orders', user?.branch?.id],
    queryFn: () =>
      ordersApi.getOrders({
        branchId: user?.branch?.id,
        limit: 150,
      }),
    refetchInterval: kitchenPollInterval, // Slow fallback when WebSocket connected
    refetchIntervalInBackground: false,
    enabled: !!user?.branch?.id,
  });

  // Fetch recent history (SERVED or COMPLETED orders from today)
  const { data: historyData } = useQuery({
    queryKey: ['kitchen-orders-history', user?.branch?.id],
    queryFn: () =>
      ordersApi.getOrders({
        branchId: user?.branch?.id,
        limit: 15,
      }),
    enabled: isHistoryOpen && !!user?.branch?.id,
  });

  const { data: drivers = [] } = useQuery({
    queryKey: ['kitchen-drivers', user?.branch?.id],
    queryFn: () => ordersApi.getDrivers(user?.branch?.id),
    enabled: !!user?.branch?.id,
  });

  const orders = data?.data || [];
  const historyOrders = (historyData?.data || []).filter(
    (o: Order) =>
      o.status === OrderStatus.HANDED_OVER ||
      o.status === OrderStatus.SERVED ||
      o.status === OrderStatus.COMPLETED
  );

  // Real-time WebSocket listeners
  useEffect(() => {
    if (!socket) return;

    const handleOrderCreated = (payload: any) => {
      console.log('⚡ Kitchen received real-time order:created:', payload);
      queryClient.invalidateQueries({ queryKey: ['kitchen-orders'] });
      playKitchenChime();
      const tableText = payload.order?.table?.number
        ? `Table ${payload.order.table.number}`
        : payload.order?.type || 'Order';
      toast.custom(
        (t) => (
          <div
            className={`${
              t.visible ? 'animate-enter' : 'animate-leave'
            } max-w-md w-full bg-rose-600 text-white shadow-xl rounded-xl pointer-events-auto flex ring-1 ring-black ring-opacity-5 p-4 items-center gap-3`}
          >
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
              <ChefHat className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1">
              <p className="text-xs uppercase font-extrabold tracking-wider text-rose-100">New Order Alert</p>
              <p className="text-base font-bold text-white">
                #{payload.order?.orderNumber ? payload.order.orderNumber.slice(-8) : 'NEW'} • {tableText}
              </p>
            </div>
          </div>
        ),
        { duration: 5000 }
      );
    };

    const handleStatusUpdated = (payload: any) => {
      console.log('⚡ Kitchen received order:status_updated:', payload);
      queryClient.invalidateQueries({ queryKey: ['kitchen-orders'] });
      queryClient.invalidateQueries({ queryKey: ['kitchen-orders-history'] });
    };

    socket.on('order:created', handleOrderCreated);
    socket.on('order:status_updated', handleStatusUpdated);

    return () => {
      socket.off('order:created', handleOrderCreated);
      socket.off('order:status_updated', handleStatusUpdated);
    };
  }, [socket, queryClient, playKitchenChime]);

  // Update order status mutation
  const updateStatusMutation = useMutation({
    mutationFn: ({
      orderId,
      status,
      deliveryDriverName,
      deliveryDriverId,
    }: {
      orderId: string;
      status: OrderStatus;
      deliveryDriverName?: string;
      deliveryDriverId?: string;
    }) => ordersApi.updateOrderStatus(orderId, status, deliveryDriverName, deliveryDriverId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['kitchen-orders'] });
      queryClient.invalidateQueries({ queryKey: ['kitchen-orders-history'] });
      if (variables.status === OrderStatus.READY) {
        toast.success('Order marked READY! Waiter / counter notified.');
      } else if (variables.status === OrderStatus.HANDED_OVER) {
        toast.success(
          variables.deliveryDriverName
            ? `Handed over to driver: ${variables.deliveryDriverName}`
            : 'Handed over from kitchen! Now with waiter / delivery rider.'
        );
        setDeliveryHandoverOrder(null);
        setDriverNameInput('');
        setDriverIdInput('');
      } else if (variables.status === OrderStatus.SERVED) {
        toast.success('Order marked as served!');
      } else {
        toast.success('Order status updated');
      }
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update order status');
    },
  });

  // Re-notify waiter mutation
  const notifyWaiterMutation = useMutation({
    mutationFn: (orderId: string) => ordersApi.notifyWaiter(orderId),
    onSuccess: () => {
      toast.success('Buzzer sent to server again!');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to notify server');
    },
  });

  // Filter active orders
  const activeOrders = orders.filter((order: Order) => {
    const isKitchenStatus =
      order.status === OrderStatus.PENDING ||
      order.status === OrderStatus.CONFIRMED ||
      order.status === OrderStatus.PREPARING ||
      order.status === OrderStatus.READY;

    if (!isKitchenStatus) return false;
    if (typeFilter === 'DINE_IN') return order.type === 'DINE_IN';
    if (typeFilter === 'TAKEAWAY') return order.type !== 'DINE_IN';
    return true;
  });

  const ordersByStatus = {
    [OrderStatus.PENDING]: activeOrders.filter(
      (o: Order) => o.status === OrderStatus.PENDING || o.status === OrderStatus.CONFIRMED
    ),
    [OrderStatus.PREPARING]: activeOrders.filter((o: Order) => o.status === OrderStatus.PREPARING),
    [OrderStatus.READY]: activeOrders.filter((o: Order) => o.status === OrderStatus.READY),
  };

  // Trigger audio on new pending orders count increase
  useEffect(() => {
    const pendingCount = ordersByStatus[OrderStatus.PENDING].length;
    if (pendingCount > previousPendingCount.current && previousPendingCount.current > 0) {
      playKitchenChime();
    }
    previousPendingCount.current = pendingCount;
  }, [ordersByStatus, playKitchenChime]);

  // Elapsed wait time formatting
  const getTimeElapsed = (createdAt: string) => {
    const orderTime = new Date(createdAt);
    const diffMs = currentTime.getTime() - orderTime.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return '< 1m';
    if (diffMins < 60) return `${diffMins}m`;
    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return `${hours}h ${mins}m`;
  };

  const getUrgencyConfig = (createdAt: string) => {
    const diffMins = Math.floor((currentTime.getTime() - new Date(createdAt).getTime()) / 60000);
    if (diffMins >= 25) {
      return {
        badgeClass: 'bg-red-600 text-white animate-pulse font-extrabold',
        borderClass: 'border-red-500 ring-2 ring-red-400/40',
        label: 'URGENT (25m+)',
      };
    }
    if (diffMins >= 15) {
      return {
        badgeClass: 'bg-amber-500 text-white font-bold',
        borderClass: 'border-amber-400',
        label: 'Delayed (15m+)',
      };
    }
    return {
      badgeClass: 'bg-emerald-100 text-emerald-800 font-semibold',
      borderClass: 'border-emerald-300',
      label: 'Normal',
    };
  };

  // Toggle local strike-through for checked dish items during prep
  const toggleItemCheck = (itemKey: string) => {
    setCheckedItems((prev) => ({
      ...prev,
      [itemKey]: !prev[itemKey],
    }));
  };

  // Toggle Fullscreen mode
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  return (
    <div className="min-h-screen md:h-screen w-full max-w-full overflow-x-hidden flex flex-col bg-gray-100/90 dark:bg-[#0d111a] text-gray-900 dark:text-gray-100 font-sans select-none">
      {/* Top Header / Kitchen Control Bar */}
      <header className="bg-white dark:bg-[#0d111a] border-b border-gray-200 dark:border-[#283044] px-2.5 sm:px-6 py-2 sm:py-3 shadow-xs shrink-0 w-full max-w-full overflow-x-hidden">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 sm:gap-3.5 w-full">
          {/* Row 1: Identity & Live Orders Badge */}
          <div className="flex items-center justify-between md:justify-start gap-2 w-full md:w-auto">
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h1 className="text-sm sm:text-lg font-black text-gray-900 dark:text-white tracking-tight">Kitchen Display</h1>
                <span
                  className={`inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-bold ${
                    isConnected ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-400' : 'bg-gray-100 dark:bg-[#141b2b] text-gray-600 dark:text-gray-400'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full mr-1 ${
                      isConnected ? 'bg-emerald-500 animate-ping' : 'bg-gray-400'
                    }`}
                  />
                  {isConnected ? 'Live WebSocket' : 'Connecting'}
                </span>
              </div>
              <p className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 font-medium">
                {user?.branch?.name || 'Main Kitchen'} • {activeOrders.length} active tickets
              </p>
            </div>
          </div>

          {/* Row 2: Order Type Quick Filter */}
          <div className="flex items-center bg-gray-100 dark:bg-[#141b2b] p-0.5 sm:p-1 rounded-lg border border-gray-200 dark:border-[#283044] text-xs font-bold overflow-x-auto no-scrollbar w-full md:w-auto">
            <button
              onClick={() => setTypeFilter('ALL')}
              className={`flex-1 md:flex-initial px-2 sm:px-3 py-1 rounded-md transition-all cursor-pointer whitespace-nowrap text-[11px] sm:text-xs ${
                typeFilter === 'ALL' ? 'bg-white dark:bg-[#1e273b] text-gray-900 dark:text-[#eab308] shadow-2xs font-extrabold' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              All Tickets ({orders.filter((o) => ['PENDING', 'PREPARING', 'READY'].includes(o.status)).length})
            </button>
            <button
              onClick={() => setTypeFilter('DINE_IN')}
              className={`flex-1 md:flex-initial px-2 sm:px-3 py-1 rounded-md transition-all cursor-pointer whitespace-nowrap text-[11px] sm:text-xs ${
                typeFilter === 'DINE_IN' ? 'bg-white dark:bg-[#1e273b] text-gray-900 dark:text-[#eab308] shadow-2xs font-extrabold' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              Dine-In
            </button>
            <button
              onClick={() => setTypeFilter('TAKEAWAY')}
              className={`flex-1 md:flex-initial px-2 sm:px-3 py-1 rounded-md transition-all cursor-pointer whitespace-nowrap text-[11px] sm:text-xs ${
                typeFilter === 'TAKEAWAY' ? 'bg-white dark:bg-[#1e273b] text-gray-900 dark:text-[#eab308] shadow-2xs font-extrabold' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              Takeout / Delivery
            </button>
          </div>

          {/* Row 3: Controls & Live Clock (Guaranteed 100% fit on mobile, no cut-off!) */}
          <div className="flex items-center justify-between md:justify-end gap-1.5 sm:gap-2.5 w-full md:w-auto">
            <div className="flex items-center gap-1 sm:gap-1.5">
              {/* Audio Toggle & Test */}
              <div className="flex items-center bg-gray-50 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] rounded-lg p-0.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSoundEnabled(!soundEnabled)}
                  className={`h-7 sm:h-8 px-1.5 sm:px-2 text-[11px] sm:text-xs font-semibold gap-1 cursor-pointer ${
                    soundEnabled ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60' : 'text-gray-500 dark:text-gray-400'
                  }`}
                  title={soundEnabled ? 'Sound is ON (Click to Mute)' : 'Sound is MUTED (Click to Enable)'}
                >
                  {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span className="hidden xs:inline">{soundEnabled ? 'Chime ON' : 'Muted'}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={playKitchenChime}
                  className="h-7 sm:h-8 w-6 sm:w-7 p-0 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white cursor-pointer"
                  title="Test Audio Chime"
                >
                  <Bell className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </Button>
              </div>

              {/* Recently Completed / Recall Drawer */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsHistoryOpen(true)}
                className="h-7 sm:h-8 px-2 sm:px-2.5 text-[11px] sm:text-xs font-semibold border-gray-300 dark:border-[#283044] text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#141b2b] gap-1 shadow-2xs cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
                <span>Recall</span>
              </Button>

              {/* Theme Toggle */}
              <ThemeToggle size="sm" className="h-7 sm:h-8 w-7 sm:w-8 p-0 border border-gray-300 dark:border-[#283044]" />

              {/* Fullscreen Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={toggleFullscreen}
                className="h-7 sm:h-8 w-7 sm:w-8 p-0 border-gray-300 dark:border-[#283044] text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#141b2b] shadow-2xs cursor-pointer"
                title="Toggle Fullscreen Mode"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </Button>
            </div>

            {/* Live Clock: Always fits fully, compact & never cut off */}
            <div className="text-right pl-2 border-l border-gray-200 dark:border-[#283044] shrink-0 min-w-[70px]">
              <p className="text-xs sm:text-sm font-black text-gray-900 dark:text-white leading-tight whitespace-nowrap">
                {format(currentTime, 'HH:mm:ss')}
              </p>
              <p className="text-[9px] sm:text-[10px] font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap leading-tight mt-0.5">
                {format(currentTime, 'EEE, MMM d')}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main 3-Column Kanban Board */}
      <div className="flex-1 p-3 sm:p-4 overflow-y-auto md:overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="animate-spin rounded-full h-14 w-14 border-4 border-amber-200 border-t-amber-600 mx-auto mb-4" />
              <p className="text-base font-bold text-gray-700 dark:text-gray-300">Connecting to Kitchen Stream...</p>
            </div>
          </div>
        ) : activeOrders.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center bg-white dark:bg-[#0d111a] p-12 rounded-2xl border border-gray-200 dark:border-[#283044] shadow-sm max-w-md">
              <div className="w-20 h-20 rounded-full bg-emerald-50 dark:bg-[#141b2b] border border-emerald-200 dark:border-[#283044] flex items-center justify-center mx-auto mb-4">
                <Sparkles className="w-10 h-10 text-amber-600 dark:text-[#eab308]" />
              </div>
              <h3 className="text-2xl font-black text-gray-900 dark:text-white mb-1">Kitchen All Clear!</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                No active tickets in queue. Incoming orders from tables, POS, and waiters will chime here instantly.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col md:grid md:grid-cols-3 gap-3.5 sm:gap-4 md:h-full md:min-h-0 pb-6 md:pb-0">
            {[OrderStatus.PENDING, OrderStatus.PREPARING, OrderStatus.READY].map((status) => {
              const columnOrders = ordersByStatus[status as keyof typeof ordersByStatus];

              return (
                <div
                  key={status}
                  className="flex flex-col h-[480px] sm:h-[520px] md:h-full min-h-0 bg-white dark:bg-[#0d111a] rounded-xl shadow-xs border border-gray-200 dark:border-[#283044] overflow-hidden shrink-0 md:shrink"
                >
                  {/* Column Header */}
                  <div className={`${STATUS_HEADER_COLORS[status as keyof typeof STATUS_HEADER_COLORS]} px-4 py-3 shrink-0`}>
                    <div className="flex items-center justify-between text-white">
                      <h2 className="text-sm font-extrabold uppercase tracking-wide">
                        {STATUS_LABELS[status as keyof typeof STATUS_LABELS]}
                      </h2>
                      <span className="bg-white/20 text-white font-black text-xs px-2.5 py-0.5 rounded-full border border-white/25">
                        {columnOrders.length}
                      </span>
                    </div>
                  </div>

                  {/* Cards Scrollable Column */}
                  <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0 bg-gray-50/60 dark:bg-[#0d111a]/60 divide-y divide-gray-100 dark:divide-[#283044]">
                    {columnOrders.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-full min-h-[140px] text-gray-400 dark:text-gray-500 text-xs font-semibold gap-1">
                        <CheckCircle2 className="w-8 h-8 text-gray-300 dark:text-gray-600" />
                        <span>No tickets in this station</span>
                      </div>
                    ) : (
                      columnOrders.map((order: Order) => {
                        const urgency = getUrgencyConfig(order.createdAt);
                        const tableText = order.table?.number
                          ? `Table ${order.table.number}`
                          : order.type === 'DELIVERY'
                          ? 'Delivery'
                          : order.type === 'DINE_IN'
                          ? 'Dine-In'
                          : 'Takeaway';
                        const serverName = order.createdBy
                          ? `${order.createdBy.firstName || ''} ${order.createdBy.lastName || ''}`.trim() || 'Floor Staff'
                          : order.customerName
                          ? `Online (${order.customerName})`
                          : 'Online Pre-Paid';
                        const items = order.items || [];

                        return (
                          <Card
                            key={order.id}
                            className={`bg-white dark:bg-[#0d111a] border-2 rounded-xl p-3.5 shadow-sm transition-all hover:shadow-md ${
                              urgency.borderClass
                            }`}
                          >
                            {/* Ticket Header */}
                            <div className="flex items-start justify-between pb-2.5 mb-2.5 border-b border-gray-100 dark:border-[#283044]">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="inline-flex items-center px-2.5 py-1 rounded-md text-sm font-extrabold bg-amber-500 text-white shadow-2xs">
                                    {tableText}
                                  </span>
                                  <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                                    #{order.orderNumber ? order.orderNumber.slice(-8) : order.id.slice(0, 8)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 font-medium mt-1">
                                  <User className="w-3.5 h-3.5 text-gray-400 dark:text-gray-500" />
                                  <span>Server: <strong className="text-gray-900 dark:text-white">{serverName}</strong></span>
                                </div>
                              </div>

                              {/* Elapsed Timer */}
                              <div className="text-right">
                                <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${urgency.badgeClass}`}>
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>{getTimeElapsed(order.createdAt)}</span>
                                </div>
                                <p className="text-[10px] text-gray-400 dark:text-gray-500 font-medium mt-0.5">
                                  {items.length} {items.length === 1 ? 'dish' : 'dishes'}
                                </p>
                              </div>
                            </div>

                            {/* Special Instructions Warning Banner */}
                            {(order.specialInstructions || order.notes) && (
                              <div className="mb-3 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-700/50 flex items-start gap-2">
                                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                <div className="text-xs font-bold text-amber-900 dark:text-amber-200 leading-snug">
                                  {order.specialInstructions || order.notes}
                                </div>
                              </div>
                            )}

                            {/* Order Items (Click to Check Off) */}
                            <div className="space-y-1.5 mb-3.5">
                              {items.map((item: any, idx: number) => {
                                const itemKey = `${order.id}-${item.id || idx}`;
                                const isChecked = !!checkedItems[itemKey];
                                return (
                                  <div
                                    key={item.id || idx}
                                    onClick={() => toggleItemCheck(itemKey)}
                                    className={`p-2 rounded-lg border text-xs cursor-pointer transition-all flex items-start justify-between ${
                                      isChecked
                                        ? 'bg-emerald-50/80 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40 text-gray-400 dark:text-gray-500 line-through'
                                        : 'bg-gray-50/80 dark:bg-[#141b2b] border-gray-200/80 dark:border-[#283044] text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-[#141b2b]'
                                    }`}
                                    title="Click to check off item"
                                  >
                                    <div className="flex items-start gap-2 flex-1">
                                      <span
                                        className={`inline-block w-5 h-5 rounded-md text-center text-xs font-black leading-5 shrink-0 ${
                                          isChecked ? 'bg-emerald-600 text-white' : 'bg-gray-900 dark:bg-[#283044] text-white'
                                        }`}
                                      >
                                        {item.quantity}
                                      </span>
                                      <div>
                                        <div className="font-bold flex items-center gap-1.5 flex-wrap">
                                          <span className="text-gray-900 dark:text-white">
                                            {item.menuItem?.name || item.name || 'Dish'}
                                            {item.variantName ? ` (${item.variantName})` : ''}
                                          </span>
                                          {item.menuItem?.isSpicy && (
                                            <span className="text-[10px] px-1 bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-400 font-bold rounded">
                                              Spicy
                                            </span>
                                          )}
                                          {item.menuItem?.preparationTime && (
                                            <span className="text-[10px] text-gray-400 dark:text-gray-500 font-normal">
                                              ~{item.menuItem.preparationTime}m
                                            </span>
                                          )}
                                        </div>
                                        {Array.isArray(item.addons) && item.addons.length > 0 && (
                                          <p className="text-[11px] text-amber-700 dark:text-[#eab308] font-medium mt-0.5">
                                            + {item.addons.map((a: any) => (typeof a === 'string' ? a : a.name)).join(', ')}
                                          </p>
                                        )}
                                        {item.notes && (
                                          <p className="text-[11px] text-amber-800 dark:text-amber-300 italic mt-0.5 font-medium">
                                            Note: {item.notes}
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                    <div className="shrink-0 ml-2">
                                      {isChecked ? (
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                      ) : (
                                        <div className="w-4 h-4 rounded border border-gray-300 dark:border-[#283044]" />
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Ticket Action Buttons Based on Status */}
                            <div className="pt-2 border-t border-gray-100 dark:border-[#283044] flex items-center gap-2">
                              {/* 1. New Orders Column Action */}
                              {status === OrderStatus.PENDING && (
                                <Button
                                  className="w-full h-9 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-2xs gap-1.5 cursor-pointer"
                                  onClick={() =>
                                    updateStatusMutation.mutate({
                                      orderId: order.id,
                                      status: OrderStatus.PREPARING,
                                    })
                                  }
                                  disabled={updateStatusMutation.isPending}
                                >
                                  <ChefHat className="w-4 h-4" />
                                  <span>Start Cooking</span>
                                </Button>
                              )}

                              {/* 2. Preparing Column Actions */}
                              {status === OrderStatus.PREPARING && (
                                <>
                                  <Button
                                    className="flex-1 h-9 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs gap-1.5 cursor-pointer"
                                    onClick={() =>
                                      updateStatusMutation.mutate({
                                        orderId: order.id,
                                        status: OrderStatus.READY,
                                      })
                                    }
                                    disabled={updateStatusMutation.isPending}
                                  >
                                    <CheckCircle className="w-4 h-4" />
                                    <span>Food Ready! (Notify Server)</span>
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setPrintOrder(order)}
                                    className="h-9 px-2.5 text-xs text-gray-700 border-gray-300 hover:bg-gray-100 cursor-pointer"
                                    title="Print Kitchen Ticket Chit"
                                  >
                                    <Printer className="w-3.5 h-3.5" />
                                  </Button>
                                </>
                              )}

                              {/* 3. Ready Column Actions (Clearable, Re-Ring, Recall) */}
                              {status === OrderStatus.READY && (
                                <>
                                  {/* Kitchen Handover: gives order to Waiter / Delivery Rider / Counter (NOT customer-delivered yet) */}
                                  <Button
                                    className="flex-1 h-9 text-xs font-extrabold bg-green-700 hover:bg-green-800 text-white shadow-2xs gap-1.5 cursor-pointer"
                                    onClick={() => {
                                      if (order.type === 'DELIVERY') {
                                        setDriverIdInput(order.deliveryDriverId || '');
                                        setDriverNameInput(order.deliveryDriverName || '');
                                        setDeliveryHandoverOrder(order);
                                      } else {
                                        updateStatusMutation.mutate({
                                          orderId: order.id,
                                          status: OrderStatus.HANDED_OVER,
                                        });
                                      }
                                    }}
                                    disabled={updateStatusMutation.isPending}
                                    title={
                                      order.type === 'DELIVERY'
                                        ? 'Hand packed bag to delivery rider (clears from KDS pass)'
                                        : order.type === 'TAKEAWAY' || order.type === 'ONLINE'
                                        ? 'Hand packed order to front counter'
                                        : 'Hand plated food to waiter (waiter confirms delivered to table)'
                                    }
                                  >
                                    <CheckCircle2 className="w-4 h-4" />
                                    <span>
                                      {order.type === 'DELIVERY'
                                        ? 'Hand to Delivery'
                                        : order.type === 'TAKEAWAY' || order.type === 'ONLINE'
                                        ? 'Hand to Counter'
                                        : 'Hand to Waiter'}
                                    </span>
                                  </Button>

                                  {/* Re-ring waiter */}
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => notifyWaiterMutation.mutate(order.id)}
                                    disabled={notifyWaiterMutation.isPending}
                                    className="h-9 px-2.5 text-xs font-bold text-amber-700 border-amber-300 hover:bg-amber-50 gap-1 cursor-pointer"
                                    title="Re-ring Server buzzer"
                                  >
                                    <Bell className="w-3.5 h-3.5 text-amber-600" />
                                    <span>Ring</span>
                                  </Button>

                                  {/* Recall back to preparing */}
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                      updateStatusMutation.mutate({
                                        orderId: order.id,
                                        status: OrderStatus.PREPARING,
                                      })
                                    }
                                    className="h-9 px-2 text-xs text-gray-500 hover:text-gray-900 hover:bg-gray-100 cursor-pointer"
                                    title="Recall back to Cooking"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </Card>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <KitchenHistoryModal
        open={isHistoryOpen}
        onOpenChange={setIsHistoryOpen}
        historyOrders={historyOrders}
        onRecallOrder={(orderId) => {
          updateStatusMutation.mutate({
            orderId,
            status: OrderStatus.PREPARING,
          });
          setIsHistoryOpen(false);
        }}
      />

      <DeliveryHandoverModal
        order={deliveryHandoverOrder}
        driverNameInput={driverNameInput}
        setDriverNameInput={setDriverNameInput}
        driverIdInput={driverIdInput}
        setDriverIdInput={setDriverIdInput}
        drivers={drivers}
        isPending={updateStatusMutation.isPending}
        onClose={() => {
          setDeliveryHandoverOrder(null);
          setDriverNameInput('');
          setDriverIdInput('');
        }}
        onSubmit={(orderId, deliveryDriverName, deliveryDriverId) =>
          updateStatusMutation.mutate({
            orderId,
            status: OrderStatus.HANDED_OVER,
            deliveryDriverName,
            deliveryDriverId,
          })
        }
      />

      <KitchenPrintModal
        order={printOrder}
        branchName={user?.restaurant?.name || 'Yoni Restaurant'}
        onClose={() => setPrintOrder(null)}
      />
    </div>
  );
}
