import { Calendar, ChefHat, Users as UsersIcon } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

interface ManagerOperationsRowProps {
  periodLabel: string;
  salesTrendData: {
    title: string;
    subtitle: string;
    yLabels: string[];
    polyline: string;
    points: Array<{ x: number; y: number; label: string; sales: number }>;
  };
  peakHoursData: Array<{ hour: string; orders: number; isRush?: boolean }>;
  maxPeakOrders: number;
  operationsMetrics: {
    staffActive: number;
    staffTotal: number;
    staffPct: number;
    kitchenTickets: number;
    kitchenPct: number;
    reservationsCount: number;
    reservationsGuests: number;
  };
  onManageStaff: () => void;
}

export function ManagerOperationsRow({
  periodLabel,
  salesTrendData,
  peakHoursData,
  maxPeakOrders,
  operationsMetrics,
  onManageStaff,
}: ManagerOperationsRowProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="border-gray-200 dark:border-[#143225] shadow-2xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold text-gray-900 dark:text-white">
            {salesTrendData.title}
          </CardTitle>
          <p className="text-xs text-gray-500 dark:text-gray-400">{salesTrendData.subtitle}</p>
        </CardHeader>
        <CardContent>
          <div className="h-52 relative">
            <div className="absolute left-0 top-0 bottom-0 flex flex-col justify-between text-[11px] font-mono text-gray-400 dark:text-gray-500 pr-1">
              {salesTrendData.yLabels.map((yl, idx) => (
                <span key={idx}>{yl}</span>
              ))}
            </div>
            <div className="ml-9 h-full relative pb-2">
              <svg className="w-full h-full" viewBox="0 0 280 140" preserveAspectRatio="none">
                <line x1="0" y1="0" x2="280" y2="0" stroke="currentColor" className="text-gray-100 dark:text-[#143225]" strokeWidth="1" />
                <line x1="0" y1="46" x2="280" y2="46" stroke="currentColor" className="text-gray-100 dark:text-[#143225]" strokeWidth="1" />
                <line x1="0" y1="92" x2="280" y2="92" stroke="currentColor" className="text-gray-100 dark:text-[#143225]" strokeWidth="1" />
                <line x1="0" y1="138" x2="280" y2="138" stroke="currentColor" className="text-gray-100 dark:text-[#143225]" strokeWidth="1" />
                <polyline
                  points={salesTrendData.polyline}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              {salesTrendData.points.map((pt, i) => (
                <div
                  key={i}
                  className="absolute group/pt"
                  style={{
                    left: `${(pt.x / 270) * 100}%`,
                    top: `${(pt.y / 140) * 100}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                >
                  <div className="w-3 h-3 rounded-full bg-emerald-600 border-2 border-white cursor-pointer hover:scale-150 transition-transform shadow-xs" />
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 opacity-0 group-hover/pt:opacity-100 transition-opacity pointer-events-none z-20">
                    <div className="bg-gray-900 text-white rounded-md px-2 py-1 text-[11px] whitespace-nowrap">
                      <span className="font-bold">{pt.label}:</span> Br {pt.sales.toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-between text-xs font-semibold text-gray-500 dark:text-gray-400 mt-2 ml-9">
            {salesTrendData.points.map((pt, idx) => (
              <span key={idx}>{pt.label}</span>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-gray-200 dark:border-[#143225] shadow-2xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold text-gray-900 dark:text-white">
            Peak hours
          </CardTitle>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Orders distribution - {periodLabel}
          </p>
        </CardHeader>
        <CardContent>
          <div className="h-52 flex items-end justify-between gap-1.5 px-1 pb-2">
            {peakHoursData.map((item, i) => (
              <div key={i} className="flex-1 flex flex-col items-center group/bar relative">
                <div
                  className={`w-full rounded-t transition-all cursor-pointer ${
                    item.isRush
                      ? 'bg-orange-500 hover:bg-orange-600'
                      : 'bg-gray-200 dark:bg-[#143225] hover:bg-gray-300 dark:hover:bg-[#1b3d2e]'
                  }`}
                  style={{ height: `${Math.max(8, (item.orders / maxPeakOrders) * 155)}px` }}
                >
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 opacity-0 group-hover/bar:opacity-100 transition-opacity pointer-events-none z-20 whitespace-nowrap">
                    <div className="bg-gray-900 text-white rounded-md px-2 py-1 text-[10px]">
                      <span className="font-bold">{item.hour}:</span> {item.orders} orders
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-between text-[11px] text-gray-500 dark:text-gray-400 font-medium mt-2 px-1">
            <span>11 AM</span>
            <span className="text-orange-600 dark:text-orange-400 font-bold">12 - 2 PM</span>
            <span className="text-orange-600 dark:text-orange-400 font-bold">7 - 9 PM</span>
            <span>10 PM</span>
          </div>
        </CardContent>
      </Card>

      <Card className="border-gray-200 dark:border-[#143225] shadow-2xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold text-gray-900 dark:text-white">
            Operations
          </CardTitle>
          <p className="text-xs text-gray-500 dark:text-gray-400">Live branch status</p>
        </CardHeader>
        <CardContent className="space-y-3.5">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold mb-1">
              <span className="text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                <UsersIcon className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                Staff Directory
              </span>
              <span className="text-gray-900 dark:text-white font-bold">
                {operationsMetrics.staffActive} / {operationsMetrics.staffTotal} Active
              </span>
            </div>
            <div className="w-full h-1.5 bg-gray-100 dark:bg-[#143225] rounded-full overflow-hidden">
              <div
                className="h-full bg-purple-600 rounded-full"
                style={{ width: `${operationsMetrics.staffPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-semibold mb-1">
              <span className="text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                <ChefHat className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                Kitchen Queue
              </span>
              <span className="text-gray-900 dark:text-white font-bold">
                {operationsMetrics.kitchenTickets} Active Tickets
              </span>
            </div>
            <div className="w-full h-1.5 bg-gray-100 dark:bg-[#143225] rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 rounded-full"
                style={{ width: `${operationsMetrics.kitchenPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-semibold mb-1">
              <span className="text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Reservations Today
              </span>
              <span className="text-blue-700 dark:text-blue-400 font-bold">
                {operationsMetrics.reservationsCount} Bookings (
                {operationsMetrics.reservationsGuests} Guests)
              </span>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={onManageStaff}
            className="w-full text-xs font-semibold text-gray-700 dark:text-gray-200 dark:border-[#143225] dark:hover:bg-[#12281d] mt-2 gap-1.5 cursor-pointer"
          >
            <UsersIcon className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
            <span>Manage Staff Directory</span>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
