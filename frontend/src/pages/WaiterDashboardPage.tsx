import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { WaiterChartsGrid } from '../components/dashboard/WaiterChartsGrid';
import { WaiterReconciliationSection } from '../components/dashboard/WaiterReconciliationSection';
import {
  WaiterOrderDetailsModal,
  WaiterShiftHandoverModal,
} from '../components/dashboard/WaiterModals';
import {
  Bell,
  ShoppingBag,
  Users,
  Clock,
  ChefHat,
  CheckCircle,
  TrendingUp,
  AlertCircle,
  DollarSign,
  ArrowRight,
  RefreshCw,
  CreditCard,
  Banknote,
  Utensils,
  Sparkles,
  Award,
  Smartphone,
  ArrowDownToLine,
} from 'lucide-react';
import { format } from 'date-fns';
import { useActiveCalls } from '../hooks/useWaiterCalls';
import { useBillRequestNotifications } from '../hooks/useBillRequestNotifications';
import { useAuthStore } from '../store/authStore';
import { useDemoModeStore } from '../store/demoModeStore';
import { useSmartPollInterval } from '../hooks/useSmartPollInterval';
import { ordersApi, OrderStatus, type Order } from '../api/orders';
import { tablesApi, TableStatus, type Table } from '../api/tables';
import {
  WAITER_DEMO_STATS as DEMO_DATA,
  WAITER_DEMO_PAID_ORDERS as DEMO_PAID_ORDERS,
  WAITER_DEMO_TABLES as DEMO_TABLES,
  WAITER_DEMO_ACTIVE_ORDERS as DEMO_ACTIVE_ORDERS,
} from '../data/demo/waiterDemoData';

export default function WaiterDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { calls } = useActiveCalls(false);

  // Enable real-time bill request notifications
  useBillRequestNotifications();

  // Period selector: today | week | month
  const [selectedPeriod, setSelectedPeriod] = useState<'today' | 'week' | 'month'>('today');

  // Global Demo vs Live DB mode
  const { isDemoMode: showcaseMode, toggleDemoMode } = useDemoModeStore();
  const waiterPollInterval = useSmartPollInterval(60_000, 20_000);
  const waiterOrdersPollInterval = useSmartPollInterval(45_000, 15_000);

  // Fetch waiter personal stats from API
  const {
    data: liveStatsData,
    refetch: refetchStats,
    isFetching: isStatsFetching,
  } = useQuery({
    queryKey: ['waiter-my-stats'],
    queryFn: () => ordersApi.getMyStats(),
    enabled: !showcaseMode,
    refetchInterval: waiterPollInterval,
    refetchIntervalInBackground: false,
  });

  // Fetch live waiter paid orders from API
  const {
    data: livePaidOrdersData,
    refetch: refetchPaidOrders,
  } = useQuery({
    queryKey: ['waiter-paid-orders', user?.id, selectedPeriod],
    queryFn: () =>
      ordersApi.getOrders({
        branchId: user?.branch?.id,
        waiterId: user?.id,
        paymentStatus: 'PAID',
        limit: 100,
      }),
    enabled: !!user?.id && !showcaseMode,
    refetchInterval: waiterPollInterval,
    refetchIntervalInBackground: false,
  });

  // Fetch live tables
  const { data: tablesData } = useQuery({
    queryKey: ['tables', user?.branch?.id],
    queryFn: () => tablesApi.getTables(user?.branch?.id),
    enabled: !!user?.branch?.id && !showcaseMode,
    refetchInterval: waiterPollInterval,
    refetchIntervalInBackground: false,
  });

  // Fetch live active orders
  const { data: activeOrdersData } = useQuery({
    queryKey: ['waiter-active-orders', user?.branch?.id, user?.id],
    queryFn: () =>
      ordersApi.getOrders({
        branchId: user?.branch?.id,
        waiterId: user?.id,
        limit: 10,
      }),
    enabled: !!user?.branch?.id && !!user?.id && !showcaseMode,
    refetchInterval: waiterOrdersPollInterval,
    refetchIntervalInBackground: false,
  });

  // Strictly separate Demo vs Live DB mode (never substitute demo rows in Live mode)
  const isDisplayingDemo = showcaseMode;

  // Effective stats for current period
  const effectiveStats = useMemo(() => {
    if (!isDisplayingDemo) {
      const live = liveStatsData?.[selectedPeriod];
      const liveOrders = livePaidOrdersData?.data || [];

      // Filter live paid orders by selectedPeriod for accurate breakdowns
      const now = new Date();
      const periodFiltered = liveOrders.filter((o: any) => {
        if (!o.createdAt) return false;
        const dt = new Date(o.createdAt);
        if (selectedPeriod === 'today') {
          return dt.toDateString() === now.toDateString();
        }
        const days = selectedPeriod === 'week' ? 7 : 30;
        return now.getTime() - dt.getTime() <= days * 24 * 60 * 60 * 1000;
      });

      // Group payments cleanly by method
      const methodMap: Record<string, number> = {};
      let paymentSum = 0;
      periodFiltered.forEach((o: any) => {
        const m = (o.paymentMethod || 'CASH').replace(/_/g, ' ');
        const amt = Number(o.total || 0);
        methodMap[m] = (methodMap[m] || 0) + amt;
        paymentSum += amt;
      });
      const palette = ['#00A3E0', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899'];
      const payments = Object.entries(methodMap).map(([name, value], idx) => ({
        name,
        value,
        percentage: paymentSum > 0 ? Math.round((value / paymentSum) * 100) : 0,
        color: palette[idx % palette.length],
      }));

      // Group dishes from live paid orders
      const dishMap: Record<string, { name: string; orders: number; revenue: number }> = {};
      periodFiltered.forEach((o: any) => {
        o.items?.forEach((it: any) => {
          const name = it.menuItem?.name || 'Dish';
          if (!dishMap[name]) dishMap[name] = { name, orders: 0, revenue: 0 };
          const qty = Number(it.quantity || 1);
          dishMap[name].orders += qty;
          dishMap[name].revenue += Number(it.subtotal || (it.price || 0) * qty);
        });
      });
      const dishes = Object.values(dishMap).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

      // Group trend by hour/day
      const bucketMap: Record<string, { time: string; sales: number; tips: number; orders: number }> = {};
      periodFiltered.forEach((o: any) => {
        const dt = new Date(o.createdAt);
        const label =
          selectedPeriod === 'today'
            ? `${String(dt.getHours()).padStart(2, '0')}:00`
            : format(dt, 'EEE d');
        if (!bucketMap[label]) bucketMap[label] = { time: label, sales: 0, tips: 0, orders: 0 };
        bucketMap[label].sales += Number(o.total || 0);
        bucketMap[label].orders += 1;
      });
      const trend = Object.values(bucketMap);

      return {
        paidOrdersCount: live?.paidOrdersCount || 0,
        totalSales: live?.totalSales || 0,
        totalTips: live?.totalTips || 0,
        tipsCount: live?.tipsCount || 0,
        paidTips: live?.paidTips || 0,
        pendingTips: live?.pendingTips || 0,
        salesChange: live?.paidOrdersCount ? 'Live DB' : '0%',
        avgTicket: live?.paidOrdersCount ? Math.round(live.totalSales / live.paidOrdersCount) : 0,
        avgServiceTime: live?.paidOrdersCount ? 'Live' : '—',
        satisfactionRate: live?.paidOrdersCount ? '100%' : '—',
        trend,
        payments,
        dishes,
      };
    }
    return DEMO_DATA[selectedPeriod];
  }, [isDisplayingDemo, liveStatsData, livePaidOrdersData, selectedPeriod]);

  // Effective paid orders list
  const effectivePaidOrders = useMemo(() => {
    if (!isDisplayingDemo) {
      return livePaidOrdersData?.data || [];
    }
    return DEMO_PAID_ORDERS;
  }, [isDisplayingDemo, livePaidOrdersData]);

  // Filter for paid orders table: 'all' | 'cash' | 'transfer' | 'telebirr' | 'cbe'
  const [paymentTypeFilter, setPaymentTypeFilter] = useState<'all' | 'cash' | 'transfer' | 'telebirr' | 'cbe'>('all');
  const [isHandoverModalOpen, setIsHandoverModalOpen] = useState(false);
  const [selectedOrderForDetails, setSelectedOrderForDetails] = useState<any | null>(null);
  const [isOrderDetailsOpen, setIsOrderDetailsOpen] = useState(false);

  // Cash vs Transfer Reconciliation breakdowns (for Cashier Handover)
  const cashOrders = useMemo(() => {
    return effectivePaidOrders.filter((o: any) => o.paymentMethod?.toUpperCase() === 'CASH');
  }, [effectivePaidOrders]);

  const transferOrders = useMemo(() => {
    return effectivePaidOrders.filter((o: any) => o.paymentMethod && o.paymentMethod?.toUpperCase() !== 'CASH');
  }, [effectivePaidOrders]);

  const telebirrOrders = useMemo(() => {
    return effectivePaidOrders.filter((o: any) => o.paymentMethod?.toUpperCase() === 'TELEBIRR');
  }, [effectivePaidOrders]);

  const cbeOrders = useMemo(() => {
    return effectivePaidOrders.filter((o: any) => o.paymentMethod?.toUpperCase()?.includes('CBE'));
  }, [effectivePaidOrders]);

  const totalCashAmount = useMemo(() => {
    return cashOrders.reduce((sum: number, o: any) => sum + Number(o.total || 0), 0);
  }, [cashOrders]);

  const totalTransferAmount = useMemo(() => {
    return transferOrders.reduce((sum: number, o: any) => sum + Number(o.total || 0), 0);
  }, [transferOrders]);

  const totalTelebirrAmount = useMemo(() => {
    return telebirrOrders.reduce((sum: number, o: any) => sum + Number(o.total || 0), 0);
  }, [telebirrOrders]);

  const totalCbeAmount = useMemo(() => {
    return cbeOrders.reduce((sum: number, o: any) => sum + Number(o.total || 0), 0);
  }, [cbeOrders]);

  // Filtered orders according to paymentTypeFilter
  const filteredPaidOrders = useMemo(() => {
    return effectivePaidOrders.filter((order: any) => {
      const method = order.paymentMethod?.toUpperCase() || '';
      if (paymentTypeFilter === 'all') return true;
      if (paymentTypeFilter === 'cash') return method === 'CASH';
      if (paymentTypeFilter === 'transfer') return method !== 'CASH';
      if (paymentTypeFilter === 'telebirr') return method === 'TELEBIRR';
      if (paymentTypeFilter === 'cbe') return method.includes('CBE');
      return true;
    });
  }, [effectivePaidOrders, paymentTypeFilter]);

  // Pagination for My Paid Orders (default 5 orders per page)
  const paidOrdersPerPage = 5;
  const [paidOrdersPage, setPaidOrdersPage] = useState<number>(1);

  // Reset page when filter or period changes
  useEffect(() => {
    setPaidOrdersPage(1);
  }, [paymentTypeFilter, selectedPeriod]);

  // Pagination calculations for filteredPaidOrders
  const totalPaidOrders = filteredPaidOrders.length;
  const totalPaidPages = Math.max(1, Math.ceil(totalPaidOrders / paidOrdersPerPage));
  const currentPaidPage = Math.min(Math.max(1, paidOrdersPage), totalPaidPages);

  const startOrderIndex = (currentPaidPage - 1) * paidOrdersPerPage;
  const endOrderIndex = Math.min(startOrderIndex + paidOrdersPerPage, totalPaidOrders);

  const paginatedPaidOrders = useMemo(() => {
    return filteredPaidOrders.slice(startOrderIndex, endOrderIndex);
  }, [filteredPaidOrders, startOrderIndex, endOrderIndex]);

  // Effective tables
  const effectiveTables = useMemo(() => {
    if (isDisplayingDemo) {
      return DEMO_TABLES;
    }
    return (tablesData?.data || []).filter(
      (t: Table) => t.assignedWaiterId === user?.id || t.assignedWaiter?.id === user?.id
    );
  }, [isDisplayingDemo, tablesData, user]);

  // Effective active orders
  const effectiveActiveOrders = useMemo(() => {
    if (isDisplayingDemo) {
      return DEMO_ACTIVE_ORDERS;
    }
    return (activeOrdersData?.data || []).filter(
      (o: Order) => o.status !== OrderStatus.COMPLETED && o.status !== OrderStatus.CANCELLED
    );
  }, [isDisplayingDemo, activeOrdersData]);

  const getPaymentMethodBadge = (method?: string) => {
    switch (method?.toUpperCase()) {
      case 'TELEBIRR':
        return (
          <Badge className="bg-[#00A3E0]/15 text-[#007da8] border-[#00A3E0]/40 font-semibold text-[11px] gap-1 shadow-2xs whitespace-nowrap inline-flex items-center">
            <Smartphone className="w-3 h-3 text-[#00A3E0]" />
            Telebirr (Transfer)
          </Badge>
        );
      case 'CBE_BIRR':
      case 'CBE BIRR':
        return (
          <Badge className="bg-purple-100 text-purple-800 border-purple-300 font-semibold text-[11px] gap-1 shadow-2xs whitespace-nowrap inline-flex items-center">
            <Smartphone className="w-3 h-3 text-purple-600" />
            CBE Birr (Transfer)
          </Badge>
        );
      case 'CASH':
        return (
          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-semibold text-[11px] gap-1 shadow-2xs whitespace-nowrap inline-flex items-center">
            <Banknote className="w-3 h-3 text-emerald-600" />
            Cash Handover
          </Badge>
        );
      default:
        return (
          <Badge className="bg-blue-100 text-blue-800 border-blue-300 font-semibold text-[11px] gap-1 shadow-2xs whitespace-nowrap inline-flex items-center">
            <CreditCard className="w-3 h-3 text-blue-600" />
            {method ? method.replace(/_/g, ' ') : 'Transfer'}
          </Badge>
        );
    }
  };

  const periodLabel = selectedPeriod === 'today' ? 'Today' : selectedPeriod === 'week' ? 'This Week' : 'This Month';

  return (
    <div className="p-3 sm:p-5 md:p-6 space-y-4 sm:space-y-6 max-w-[1600px] mx-auto text-gray-900 dark:text-gray-100">
      {/* ========================================================================= */}
      {/* HEADER SECTION WITH DEMO/LIVE TOGGLE & QUICK ACTIONS                      */}
      {/* ========================================================================= */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white dark:bg-[#0d111a] p-4 sm:p-5 rounded-2xl border border-gray-200/80 dark:border-[#283044] shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 shrink-0">
            <Utensils className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div>
            <h1 className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-white">
              Welcome back, {user?.firstName || 'Waiter'}!
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              {user?.branch?.name ? `${user.branch.name} • ` : 'Bole Main • '}
              Waiter Sales Performance & Service Dashboard
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
          {/* Mode Switcher Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={toggleDemoMode}
            className="text-xs font-medium border-gray-300 dark:border-[#283044] dark:text-gray-200 dark:hover:bg-[#1e273b] gap-1.5"
          >
            <Sparkles className={`w-3.5 h-3.5 ${showcaseMode ? 'text-amber-500' : 'text-gray-400'}`} />
            {showcaseMode ? 'Switch to Live Data' : 'Switch to Showcase Data'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refetchStats();
              refetchPaidOrders();
            }}
            disabled={isStatsFetching}
            className="text-xs font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white border-gray-300 dark:border-[#283044] dark:hover:bg-[#1e273b]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isStatsFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button
            size="sm"
            onClick={() => navigate('/admin/pos')}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs gap-1.5 shadow-sm"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            New Order (POS)
          </Button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TIME PERIOD SELECTOR (RIGHT-ALIGNED)                                      */}
      {/* ========================================================================= */}
      <div className="flex justify-start sm:justify-end overflow-x-auto pb-1">
        <div className="inline-flex rounded-lg bg-gray-100/90 dark:bg-[#141b2b] p-1 border border-gray-200 dark:border-[#283044] shadow-xs">
          <button
            type="button"
            onClick={() => setSelectedPeriod('today')}
            className={`px-3 sm:px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              selectedPeriod === 'today'
                ? 'bg-white dark:bg-[#1e273b] text-amber-700 dark:text-[#eab308] shadow-xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setSelectedPeriod('week')}
            className={`px-3 sm:px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              selectedPeriod === 'week'
                ? 'bg-white dark:bg-[#1e273b] text-amber-700 dark:text-[#eab308] shadow-xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            This Week
          </button>
          <button
            type="button"
            onClick={() => setSelectedPeriod('month')}
            className={`px-3 sm:px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              selectedPeriod === 'month'
                ? 'bg-white dark:bg-[#1e273b] text-amber-700 dark:text-[#eab308] shadow-xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            This Month
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4 PROMINENT METRIC CARDS WITH VIBRANT VISUALS (2x2 on Mobile)             */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {/* 1. Total Sales Made */}
        <Card className="border-amber-100 dark:border-[#283044] bg-gradient-to-br from-white dark:from-[#0d111a] via-white dark:via-[#0d111a] to-amber-50/40 dark:to-amber-950/20 shadow-xs hover:shadow-sm transition-shadow">
          <CardContent className="p-3 sm:p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider truncate">
                Sales ({periodLabel})
              </span>
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center text-amber-600 dark:text-[#eab308] shrink-0">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2 mt-1 sm:mt-2">
              <h2 className="text-base sm:text-2xl md:text-3xl font-extrabold text-gray-900 dark:text-white truncate">
                Br {effectiveStats.totalSales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </h2>
            </div>
            <div className="flex items-center gap-1.5 mt-2 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
              <span className="bg-emerald-100/80 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded text-[10px] sm:text-[11px]">
                {effectiveStats.salesChange}
              </span>
              <span className="text-gray-500 dark:text-gray-400 font-normal hidden sm:inline">vs previous {selectedPeriod}</span>
            </div>
          </CardContent>
        </Card>

        {/* 2. Paid Orders Finalized */}
        <Card className="border-blue-100 dark:border-[#283044] bg-gradient-to-br from-white dark:from-[#0d111a] via-white dark:via-[#0d111a] to-blue-50/40 dark:to-blue-950/20 shadow-xs hover:shadow-sm transition-shadow">
          <CardContent className="p-3 sm:p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider truncate">
                Paid Orders
              </span>
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-blue-100 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                <CheckCircle className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5 mt-1 sm:mt-2">
              <h2 className="text-base sm:text-2xl md:text-3xl font-extrabold text-gray-900 dark:text-white">
                {effectiveStats.paidOrdersCount}
              </h2>
              <span className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 font-medium truncate">orders</span>
            </div>
            <div className="flex items-center gap-1.5 mt-2 text-[11px] text-blue-700 dark:text-blue-400 font-medium">
              <span className="bg-blue-100/80 dark:bg-blue-950/60 px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] font-semibold">
                Avg: Br {effectiveStats.avgTicket.toFixed(0)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* 3. Tips Earned */}
        <Card className="border-amber-100 dark:border-[#283044] bg-gradient-to-br from-white dark:from-[#0d111a] via-white dark:via-[#0d111a] to-amber-50/40 dark:to-amber-950/20 shadow-xs hover:shadow-sm transition-shadow">
          <CardContent className="p-3 sm:p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider truncate">
                Tips ({periodLabel})
              </span>
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                <DollarSign className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2 mt-1 sm:mt-2">
              <h2 className="text-base sm:text-2xl md:text-3xl font-extrabold text-gray-900 dark:text-white truncate">
                Br {effectiveStats.totalTips.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </h2>
            </div>
            <div className="flex items-center justify-between mt-2 text-[10px] sm:text-xs">
              <span className="text-gray-500 dark:text-gray-400 truncate">
                {effectiveStats.tipsCount} tips
              </span>
              <button
                onClick={() => navigate('/admin/my-tips')}
                className="text-blue-600 dark:text-blue-400 hover:text-blue-800 font-semibold flex items-center gap-0.5 cursor-pointer shrink-0"
              >
                Tips &rarr;
              </button>
            </div>
          </CardContent>
        </Card>

        {/* 4. Service Efficiency & Satisfaction */}
        <Card className="border-purple-100 dark:border-[#283044] bg-gradient-to-br from-white dark:from-[#0d111a] via-white dark:via-[#0d111a] to-purple-50/40 dark:to-purple-950/20 shadow-xs hover:shadow-sm transition-shadow">
          <CardContent className="p-3 sm:p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider truncate">
                Performance
              </span>
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-purple-100 dark:bg-purple-950/60 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
                <Award className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2 mt-1 sm:mt-2">
              <h2 className="text-base sm:text-2xl md:text-3xl font-extrabold text-gray-900 dark:text-white truncate">
                {effectiveStats.satisfactionRate}
              </h2>
            </div>
            <div className="flex items-center gap-1.5 mt-2 text-[10px] sm:text-xs text-purple-700 dark:text-purple-400 font-medium">
              <span className="bg-purple-100/80 dark:bg-purple-950/60 px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] font-semibold">
                {effectiveStats.avgServiceTime}
              </span>
              <span className="text-gray-500 dark:text-gray-400 hidden sm:inline">avg ticket speed</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <WaiterChartsGrid
        periodLabel={periodLabel}
        effectiveStats={effectiveStats}
        effectiveTables={effectiveTables}
        onNavigateTables={() => navigate('/admin/tables')}
      />

      <WaiterReconciliationSection
        periodLabel={periodLabel}
        cashOrders={cashOrders}
        transferOrders={transferOrders}
        telebirrOrders={telebirrOrders}
        cbeOrders={cbeOrders}
        effectivePaidOrders={effectivePaidOrders}
        filteredPaidOrders={filteredPaidOrders}
        paginatedPaidOrders={paginatedPaidOrders}
        totalCashAmount={totalCashAmount}
        totalTransferAmount={totalTransferAmount}
        totalTelebirrAmount={totalTelebirrAmount}
        totalCbeAmount={totalCbeAmount}
        paymentTypeFilter={paymentTypeFilter}
        setPaymentTypeFilter={setPaymentTypeFilter}
        totalPaidOrders={totalPaidOrders}
        startOrderIndex={startOrderIndex}
        endOrderIndex={endOrderIndex}
        totalPaidPages={totalPaidPages}
        currentPaidPage={currentPaidPage}
        setPaidOrdersPage={setPaidOrdersPage}
        getPaymentMethodBadge={getPaymentMethodBadge}
        onOpenHandoverModal={() => setIsHandoverModalOpen(true)}
        onViewOrderDetails={(order) => {
          setSelectedOrderForDetails(order);
          setIsOrderDetailsOpen(true);
        }}
        onViewAllOrders={() => navigate('/admin/orders')}
      />

      {/* ========================================================================= */}
      {/* QUICK ACTIONS BAR                                                         */}
      {/* ========================================================================= */}
      <Card className="border-gray-200/80 dark:border-[#283044] bg-white dark:bg-[#0d111a] shadow-xs">
        <CardHeader className="py-3 px-5 border-b border-gray-100 dark:border-[#283044]">
          <CardTitle className="text-sm font-bold text-gray-800 dark:text-white">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Button
              variant="outline"
              className="h-16 flex flex-col items-center justify-center gap-1.5 hover:bg-blue-50/80 dark:hover:bg-[#0d2a45] hover:border-blue-200 dark:border-[#283044] dark:text-gray-200 cursor-pointer"
              onClick={() => navigate('/admin/pos')}
            >
              <ShoppingBag className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <span className="text-xs font-semibold">New POS Order</span>
            </Button>
            <Button
              variant="outline"
              className="h-16 flex flex-col items-center justify-center gap-1.5 hover:bg-amber-50/80 dark:hover:bg-[#141b2b] hover:border-amber-200 dark:border-[#283044] dark:text-gray-200 cursor-pointer"
              onClick={() => navigate('/admin/tables')}
            >
              <Users className="w-5 h-5 text-amber-600 dark:text-[#eab308]" />
              <span className="text-xs font-semibold">Manage Tables</span>
            </Button>
            <Button
              variant="outline"
              className="h-16 flex flex-col items-center justify-center gap-1.5 hover:bg-red-50/80 dark:hover:bg-[#2b1010] hover:border-red-200 dark:border-[#283044] dark:text-gray-200 cursor-pointer"
              onClick={() => navigate('/admin/waiter-calls')}
            >
              <Bell className="w-5 h-5 text-red-600 dark:text-red-400" />
              <span className="text-xs font-semibold">Customer Calls ({calls.length})</span>
            </Button>
            <Button
              variant="outline"
              className="h-16 flex flex-col items-center justify-center gap-1.5 hover:bg-amber-50/80 dark:hover:bg-[#2b2105] hover:border-amber-200 dark:border-[#283044] dark:text-gray-200 cursor-pointer"
              onClick={() => navigate('/admin/my-tips')}
            >
              <DollarSign className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <span className="text-xs font-semibold">Tips Details</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      <WaiterShiftHandoverModal
        open={isHandoverModalOpen}
        onOpenChange={setIsHandoverModalOpen}
        periodLabel={periodLabel}
        waiterName={`${user?.firstName || 'Server'} ${user?.lastName || 'Waiter'}`}
        branchName={user?.restaurant?.name || 'Yoni Restaurant'}
        totalCashAmount={totalCashAmount}
        cashOrdersCount={cashOrders.length}
        totalTransferAmount={totalTransferAmount}
        transferOrdersCount={transferOrders.length}
        totalTelebirrAmount={totalTelebirrAmount}
        telebirrOrdersCount={telebirrOrders.length}
        totalCbeAmount={totalCbeAmount}
        cbeOrdersCount={cbeOrders.length}
      />

      <WaiterOrderDetailsModal
        open={isOrderDetailsOpen}
        onOpenChange={setIsOrderDetailsOpen}
        order={selectedOrderForDetails}
        getPaymentMethodBadge={getPaymentMethodBadge}
        onViewAllOrders={() => {
          setIsOrderDetailsOpen(false);
          navigate('/admin/orders');
        }}
      />
    </div>
  );
}