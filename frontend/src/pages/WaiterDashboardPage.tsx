import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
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
  Receipt,
  ArrowRight,
  RefreshCw,
  CreditCard,
  Banknote,
  Utensils,
  Sparkles,
  PieChart as PieIcon,
  BarChart3,
  Award,
  Smartphone,
  Printer,
  FileCheck,
  Filter,
  ArrowDownToLine,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { format } from 'date-fns';
import { useActiveCalls } from '../hooks/useWaiterCalls';
import { useBillRequestNotifications } from '../hooks/useBillRequestNotifications';
import { useAuthStore } from '../store/authStore';
import { useDemoModeStore } from '../store/demoModeStore';
import { ordersApi, OrderStatus, type Order } from '../api/orders';
import { tablesApi, TableStatus, type Table } from '../api/tables';

// ============================================================================
// REALISTIC ETHIOPIAN RESTAURANT DEMO / TEST DATASET
// Ensures dashboard looks vibrant, rich, and populated with data & charts
// ============================================================================
const DEMO_DATA = {
  today: {
    paidOrdersCount: 6,
    totalSales: 5340.0,
    totalTips: 380.0,
    tipsCount: 4,
    paidTips: 320.0,
    pendingTips: 60.0,
    salesChange: '+18.4%',
    avgTicket: 890.0,
    avgServiceTime: '18 min',
    satisfactionRate: '99%',
    trend: [
      { time: '11:00', sales: 530, tips: 40, orders: 1 },
      { time: '13:00', sales: 880, tips: 60, orders: 1 },
      { time: '15:00', sales: 490, tips: 30, orders: 1 },
      { time: '17:00', sales: 1840, tips: 130, orders: 1 },
      { time: '18:00', sales: 620, tips: 50, orders: 1 },
      { time: '19:00', sales: 980, tips: 70, orders: 1 },
    ],
    payments: [
      { name: 'CBE Birr', value: 2720, percentage: 51, color: '#8B5CF6' },
      { name: 'Telebirr', value: 1470, percentage: 28, color: '#00A3E0' },
      { name: 'Cash', value: 1150, percentage: 21, color: '#10B981' },
    ],
    dishes: [
      { name: 'Kitfo Special', orders: 3, revenue: 990 },
      { name: 'Zilzil Tibs', orders: 2, revenue: 680 },
      { name: 'Shekla Tibs', orders: 2, revenue: 620 },
      { name: 'Special Beef Tibs', orders: 2, revenue: 560 },
      { name: 'Doro Wat Deluxe', orders: 1, revenue: 320 },
    ],
  },
  week: {
    paidOrdersCount: 92,
    totalSales: 35600.0,
    totalTips: 2540.0,
    tipsCount: 52,
    paidTips: 2200.0,
    pendingTips: 340.0,
    salesChange: '+14.2%',
    avgTicket: 386.0,
    avgServiceTime: '19 min',
    satisfactionRate: '98%',
    trend: [
      { time: 'Mon', sales: 4200, tips: 290, orders: 11 },
      { time: 'Tue', sales: 3900, tips: 270, orders: 10 },
      { time: 'Wed', sales: 4750, tips: 340, orders: 12 },
      { time: 'Thu', sales: 5100, tips: 380, orders: 13 },
      { time: 'Fri', sales: 6800, tips: 490, orders: 18 },
      { time: 'Sat', sales: 7200, tips: 530, orders: 19 },
      { time: 'Sun', sales: 3650, tips: 240, orders: 9 },
    ],
    payments: [
      { name: 'Telebirr', value: 16376, percentage: 46, color: '#00A3E0' },
      { name: 'CBE Birr', value: 10680, percentage: 30, color: '#8B5CF6' },
      { name: 'Cash', value: 6408, percentage: 18, color: '#10B981' },
      { name: 'Bank Transfer', value: 2136, percentage: 6, color: '#F59E0B' },
    ],
    dishes: [
      { name: 'Special Beef Tibs', orders: 48, revenue: 13440 },
      { name: 'Doro Wat Deluxe', orders: 36, revenue: 11520 },
      { name: 'Kitfo Special', orders: 30, revenue: 9900 },
      { name: 'Shiro Tegabino', orders: 34, revenue: 5100 },
      { name: 'Buna Ceremony', orders: 68, revenue: 3400 },
    ],
  },
  month: {
    paidOrdersCount: 368,
    totalSales: 146500.0,
    totalTips: 10240.0,
    tipsCount: 204,
    paidTips: 9200.0,
    pendingTips: 1040.0,
    salesChange: '+23.5%',
    avgTicket: 398.0,
    avgServiceTime: '18 min',
    satisfactionRate: '99%',
    trend: [
      { time: 'Week 1', sales: 33400, tips: 2300, orders: 84 },
      { time: 'Week 2', sales: 36200, tips: 2550, orders: 92 },
      { time: 'Week 3', sales: 38100, tips: 2690, orders: 96 },
      { time: 'Week 4', sales: 38800, tips: 2700, orders: 96 },
    ],
    payments: [
      { name: 'Telebirr', value: 68855, percentage: 47, color: '#00A3E0' },
      { name: 'CBE Birr', value: 42485, percentage: 29, color: '#8B5CF6' },
      { name: 'Cash', value: 26370, percentage: 18, color: '#10B981' },
      { name: 'Bank Transfer', value: 8790, percentage: 6, color: '#F59E0B' },
    ],
    dishes: [
      { name: 'Special Beef Tibs', orders: 204, revenue: 57120 },
      { name: 'Doro Wat Deluxe', orders: 154, revenue: 49280 },
      { name: 'Kitfo Special', orders: 122, revenue: 40260 },
      { name: 'Shiro Tegabino', orders: 138, revenue: 20700 },
      { name: 'Buna Ceremony', orders: 260, revenue: 13000 },
    ],
  },
};

const DEMO_PAID_ORDERS = [
  {
    id: 'ord-demo-1',
    orderNumber: 'ORD-2026-0842',
    table: { number: '4' },
    items: [
      { menuItem: { name: 'Special Beef Tibs' }, quantity: 2, price: 280 },
      { menuItem: { name: 'Injera Plate' }, quantity: 4, price: 25 },
      { menuItem: { name: 'St. George Beer' }, quantity: 2, price: 60 },
    ],
    total: 980.0,
    paymentMethod: 'TELEBIRR',
    paymentStatus: 'PAID',
    createdAt: new Date(Date.now() - 14 * 60 * 1000).toISOString(),
    customer: { firstName: 'Yared', lastName: 'Haile' },
  },
  {
    id: 'ord-demo-2',
    orderNumber: 'ORD-2026-0839',
    table: { number: '2' },
    items: [
      { menuItem: { name: 'Doro Wat Deluxe' }, quantity: 1, price: 320 },
      { menuItem: { name: 'Ayib & Gomen' }, quantity: 1, price: 140 },
      { menuItem: { name: 'Tej Glass' }, quantity: 2, price: 80 },
    ],
    total: 620.0,
    paymentMethod: 'CASH',
    paymentStatus: 'PAID',
    createdAt: new Date(Date.now() - 38 * 60 * 1000).toISOString(),
    customer: { firstName: 'Hellen', lastName: 'Tadesse' },
  },
  {
    id: 'ord-demo-3',
    orderNumber: 'ORD-2026-0835',
    table: { number: '7' },
    items: [
      { menuItem: { name: 'Kitfo Special' }, quantity: 3, price: 330 },
      { menuItem: { name: 'Shekla Tibs' }, quantity: 2, price: 310 },
      { menuItem: { name: 'Buna Ceremony' }, quantity: 1, price: 230 },
    ],
    total: 1840.0,
    paymentMethod: 'CBE_BIRR',
    paymentStatus: 'PAID',
    createdAt: new Date(Date.now() - 72 * 60 * 1000).toISOString(),
    customer: { firstName: 'Biniam', lastName: 'Kassaye' },
  },
  {
    id: 'ord-demo-4',
    orderNumber: 'ORD-2026-0831',
    table: { number: '10' },
    items: [
      { menuItem: { name: 'Shiro Tegabino' }, quantity: 2, price: 150 },
      { menuItem: { name: 'Gomen Be Siga' }, quantity: 1, price: 190 },
    ],
    total: 490.0,
    paymentMethod: 'TELEBIRR',
    paymentStatus: 'PAID',
    createdAt: new Date(Date.now() - 110 * 60 * 1000).toISOString(),
    customer: { firstName: 'Sara', lastName: 'Mekonnen' },
  },
  {
    id: 'ord-demo-5',
    orderNumber: 'ORD-2026-0824',
    table: { number: '1' },
    items: [
      { menuItem: { name: 'Awaze Tibs' }, quantity: 1, price: 280 },
      { menuItem: { name: 'Fasting Beyaynetu' }, quantity: 1, price: 170 },
      { menuItem: { name: 'Ambo Water' }, quantity: 2, price: 40 },
    ],
    total: 530.0,
    paymentMethod: 'CASH',
    paymentStatus: 'PAID',
    createdAt: new Date(Date.now() - 170 * 60 * 1000).toISOString(),
    customer: { firstName: 'Dawit', lastName: 'Legesse' },
  },
  {
    id: 'ord-demo-6',
    orderNumber: 'ORD-2026-0818',
    table: { number: '5' },
    items: [
      { menuItem: { name: 'Zilzil Tibs' }, quantity: 2, price: 340 },
      { menuItem: { name: 'Draft Beer' }, quantity: 4, price: 50 },
    ],
    total: 880.0,
    paymentMethod: 'CBE_BIRR',
    paymentStatus: 'PAID',
    createdAt: new Date(Date.now() - 220 * 60 * 1000).toISOString(),
    customer: { firstName: 'Michael', lastName: 'Tekle' },
  },
  {
    id: 'ord-demo-7',
    orderNumber: 'ORD-2026-0814',
    table: { number: '8' },
    items: [
      { menuItem: { name: 'Special Shiro Tegabino' }, quantity: 2, price: 160 },
      { menuItem: { name: 'Lamb Tibs' }, quantity: 1, price: 340 },
      { menuItem: { name: 'Coca Cola' }, quantity: 2, price: 45 },
    ],
    total: 750.0,
    paymentMethod: 'CASH',
    paymentStatus: 'PAID',
    createdAt: new Date(Date.now() - 260 * 60 * 1000).toISOString(),
    customer: { firstName: 'Kidus', lastName: 'Girma' },
  },
  {
    id: 'ord-demo-8',
    orderNumber: 'ORD-2026-0809',
    table: { number: '3' },
    items: [
      { menuItem: { name: 'Derek Tibs' }, quantity: 1, price: 310 },
      { menuItem: { name: 'Mirinda' }, quantity: 2, price: 40 },
      { menuItem: { name: 'Injera Plate' }, quantity: 2, price: 20 },
    ],
    total: 430.0,
    paymentMethod: 'TELEBIRR',
    paymentStatus: 'PAID',
    createdAt: new Date(Date.now() - 310 * 60 * 1000).toISOString(),
    customer: { firstName: 'Eden', lastName: 'Alemayehu' },
  },
  {
    id: 'ord-demo-9',
    orderNumber: 'ORD-2026-0803',
    table: { number: '6' },
    items: [
      { menuItem: { name: 'Gored Gored' }, quantity: 2, price: 320 },
      { menuItem: { name: 'Habesha Beer' }, quantity: 3, price: 60 },
    ],
    total: 820.0,
    paymentMethod: 'CBE_BIRR',
    paymentStatus: 'PAID',
    createdAt: new Date(Date.now() - 360 * 60 * 1000).toISOString(),
    customer: { firstName: 'Naod', lastName: 'Fikru' },
  },
  {
    id: 'ord-demo-10',
    orderNumber: 'ORD-2026-0798',
    table: { number: '9' },
    items: [
      { menuItem: { name: 'Fish Cutlet Special' }, quantity: 1, price: 270 },
      { menuItem: { name: 'Sprite' }, quantity: 2, price: 40 },
      { menuItem: { name: 'French Fries' }, quantity: 1, price: 110 },
    ],
    total: 460.0,
    paymentMethod: 'CASH',
    paymentStatus: 'PAID',
    createdAt: new Date(Date.now() - 410 * 60 * 1000).toISOString(),
    customer: { firstName: 'Rahel', lastName: 'Solomon' },
  },
  {
    id: 'ord-demo-11',
    orderNumber: 'ORD-2026-0792',
    table: { number: '11' },
    items: [
      { menuItem: { name: 'Beyaynetu Deluxe' }, quantity: 1, price: 210 },
      { menuItem: { name: 'Spiced Tea' }, quantity: 2, price: 45 },
    ],
    total: 300.0,
    paymentMethod: 'TELEBIRR',
    paymentStatus: 'PAID',
    createdAt: new Date(Date.now() - 470 * 60 * 1000).toISOString(),
    customer: { firstName: 'Abel', lastName: 'Kebede' },
  },
  {
    id: 'ord-demo-12',
    orderNumber: 'ORD-2026-0785',
    table: { number: '4' },
    items: [
      { menuItem: { name: 'Kitfo Leb Leb' }, quantity: 2, price: 330 },
      { menuItem: { name: 'Rift Valley Red Wine' }, quantity: 1, price: 350 },
    ],
    total: 1010.0,
    paymentMethod: 'CASH',
    paymentStatus: 'PAID',
    createdAt: new Date(Date.now() - 530 * 60 * 1000).toISOString(),
    customer: { firstName: 'Tsion', lastName: 'Berhanu' },
  },
];

const DEMO_TABLES = [
  { id: 't-demo-1', number: '4', capacity: 4, status: TableStatus.OCCUPIED, orderStatus: 'Ready', guests: 4, timeElapsed: '20m' },
  { id: 't-demo-2', number: '2', capacity: 2, status: TableStatus.OCCUPIED, orderStatus: 'Served', guests: 2, timeElapsed: '45m' },
  { id: 't-demo-3', number: '7', capacity: 6, status: TableStatus.OCCUPIED, orderStatus: 'Preparing', guests: 5, timeElapsed: '12m' },
  { id: 't-demo-4', number: '10', capacity: 4, status: TableStatus.AVAILABLE, orderStatus: null, guests: 0, timeElapsed: 'Ready' },
  { id: 't-demo-5', number: '12', capacity: 8, status: TableStatus.RESERVED, orderStatus: null, guests: 0, timeElapsed: '19:30 Reserved' },
];

const DEMO_ACTIVE_ORDERS = [
  { id: 'act-1', orderNumber: 'ORD-2026-0849', table: { number: '4' }, status: OrderStatus.READY, total: 640.0, items: [{ id: '1' }, { id: '2' }] },
  { id: 'act-2', orderNumber: 'ORD-2026-0850', table: { number: '7' }, status: OrderStatus.PREPARING, total: 1120.0, items: [{ id: '1' }, { id: '2' }, { id: '3' }] },
  { id: 'act-3', orderNumber: 'ORD-2026-0851', table: { number: '2' }, status: OrderStatus.SERVED, total: 420.0, items: [{ id: '1' }] },
];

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

  // Fetch waiter personal stats from API
  const {
    data: liveStatsData,
    refetch: refetchStats,
    isFetching: isStatsFetching,
  } = useQuery({
    queryKey: ['waiter-my-stats'],
    queryFn: () => ordersApi.getMyStats(),
    enabled: !showcaseMode,
    refetchInterval: 20000,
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
    refetchInterval: 20000,
  });

  // Fetch live tables
  const { data: tablesData } = useQuery({
    queryKey: ['tables', user?.branch?.id],
    queryFn: () => tablesApi.getTables(user?.branch?.id),
    enabled: !!user?.branch?.id && !showcaseMode,
    refetchInterval: 30000,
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
    refetchInterval: 15000,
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
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white dark:bg-[#091a13] p-4 sm:p-5 rounded-2xl border border-gray-200/80 dark:border-[#143225] shadow-xs">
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
            className="text-xs font-medium border-gray-300 dark:border-[#143225] dark:text-gray-200 dark:hover:bg-[#12281d] gap-1.5"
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
            className="text-xs font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white border-gray-300 dark:border-[#143225] dark:hover:bg-[#12281d]"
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
        <div className="inline-flex rounded-lg bg-gray-100/90 dark:bg-[#071a12] p-1 border border-gray-200 dark:border-[#143225] shadow-xs">
          <button
            type="button"
            onClick={() => setSelectedPeriod('today')}
            className={`px-3 sm:px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              selectedPeriod === 'today'
                ? 'bg-white dark:bg-[#123627] text-blue-700 dark:text-[#00e676] shadow-xs'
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
                ? 'bg-white dark:bg-[#123627] text-blue-700 dark:text-[#00e676] shadow-xs'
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
                ? 'bg-white dark:bg-[#123627] text-blue-700 dark:text-[#00e676] shadow-xs'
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
        <Card className="border-emerald-100 dark:border-[#143225] bg-gradient-to-br from-white dark:from-[#091a13] via-white dark:via-[#091a13] to-emerald-50/40 dark:to-emerald-950/20 shadow-xs hover:shadow-sm transition-shadow">
          <CardContent className="p-3 sm:p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider truncate">
                Sales ({periodLabel})
              </span>
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600 dark:text-[#00e676] shrink-0">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2 mt-1 sm:mt-2">
              <h2 className="text-base sm:text-2xl md:text-3xl font-extrabold text-gray-900 dark:text-white truncate">
                Br {effectiveStats.totalSales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </h2>
            </div>
            <div className="flex items-center gap-1.5 mt-2 text-[11px] text-emerald-600 dark:text-[#00e676] font-semibold">
              <span className="bg-emerald-100/80 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded text-[10px] sm:text-[11px]">
                {effectiveStats.salesChange}
              </span>
              <span className="text-gray-500 dark:text-gray-400 font-normal hidden sm:inline">vs previous {selectedPeriod}</span>
            </div>
          </CardContent>
        </Card>

        {/* 2. Paid Orders Finalized */}
        <Card className="border-blue-100 dark:border-[#143225] bg-gradient-to-br from-white dark:from-[#091a13] via-white dark:via-[#091a13] to-blue-50/40 dark:to-blue-950/20 shadow-xs hover:shadow-sm transition-shadow">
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
        <Card className="border-amber-100 dark:border-[#143225] bg-gradient-to-br from-white dark:from-[#091a13] via-white dark:via-[#091a13] to-amber-50/40 dark:to-amber-950/20 shadow-xs hover:shadow-sm transition-shadow">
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
        <Card className="border-purple-100 dark:border-[#143225] bg-gradient-to-br from-white dark:from-[#091a13] via-white dark:via-[#091a13] to-purple-50/40 dark:to-purple-950/20 shadow-xs hover:shadow-sm transition-shadow">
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

      {/* ========================================================================= */}
      {/* CHARTS ROW 1: SALES & TIPS TREND (LINE/AREA) + PAYMENT BREAKDOWN (PIE)    */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Sales & Tips Performance Trend (Area Chart) - 2 Columns */}
        <Card className="lg:col-span-2 border-gray-200/80 dark:border-[#143225] bg-white dark:bg-[#091a13] shadow-xs">
          <CardHeader className="pb-2">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  Sales & Tips Performance Trend ({periodLabel})
                </CardTitle>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Revenue and tip accumulation curve across {periodLabel.toLowerCase()}
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5 font-medium text-gray-700 dark:text-gray-300">
                  <span className="w-3 h-3 rounded-sm bg-blue-600" />
                  Sales (ETB)
                </span>
                <span className="flex items-center gap-1.5 font-medium text-gray-700 dark:text-gray-300">
                  <span className="w-3 h-3 rounded-sm bg-emerald-500" />
                  Tips (ETB)
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={effectiveStats.trend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="100%">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="tipsGradient" x1="0" y1="0" x2="0" y2="100%">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2a3f35" opacity={0.3} />
                  <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#8899a6' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#8899a6' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `Br ${v}`}
                  />
                  <Tooltip
                    formatter={(value: any, name: any) => [`Br ${Number(value).toLocaleString()}`, name]}
                    contentStyle={{
                      backgroundColor: '#091a13',
                      borderRadius: '10px',
                      border: '1px solid #143225',
                      color: '#ffffff',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.4)',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    name="Sales"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#salesGradient)"
                  />
                  <Area
                    type="monotone"
                    dataKey="tips"
                    name="Tips"
                    stroke="#10b981"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#tipsGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Payment Methods Breakdown (Pie / Donut Chart) - 1 Column */}
        <Card className="border-gray-200/80 dark:border-[#143225] bg-white dark:bg-[#091a13] shadow-xs flex flex-col justify-between">
          <CardHeader className="pb-1">
            <CardTitle className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              Payment Methods Breakdown
            </CardTitle>
            <p className="text-xs text-gray-500 dark:text-gray-400">Distribution across Telebirr, CBE Birr & Cash</p>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-[180px] w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={effectiveStats.payments}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                    nameKey="name"
                  >
                    {effectiveStats.payments.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: any) => [`Br ${Number(value).toLocaleString()}`, 'Total Paid']}
                    contentStyle={{
                      backgroundColor: '#091a13',
                      borderRadius: '8px',
                      border: '1px solid #143225',
                      color: '#ffffff',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              {/* Center Donut Label */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[10px] text-gray-400 font-medium">TOTAL PAID</span>
                <span className="text-sm font-bold text-gray-800 dark:text-white">
                  Br {(effectiveStats.totalSales / 1000).toFixed(1)}k
                </span>
              </div>
            </div>

            {/* Custom Payment Legend with Badges */}
            <div className="grid grid-cols-2 gap-2 mt-3 pt-2 border-t border-gray-100 dark:border-[#143225]">
              {effectiveStats.payments.map((item, i) => (
                <div key={i} className="flex items-center justify-between p-1.5 rounded-lg bg-gray-50/80 dark:bg-[#071a12] text-xs border border-transparent dark:border-[#143225]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="font-medium text-gray-700 dark:text-gray-300 truncate text-[11px]">{item.name}</span>
                  </div>
                  <span className="font-bold text-gray-900 dark:text-white text-[11px]">{item.percentage}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ========================================================================= */}
      {/* CHARTS ROW 2: TOP DISHES BAR GRAPH + MY ASSIGNED STATIONS                */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Top Selling Dishes Served (Horizontal Bar Chart) - 2 Columns */}
        <Card className="lg:col-span-2 border-gray-200/80 dark:border-[#143225] bg-white dark:bg-[#091a13] shadow-xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  Top Selling Dishes You Served ({periodLabel})
                </CardTitle>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Best performing Ethiopian menu items on your station tickets
                </p>
              </div>
              <Badge variant="outline" className="text-xs bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900/50">
                Top 5 Dishes
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-3">
            <div className="h-[210px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={effectiveStats.dishes}
                  layout="vertical"
                  margin={{ top: 5, right: 30, left: 15, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#2a3f35" opacity={0.3} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: '#8899a6' }}
                    tickFormatter={(v) => `Br ${v}`}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    tick={{ fontSize: 11, fill: '#8899a6', fontWeight: 500 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value: any, name: any, item: any) => [
                      `Br ${Number(value).toLocaleString()} (${item.payload.orders} orders)`,
                      'Revenue',
                    ]}
                    contentStyle={{
                      backgroundColor: '#091a13',
                      borderRadius: '8px',
                      border: '1px solid #143225',
                      color: '#ffffff',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="revenue" radius={[0, 6, 6, 0]}>
                    {effectiveStats.dishes.map((_, index) => (
                      <Cell
                        key={`bar-${index}`}
                        fill={['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'][index % 5]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* My Station Tables - 1 Column */}
        <Card className="border-gray-200/80 dark:border-[#143225] bg-white dark:bg-[#091a13] shadow-xs flex flex-col justify-between">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  My Station Tables
                </CardTitle>
                <p className="text-xs text-gray-500 dark:text-gray-400">Currently assigned tables</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate('/admin/tables')}
                className="text-xs h-7 px-2 dark:border-[#143225] dark:text-gray-200 dark:hover:bg-[#12281d]"
              >
                View Map
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="space-y-2.5">
              {effectiveTables.slice(0, 4).map((table: any) => (
                <div
                  key={table.id}
                  onClick={() => navigate('/admin/tables')}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50 dark:bg-[#071a12] hover:bg-gray-100 dark:hover:bg-[#0d2e20] transition-colors cursor-pointer border border-gray-100 dark:border-[#143225]"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-950/60 flex items-center justify-center font-bold text-blue-800 dark:text-blue-300 text-xs">
                      T{table.number}
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-gray-900 dark:text-white">Table {table.number}</span>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">
                        {table.guests > 0 ? `${table.guests} guests • ${table.timeElapsed}` : `Capacity: ${table.capacity}`}
                      </p>
                    </div>
                  </div>
                  <div>
                    <Badge
                      className={`text-[11px] font-normal ${
                        table.status === TableStatus.OCCUPIED
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-900/50'
                          : table.status === TableStatus.RESERVED
                          ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-900/50'
                          : 'bg-green-100 dark:bg-emerald-950/60 text-green-800 dark:text-emerald-300 border-green-300 dark:border-emerald-900/50'
                      }`}
                    >
                      {table.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ========================================================================= */}
      {/* CASHIER RECONCILIATION & HANDOVER SUMMARY BANNER                          */}
      {/* Used by Waiter & Cashier at end of shift/day to settle Cash vs Transfers  */}
      {/* ========================================================================= */}
      <div className="bg-gradient-to-r from-emerald-50 dark:from-[#042417] via-teal-50/50 dark:via-[#072c1c] to-blue-50 dark:to-[#042417] border border-emerald-200/90 dark:border-[#145d3e] rounded-2xl p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Banknote className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                Cashier Handover & Reconciliation ({periodLabel})
                <Badge className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-[#00e676] border-emerald-300 dark:border-emerald-800 text-[10px] font-semibold">
                  Shift Settle
                </Badge>
              </h3>
              <p className="text-xs text-gray-600 dark:text-gray-400">
                Track physical cash collected to surrender to cashier vs. direct digital customer transfers
              </p>
            </div>
          </div>

          <Button
            size="sm"
            onClick={() => setIsHandoverModalOpen(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs h-8 gap-1.5 shadow-xs self-start sm:self-auto cursor-pointer"
          >
            <FileCheck className="w-3.5 h-3.5" />
            Cashier Handover Slip
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
          {/* Card 1: Physical Cash to Hand Over */}
          <div className="bg-white/95 dark:bg-[#091a13] backdrop-blur-xs p-3.5 sm:p-4 rounded-xl border border-emerald-200 dark:border-[#143225] shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5 truncate">
                <Banknote className="w-4 h-4 text-emerald-600 dark:text-[#00e676] shrink-0" />
                Cash in Hand
              </span>
              <Badge className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 text-[10px] font-bold">
                {cashOrders.length}
              </Badge>
            </div>
            <div className="text-base sm:text-2xl font-extrabold text-emerald-700 dark:text-[#00e676] mt-2 truncate">
              Br {totalCashAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <p className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 mt-1 truncate">
              Physical cash to handover
            </p>
          </div>

          {/* Card 2: Digital Transfers Verified */}
          <div className="bg-white/95 dark:bg-[#091a13] backdrop-blur-xs p-3.5 sm:p-4 rounded-xl border border-blue-200 dark:border-[#143225] shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-blue-800 dark:text-blue-400 uppercase tracking-wider flex items-center gap-1.5 truncate">
                <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                Transfers
              </span>
              <Badge className="bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-800 text-[10px] font-bold">
                {transferOrders.length}
              </Badge>
            </div>
            <div className="text-base sm:text-2xl font-extrabold text-blue-700 dark:text-blue-400 mt-2 truncate">
              Br {totalTransferAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-1 sm:gap-2 truncate">
              <span>Telebirr: <b>Br {totalTelebirrAmount.toFixed(0)}</b></span>
              <span>•</span>
              <span>CBE: <b>Br {totalCbeAmount.toFixed(0)}</b></span>
            </div>
          </div>

          {/* Card 3: Total Shift Sales */}
          <div className="col-span-2 sm:col-span-1 bg-white/95 dark:bg-[#091a13] backdrop-blur-xs p-3.5 sm:p-4 rounded-xl border border-gray-200 dark:border-[#143225] shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5 truncate">
                <Receipt className="w-4 h-4 text-gray-600 dark:text-gray-400 shrink-0" />
                Total Shift Sales
              </span>
              <Badge variant="outline" className="text-[10px] font-semibold dark:border-[#143225] dark:text-gray-300">
                {effectivePaidOrders.length} orders
              </Badge>
            </div>
            <div className="text-base sm:text-2xl font-extrabold text-gray-900 dark:text-white mt-2 truncate">
              Br {(totalCashAmount + totalTransferAmount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <p className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 mt-1 truncate">
              Combined Cash + Digital payment receipts
            </p>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MY PAID ORDERS FOR THIS PERIOD (WITH CASH & TRANSFER FILTERS)             */}
      {/* ========================================================================= */}
      <Card className="border-gray-200/80 dark:border-[#143225] bg-white dark:bg-[#091a13] shadow-xs overflow-hidden">
        <CardHeader className="bg-gray-50/60 dark:bg-[#071a12] border-b border-gray-100 dark:border-[#143225] py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Receipt className="w-4.5 h-4.5 text-emerald-600 dark:text-[#00e676]" />
                My Paid Orders ({periodLabel})
              </CardTitle>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Completed & paid tickets attributed to your service station
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/admin/orders')}
              className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 dark:border-[#143225] h-8 self-start sm:self-auto cursor-pointer"
            >
              All Orders Page &rarr;
            </Button>
          </div>

          {/* Filter Pills: All | Cash Only | Transfers | Telebirr | CBE Birr */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 mt-3.5 pt-3 border-t border-gray-100 dark:border-[#143225]">
            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1 shrink-0">
              <Filter className="w-3.5 h-3.5" />
              Filter by:
            </span>
            <button
              type="button"
              onClick={() => setPaymentTypeFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all shrink-0 cursor-pointer ${
                paymentTypeFilter === 'all'
                  ? 'bg-gray-900 dark:bg-[#00e676] text-white dark:text-[#032314] shadow-xs font-bold'
                  : 'bg-gray-100 dark:bg-[#071a12] text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#12281d]'
              }`}
            >
              All Paid ({effectivePaidOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setPaymentTypeFilter('cash')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                paymentTypeFilter === 'cash'
                  ? 'bg-emerald-600 text-white shadow-xs font-bold'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200/70 dark:border-emerald-800/60'
              }`}
            >
              <Banknote className="w-3.5 h-3.5" />
              Cash Handover ({cashOrders.length} • Br {totalCashAmount.toFixed(0)})
            </button>
            <button
              type="button"
              onClick={() => setPaymentTypeFilter('transfer')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                paymentTypeFilter === 'transfer'
                  ? 'bg-blue-600 text-white shadow-xs font-bold'
                  : 'bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200/70 dark:border-blue-800/60'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              All Transfers ({transferOrders.length} • Br {totalTransferAmount.toFixed(0)})
            </button>
            <button
              type="button"
              onClick={() => setPaymentTypeFilter('telebirr')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-all shrink-0 flex items-center gap-1 cursor-pointer ${
                paymentTypeFilter === 'telebirr'
                  ? 'bg-[#00A3E0] text-white shadow-xs font-bold'
                  : 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:bg-cyan-900/50 border border-cyan-200/70 dark:border-cyan-800/60'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-[#00A3E0] inline-block" />
              Telebirr ({telebirrOrders.length} • Br {totalTelebirrAmount.toFixed(0)})
            </button>
            <button
              type="button"
              onClick={() => setPaymentTypeFilter('cbe')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-all shrink-0 flex items-center gap-1 cursor-pointer ${
                paymentTypeFilter === 'cbe'
                  ? 'bg-purple-700 text-white shadow-xs font-bold'
                  : 'bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/50 border border-purple-200/70 dark:border-purple-800/60'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-purple-700 inline-block" />
              CBE Birr ({cbeOrders.length} • Br {totalCbeAmount.toFixed(0)})
            </button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {filteredPaidOrders.length === 0 ? (
            <div className="p-8 text-center text-gray-500 dark:text-gray-400 text-xs">
              <Receipt className="w-8 h-8 text-gray-300 dark:text-gray-600 mx-auto mb-2" />
              <p className="font-semibold text-gray-700 dark:text-gray-300 text-sm">
                No {paymentTypeFilter === 'cash' ? 'cash' : paymentTypeFilter === 'transfer' ? 'digital transfer' : paymentTypeFilter} orders found for {periodLabel.toLowerCase()}.
              </p>
              <button
                type="button"
                onClick={() => setPaymentTypeFilter('all')}
                className="text-blue-600 dark:text-blue-400 text-xs font-medium hover:underline mt-2 cursor-pointer"
              >
                Clear filter & show all ({effectivePaidOrders.length}) orders
              </button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-[#143225] text-left">
                  <thead className="bg-gray-50 dark:bg-[#071a12] border-b border-gray-200 dark:border-[#143225]">
                    <tr>
                      <th className="px-5 py-3.5 text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">
                        Table
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">
                        Order Total
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">
                        Payment Method
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">
                        Items Ordered
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">
                        Date &amp; Time
                      </th>
                      <th className="px-5 py-3.5 text-right text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-[#143225] bg-white dark:bg-[#091a13]">
                    {paginatedPaidOrders.map((order: any) => (
                      <tr key={order.id} className="hover:bg-gray-50/80 dark:hover:bg-[#0d2a1d] transition-colors">
                        {/* Table */}
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="flex flex-col items-start">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold bg-gray-100 dark:bg-[#0c2219] text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-[#143225]">
                              {order.table?.number
                                ? (String(order.table.number).toLowerCase().startsWith('t')
                                    ? order.table.number
                                    : `Table ${order.table.number}`)
                                : 'Walk-in'}
                            </span>
                            {order.customer?.firstName && (
                              <span className="text-[11px] text-gray-500 dark:text-gray-400 font-medium mt-1 truncate max-w-[120px]">
                                {order.customer.firstName} {order.customer.lastName || ''}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Order Total */}
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span className="text-sm font-bold text-gray-900 dark:text-white">
                            Br {Number(order.total).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </td>

                        {/* Payment Method */}
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          {getPaymentMethodBadge(order.paymentMethod)}
                        </td>

                        {/* Dish Preview Chips */}
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-1.5 flex-wrap max-w-md">
                            {(order.items || []).map((item: any, idx: number) => (
                              <span
                                key={idx}
                                className="bg-gray-100/90 dark:bg-[#0c2219] text-gray-700 dark:text-gray-300 px-2 py-0.5 rounded-md text-xs font-medium border border-gray-200/60 dark:border-[#143225] whitespace-nowrap"
                              >
                                <span className="font-bold text-gray-900 dark:text-white mr-1">{item.quantity}x</span>
                                {item.menuItem?.name || item.name || 'Dish'}
                              </span>
                            ))}
                            {(!order.items || order.items.length === 0) && (
                              <span className="text-xs text-gray-400 italic">No items recorded</span>
                            )}
                          </div>
                        </td>

                        {/* Date & Time */}
                        <td className="px-5 py-3.5 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          <div className="font-medium text-gray-900 dark:text-white">
                            {order.createdAt ? format(new Date(order.createdAt), 'MMM dd, yyyy') : 'Recent'}
                          </div>
                          <div className="text-xs text-gray-400 dark:text-gray-500">
                            {order.createdAt ? format(new Date(order.createdAt), 'hh:mm a') : ''}
                          </div>
                        </td>

                        {/* Action */}
                        <td className="px-5 py-3.5 whitespace-nowrap text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedOrderForDetails(order);
                              setIsOrderDetailsOpen(true);
                            }}
                            className="text-xs font-semibold h-8 px-3 border-gray-300 dark:border-[#143225] text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#12281d] shadow-2xs cursor-pointer"
                          >
                            View
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="px-5 py-3.5 bg-gray-50/70 dark:bg-[#071a12] border-t border-gray-200/80 dark:border-[#143225] flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                  Showing <span className="font-bold text-gray-900 dark:text-white">{totalPaidOrders === 0 ? 0 : startOrderIndex + 1}</span> to{' '}
                  <span className="font-bold text-gray-900 dark:text-white">{endOrderIndex}</span> of{' '}
                  <span className="font-bold text-gray-900 dark:text-white">{totalPaidOrders}</span> orders
                  {totalPaidPages > 1 && (
                    <span className="ml-1.5 text-gray-400 font-normal">
                      (Page {currentPaidPage} of {totalPaidPages})
                    </span>
                  )}
                </div>

                {totalPaidPages > 1 && (
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPaidOrdersPage((p) => Math.max(1, p - 1))}
                      disabled={currentPaidPage === 1}
                      className="h-8 px-2.5 text-xs font-semibold gap-1 border-gray-300 dark:border-[#143225] dark:text-gray-200 dark:hover:bg-[#12281d] disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </Button>

                    <div className="flex items-center gap-1 px-1">
                      {Array.from({ length: totalPaidPages }, (_, i) => i + 1).map((pageNum) => {
                        if (
                          totalPaidPages > 7 &&
                          pageNum !== 1 &&
                          pageNum !== totalPaidPages &&
                          Math.abs(pageNum - currentPaidPage) > 1
                        ) {
                          if (pageNum === 2 && currentPaidPage > 3) {
                            return <span key="ellipsis-start" className="px-1 text-xs text-gray-400">...</span>;
                          }
                          if (pageNum === totalPaidPages - 1 && currentPaidPage < totalPaidPages - 2) {
                            return <span key="ellipsis-end" className="px-1 text-xs text-gray-400">...</span>;
                          }
                          return null;
                        }

                        const isActive = pageNum === currentPaidPage;
                        return (
                          <button
                            key={pageNum}
                            type="button"
                            onClick={() => setPaidOrdersPage(pageNum)}
                            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-xs font-bold transition-all flex items-center justify-center cursor-pointer ${
                              isActive
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'text-gray-700 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-[#12281d]'
                            }`}
                          >
                            {pageNum}
                          </button>
                        );
                      })}
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPaidOrdersPage((p) => Math.min(totalPaidPages, p + 1))}
                      disabled={currentPaidPage === totalPaidPages}
                      className="h-8 px-2.5 text-xs font-semibold gap-1 border-gray-300 dark:border-[#143225] dark:text-gray-200 dark:hover:bg-[#12281d] disabled:opacity-40 cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* ========================================================================= */}
      {/* QUICK ACTIONS BAR                                                         */}
      {/* ========================================================================= */}
      <Card className="border-gray-200/80 dark:border-[#143225] bg-white dark:bg-[#091a13] shadow-xs">
        <CardHeader className="py-3 px-5 border-b border-gray-100 dark:border-[#143225]">
          <CardTitle className="text-sm font-bold text-gray-800 dark:text-white">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Button
              variant="outline"
              className="h-16 flex flex-col items-center justify-center gap-1.5 hover:bg-blue-50/80 dark:hover:bg-[#0d2a45] hover:border-blue-200 dark:border-[#143225] dark:text-gray-200 cursor-pointer"
              onClick={() => navigate('/admin/pos')}
            >
              <ShoppingBag className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <span className="text-xs font-semibold">New POS Order</span>
            </Button>
            <Button
              variant="outline"
              className="h-16 flex flex-col items-center justify-center gap-1.5 hover:bg-emerald-50/80 dark:hover:bg-[#0c2219] hover:border-emerald-200 dark:border-[#143225] dark:text-gray-200 cursor-pointer"
              onClick={() => navigate('/admin/tables')}
            >
              <Users className="w-5 h-5 text-emerald-600 dark:text-[#00e676]" />
              <span className="text-xs font-semibold">Manage Tables</span>
            </Button>
            <Button
              variant="outline"
              className="h-16 flex flex-col items-center justify-center gap-1.5 hover:bg-red-50/80 dark:hover:bg-[#2b1010] hover:border-red-200 dark:border-[#143225] dark:text-gray-200 cursor-pointer"
              onClick={() => navigate('/admin/waiter-calls')}
            >
              <Bell className="w-5 h-5 text-red-600 dark:text-red-400" />
              <span className="text-xs font-semibold">Customer Calls ({calls.length})</span>
            </Button>
            <Button
              variant="outline"
              className="h-16 flex flex-col items-center justify-center gap-1.5 hover:bg-amber-50/80 dark:hover:bg-[#2b2105] hover:border-amber-200 dark:border-[#143225] dark:text-gray-200 cursor-pointer"
              onClick={() => navigate('/admin/my-tips')}
            >
              <DollarSign className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <span className="text-xs font-semibold">Tips Details</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ========================================================================= */}
      {/* CASHIER SHIFT HANDOVER SLIP MODAL DIALOG                                  */}
      {/* ========================================================================= */}
      <Dialog open={isHandoverModalOpen} onOpenChange={setIsHandoverModalOpen}>
        <DialogContent className="max-w-lg p-6 bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] text-gray-900 dark:text-white" hideCloseButton>
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center justify-between text-gray-900 dark:text-white">
              <span className="flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-emerald-600 dark:text-[#00e676]" />
                Cashier Shift Handover Slip
              </span>
              <Badge className="bg-emerald-100 dark:bg-[#123627] text-emerald-800 dark:text-[#00e676] border-none font-semibold text-xs">
                {periodLabel}
              </Badge>
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-500 dark:text-gray-400">
              Official shift reconciliation slip showing physical cash in hand to surrender to cashier vs. customer transfer confirmations.
            </DialogDescription>
          </DialogHeader>

          <div className="print-slip print-slip-wide space-y-4 pt-2">
            {/* Meta info */}
            <div className="bg-gray-50 dark:bg-[#071a12] p-3.5 rounded-xl border border-gray-200 dark:border-[#143225] text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400 font-medium">Waiter / Server:</span>
                <span className="font-bold text-gray-900 dark:text-white">{user?.firstName || 'Server'} {user?.lastName || 'Waiter'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400 font-medium">Branch Location:</span>
                <span className="font-semibold text-gray-900 dark:text-white">{user?.branch?.name || 'Bole Main Branch'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400 font-medium">Settlement Time:</span>
                <span className="font-medium text-gray-800 dark:text-gray-200">{format(new Date(), 'EEEE, MMM d, yyyy • h:mm a')}</span>
              </div>
            </div>

            {/* Reconciliation Breakdown */}
            <div className="border border-gray-200 dark:border-[#143225] rounded-xl overflow-hidden divide-y divide-gray-100 dark:divide-[#143225] text-xs">
              {/* Cash Section */}
              <div className="p-3.5 bg-emerald-50/70 dark:bg-[#0c2219] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-200/80 dark:bg-[#143d2c] flex items-center justify-center text-emerald-800 dark:text-[#00e676]">
                    <Banknote className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-emerald-950 dark:text-[#00e676] text-xs">1. Physical Cash in Hand</span>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">Must physically surrender to cashier</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-extrabold text-base text-emerald-700 dark:text-[#00e676]">
                    Br {totalCashAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">{cashOrders.length} cash orders</span>
                </div>
              </div>

              {/* Digital Transfers Section */}
              <div className="p-3.5 bg-blue-50/70 dark:bg-[#081a2e] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-200/80 dark:bg-[#0f2d4f] flex items-center justify-center text-blue-800 dark:text-blue-300">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-blue-950 dark:text-blue-200 text-xs">2. Customer Digital Transfers</span>
                    <p className="text-[11px] text-blue-700 dark:text-blue-400">Telebirr, CBE Birr customer screenshots</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-extrabold text-base text-blue-700 dark:text-blue-400">
                    Br {totalTransferAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <span className="text-[10px] text-blue-700 dark:text-blue-400 font-medium">{transferOrders.length} transfers verified</span>
                </div>
              </div>

              {/* Transfer Details Sub-rows */}
              <div className="p-3 bg-gray-50/90 dark:bg-[#071a12] pl-6 space-y-1.5 text-[11px] text-gray-600 dark:text-gray-400">
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#00A3E0]" />
                    Telebirr Direct Payments:
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white">Br {totalTelebirrAmount.toFixed(2)} ({telebirrOrders.length} orders)</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-purple-700" />
                    CBE Birr Direct Payments:
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white">Br {totalCbeAmount.toFixed(2)} ({cbeOrders.length} orders)</span>
                </div>
              </div>

              {/* Total Summary */}
              <div className="p-3.5 bg-gray-100 dark:bg-[#0c2219] flex items-center justify-between font-bold text-sm text-gray-900 dark:text-white">
                <span>Total Shift Revenue Reconciled</span>
                <span className="text-base text-emerald-700 dark:text-[#00e676]">
                  Br {(totalCashAmount + totalTransferAmount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Signature Block */}
            <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
              <div className="border border-dashed border-gray-300 dark:border-[#143225] rounded-xl p-3 text-center bg-gray-50/50 dark:bg-[#071a12]">
                <div className="h-10 border-b border-gray-300 dark:border-[#143225] mb-1.5"></div>
                <span className="text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wider font-semibold">Waiter Signature</span>
              </div>
              <div className="border border-dashed border-gray-300 dark:border-[#143225] rounded-xl p-3 text-center bg-gray-50/50 dark:bg-[#071a12]">
                <div className="h-10 border-b border-gray-300 dark:border-[#143225] mb-1.5"></div>
                <span className="text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wider font-semibold">Cashier Received By</span>
              </div>
            </div>

            {/* Actions */}
            <div className="no-print flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-[#143225]">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsHandoverModalOpen(false)}
                className="text-xs dark:border-[#143225] dark:text-gray-300 dark:hover:bg-[#0c2219] cursor-pointer"
              >
                Close
              </Button>
              <Button
                size="sm"
                onClick={() => window.print()}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5 shadow-xs cursor-pointer font-bold"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Handover Slip
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* PAID ORDER DETAILS POPUP MODAL                                            */}
      {/* ========================================================================= */}
      <Dialog open={isOrderDetailsOpen} onOpenChange={setIsOrderDetailsOpen}>
        <DialogContent className="max-w-md p-6 bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] text-gray-900 dark:text-white" hideCloseButton>
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center justify-between text-gray-900 dark:text-white">
              <span className="flex items-center gap-2">
                <Receipt className="w-4.5 h-4.5 text-emerald-600 dark:text-[#00e676]" />
                Table {selectedOrderForDetails?.table?.number || 'Walk-in'} Receipt
              </span>
              {selectedOrderForDetails && getPaymentMethodBadge(selectedOrderForDetails.paymentMethod)}
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-500 dark:text-gray-400">
              Paid ticket • {selectedOrderForDetails?.createdAt ? format(new Date(selectedOrderForDetails.createdAt), 'MMM d, yyyy • h:mm a') : 'Recent'}
            </DialogDescription>
          </DialogHeader>

          {selectedOrderForDetails && (
            <div className="space-y-4 pt-2">
              <div className="border border-gray-200 dark:border-[#143225] rounded-xl divide-y divide-gray-100 dark:divide-[#143225] overflow-hidden text-xs">
                {(selectedOrderForDetails.items || []).map((item: any, idx: number) => (
                  <div key={idx} className="p-3 flex items-center justify-between bg-white dark:bg-[#071a12]">
                    <div>
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {item.quantity}x {item.menuItem?.name || item.name || 'Dish'}
                      </span>
                      {item.price && (
                        <p className="text-[11px] text-gray-500 dark:text-gray-400">Br {Number(item.price).toFixed(2)} each</p>
                      )}
                    </div>
                    <span className="font-bold text-gray-900 dark:text-[#00e676]">
                      Br {(Number(item.quantity || 1) * Number(item.price || (selectedOrderForDetails.total / (selectedOrderForDetails.items?.length || 1)))).toFixed(2)}
                    </span>
                  </div>
                ))}
                <div className="p-3 bg-gray-50 dark:bg-[#0c2219] flex items-center justify-between font-bold text-sm text-gray-900 dark:text-white">
                  <span>Total Settled</span>
                  <span className="text-base text-emerald-700 dark:text-[#00e676]">Br {Number(selectedOrderForDetails.total).toFixed(2)}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsOrderDetailsOpen(false)}
                  className="text-xs dark:border-[#143225] dark:text-gray-300 dark:hover:bg-[#0c2219] cursor-pointer"
                >
                  Close
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setIsOrderDetailsOpen(false);
                    navigate('/admin/orders');
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5 shadow-xs cursor-pointer font-semibold"
                >
                  All Orders Page &rarr;
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}