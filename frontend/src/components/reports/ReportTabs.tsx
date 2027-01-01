import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import reportsApi from '../../api/reports';

const COLORS = {
  primary: '#10b981',
  danger: '#ef4444',
};

const CHART_COLORS = [
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#f97316',
];

function formatReportCurrency(amount: number | null | undefined, decimals = 0) {
  const value = amount || 0;
  return `Br ${value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export interface ReportTabProps {
  dateParams: { startDate: string; endDate: string };
}

export function OverviewTab({ dateParams }: ReportTabProps) {
  const { data: salesData, isLoading: loadingSales } = useQuery({
    queryKey: ['sales-summary', dateParams],
    queryFn: () => reportsApi.getSalesSummary(dateParams),
  });

  const { data: expensesData, isLoading: loadingExpenses } = useQuery({
    queryKey: ['expenses-summary', dateParams],
    queryFn: () => reportsApi.getExpensesSummary(dateParams),
  });

  const sales = salesData?.data || salesData;
  const expenses = expensesData?.data || expensesData;

  const revenue = sales?.summary?.totalRevenue || 0;
  const netRevenue = sales?.summary?.netRevenue ?? revenue;
  const totalExpenses = expenses?.summary?.totalExpenses || 0;
  const approvedExpenses = expenses?.summary?.totalPaid ?? totalExpenses;
  const profit = netRevenue - approvedExpenses;
  const profitMargin = netRevenue > 0 ? ((profit / netRevenue) * 100).toFixed(1) : '0';

  if (loadingSales || loadingExpenses) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading overview...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <MetricCard
          title="Total Revenue"
          value={formatReportCurrency(revenue)}
          subtitle={`${sales?.summary?.totalOrders || 0} paid orders`}
        />
        <MetricCard
          title="Approved Expenses"
          value={formatReportCurrency(approvedExpenses)}
          subtitle={`${expenses?.summary?.expenseCount || 0} active records`}
        />
        <MetricCard
          title="Net Profit"
          value={formatReportCurrency(profit)}
          subtitle={`${profitMargin}% of net sales`}
        />
        <MetricCard
          title="Avg Order Value"
          value={formatReportCurrency(sales?.summary?.averageOrderValue || 0)}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0d111a] border border-gray-100 dark:border-[#283044] rounded-xl shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Quick Summary</h3>
          <div className="space-y-3">
            <StatRow label="Paid Orders" value={sales?.summary?.totalOrders || 0} />
            <StatRow label="Tax Collected" value={formatReportCurrency(sales?.summary?.totalTax)} />
            <StatRow label="VAT Collected" value={formatReportCurrency(sales?.summary?.totalVat)} />
            <StatRow
              label="Service Charges"
              value={formatReportCurrency(sales?.summary?.totalServiceCharge)}
            />
            <StatRow label="Net Sales" value={formatReportCurrency(netRevenue)} />
          </div>
        </div>

        <div className="bg-white dark:bg-[#0d111a] border border-gray-100 dark:border-[#283044] rounded-xl shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Expense & Margin Health
          </h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600 dark:text-gray-400">Expense Ratio (Approved / Net Sales)</span>
                <span className="font-semibold text-gray-900 dark:text-white">
                  {netRevenue > 0 ? Math.min(999, (approvedExpenses / netRevenue) * 100).toFixed(1) : '0.0'}%
                </span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-[#141b2b] rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full"
                  style={{
                    width: `${netRevenue > 0 ? Math.min(100, Math.max(0, (approvedExpenses / netRevenue) * 100)) : 0}%`,
                  }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600 dark:text-gray-400">Pending Expenses</span>
                <span className="font-semibold text-gray-900 dark:text-white">
                  {formatReportCurrency(expenses?.summary?.totalPending || 0)}
                </span>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600 dark:text-gray-400">Net Profit Margin</span>
                <span className="font-semibold text-gray-900 dark:text-white">{profitMargin}%</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-[#141b2b] rounded-full h-2">
                <div
                  className={`h-2 rounded-full ${
                    parseFloat(profitMargin) >= 20
                      ? 'bg-amber-600 dark:bg-[#eab308]'
                      : 'bg-orange-500'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, parseFloat(profitMargin)))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  title,
  value,
  subtitle,
}: {
  title: string;
  value: string;
  subtitle?: string;
}) {
  return (
    <div className="bg-white dark:bg-[#0d111a] border border-gray-200/80 dark:border-[#283044] rounded-xl sm:rounded-2xl shadow-xs p-2.5 sm:p-4">
      <div className="flex items-center justify-between mb-1 sm:mb-2">
        <p className="text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 truncate">
          {title}
        </p>
      </div>
      <p className="text-sm sm:text-2xl font-black text-gray-900 dark:text-white truncate">
        {value}
      </p>
      {subtitle && (
        <p className="text-[9px] sm:text-[11px] text-gray-400 dark:text-gray-500 mt-0.5 truncate">
          {subtitle}
        </p>
      )}
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-[#283044] last:border-0">
      <span className="text-sm text-gray-600 dark:text-gray-400">{label}</span>
      <span className="text-sm font-semibold text-gray-900 dark:text-white">{value}</span>
    </div>
  );
}

export function SalesTab({ dateParams }: ReportTabProps) {
  const { data: salesByDate, isLoading: loadingSales } = useQuery({
    queryKey: ['sales-by-date', dateParams],
    queryFn: () => reportsApi.getSalesByDate({ ...dateParams, groupBy: 'day' }),
  });

  const { data: topItems, isLoading: loadingItems } = useQuery({
    queryKey: ['top-selling-items', dateParams],
    queryFn: () => reportsApi.getTopSellingItems({ ...dateParams, limit: 10 }),
  });

  const { data: revenueByCategory, isLoading: loadingCategory } = useQuery({
    queryKey: ['revenue-by-category', dateParams],
    queryFn: () => reportsApi.getRevenueByCategory(dateParams),
  });

  const salesData = salesByDate?.data || salesByDate;
  const topItemsData = topItems?.data || topItems;
  const categoryData = revenueByCategory?.data || revenueByCategory;

  if (loadingSales || loadingItems || loadingCategory) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading sales reports...</div>
      </div>
    );
  }

  const revenueChartData =
    salesData?.data?.map((item: any) => ({
      date: new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      revenue: item.revenue || 0,
      orders: item.orders || 0,
    })) || [];

  const categoryChartData =
    categoryData?.categories?.slice(0, 6).map((item: any) => ({
      name: item.category || 'Unknown',
      value: item.revenue || 0,
    })) || [];

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#0d111a] border border-gray-100 dark:border-[#283044] rounded-xl shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Revenue Trend</h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={revenueChartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#283044" />
            <XAxis dataKey="date" stroke="#9ca3af" />
            <YAxis stroke="#9ca3af" />
            <Tooltip formatter={(value: number) => formatReportCurrency(value)} />
            <Legend />
            <Line
              type="monotone"
              dataKey="revenue"
              stroke={COLORS.primary}
              strokeWidth={2}
              name="Revenue"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0d111a] border border-gray-100 dark:border-[#283044] rounded-xl shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Top Selling Items
          </h3>
          <div className="space-y-3">
            {topItemsData?.items?.slice(0, 10).map((item: any, index: number) => (
              <div
                key={item.menuItem.id}
                className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-[#283044] last:border-0"
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-amber-100 dark:bg-[#141b2b] text-amber-600 dark:text-[#eab308] flex items-center justify-center text-xs font-semibold">
                    {index + 1}
                  </span>
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {item.menuItem.name}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {item.menuItem.category.name}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-gray-900 dark:text-white">
                    {item.quantitySold} sold
                  </p>
                  <p className="text-xs text-gray-500 dark:text-[#eab308] font-medium">
                    {formatReportCurrency(item.revenue)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0d111a] border border-gray-100 dark:border-[#283044] rounded-xl shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Revenue by Category
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={categoryChartData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }: any) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {categoryChartData.map((_: any, index: number) => (
                  <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value: number) => formatReportCurrency(value)} />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-4 space-y-2">
            {categoryData?.categories?.slice(0, 6).map((item: any, index: number) => (
              <div key={item.category} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                  />
                  <span className="text-gray-700 dark:text-gray-300">{item.category}</span>
                </div>
                <span className="font-medium text-gray-900 dark:text-[#eab308]">
                  {formatReportCurrency(item.revenue)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ExpensesTab({ dateParams }: ReportTabProps) {
  const { data: expensesData, isLoading } = useQuery({
    queryKey: ['expenses-summary', dateParams],
    queryFn: () => reportsApi.getExpensesSummary(dateParams),
  });

  const expenses = expensesData?.data || expensesData;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading expense reports...</div>
      </div>
    );
  }

  const chartData =
    expenses?.byCategory?.map((item: any) => ({
      name: item.category,
      value: item.amount,
    })) || [];

  const totalExpenses = expenses?.summary?.totalExpenses || 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#0d111a] border border-transparent dark:border-[#283044] rounded-lg shadow p-6">
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Total Expenses</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">
            {formatReportCurrency(totalExpenses)}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {expenses?.summary?.expenseCount || 0} transactions
          </p>
        </div>
        <div className="bg-white dark:bg-[#0d111a] border border-transparent dark:border-[#283044] rounded-lg shadow p-6">
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Paid</p>
          <p className="text-2xl font-bold text-amber-600 dark:text-[#eab308]">
            {formatReportCurrency(expenses?.summary?.totalPaid)}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Completed payments</p>
        </div>
        <div className="bg-white dark:bg-[#0d111a] border border-transparent dark:border-[#283044] rounded-lg shadow p-6">
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Pending</p>
          <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">
            {formatReportCurrency(expenses?.summary?.totalPending)}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Awaiting payment</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0d111a] border border-gray-100 dark:border-[#283044] rounded-xl shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Expense Breakdown
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }: any) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {chartData.map((_: any, index: number) => (
                  <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value: number) => formatReportCurrency(value)} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white dark:bg-[#0d111a] border border-gray-100 dark:border-[#283044] rounded-xl shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">By Category</h3>
          <div className="space-y-3">
            {expenses?.byCategory?.map((item: any, index: number) => {
              const percentage =
                totalExpenses > 0 ? ((item.amount / totalExpenses) * 100).toFixed(1) : '0';
              return (
                <div key={item.category} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                      />
                      <span className="text-sm font-medium text-gray-900 dark:text-gray-200">
                        {item.category}
                      </span>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-gray-900 dark:text-white">
                        {formatReportCurrency(item.amount)}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{item.count} items</p>
                    </div>
                  </div>
                  <div className="w-full bg-gray-200 dark:bg-[#141b2b] rounded-full h-2">
                    <div
                      className="h-2 rounded-full"
                      style={{
                        width: `${percentage}%`,
                        backgroundColor: CHART_COLORS[index % CHART_COLORS.length],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProfitLossTab({ dateParams }: ReportTabProps) {
  const { data: profitLossData, isLoading } = useQuery({
    queryKey: ['profit-loss', dateParams],
    queryFn: () => reportsApi.getProfitLoss(dateParams),
  });

  const pl = profitLossData?.data || profitLossData;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500 dark:text-gray-400">
          Loading profit & loss statement...
        </div>
      </div>
    );
  }

  const revenue = pl?.revenue || {
    sales: 0,
    grossSales: 0,
    discounts: 0,
    tax: 0,
    vat: 0,
    serviceCharge: 0,
    totalRevenue: 0,
  };
  const expenses = pl?.expenses || {
    ingredients: 0,
    utilities: 0,
    payroll: 0,
    rent: 0,
    marketing: 0,
    maintenance: 0,
    other: 0,
    totalExpenses: 0,
  };
  const profit = pl?.profit || { gross: 0, net: 0, margin: 0 };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-amber-50 to-amber-100 dark:from-[#1e273b] dark:to-[#141b2b] rounded-xl shadow p-6 border border-amber-200 dark:border-[#283044]">
          <p className="text-sm text-amber-700 dark:text-amber-300 mb-1 font-medium">
            Gross Profit
          </p>
          <p className="text-3xl font-bold text-amber-900 dark:text-[#eab308]">
            {formatReportCurrency(profit.gross, 2)}
          </p>
          <p className="text-xs text-amber-600 dark:text-amber-400 mt-2">
            Net Sales - Ingredients
          </p>
        </div>
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/60 dark:to-blue-900/40 rounded-xl shadow p-6 border border-blue-200 dark:border-blue-800/60">
          <p className="text-sm text-blue-700 dark:text-blue-300 mb-1 font-medium">Net Profit</p>
          <p className="text-3xl font-bold text-blue-900 dark:text-blue-200">
            {formatReportCurrency(profit.net, 2)}
          </p>
          <p className="text-xs text-blue-600 dark:text-blue-400 mt-2">After approved expenses</p>
        </div>
        <div className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/60 dark:to-purple-900/40 rounded-xl shadow p-6 border border-purple-200 dark:border-purple-800/60">
          <p className="text-sm text-purple-700 dark:text-purple-300 mb-1 font-medium">
            Profit Margin
          </p>
          <p className="text-3xl font-bold text-purple-900 dark:text-purple-200">
            {profit.margin.toFixed(1)}%
          </p>
          <p className="text-xs text-purple-600 dark:text-purple-400 mt-2">Net / Net Sales</p>
        </div>
      </div>

      <div className="bg-white dark:bg-[#0d111a] border border-gray-100 dark:border-[#283044] rounded-xl shadow">
        <div className="p-6 border-b border-gray-200 dark:border-[#283044]">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            Profit & Loss Statement
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {new Date(dateParams.startDate).toLocaleDateString()} -{' '}
            {new Date(dateParams.endDate).toLocaleDateString()}
          </p>
        </div>

        <div className="p-6 space-y-6">
          <div>
            <h4 className="text-sm font-bold text-gray-900 dark:text-white mb-3 uppercase tracking-wide">
              Revenue
            </h4>
            <div className="space-y-2 ml-4">
              {(revenue.discounts ?? 0) > 0 && (
                <>
                  <PLRow label="Gross Sales" amount={revenue.grossSales ?? revenue.sales + revenue.discounts} />
                  <PLRow label="Discounts" amount={-(revenue.discounts ?? 0)} indent danger />
                </>
              )}
              <PLRow label="Net Sales" amount={revenue.sales} bold />
              <PLRow label="Tax Collected" amount={revenue.tax} indent />
              <PLRow label="VAT Collected" amount={revenue.vat ?? 0} indent />
              <PLRow label="Service Charges" amount={revenue.serviceCharge} indent />
              <PLRow label="Total Collected" amount={revenue.totalRevenue} bold />
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold text-gray-900 dark:text-white mb-3 uppercase tracking-wide">
              Expenses
            </h4>
            <div className="space-y-2 ml-4">
              <PLRow label="Ingredients & Supplies" amount={expenses.ingredients} />
              <PLRow label="Utilities" amount={expenses.utilities} />
              <PLRow label="Payroll" amount={expenses.payroll} />
              <PLRow label="Rent" amount={expenses.rent} />
              <PLRow label="Marketing" amount={expenses.marketing} />
              <PLRow label="Maintenance" amount={expenses.maintenance} />
              <PLRow label="Other" amount={expenses.other} />
              <PLRow label="Total Expenses (Approved)" amount={expenses.totalExpenses} bold danger />
            </div>
          </div>

          <div className="border-t-2 border-gray-300 dark:border-[#283044] pt-4">
            <PLRow label="Gross Profit" amount={profit.gross} bold large success />
            <PLRow label="Net Profit" amount={profit.net} bold large success />
          </div>

          {pl?.cogs && (
            <div className="rounded-lg bg-gray-50 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wide">
                  Recipe Food Cost (Prepared Dishes)
                </h4>
                <span className="text-[11px] text-gray-500 dark:text-gray-400">
                  Informational — not double-counted with PO Ingredients
                </span>
              </div>
              <PLRow label="Theoretical Recipe COGS" amount={pl.cogs.recipeCost || 0} />
              <div className="flex items-center justify-between py-1 text-sm">
                <span className="text-gray-700 dark:text-gray-300">Food Cost % of Net Sales</span>
                <span className="font-semibold text-gray-900 dark:text-white">
                  {Number(pl.cogs.foodCostPct || 0).toFixed(1)}%
                </span>
              </div>
              <PLRow label="Estimated Dish Margin (Net Sales - Recipe COGS)" amount={pl.cogs.grossMargin || 0} bold success />
            </div>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-[#0d111a] border border-gray-100 dark:border-[#283044] rounded-xl shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Financial Overview
        </h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart
            data={[
              { name: 'Net Sales', amount: revenue.sales, fill: COLORS.primary },
              { name: 'Expenses', amount: expenses.totalExpenses, fill: COLORS.danger },
              {
                name: 'Net Profit',
                amount: profit.net,
                fill: profit.net >= 0 ? COLORS.primary : COLORS.danger,
              },
            ]}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#283044" />
            <XAxis dataKey="name" stroke="#9ca3af" />
            <YAxis stroke="#9ca3af" />
            <Tooltip formatter={(value: number) => formatReportCurrency(value, 2)} cursor={false} />
            <Bar dataKey="amount" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function PLRow({
  label,
  amount,
  bold,
  indent,
  large,
  success,
  danger,
}: {
  label: string;
  amount: number;
  bold?: boolean;
  indent?: boolean;
  large?: boolean;
  success?: boolean;
  danger?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between py-2 ${
        bold ? 'border-t border-gray-200 dark:border-[#283044]' : ''
      }`}
    >
      <span
        className={`${indent ? 'ml-4 text-sm' : ''} ${bold ? 'font-bold' : ''} ${
          large ? 'text-lg' : 'text-sm'
        } ${
          success
            ? 'text-amber-900 dark:text-[#eab308]'
            : danger
            ? 'text-red-900 dark:text-red-400'
            : 'text-gray-700 dark:text-gray-300'
        }`}
      >
        {label}
      </span>
      <span
        className={`${bold ? 'font-bold' : ''} ${large ? 'text-lg' : 'text-sm'} ${
          success
            ? 'text-amber-900 dark:text-[#eab308]'
            : danger
            ? 'text-red-900 dark:text-red-400'
            : 'text-gray-900 dark:text-white'
        }`}
      >
        {formatReportCurrency(amount, 2)}
      </span>
    </div>
  );
}
