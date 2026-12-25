import { BarChart3, PieChart as PieIcon, TrendingUp, Users } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TableStatus } from '../../api/tables';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

interface WaiterChartsGridProps {
  periodLabel: string;
  effectiveStats: {
    trend: Array<{ time: string; sales: number; tips: number }>;
    payments: Array<{ name: string; value: number; percentage: number; color: string }>;
    dishes: Array<{ name: string; revenue: number; orders: number }>;
    totalSales: number;
  };
  effectiveTables: any[];
  onNavigateTables: () => void;
}

export function WaiterChartsGrid({
  periodLabel,
  effectiveStats,
  effectiveTables,
  onNavigateTables,
}: WaiterChartsGridProps) {
  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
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
                <AreaChart
                  data={effectiveStats.trend}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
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
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#2a3f35"
                    opacity={0.3}
                  />
                  <XAxis
                    dataKey="time"
                    tick={{ fontSize: 11, fill: '#8899a6' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#8899a6' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `Br ${v}`}
                  />
                  <Tooltip
                    formatter={(value: any, name: any) => [
                      `Br ${Number(value).toLocaleString()}`,
                      name,
                    ]}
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

        <Card className="border-gray-200/80 dark:border-[#143225] bg-white dark:bg-[#091a13] shadow-xs flex flex-col justify-between">
          <CardHeader className="pb-1">
            <CardTitle className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              Payment Methods Breakdown
            </CardTitle>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Distribution across Telebirr, CBE Birr & Cash
            </p>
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
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[10px] text-gray-400 font-medium">TOTAL PAID</span>
                <span className="text-sm font-bold text-gray-800 dark:text-white">
                  Br {(effectiveStats.totalSales / 1000).toFixed(1)}k
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-3 pt-2 border-t border-gray-100 dark:border-[#143225]">
              {effectiveStats.payments.map((item, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-1.5 rounded-lg bg-gray-50/80 dark:bg-[#071a12] text-xs border border-transparent dark:border-[#143225]"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="font-medium text-gray-700 dark:text-gray-300 truncate text-[11px]">
                      {item.name}
                    </span>
                  </div>
                  <span className="font-bold text-gray-900 dark:text-white text-[11px]">
                    {item.percentage}%
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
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
              <Badge
                variant="outline"
                className="text-xs bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900/50"
              >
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
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="#2a3f35"
                    opacity={0.3}
                  />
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
                    formatter={(value: any, _name: any, item: any) => [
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
                onClick={onNavigateTables}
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
                  onClick={onNavigateTables}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50 dark:bg-[#071a12] hover:bg-gray-100 dark:hover:bg-[#0d2e20] transition-colors cursor-pointer border border-gray-100 dark:border-[#143225]"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-950/60 flex items-center justify-center font-bold text-blue-800 dark:text-blue-300 text-xs">
                      T{table.number}
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-gray-900 dark:text-white">
                        Table {table.number}
                      </span>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">
                        {table.guests > 0
                          ? `${table.guests} guests • ${table.timeElapsed}`
                          : `Capacity: ${table.capacity}`}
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
    </>
  );
}
