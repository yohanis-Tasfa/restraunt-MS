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
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="lg:col-span-2 border-gray-200 dark:border-[#143225] shadow-2xs">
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

              <div className="flex bg-gray-100 dark:bg-[#071a12] p-0.5 rounded-md border border-gray-200 dark:border-[#143225] text-xs font-medium">
                {(['1d', '7d', '30d', '90d'] as const).map((period) => (
                  <button
                    key={period}
                    onClick={() => setTimeframe(period)}
                    className={`px-2.5 py-1 rounded transition-all cursor-pointer ${
                      timeframe === period
                        ? 'bg-white dark:bg-[#123627] text-gray-900 dark:text-[#00e676] shadow-2xs font-bold'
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
          <div className="h-72 sm:h-80 relative mt-2">
            <div className="absolute left-0 top-0 bottom-8 flex flex-col justify-between text-[11px] text-gray-400 dark:text-gray-500 font-mono pr-2">
              <span>Br 80k</span>
              <span>Br 60k</span>
              <span>Br 40k</span>
              <span>Br 20k</span>
              <span>Br 0k</span>
            </div>

            <div className="ml-12 mr-2 h-full pb-8 relative">
              <svg className="w-full h-full" viewBox="0 0 600 200" preserveAspectRatio="none">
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

                <line x1="0" y1="0" x2="600" y2="0" stroke="currentColor" className="text-gray-100 dark:text-[#143225]" strokeWidth="1" />
                <line x1="0" y1="50" x2="600" y2="50" stroke="currentColor" className="text-gray-100 dark:text-[#143225]" strokeWidth="1" />
                <line x1="0" y1="100" x2="600" y2="100" stroke="currentColor" className="text-gray-100 dark:text-[#143225]" strokeWidth="1" />
                <line x1="0" y1="150" x2="600" y2="150" stroke="currentColor" className="text-gray-100 dark:text-[#143225]" strokeWidth="1" />
                <line x1="0" y1="200" x2="600" y2="200" stroke="currentColor" className="text-gray-100 dark:text-[#143225]" strokeWidth="1" />

                <polygon points={currentStats.revPoly} fill="url(#revenueGrad)" />
                <polygon points={currentStats.expPoly} fill="url(#expenseGrad)" />

                <polyline
                  points={currentStats.revLine}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polyline
                  points={currentStats.expLine}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              {currentStats.chartPoints.map((point, i) => (
                <div key={i}>
                  <div
                    className="absolute group/pt"
                    style={{
                      left: `${(point.x / 600) * 100}%`,
                      top: `${(point.yRev / 200) * 100}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                  >
                    <div className="w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white cursor-pointer hover:scale-150 transition-transform shadow-xs" />
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover/pt:opacity-100 transition-opacity pointer-events-none z-20">
                      <div className="bg-gray-900 text-white rounded-lg shadow-xl px-3 py-2 whitespace-nowrap text-xs">
                        <p className="font-bold text-gray-200">{point.label}</p>
                        <p className="text-emerald-400 font-semibold">
                          Revenue: Br {point.revenue.toLocaleString()}
                        </p>
                        <p className="text-amber-400 font-semibold">
                          Expense: Br {point.expense.toLocaleString()}
                        </p>
                        <p className="text-gray-300 text-[10px] border-t border-gray-700 mt-1 pt-1">
                          Margin: Br {(point.revenue - point.expense).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div
                    className="absolute"
                    style={{
                      left: `${(point.x / 600) * 100}%`,
                      top: `${(point.yExp / 200) * 100}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                  >
                    <div className="w-3 h-3 rounded-full bg-amber-500 border-2 border-white shadow-xs" />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-between text-xs font-medium text-gray-500 ml-12 mr-2">
              {currentStats.chartPoints.map((p, idx) => (
                <span key={idx}>{p.label}</span>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-gray-200 dark:border-[#143225] shadow-2xs">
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
                    className="text-gray-200 dark:text-[#143225]"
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
                  className="flex items-center justify-between text-xs sm:text-sm py-1.5 border-b border-gray-100 dark:border-[#143225] last:border-0"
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
