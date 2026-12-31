import { useState, useCallback, type MouseEvent, type TouchEvent } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

interface ChartPoint {
  x: number;
  yRev: number;
  yExp: number;
  label: string;
  revenue: number;
  expense: number;
}

interface PopularDishItem {
  name: string;
  percentage: number;
  revenue: number;
  color: string;
}

interface ManagerChartsRowProps {
  timeframe: '1d' | '7d' | '30d' | '90d';
  setTimeframe: (t: '1d' | '7d' | '30d' | '90d') => void;
  periodLabel: string;
  currentStats: {
    revPoly: string;
    expPoly: string;
    revLine: string;
    expLine: string;
    chartPoints: ChartPoint[];
  };
  dynamicPopularDishes: PopularDishItem[];
  totalDishesSold: number;
}

export function ManagerChartsRow({
  timeframe,
  setTimeframe,
  periodLabel,
  currentStats,
  dynamicPopularDishes,
  totalDishesSold,
}: ManagerChartsRowProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const points = currentStats.chartPoints;

  const updateHoveredFromClientX = useCallback(
    (clientX: number, rect: DOMRect) => {
      if (!points.length || rect.width <= 0) {
        setHoveredIndex(null);
        return;
      }
      const clampedX = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const chartX = (clampedX / rect.width) * 600;
      let nearestIdx = 0;
      let nearestDist = Math.abs(points[0].x - chartX);
      for (let i = 1; i < points.length; i++) {
        const dist = Math.abs(points[i].x - chartX);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestIdx = i;
        }
      }
      setHoveredIndex(nearestIdx);
    },
    [points]
  );

  const handleChartMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    updateHoveredFromClientX(e.clientX, e.currentTarget.getBoundingClientRect());
  };

  const handleChartTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (touch) {
      updateHoveredFromClientX(touch.clientX, e.currentTarget.getBoundingClientRect());
    }
  };

  const activePoint =
    hoveredIndex !== null && hoveredIndex < points.length ? points[hoveredIndex] : null;
  const activeXPct = activePoint ? (activePoint.x / 600) * 100 : 0;
  const activeYTopPct = activePoint
    ? (Math.min(activePoint.yRev, activePoint.yExp) / 200) * 100
    : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="lg:col-span-2 border-gray-200 dark:border-[#283044] shadow-2xs">
        <CardHeader className="pb-2">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="text-lg font-bold text-gray-900 dark:text-white">
                Sales overview
              </CardTitle>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Revenue vs. expenses -{' '}
                {timeframe === '1d'
                  ? `today (${periodLabel})`
                  : timeframe === '7d'
                  ? 'last 7 days'
                  : timeframe === '30d'
                  ? 'last 30 days'
                  : 'last 90 days'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-3 text-xs font-medium mr-2">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span className="text-gray-600 dark:text-gray-300 text-xs font-semibold">
                    Revenue
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  <span className="text-gray-600 dark:text-gray-300 text-xs font-semibold">
                    Expenses
                  </span>
                </div>
              </div>

              <div className="flex bg-gray-100 dark:bg-[#141b2b] p-0.5 rounded-md border border-gray-200 dark:border-[#283044] text-xs font-medium">
                {(['1d', '7d', '30d', '90d'] as const).map((period) => (
                  <button
                    key={period}
                    onClick={() => setTimeframe(period)}
                    className={`px-2.5 py-1 rounded transition-all cursor-pointer ${
                      timeframe === period
                        ? 'bg-white dark:bg-[#1e273b] text-gray-900 dark:text-[#eab308] shadow-2xs font-bold'
                        : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                    }`}
                  >
                    {period}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-72 sm:h-80 flex flex-col mt-2 select-none">
            <div className="flex flex-1 min-h-0">
              {/* Y-axis labels aligned directly to the plot area */}
              <div className="w-12 shrink-0 flex flex-col justify-between text-[11px] text-gray-400 dark:text-gray-500 font-mono pr-2 text-right leading-none">
                <span>Br 80k</span>
                <span>Br 60k</span>
                <span>Br 40k</span>
                <span>Br 20k</span>
                <span>Br 0k</span>
              </div>

              {/* Interactive chart plot area (no vertical padding so SVG and HTML dots share exact bounds) */}
              <div
                className="flex-1 mr-2 relative cursor-crosshair touch-none"
                onMouseMove={handleChartMouseMove}
                onMouseLeave={() => setHoveredIndex(null)}
                onTouchStart={handleChartTouchMove}
                onTouchMove={handleChartTouchMove}
                onTouchEnd={() => setHoveredIndex(null)}
              >
                <svg className="w-full h-full block overflow-visible" viewBox="0 0 600 200" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="revenueGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
                    </linearGradient>
                    <linearGradient id="expenseGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  <line x1="0" y1="0" x2="600" y2="0" stroke="currentColor" className="text-gray-100 dark:text-[#283044]" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1="50" x2="600" y2="50" stroke="currentColor" className="text-gray-100 dark:text-[#283044]" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1="100" x2="600" y2="100" stroke="currentColor" className="text-gray-100 dark:text-[#283044]" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1="150" x2="600" y2="150" stroke="currentColor" className="text-gray-100 dark:text-[#283044]" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1="200" x2="600" y2="200" stroke="currentColor" className="text-gray-100 dark:text-[#283044]" strokeWidth="1" vectorEffect="non-scaling-stroke" />

                  <polygon points={currentStats.revPoly} fill="url(#revenueGrad)" />
                  <polygon points={currentStats.expPoly} fill="url(#expenseGrad)" />

                  <polyline
                    points={currentStats.revLine}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <polyline
                    points={currentStats.expLine}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>

                {/* Vertical hover crosshair */}
                {activePoint && (
                  <div
                    className="absolute top-0 bottom-0 w-px border-l border-dashed border-gray-400/70 dark:border-amber-400/50 pointer-events-none z-10"
                    style={{ left: `${activeXPct}%` }}
                  />
                )}

                {/* Data points snapped directly onto the lines */}
                {points.map((point, i) => {
                  const isActive = hoveredIndex === i;
                  const xPct = (point.x / 600) * 100;
                  return (
                    <div key={i} className="pointer-events-none">
                      <div
                        className={`absolute rounded-full bg-emerald-500 border-2 border-white shadow-xs transition-all duration-150 ${
                          isActive
                            ? 'w-4 h-4 ring-4 ring-emerald-500/25 z-20'
                            : 'w-2.5 h-2.5 z-10 opacity-85'
                        }`}
                        style={{
                          left: `${xPct}%`,
                          top: `${(point.yRev / 200) * 100}%`,
                          transform: 'translate(-50%, -50%)',
                        }}
                      />
                      <div
                        className={`absolute rounded-full bg-amber-500 border-2 border-white shadow-xs transition-all duration-150 ${
                          isActive
                            ? 'w-3.5 h-3.5 ring-4 ring-amber-500/25 z-20'
                            : 'w-2 h-2 z-10 opacity-85'
                        }`}
                        style={{
                          left: `${xPct}%`,
                          top: `${(point.yExp / 200) * 100}%`,
                          transform: 'translate(-50%, -50%)',
                        }}
                      />
                    </div>
                  );
                })}

                {/* Dynamic tooltip following the hovered chart column */}
                {activePoint && (
                  <div
                    className="absolute pointer-events-none z-30 transition-all duration-75"
                    style={{
                      left: `${activeXPct}%`,
                      top:
                        activeYTopPct < 42
                          ? `${Math.min(92, activeYTopPct + 6)}%`
                          : `${Math.max(4, activeYTopPct - 4)}%`,
                      transform:
                        activeXPct > 72
                          ? activeYTopPct < 42
                            ? 'translate(-100%, 0%)'
                            : 'translate(-100%, -100%)'
                          : activeXPct < 28
                          ? activeYTopPct < 42
                            ? 'translate(0%, 0%)'
                            : 'translate(0%, -100%)'
                          : activeYTopPct < 42
                          ? 'translate(-50%, 0%)'
                          : 'translate(-50%, -100%)',
                    }}
                  >
                    <div className="my-2 bg-white dark:bg-[#0b0f17] text-gray-900 dark:text-white border border-gray-200 dark:border-[#283044] rounded-lg shadow-xl px-3 py-2 whitespace-nowrap text-xs">
                      <p className="font-bold text-gray-700 dark:text-gray-200 mb-1">
                        {activePoint.label}
                      </p>
                      <p className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center justify-between gap-4">
                        <span>Revenue</span>
                        <span className="font-mono">Br {activePoint.revenue.toLocaleString()}</span>
                      </p>
                      <p className="text-amber-600 dark:text-amber-400 font-semibold flex items-center justify-between gap-4">
                        <span>Expenses</span>
                        <span className="font-mono">Br {activePoint.expense.toLocaleString()}</span>
                      </p>
                      <p className="text-gray-600 dark:text-gray-300 text-[11px] font-medium border-t border-gray-100 dark:border-[#283044] mt-1.5 pt-1 flex items-center justify-between gap-4">
                        <span>Net</span>
                        <span className="font-mono font-bold">
                          Br {(activePoint.revenue - activePoint.expense).toLocaleString()}
                        </span>
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* X-axis labels cleanly inside the card height */}
            <div className="flex justify-between text-[11px] font-medium text-gray-500 dark:text-gray-400 ml-12 mr-2 pt-2.5 shrink-0">
              {points.map((p, idx) => (
                <span
                  key={idx}
                  className={
                    hoveredIndex === idx
                      ? 'text-gray-900 dark:text-[#eab308] font-bold transition-colors'
                      : 'transition-colors'
                  }
                >
                  {p.label}
                </span>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-gray-200 dark:border-[#283044] shadow-2xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg font-bold text-gray-900 dark:text-white">
            Popular dishes
          </CardTitle>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Top selling menu items by volume & revenue ({periodLabel})
          </p>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center my-4">
            <div className="relative w-48 h-48 sm:w-52 sm:h-52">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                {dynamicPopularDishes.length === 0 && (
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="currentColor"
                    className="text-gray-200 dark:text-[#283044]"
                    strokeWidth="15"
                  />
                )}
                {dynamicPopularDishes.map((dish, idx) => {
                  const palette = ['#10b981', '#f59e0b', '#3b82f6', '#eab308', '#a855f7'];
                  const prevPct = dynamicPopularDishes
                    .slice(0, idx)
                    .reduce((s, d) => s + d.percentage, 0);
                  return (
                    <circle
                      key={dish.name}
                      cx="50"
                      cy="50"
                      r="40"
                      fill="none"
                      stroke={palette[idx % palette.length]}
                      strokeWidth="15"
                      strokeDasharray={`${dish.percentage * 2.51} ${100 * 2.51}`}
                      strokeDashoffset={`-${prevPct * 2.51}`}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                  {totalDishesSold}
                </span>
                <span className="text-[11px] text-gray-500 dark:text-gray-400 uppercase font-bold tracking-wider">
                  Dishes
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 mt-4">
            {dynamicPopularDishes.length === 0 ? (
              <p className="text-xs text-center text-gray-400 dark:text-gray-500 py-4">
                No dish sales recorded for {periodLabel} yet.
              </p>
            ) : (
              dynamicPopularDishes.map((food, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-xs sm:text-sm py-1.5 border-b border-gray-100 dark:border-[#283044] last:border-0"
                >
                  <div className="flex items-center gap-2.5">
                    <div className={`w-3 h-3 rounded-full ${food.color}`} />
                    <span className="font-semibold text-gray-800 dark:text-gray-200">
                      {food.name}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-gray-900 dark:text-white">
                      {food.percentage}%
                    </span>
                    <span className="text-gray-400 dark:text-gray-400 ml-2 font-mono text-xs">
                      (Br {food.revenue.toLocaleString()})
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
