import { Clock, Package, ShoppingBag } from 'lucide-react';
import type { RecentOrder } from '../../data/demo/managerDemoData';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

interface LowStockWidgetItem {
  name: string;
  current: number;
  threshold: number;
  unit: string;
  urgency?: string;
}

interface ManagerBottomRowProps {
  periodLabel: string;
  orderChannelFilter: 'ALL' | 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  setOrderChannelFilter: (ch: 'ALL' | 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY') => void;
  filteredOrders: RecentOrder[];
  lowStockItems: LowStockWidgetItem[];
  isDemoMode: boolean;
  getStatusColor: (status: string) => string;
  onResetToAllTime: () => void;
  onSelectOrder: (order: RecentOrder) => void;
  onViewAllOrders: () => void;
  onCreatePurchaseOrder: () => void;
}

export function ManagerBottomRow({
  periodLabel,
  orderChannelFilter,
  setOrderChannelFilter,
  filteredOrders,
  lowStockItems,
  isDemoMode,
  getStatusColor,
  onResetToAllTime,
  onSelectOrder,
  onViewAllOrders,
  onCreatePurchaseOrder,
}: ManagerBottomRowProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="lg:col-span-2 border-gray-200 dark:border-[#143225] shadow-2xs">
        <CardHeader className="pb-2">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="text-lg font-bold text-gray-900 dark:text-white">
                Recent orders
              </CardTitle>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Live order stream across Dine-in, Takeaway, and Delivery
              </p>
            </div>

            <div className="flex items-center bg-gray-100 dark:bg-[#071a12] p-0.5 rounded-lg border border-gray-200 dark:border-[#143225] text-xs">
              {(['ALL', 'DINE_IN', 'TAKEAWAY', 'DELIVERY'] as const).map((ch) => (
                <button
                  key={ch}
                  onClick={() => setOrderChannelFilter(ch)}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                    orderChannelFilter === ch
                      ? 'bg-white dark:bg-[#123627] text-gray-900 dark:text-[#00e676] shadow-2xs'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  {ch === 'ALL'
                    ? 'All'
                    : ch === 'DINE_IN'
                    ? 'Dine-In'
                    : ch === 'TAKEAWAY'
                    ? 'Takeaway'
                    : 'Delivery'}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-200 dark:border-[#143225] text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  <th className="py-3 px-3">Order #</th>
                  <th className="py-3 px-3">Customer / Channel</th>
                  <th className="py-3 px-3">Table / Server</th>
                  <th className="py-3 px-3 text-right">Total (Br)</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-[#143225] text-xs sm:text-sm">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-gray-500 dark:text-gray-400">
                      <ShoppingBag className="w-8 h-8 mx-auto text-gray-300 dark:text-gray-600 mb-2" />
                      <p className="font-semibold text-sm text-gray-700 dark:text-gray-300">
                        No orders recorded for {periodLabel}
                      </p>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                        Try selecting another date or switch to All Time
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={onResetToAllTime}
                        className="mt-3 text-xs dark:border-[#143225] dark:text-[#00e676] cursor-pointer"
                      >
                        View All Orders
                      </Button>
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => (
                    <tr
                      key={order.id}
                      className="hover:bg-gray-50/80 dark:hover:bg-[#0c2f21]/40 transition-colors"
                    >
                      <td className="py-3.5 px-3">
                        <span className="font-mono font-bold text-gray-900 dark:text-white">
                          {order.orderNumber}
                        </span>
                        <div className="text-[11px] text-gray-400 dark:text-gray-500 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" /> {order.time}
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-gray-800 dark:text-gray-200">
                          {order.customer}
                        </div>
                        <span className="inline-block text-[10px] font-medium px-2 py-0.5 rounded bg-gray-100 dark:bg-[#071a12] text-gray-600 dark:text-gray-300 border border-transparent dark:border-[#143225] mt-0.5">
                          {order.type}
                        </span>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="font-medium text-gray-900 dark:text-gray-200">
                          {order.table || 'Counter'}
                        </div>
                        <div className="text-xs text-gray-400 dark:text-gray-500">
                          {order.waiter}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono font-bold text-gray-900 dark:text-[#00e676] text-sm">
                        Br {order.total.toFixed(2)}
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`inline-block px-3 py-1 text-xs rounded-full border ${getStatusColor(
                            order.status
                          )}`}
                        >
                          {order.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onSelectOrder(order)}
                          className="h-8 text-xs font-bold text-emerald-700 dark:text-[#00e676] hover:text-emerald-800 dark:hover:text-[#69f0ae] hover:bg-emerald-50 dark:hover:bg-[#0c2f21] px-3 cursor-pointer"
                        >
                          Invoice
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-3 pt-3 border-t border-gray-100 dark:border-[#143225] flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
            <span>
              Showing {filteredOrders.length} recent orders ({periodLabel})
            </span>
            <Button
              variant="link"
              size="sm"
              onClick={onViewAllOrders}
              className="text-xs text-emerald-700 dark:text-[#00e676] font-bold p-0 h-auto cursor-pointer"
            >
              View all orders & invoices &rarr;
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-gray-200 dark:border-[#143225] shadow-2xs">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg font-bold text-gray-900 dark:text-white">
                Low stock
              </CardTitle>
              <p className="text-xs text-gray-500 dark:text-gray-400">Below reorder threshold</p>
            </div>
            <Badge className="bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-800 font-bold text-xs">
              {lowStockItems.length} Low
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {lowStockItems.length === 0 ? (
            <div className="py-6 text-center text-xs text-gray-500 dark:text-gray-400">
              <Package className="w-8 h-8 mx-auto text-emerald-500/60 mb-2" />
              All inventory items are adequately stocked.
            </div>
          ) : (
            lowStockItems.map((item, i) => {
              const pct =
                item.threshold > 0
                  ? Math.min(100, Math.round((item.current / item.threshold) * 100))
                  : 0;
              const isUrgent = item.urgency === 'URGENT';

              return (
                <div
                  key={i}
                  className="p-2.5 rounded-lg border border-gray-100 dark:border-[#143225] bg-gray-50/50 dark:bg-[#07150f]"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-gray-900 dark:text-white">
                      {item.name}
                    </span>
                    <span
                      className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                        isUrgent
                          ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 animate-pulse'
                          : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {item.current} / {item.threshold} {item.unit}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-gray-200 dark:bg-[#143225] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isUrgent ? 'bg-rose-500' : 'bg-amber-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}

          <div className="pt-2">
            <Button
              onClick={onCreatePurchaseOrder}
              className="w-full text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white gap-2 shadow-xs cursor-pointer"
            >
              <Package className="w-4 h-4" />
              <span>{isDemoMode ? 'Create Purchase Order' : 'Create Purchase Order'}</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
