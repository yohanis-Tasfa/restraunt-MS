import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore';
import { useDemoModeStore } from '../store/demoModeStore';
import { ordersApi } from '../api/orders';
import expensesApi from '../api/expenses';
import inventoryApi from '../api/inventory';
import { reservationsApi } from '../api/reservations';
import employeesApi from '../api/employees';
import { getDateRangeBounds } from '../utils/dateFilters';
import {
  MANAGER_DEMO_LOW_STOCK_ITEMS as demoLowStockItems,
  MANAGER_DEMO_RECENT_ORDERS as recentOrders,
  type RecentOrder,
} from '../data/demo/managerDemoData';
import { format } from 'date-fns';
import { Card, CardContent } from '../components/ui/card';
import {
  OrderReceiptQuickModal,
  QuickPurchaseRequisitionModal,
} from '../components/dashboard/ManagerModals';
import { ManagerChartsRow } from '../components/dashboard/ManagerChartsRow';
import { ManagerOperationsRow } from '../components/dashboard/ManagerOperationsRow';
import { ManagerBottomRow } from '../components/dashboard/ManagerBottomRow';
import {
  computeOperationsMetrics,
  computeOverviewChartData,
  computePeakHoursData,
  computePopularDishes,
  computeSalesTrendData,
  computeStatsSummary,
  getDashboardOrderStatusColor,
  mapRealOrdersToRecent,
} from '../components/dashboard/managerDashboardHelpers';
import {
  TrendingUp,
  Calendar,
  X,
} from 'lucide-react';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { isDemoMode } = useDemoModeStore();
  const [dateFilter, setDateFilter] = useState<'today' | 'week' | 'month' | 'all' | 'custom'>('today');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const timeframe: '1d' | '7d' | '30d' | '90d' =
    dateFilter === 'week'
      ? '7d'
      : dateFilter === 'month'
      ? '30d'
      : dateFilter === 'all'
      ? '90d'
      : '1d';
  const [orderChannelFilter, setOrderChannelFilter] = useState<'ALL' | 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY'>('ALL');
  const [selectedOrder, setSelectedOrder] = useState<RecentOrder | null>(null);
  const [isPoModalOpen, setIsPoModalOpen] = useState(false);
  const [poSubmitted, setPoSubmitted] = useState(false);

  // Dynamic greeting based on current hour
  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? 'Good morning' : currentHour < 17 ? 'Good afternoon' : 'Good evening';
  const managerName = user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Manager';
  const branchName = user?.restaurant?.name || 'Yoni Restaurant';

  // Calculate start & end ISO dates based on active date filter preset or custom date picker
  const dateParams = useMemo(
    () => getDateRangeBounds(dateFilter, selectedDate),
    [dateFilter, selectedDate]
  );

  const handlePresetChange = (preset: 'today' | 'week' | 'month' | 'all') => {
    setDateFilter(preset);
    setSelectedDate('');
  };

  const handleDateSelect = (dateStr: string) => {
    setSelectedDate(dateStr);
    setDateFilter(dateStr ? 'custom' : 'today');
  };

  const handleClearDate = () => {
    setSelectedDate('');
    setDateFilter('today');
  };

  const periodLabel = useMemo(() => {
    if (dateFilter === 'today') return 'Today';
    if (dateFilter === 'week') return 'This Week';
    if (dateFilter === 'month') return 'This Month';
    if (dateFilter === 'all') return 'All Time';
    if (dateFilter === 'custom' && selectedDate) {
      try {
        const [y, m, d] = selectedDate.split('-').map(Number);
        return format(new Date(y, m - 1, d), 'MMM d, yyyy');
      } catch {
        return selectedDate;
      }
    }
    return 'Today';
  }, [dateFilter, selectedDate]);

  const subtitleText = useMemo(() => {
    if (dateFilter === 'today') {
      return `${greeting}, ${managerName} — here's what's happening at ${branchName} today.`;
    }
    if (dateFilter === 'week') {
      return `${greeting}, ${managerName} — here's performance at ${branchName} this week.`;
    }
    if (dateFilter === 'month') {
      return `${greeting}, ${managerName} — here's performance at ${branchName} this month.`;
    }
    if (dateFilter === 'all') {
      return `${greeting}, ${managerName} — overall business overview for ${branchName}.`;
    }
    if (dateFilter === 'custom' && selectedDate) {
      return `${greeting}, ${managerName} — operational records for ${branchName} on ${periodLabel}.`;
    }
    return `${greeting}, ${managerName} — here's what's happening at ${branchName}.`;
  }, [dateFilter, greeting, managerName, branchName, periodLabel, selectedDate]);

  // Fetch real orders from database matching date filter
  const { data: ordersResponse } = useQuery({
    queryKey: ['dashboard-orders', dateParams.startDate, dateParams.endDate],
    queryFn: () =>
      ordersApi.getOrders({
        startDate: dateParams.startDate,
        endDate: dateParams.endDate,
        limit: 200,
      }),
    enabled: !!user && !isDemoMode,
  });

  const { data: liveExpensesRes } = useQuery({
    queryKey: ['dashboard-expenses', dateParams.startDate, dateParams.endDate],
    queryFn: () =>
      expensesApi.getAll({
        startDate: dateParams.startDate,
        endDate: dateParams.endDate,
        limit: 200,
      }),
    enabled: !isDemoMode,
  });

  const { data: liveLowStockRes } = useQuery({
    queryKey: ['dashboard-low-stock'],
    queryFn: () =>
      inventoryApi.getAll({
        lowStock: true,
        limit: 50,
      }),
    enabled: !!user && !isDemoMode,
  });

  const todayDateBounds = useMemo(() => {
    const now = new Date();
    return {
      startDate: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).toISOString(),
      endDate: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).toISOString(),
    };
  }, []);

  const { data: liveReservationsRes } = useQuery({
    queryKey: ['dashboard-today-reservations', todayDateBounds.startDate],
    queryFn: () =>
      reservationsApi.getReservations({
        startDate: todayDateBounds.startDate,
        endDate: todayDateBounds.endDate,
        limit: 100,
      }),
    enabled: !!user && !isDemoMode,
  });

  const { data: liveEmployeesRes } = useQuery({
    queryKey: ['dashboard-employees'],
    queryFn: () => employeesApi.getEmployees({ limit: 100 }),
    enabled: !isDemoMode,
  });

  const realOrders = ordersResponse?.data || [];
  const realExpenses = useMemo(() => {
    const raw: any = liveExpensesRes;
    if (Array.isArray(raw?.data)) return raw.data;
    if (Array.isArray(raw)) return raw;
    return [];
  }, [liveExpensesRes]);

  // Active Overview Chart dataset: Demo mode shows showcase curve, Live mode plots real Orders & Expenses
  const currentStats = useMemo(
    () => computeOverviewChartData(isDemoMode, timeframe, realOrders, realExpenses),
    [isDemoMode, timeframe, realOrders, realExpenses]
  );

  // Dynamic stats strictly separated between Demo Mode and Live DB
  const statsSummary = useMemo(
    () => computeStatsSummary(isDemoMode, dateFilter, realOrders, realExpenses),
    [isDemoMode, realOrders, realExpenses, dateFilter]
  );

  // Map real backend orders to RecentOrder shape
  const mappedRealOrders: RecentOrder[] = useMemo(
    () => mapRealOrdersToRecent(realOrders),
    [realOrders]
  );

  const displayOrders = useMemo(() => {
    if (!isDemoMode) return mappedRealOrders;
    return dateFilter === 'today' || dateFilter === 'all' ? recentOrders : [];
  }, [isDemoMode, mappedRealOrders, dateFilter, recentOrders]);

  const filteredOrders = useMemo(() => {
    return displayOrders.filter((order) => {
      if (orderChannelFilter === 'ALL') return true;
      return order.type === orderChannelFilter;
    });
  }, [displayOrders, orderChannelFilter]);

  const lowStockItems = useMemo(() => {
    if (isDemoMode) return demoLowStockItems;
    return (liveLowStockRes?.items || []).map((it: any) => ({
      name: it.name,
      current: Number(it.quantity || 0),
      threshold: Number(it.minQuantity || 0),
      unit: it.unit || 'unit',
      urgency: Number(it.quantity || 0) <= 0 || Number(it.quantity || 0) <= Number(it.minQuantity || 0) * 0.4 ? 'URGENT' : 'LOW',
    }));
  }, [isDemoMode, liveLowStockRes]);

  const urgentLowStockCount = lowStockItems.filter((i) => i.urgency === 'URGENT').length;

  // Dynamically calculate popular dishes strictly from real orders in Live Mode
  const dynamicPopularDishes = useMemo(
    () => computePopularDishes(isDemoMode, realOrders),
    [isDemoMode, realOrders]
  );

  const totalDishesSold = useMemo(() => {
    return dynamicPopularDishes.reduce((sum, d) => sum + d.orders, 0);
  }, [dynamicPopularDishes]);

  // Dynamic breakdown for middle sales trend card
  const salesTrendData = useMemo(
    () => computeSalesTrendData(isDemoMode, currentStats.chartPoints, dateFilter, periodLabel),
    [isDemoMode, currentStats.chartPoints, dateFilter, periodLabel]
  );

  // Peak hours: Demo preview vs real order hourly distribution in Live Mode
  const peakHoursData = useMemo(
    () => computePeakHoursData(isDemoMode, realOrders, statsSummary.orders),
    [isDemoMode, realOrders, statsSummary.orders]
  );

  // Live branch operations metrics (when !isDemoMode)
  const operationsMetrics = useMemo(
    () => computeOperationsMetrics(isDemoMode, liveEmployeesRes, realOrders, liveReservationsRes),
    [isDemoMode, liveEmployeesRes, realOrders, liveReservationsRes]
  );

  const maxPeakOrders = useMemo(() => {
    return Math.max(...peakHoursData.map((h) => h.orders), 1);
  }, [peakHoursData]);

  const getStatusColor = getDashboardOrderStatusColor;

  return (
    <div className="p-3 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 w-full">
      {/* Welcome Header with Date Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tight">Dashboard</h1>
          <p className="text-sm sm:text-base text-gray-500 dark:text-gray-400 mt-1">
            {subtitleText}
          </p>
        </div>

        {/* Date Filter & Date Picker (Top Right) */}
        <div className="flex items-center gap-2.5 flex-wrap self-start sm:self-auto">
          {/* Preset Buttons */}
          <div className="inline-flex items-center rounded-xl bg-gray-100 dark:bg-[#141b2b] p-1 border border-gray-200 dark:border-[#283044]">
            <button
              type="button"
              onClick={() => handlePresetChange('today')}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                dateFilter === 'today'
                  ? 'bg-amber-600 text-white shadow-sm font-semibold'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white font-medium'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => handlePresetChange('week')}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                dateFilter === 'week'
                  ? 'bg-amber-600 text-white shadow-sm font-semibold'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white font-medium'
              }`}
            >
              This Week
            </button>
            <button
              type="button"
              onClick={() => handlePresetChange('month')}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                dateFilter === 'month'
                  ? 'bg-amber-600 text-white shadow-sm font-semibold'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white font-medium'
              }`}
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => handlePresetChange('all')}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                dateFilter === 'all'
                  ? 'bg-amber-600 text-white shadow-sm font-semibold'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white font-medium'
              }`}
            >
              All Time
            </button>
          </div>

          {/* Individual Date Picker */}
          <div className="relative flex items-center">
            <Calendar className="w-3.5 h-3.5 text-gray-400 dark:text-[#eab308]/70 absolute left-2.5 pointer-events-none" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateSelect(e.target.value)}
              title="Pick an individual date"
              className={`pl-8 pr-7 py-1.5 text-xs rounded-xl border transition-all cursor-pointer [color-scheme:light] dark:[color-scheme:dark] ${
                dateFilter === 'custom' && selectedDate
                  ? 'border-amber-500 bg-amber-50/60 dark:bg-[#1e273b] text-amber-900 dark:text-[#eab308] font-semibold ring-2 ring-amber-500/20'
                  : 'border-gray-200 dark:border-[#283044] bg-white dark:bg-[#141b2b] text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-[#283044]'
              } focus:outline-none focus:ring-2 focus:ring-amber-500/40 shadow-sm`}
            />
            {selectedDate && (
              <button
                type="button"
                onClick={handleClearDate}
                title="Clear selected date"
                className="absolute right-2 p-0.5 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#283044] transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 md:gap-6">
        {/* Sales Card */}
        <Card className="border-gray-200 dark:border-[#283044] shadow-2xs hover:shadow-sm transition-shadow">
          <CardContent className="p-3.5 sm:p-5 md:p-6">
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <span className="text-[11px] sm:text-xs md:text-sm text-gray-500 dark:text-gray-400 font-medium truncate">
                Sales ({periodLabel})
              </span>
              <span className="text-[10px] sm:text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 sm:px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-0.5 sm:gap-1 shrink-0">
                <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4" />
                {statsSummary.growth}
              </span>
            </div>
            <h3 className="text-base sm:text-2xl md:text-3xl font-black text-gray-900 dark:text-white tracking-tight truncate">
              Br {statsSummary.sales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h3>
          </CardContent>
        </Card>

        {/* Orders Card */}
        <Card className="border-gray-200 dark:border-[#283044] shadow-2xs hover:shadow-sm transition-shadow">
          <CardContent className="p-3.5 sm:p-5 md:p-6">
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <span className="text-[11px] sm:text-xs md:text-sm text-gray-500 dark:text-gray-400 font-medium truncate">
                Orders ({periodLabel})
              </span>
              <span className="text-[10px] sm:text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 sm:px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-0.5 sm:gap-1 shrink-0">
                <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4" />
                {statsSummary.ordersGrowth}
              </span>
            </div>
            <h3 className="text-base sm:text-2xl md:text-3xl font-black text-gray-900 dark:text-white tracking-tight truncate">
              {statsSummary.orders.toLocaleString()}
            </h3>
          </CardContent>
        </Card>

        {/* Profit Card */}
        <Card className="border-gray-200 dark:border-[#283044] shadow-2xs hover:shadow-sm transition-shadow">
          <CardContent className="p-3.5 sm:p-5 md:p-6">
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <span className="text-[11px] sm:text-xs md:text-sm text-gray-500 dark:text-gray-400 font-medium truncate">
                {isDemoMode ? `Est. Profit (${periodLabel})` : `Net Revenue (${periodLabel})`}
              </span>
              <span className="text-[10px] sm:text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 sm:px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-0.5 sm:gap-1 shrink-0">
                <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4" />
                {statsSummary.profitGrowth}
              </span>
            </div>
            <h3 className="text-base sm:text-2xl md:text-3xl font-black text-gray-900 dark:text-white tracking-tight truncate">
              Br {statsSummary.profit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h3>
          </CardContent>
        </Card>

        {/* Inventory Alerts */}
        <Card className="border-gray-200 dark:border-[#283044] shadow-2xs hover:shadow-sm transition-shadow">
          <CardContent className="p-3.5 sm:p-5 md:p-6">
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <span className="text-[11px] sm:text-xs md:text-sm text-gray-500 dark:text-gray-400 font-medium truncate">
                Inventory alerts
              </span>
              <span className={`text-[10px] sm:text-xs font-bold px-1.5 sm:px-2.5 py-0.5 rounded-full border flex items-center gap-0.5 sm:gap-1 shrink-0 ${
                urgentLowStockCount > 0
                  ? 'text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/60'
                  : 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60'
              }`}>
                <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4" />
                {urgentLowStockCount} urgent
              </span>
            </div>
            <h3 className="text-base sm:text-2xl md:text-3xl font-black text-gray-900 dark:text-white tracking-tight truncate">
              {lowStockItems.length} items
            </h3>
          </CardContent>
        </Card>
      </div>

      <ManagerChartsRow
        periodLabel={periodLabel}
        currentStats={currentStats}
        dynamicPopularDishes={dynamicPopularDishes}
        totalDishesSold={totalDishesSold}
      />

      <ManagerOperationsRow
        periodLabel={periodLabel}
        salesTrendData={salesTrendData}
        peakHoursData={peakHoursData}
        maxPeakOrders={maxPeakOrders}
        operationsMetrics={operationsMetrics}
        onManageStaff={() => navigate('/admin/employees')}
      />

      <ManagerBottomRow
        periodLabel={periodLabel}
        orderChannelFilter={orderChannelFilter}
        setOrderChannelFilter={setOrderChannelFilter}
        filteredOrders={filteredOrders}
        lowStockItems={lowStockItems}
        isDemoMode={isDemoMode}
        getStatusColor={getStatusColor}
        onResetToAllTime={() => handlePresetChange('all')}
        onSelectOrder={setSelectedOrder}
        onViewAllOrders={() => navigate('/admin/orders')}
        onCreatePurchaseOrder={() =>
          isDemoMode ? setIsPoModalOpen(true) : navigate('/admin/purchases')
        }
      />

      <OrderReceiptQuickModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
      />

      <QuickPurchaseRequisitionModal
        open={isPoModalOpen}
        poSubmitted={poSubmitted}
        lowStockItems={lowStockItems}
        onClose={() => {
          setIsPoModalOpen(false);
          setPoSubmitted(false);
        }}
        onConfirm={() => setPoSubmitted(true)}
      />
    </div>
  );
}
