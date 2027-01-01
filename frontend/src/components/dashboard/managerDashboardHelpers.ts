import { format } from 'date-fns';
import { OrderStatus } from '../../api/orders';
import {
  MANAGER_DEMO_POPULAR_FOODS as popularFoods,
  MANAGER_DEMO_TIMEFRAME_DATA as timeframeData,
  type RecentOrder,
} from '../../data/demo/managerDemoData';

export function computeOverviewChartData(
  isDemoMode: boolean,
  timeframe: '1d' | '7d' | '30d' | '90d',
  realOrders: any[],
  realExpenses: any[]
) {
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
        .filter(
          (o: any) =>
            o.status !== OrderStatus.CANCELLED &&
            o.createdAt &&
            new Date(o.createdAt).toDateString() === key
        )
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
}

export function computeStatsSummary(
  isDemoMode: boolean,
  dateFilter: 'today' | 'week' | 'month' | 'all' | 'custom',
  realOrders: any[],
  realExpenses: any[]
) {
  let baseSales = 48250.0;
  let baseOrders = 184;
  let baseProfit = 16887.5;
  let growth = '+14.2%';

  if (dateFilter === 'week') {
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
}

export function mapRealOrdersToRecent(realOrders: any[]): RecentOrder[] {
  return (realOrders || []).map((o: any) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    type: (o.type || 'DINE_IN') as any,
    customer: o.customerName?.trim() || 'Guest Customer',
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
    status:
      o.status === 'COMPLETED' || o.paymentStatus === 'PAID'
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
}

export function computePopularDishes(isDemoMode: boolean, realOrders: any[]) {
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
}

export function computeSalesTrendData(
  isDemoMode: boolean,
  chartPoints: Array<{ label: string; revenue: number }>,
  dateFilter: 'today' | 'week' | 'month' | 'all' | 'custom',
  periodLabel: string
) {
  if (!isDemoMode) {
    const maxSales = Math.max(...chartPoints.map((p) => p.revenue), 100);
    const stepX = chartPoints.length > 1 ? 270 / (chartPoints.length - 1) : 270;
    const mapped = chartPoints.map((p, idx) => ({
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
}

export function computePeakHoursData(
  isDemoMode: boolean,
  realOrders: any[],
  ordersSummaryCount: number
) {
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

  const factor = Math.max(0.2, ordersSummaryCount / 184);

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
}

export function computeOperationsMetrics(
  isDemoMode: boolean,
  liveEmployeesRes: any,
  realOrders: any[],
  liveReservationsRes: any
) {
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
}

export function getDashboardOrderStatusColor(status: string) {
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
}
