import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore';
import { useDemoModeStore } from '../store/demoModeStore';
import { ordersApi, OrderStatus } from '../api/orders';
import expensesApi from '../api/expenses';
import inventoryApi from '../api/inventory';
import { reservationsApi } from '../api/reservations';
import employeesApi from '../api/employees';
import { getDateRangeBounds } from '../utils/dateFilters';
import {
  MANAGER_DEMO_LOW_STOCK_ITEMS as demoLowStockItems,
  MANAGER_DEMO_POPULAR_FOODS as popularFoods,
  MANAGER_DEMO_RECENT_ORDERS as recentOrders,
  MANAGER_DEMO_TIMEFRAME_DATA as timeframeData,
  type RecentOrder,
} from '../data/demo/managerDemoData';
import { format } from 'date-fns';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import {
  OrderReceiptQuickModal,
  QuickPurchaseRequisitionModal,
} from '../components/dashboard/ManagerModals';
import { ManagerChartsRow } from '../components/dashboard/ManagerChartsRow';
import { ManagerOperationsRow } from '../components/dashboard/ManagerOperationsRow';
import { ManagerBottomRow } from '../components/dashboard/ManagerBottomRow';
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
  const [timeframe, setTimeframe] = useState<'1d' | '7d' | '30d' | '90d'>('1d');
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
    if (preset === 'today') setTimeframe('1d');
    else if (preset === 'week') setTimeframe('7d');
    else if (preset === 'month') setTimeframe('30d');
    else if (preset === 'all') setTimeframe('90d');
  };

  const handleDateSelect = (dateStr: string) => {
    setSelectedDate(dateStr);
    if (dateStr) {
      setDateFilter('custom');
      setTimeframe('1d');
    } else {
      setDateFilter('today');
      setTimeframe('1d');
    }
  };

  const handleClearDate = () => {
    setSelectedDate('');
    setDateFilter('today');
    setTimeframe('1d');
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

  // Fetch real orders from database matching branch and date filter
  const { data: ordersResponse } = useQuery({
    queryKey: ['dashboard-orders', user?.branch?.id, dateParams.startDate, dateParams.endDate],
    queryFn: () =>
      ordersApi.getOrders({
        branchId: user?.branch?.id,
        startDate: dateParams.startDate,
        endDate: dateParams.endDate,
        limit: 200,
      }),
    enabled: !!user?.branch?.id && !isDemoMode,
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
    queryKey: ['dashboard-low-stock', user?.branch?.id],
    queryFn: () =>
      inventoryApi.getAll({
        branchId: user?.branch?.id,
        lowStock: true,
        limit: 50,
      }),
    enabled: !!user?.branch?.id && !isDemoMode,
  });

  const todayDateBounds = useMemo(() => {
    const now = new Date();
    return {
      startDate: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).toISOString(),
      endDate: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).toISOString(),
    };
  }, []);

  const { data: liveReservationsRes } = useQuery({
    queryKey: ['dashboard-today-reservations', user?.branch?.id, todayDateBounds.startDate],
    queryFn: () =>
      reservationsApi.getReservations({
        branchId: user?.branch?.id,
        startDate: todayDateBounds.startDate,
        endDate: todayDateBounds.endDate,
        limit: 100,
      }),
    enabled: !!user?.branch?.id && !isDemoMode,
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
  const currentStats = useMemo(() => {
    if (isDemoMode) {
      return timeframeData[timeframe];
    }

    const slots: Array<{ label: string; revenue: number; expense: number }> = [];
    const now = new Date();

    if (timeframe === '1d') {
      const hours = [10, 12, 14, 16, 18, 20, 22];
      hours.forEach((h, idx) => {
        const nextH = idx < hours.length - 1 ? hours[idx + 1] : 24;
        const label = h === 12 ? '12 PM' : h > 12 ? `${h - 12} PM` : `${h} AM`;
        const rev = realOrders
          .filter((o: any) => o.status !== OrderStatus.CANCELLED && o.createdAt)
          .filter((o: any) => {
            const oh = new Date(o.createdAt).getHours();
            return idx === 0 ? oh < nextH : oh >= h && oh < nextH;
          })
          .reduce((s: number, o: any) => s + Number(o.total || 0), 0);
        const exp = realExpenses
          .filter((e: any) => e.date)
          .filter((e: any) => {
            const eh = new Date(e.date).getHours();
            return idx === 0 ? eh < nextH : eh >= h && eh < nextH;
          })
          .reduce((s: number, e: any) => s + Number(e.amount || 0), 0);
        slots.push({ label, revenue: rev, expense: exp });
      });
    } else if (timeframe === '7d') {
      for (let i = 6; i >= 0; i--) {
        const day = new Date(now);
        day.setDate(now.getDate() - i);
        const key = day.toDateString();
        const rev = realOrders
          .filter((o: any) => o.status !== OrderStatus.CANCELLED && o.createdAt && new Date(o.createdAt).toDateString() === key)
          .reduce((s: number, o: any) => s + Number(o.total || 0), 0);
        const exp = realExpenses
          .filter((e: any) => e.date && new Date(e.date).toDateString() === key)
          .reduce((s: number, e: any) => s + Number(e.amount || 0), 0);
        slots.push({ label: format(day, 'EEE'), revenue: rev, expense: exp });
      }
    } else {
      const bucketCount = timeframe === '30d' ? 4 : 3;
      const daysPerBucket = timeframe === '30d' ? 7 : 30;
      for (let i = bucketCount - 1; i >= 0; i--) {
        const bucketEnd = now.getTime() - i * daysPerBucket * 24 * 60 * 60 * 1000;
        const bucketStart = bucketEnd - daysPerBucket * 24 * 60 * 60 * 1000;
        const rev = realOrders
          .filter((o: any) => {
            if (o.status === OrderStatus.CANCELLED || !o.createdAt) return false;
            const ts = new Date(o.createdAt).getTime();
            return ts >= bucketStart && ts <= bucketEnd;
          })
          .reduce((s: number, o: any) => s + Number(o.total || 0), 0);
        const exp = realExpenses
          .filter((e: any) => {
            if (!e.date) return false;
            const ts = new Date(e.date).getTime();
            return ts >= bucketStart && ts <= bucketEnd;
          })
          .reduce((s: number, e: any) => s + Number(e.amount || 0), 0);
        slots.push({
          label: `${timeframe === '30d' ? 'Week' : 'Month'} ${bucketCount - i}`,
          revenue: rev,
          expense: exp,
        });
      }
    }

    const maxVal = Math.max(...slots.map((s) => Math.max(s.revenue, s.expense)), 100);
    const stepX = slots.length > 1 ? 600 / (slots.length - 1) : 600;
    const chartPoints = slots.map((s, idx) => {
      const x = Math.round(idx * stepX);
      const yRev = Math.round(185 - (s.revenue / maxVal) * 155);
      const yExp = Math.round(185 - (s.expense / maxVal) * 155);
      return { x, yRev, yExp, label: s.label, revenue: s.revenue, expense: s.expense };
    });

    const revLine = chartPoints.map((p) => `${p.x},${p.yRev}`).join(' ');
    const expLine = chartPoints.map((p) => `${p.x},${p.yExp}`).join(' ');

    return {
      chartPoints,
      revLine,
      expLine,
      revPoly: `${revLine} 600,200 0,200`,
      expPoly: `${expLine} 600,200 0,200`,
    };
  }, [isDemoMode, timeframe, realOrders, realExpenses]);

  // Dynamic stats strictly separated between Demo Mode and Live DB
  const statsSummary = useMemo(() => {
    let baseSales = 48250.0;
    let baseOrders = 184;
    let baseProfit = 16887.5;
    let growth = '+14.2%';

    if (dateFilter === 'today') {
      baseSales = 48250.0;
      baseOrders = 184;
      baseProfit = 16887.5;
      growth = '+14.2%';
    } else if (dateFilter === 'week') {
      baseSales = 342800.0;
      baseOrders = 1284;
      baseProfit = 119980.0;
      growth = '+12.4%';
    } else if (dateFilter === 'month') {
      baseSales = 1482000.0;
      baseOrders = 5420;
      baseProfit = 518700.0;
      growth = '+15.8%';
    } else if (dateFilter === 'all') {
      baseSales = 4320500.0;
      baseOrders = 16350;
      baseProfit = 1512175.0;
      growth = '+9.4%';
    } else if (dateFilter === 'custom') {
      baseSales = 45000.0;
      baseOrders = 172;
      baseProfit = 15750.0;
      growth = '+5.1%';
    }

    if (isDemoMode) {
      return {
        sales: baseSales,
        orders: baseOrders,
        profit: baseProfit,
        growth,
        ordersGrowth: '+8.5%',
        profitGrowth: '+12.4%',
        isLive: false,
      };
    }

    const activeOrders = realOrders.filter((o: any) => o.status !== OrderStatus.CANCELLED);
    const realSales = activeOrders.reduce((sum: number, o: any) => sum + Number(o.total || 0), 0);
    const realExpensesTotal = realExpenses.reduce((sum: number, e: any) => sum + Number(e.amount || 0), 0);
    const realProfit = realSales - realExpensesTotal;
    const marginLabel = realSales > 0 ? `${((realProfit / realSales) * 100).toFixed(1)}%` : '0%';

    return {
      sales: realSales,
      orders: realOrders.length,
      profit: realProfit,
      growth: 'Live DB',
      ordersGrowth: `${activeOrders.length} active`,
      profitGrowth: marginLabel,
      isLive: true,
    };
  }, [isDemoMode, realOrders, realExpenses, dateFilter]);

  // Map real backend orders to RecentOrder shape
  const mappedRealOrders: RecentOrder[] = useMemo(() => {
    return (realOrders || []).map((o: any) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      type: (o.type || 'DINE_IN') as any,
      customer: o.customer ? `${o.customer.firstName || ''} ${o.customer.lastName || ''}`.trim() : 'Guest Customer',
      table: o.table?.number ? `T-${o.table.number}` : undefined,
      waiter: o.table?.assignedWaiter
        ? `${o.table.assignedWaiter.firstName || ''} ${o.table.assignedWaiter.lastName || ''}`.trim()
        : o.createdBy
        ? `${o.createdBy.firstName || ''} ${o.createdBy.lastName || ''}`.trim()
        : 'Server',
      items: (o.items || []).map((it: any) => ({
        name: it.menuItem?.name || 'Menu Item',
        quantity: it.quantity || 1,
        price: it.price || 0,
      })),
      subtotal: o.subtotal || o.total || 0,
      vat: o.vat || 0,
      serviceCharge: o.serviceCharge || 0,
      total: o.total || 0,
      status: (o.status === 'COMPLETED' || o.paymentStatus === 'PAID')
        ? 'Paid'
        : o.status === 'PREPARING'
        ? 'Preparing'
        : o.status === 'HANDED_OVER'
        ? 'Pending'
        : o.status === 'SERVED'
        ? 'Served'
        : o.status === 'CANCELLED'
        ? 'Cancelled'
        : 'Pending',
      paymentMethod: o.paymentMethod || (o.paymentStatus === 'PAID' ? 'Paid' : 'Unpaid'),
      time: o.createdAt ? format(new Date(o.createdAt), 'HH:mm') : 'Recently',
    }));
  }, [realOrders]);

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
  const dynamicPopularDishes = useMemo(() => {
    if (isDemoMode) return popularFoods;

    const counts: Record<string, { name: string; count: number; revenue: number }> = {};
    realOrders
      .filter((o: any) => o.status !== OrderStatus.CANCELLED)
      .forEach((o: any) => {
        o.items?.forEach((it: any) => {
          const name = it.menuItem?.name || 'Special Dish';
          if (!counts[name]) counts[name] = { name, count: 0, revenue: 0 };
          counts[name].count += it.quantity || 1;
          counts[name].revenue += Number(it.subtotal || (it.price || 0) * (it.quantity || 1));
        });
      });

    const items = Object.values(counts).sort((a, b) => b.revenue - a.revenue);
    if (items.length === 0) return [];

    const totalRevenue = items.reduce((sum, item) => sum + item.revenue, 0) || 1;
    const colors = ['bg-emerald-500', 'bg-amber-500', 'bg-blue-500', 'bg-yellow-500', 'bg-purple-500'];

    return items.slice(0, 5).map((item, idx) => ({
      name: item.name,
      percentage: Math.round((item.revenue / totalRevenue) * 100),
      orders: item.count,
      revenue: item.revenue,
      color: colors[idx % colors.length],
    }));
  }, [isDemoMode, realOrders]);

  const totalDishesSold = useMemo(() => {
    return dynamicPopularDishes.reduce((sum, d) => sum + d.orders, 0);
  }, [dynamicPopularDishes]);

  // Dynamic breakdown for middle sales trend card
  const salesTrendData = useMemo(() => {
    if (!isDemoMode) {
      const pts = currentStats.chartPoints;
      const maxSales = Math.max(...pts.map((p) => p.revenue), 100);
      const stepX = pts.length > 1 ? 270 / (pts.length - 1) : 270;
      const mapped = pts.map((p, idx) => ({
        x: Math.round(idx * stepX),
        y: Math.round(130 - (p.revenue / maxSales) * 105),
        label: p.label,
        sales: p.revenue,
      }));
      const formatK = (v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : `${Math.round(v)}`);
      return {
        title: `Sales Breakdown (${periodLabel})`,
        subtitle: `Live revenue progression - ${periodLabel}`,
        yLabels: [formatK(maxSales), formatK(maxSales * 0.66), formatK(maxSales * 0.33), '0'],
        points: mapped,
        polyline: mapped.map((p) => `${p.x},${p.y}`).join(' '),
      };
    }

    if (dateFilter === 'today' || dateFilter === 'custom') {
      return {
        title: `Sales Breakdown (${periodLabel})`,
        subtitle: `Hourly distribution for ${periodLabel}`,
        yLabels: ['15k', '10k', '5k', '0k'],
        points: [
          { x: 0, y: 115, label: '10 AM', sales: 3200 },
          { x: 45, y: 55, label: '12 PM', sales: 9800 },
          { x: 90, y: 75, label: '2 PM', sales: 7500 },
          { x: 135, y: 105, label: '4 PM', sales: 4900 },
          { x: 180, y: 40, label: '6 PM', sales: 11400 },
          { x: 225, y: 30, label: '8 PM', sales: 12500 },
          { x: 270, y: 110, label: '10 PM', sales: 4200 },
        ],
        polyline: '0,115 45,55 90,75 135,105 180,40 225,30 270,110',
      };
    }
    if (dateFilter === 'month') {
      return {
        title: `Sales This Month`,
        subtitle: `Weekly totals across current month`,
        yLabels: ['450k', '300k', '150k', '0k'],
        points: [
          { x: 0, y: 95, label: 'Wk 1', sales: 320000 },
          { x: 90, y: 65, label: 'Wk 2', sales: 365000 },
          { x: 180, y: 45, label: 'Wk 3', sales: 392000 },
          { x: 270, y: 35, label: 'Wk 4', sales: 405000 },
        ],
        polyline: '0,95 90,65 180,45 270,35',
      };
    }
    if (dateFilter === 'all') {
      return {
        title: `Sales Trend (All Time)`,
        subtitle: `Monthly revenue progression`,
        yLabels: ['1.5M', '1.0M', '0.5M', '0k'],
        points: [
          { x: 0, y: 100, label: 'M1', sales: 1380000 },
          { x: 135, y: 70, label: 'M2', sales: 1458000 },
          { x: 270, y: 50, label: 'M3', sales: 1482500 },
        ],
        polyline: '0,100 135,70 270,50',
      };
    }
    // Default: 'week'
    return {
      title: `Sales This Week`,
      subtitle: `Daily totals across current week`,
      yLabels: ['50k', '35k', '20k', '0k'],
      points: [
        { x: 0, y: 110, label: 'Mon', sales: 22400 },
        { x: 45, y: 95, label: 'Tue', sales: 25100 },
        { x: 90, y: 98, label: 'Wed', sales: 24800 },
        { x: 135, y: 70, label: 'Thu', sales: 29500 },
        { x: 180, y: 30, label: 'Fri', sales: 41200 },
        { x: 225, y: 18, label: 'Sat', sales: 48200 },
        { x: 270, y: 45, label: 'Sun', sales: 38600 },
      ],
      polyline: '0,110 45,95 90,98 135,70 180,30 225,18 270,45',
    };
  }, [dateFilter, periodLabel]);

  // Peak hours: Demo preview vs real order hourly distribution in Live Mode
  const peakHoursData = useMemo(() => {
    if (!isDemoMode) {
      const hourLabels = [
        { h: 11, label: '11a', isRush: false },
        { h: 12, label: '12p', isRush: true },
        { h: 13, label: '1p', isRush: true },
        { h: 14, label: '2p', isRush: false },
        { h: 15, label: '3p', isRush: false },
        { h: 16, label: '4p', isRush: false },
        { h: 17, label: '5p', isRush: false },
        { h: 18, label: '6p', isRush: true },
        { h: 19, label: '7p', isRush: true },
        { h: 20, label: '8p', isRush: true },
        { h: 21, label: '9p', isRush: false },
      ];
      const byHour: Record<number, number> = {};
      realOrders.forEach((o: any) => {
        if (!o.createdAt) return;
        const hr = new Date(o.createdAt).getHours();
        byHour[hr] = (byHour[hr] || 0) + 1;
      });
      return hourLabels.map((slot) => ({
        hour: slot.label,
        orders: byHour[slot.h] || 0,
        isRush: slot.isRush,
      }));
    }

    const factor = Math.max(0.2, statsSummary.orders / 184);

    return [
      { hour: '11a', orders: Math.round(14 * factor), isRush: false },
      { hour: '12p', orders: Math.round(42 * factor), isRush: true },
      { hour: '1p', orders: Math.round(58 * factor), isRush: true },
      { hour: '2p', orders: Math.round(36 * factor), isRush: false },
      { hour: '3p', orders: Math.round(20 * factor), isRush: false },
      { hour: '4p', orders: Math.round(24 * factor), isRush: false },
      { hour: '5p', orders: Math.round(32 * factor), isRush: false },
      { hour: '6p', orders: Math.round(50 * factor), isRush: true },
      { hour: '7p', orders: Math.round(74 * factor), isRush: true },
      { hour: '8p', orders: Math.round(82 * factor), isRush: true },
      { hour: '9p', orders: Math.round(52 * factor), isRush: false },
    ];
  }, [isDemoMode, realOrders, statsSummary.orders]);

  // Live branch operations metrics (when !isDemoMode)
  const operationsMetrics = useMemo(() => {
    if (isDemoMode) {
      return {
        staffActive: 11,
        staffTotal: 14,
        staffPct: 78,
        kitchenTickets: 5,
        kitchenPct: 60,
        reservationsCount: 8,
        reservationsGuests: 34,
      };
    }

    const employeesList = liveEmployeesRes?.employees || [];
    const staffTotal = employeesList.length;
    const staffActive = employeesList.filter((e: any) => e.status === 'ACTIVE').length;
    const staffPct = staffTotal > 0 ? Math.round((staffActive / staffTotal) * 100) : 0;

    const kitchenTickets = realOrders.filter((o: any) =>
      ['PENDING', 'CONFIRMED', 'PREPARING'].includes(o.status)
    ).length;
    const kitchenPct = kitchenTickets > 0 ? Math.min(100, kitchenTickets * 15) : 0;

    const activeReservations = (liveReservationsRes?.data || []).filter(
      (r: any) => !['CANCELLED', 'NO_SHOW'].includes(r.status)
    );
    const reservationsCount = activeReservations.length;
    const reservationsGuests = activeReservations.reduce(
      (sum: number, r: any) => sum + Number(r.guests || 0),
      0
    );

    return {
      staffActive,
      staffTotal,
      staffPct,
      kitchenTickets,
      kitchenPct,
      reservationsCount,
      reservationsGuests,
    };
  }, [isDemoMode, liveEmployeesRes, realOrders, liveReservationsRes]);

  const maxPeakOrders = useMemo(() => {
    return Math.max(...peakHoursData.map((h) => h.orders), 1);
  }, [peakHoursData]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Paid':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold';
      case 'Preparing':
        return 'bg-blue-100 text-blue-800 border-blue-300 font-bold';
      case 'Pending':
        return 'bg-amber-100 text-amber-800 border-amber-300 font-bold';
      case 'Served':
        return 'bg-gray-100 text-gray-800 border-gray-300 font-semibold';
      case 'Cancelled':
        return 'bg-rose-100 text-rose-800 border-rose-300 font-semibold';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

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
        timeframe={timeframe}
        setTimeframe={setTimeframe}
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
