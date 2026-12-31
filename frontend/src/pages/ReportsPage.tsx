import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import reportsApi from '../api/reports';
import toast from 'react-hot-toast';
import {
  TrendingUp,
  DollarSign,
  ShoppingCart,
  Package,
  Calendar,
  Download,
  BarChart3,
  PieChart as PieChartIcon,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import {
  OverviewTab,
  SalesTab,
  ExpensesTab,
  ProfitLossTab,
} from '../components/reports/ReportTabs';

type TabType = 'overview' | 'sales' | 'expenses' | 'profit';
type DateRangeType = 'today' | 'week' | 'month' | 'year' | 'custom';

export default function ReportsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [dateRange, setDateRange] = useState<DateRangeType>('month');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  // Calculate date range
  const dateParams = useMemo(() => {
    const now = new Date();
    let startDate: Date;
    let endDate = new Date();

    switch (dateRange) {
      case 'today':
        startDate = new Date(now.setHours(0, 0, 0, 0));
        break;
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case 'year':
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
      case 'custom':
        startDate = customStartDate ? new Date(customStartDate) : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        endDate = customEndDate ? new Date(customEndDate) : new Date();
        break;
      default:
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    return {
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
    };
  }, [dateRange, customStartDate, customEndDate]);

  const formatCurrency = (amount: number) => {
    return `Br ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatNumber = (num: number) => {
    return num.toLocaleString('en-US');
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'sales', label: 'Sales', icon: TrendingUp },
    { id: 'expenses', label: 'Expenses', icon: DollarSign },
    { id: 'profit', label: 'Profit & Loss', icon: ShoppingCart },
  ];

  const handleExportCsv = async () => {
    setIsExporting(true);
    try {
      const escapeCsv = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;
      const rows: string[][] = [];

      if (activeTab === 'overview') {
        const salesRes: any =
          queryClient.getQueryData(['sales-summary', dateParams]) ||
          (await reportsApi.getSalesSummary(dateParams));
        const expRes: any =
          queryClient.getQueryData(['expenses-summary', dateParams]) ||
          (await reportsApi.getExpensesSummary(dateParams));
        const s = salesRes?.data || salesRes;
        const e = expRes?.data || expRes;
        const rev = s?.summary?.totalRevenue || 0;
        const netRev = s?.summary?.netRevenue ?? rev;
        const approvedExp = e?.summary?.totalPaid ?? e?.summary?.totalExpenses ?? 0;

        rows.push(['Metric', 'Value']);
        rows.push(['Period', `${dateParams.startDate} to ${dateParams.endDate}`]);
        rows.push(['Paid Orders', String(s?.summary?.totalOrders || 0)]);
        rows.push(['Total Collected (ETB)', rev.toFixed(2)]);
        rows.push(['Tax (ETB)', (s?.summary?.totalTax || 0).toFixed(2)]);
        rows.push(['VAT (ETB)', (s?.summary?.totalVat || 0).toFixed(2)]);
        rows.push(['Service Charge (ETB)', (s?.summary?.totalServiceCharge || 0).toFixed(2)]);
        rows.push(['Net Sales (ETB)', netRev.toFixed(2)]);
        rows.push(['Approved Expenses (ETB)', approvedExp.toFixed(2)]);
        rows.push(['Pending Expenses (ETB)', (e?.summary?.totalPending || 0).toFixed(2)]);
        rows.push(['Net Profit (ETB)', (netRev - approvedExp).toFixed(2)]);
        rows.push(['Avg Order Value (ETB)', (s?.summary?.averageOrderValue || 0).toFixed(2)]);
      } else if (activeTab === 'sales') {
        const byDateRes: any =
          queryClient.getQueryData(['sales-by-date', dateParams]) ||
          (await reportsApi.getSalesByDate({ ...dateParams, groupBy: 'day' }));
        const topRes: any =
          queryClient.getQueryData(['top-selling-items', dateParams]) ||
          (await reportsApi.getTopSellingItems({ ...dateParams, limit: 20 }));

        const dList = (byDateRes?.data || byDateRes)?.data || [];
        const tList = (topRes?.data || topRes)?.items || [];

        rows.push(['Date', 'Orders', 'Revenue (ETB)', 'Tax (ETB)', 'Service Charge (ETB)']);
        dList.forEach((d: any) =>
          rows.push([d.date, String(d.orders || 0), String(d.revenue || 0), String(d.tax || 0), String(d.serviceCharge || 0)])
        );
        rows.push([]);
        rows.push(['Top Selling Item', 'Category', 'Qty Sold', 'Revenue (ETB)']);
        tList.forEach((it: any) =>
          rows.push([
            it.menuItem?.name || 'Item',
            it.menuItem?.category?.name || '',
            String(it.quantitySold || 0),
            String(it.revenue || 0),
          ])
        );
      } else if (activeTab === 'expenses') {
        const expRes: any =
          queryClient.getQueryData(['expenses-summary', dateParams]) ||
          (await reportsApi.getExpensesSummary(dateParams));
        const e = expRes?.data || expRes;
        rows.push(['Category', 'Items Count', 'Total Amount (ETB)']);
        (e?.byCategory || []).forEach((c: any) =>
          rows.push([c.category, String(c.count || 0), String(c.amount || 0)])
        );
        rows.push([]);
        rows.push(['Total Expenses (ETB)', '', String(e?.summary?.totalExpenses || 0)]);
      } else {
        const plRes: any =
          queryClient.getQueryData(['profit-loss', dateParams]) ||
          (await reportsApi.getProfitLoss(dateParams));
        const pl = plRes?.data || plRes;
        rows.push(['Section', 'Line Item', 'Amount (ETB)']);
        rows.push(['Revenue', 'Gross Sales', String(pl?.revenue?.grossSales ?? pl?.revenue?.sales ?? 0)]);
        rows.push(['Revenue', 'Discounts', String(-(pl?.revenue?.discounts || 0))]);
        rows.push(['Revenue', 'Net Sales', String(pl?.revenue?.sales || 0)]);
        rows.push(['Revenue', 'Tax', String(pl?.revenue?.tax || 0)]);
        rows.push(['Revenue', 'VAT', String(pl?.revenue?.vat || 0)]);
        rows.push(['Revenue', 'Service Charges', String(pl?.revenue?.serviceCharge || 0)]);
        rows.push(['Revenue', 'Total Collected', String(pl?.revenue?.totalRevenue || 0)]);
        Object.entries(pl?.expenses || {}).forEach(([k, v]) =>
          rows.push(['Expense', k, String(v || 0)])
        );
        rows.push(['Profit', 'Gross Profit', String(pl?.profit?.gross || 0)]);
        rows.push(['Profit', 'Net Profit', String(pl?.profit?.net || 0)]);
        rows.push(['Profit', 'Margin (%)', String((pl?.profit?.margin || 0).toFixed(2))]);
      }

      const csv = '\uFEFF' + rows.map((r) => r.map(escapeCsv).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rms-${activeTab}-report-${dateParams.startDate}-to-${dateParams.endDate}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Exported ${activeTab} CSV report`);
    } catch (err) {
      console.error('Export report error:', err);
      toast.error('Failed to export report');
    } finally {
      setIsExporting(false);
    }
  };

  const dateRanges = [
    { id: 'today', label: 'Today' },
    { id: 'week', label: 'Last 7 Days' },
    { id: 'month', label: 'This Month' },
    { id: 'year', label: 'This Year' },
    { id: 'custom', label: 'Custom' },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reports & Analytics</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Track your business performance and make data-driven decisions
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={handleExportCsv}
              disabled={isExporting}
              className="gap-2 dark:border-[#283044] dark:text-gray-300 dark:hover:bg-[#141b2b] cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {isExporting ? 'Exporting...' : 'Export'}
            </Button>
          </div>
        </div>

        {/* Tabs - Scrollable on mobile without scrollbars */}
        <div className="flex items-center gap-1.5 sm:gap-2 border-b border-gray-200 dark:border-[#283044] overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as TabType)}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-2.5 sm:py-3 font-semibold text-xs sm:text-sm transition border-b-2 cursor-pointer whitespace-nowrap ${activeTab === tab.id
                    ? 'border-amber-600 dark:border-[#eab308] text-amber-600 dark:text-[#eab308]'
                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Date Range Selector - Clean without redundant "Date Range:" text */}
      <div className="mb-4 sm:mb-6 bg-white dark:bg-[#0d111a] rounded-2xl border border-gray-200/80 dark:border-[#283044] p-2.5 sm:p-4 shadow-xs">
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
          <div className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-[#141b2b] flex items-center justify-center text-gray-500 dark:text-gray-400 shrink-0">
            <Calendar className="w-4 h-4" />
          </div>

          {dateRanges.map((range) => (
            <button
              key={range.id}
              onClick={() => setDateRange(range.id as DateRangeType)}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap ${dateRange === range.id
                  ? 'bg-amber-600 dark:bg-[#eab308] text-white dark:text-[#1a1203] font-bold shadow-2xs'
                  : 'bg-gray-100 dark:bg-[#141b2b] text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-[#141b2b]'
                }`}
            >
              {range.label}
            </button>
          ))}

          {dateRange === 'custom' && (
            <div className="flex items-center gap-1.5 ml-2">
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="px-2 py-1 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg text-xs"
              />
              <span className="text-gray-400 text-xs">to</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="px-2 py-1 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg text-xs"
              />
            </div>
          )}
        </div>
      </div>

      {/* Tab Content */}
      <div className="space-y-6">
        {activeTab === 'overview' && <OverviewTab dateParams={dateParams} />}
        {activeTab === 'sales' && <SalesTab dateParams={dateParams} />}
        {activeTab === 'expenses' && <ExpensesTab dateParams={dateParams} />}
        {activeTab === 'profit' && <ProfitLossTab dateParams={dateParams} />}
      </div>
    </div>
  );
}
