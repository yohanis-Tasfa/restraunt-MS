import { Check, Clock, CreditCard, Printer, Receipt } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

interface CashierQueuesSectionProps {
  activeQueueTab: 'bill_requests' | 'waiter_handovers';
  setActiveQueueTab: (tab: 'bill_requests' | 'waiter_handovers') => void;
  billRequests: any[];
  waiterHandovers: any[];
  paymentBreakdown: {
    totalTransactions: number;
    totalSales: number;
    telebirr: { count: number; amount: number; percentage: number };
    cash: { count: number; amount: number; percentage: number };
    cbe: { count: number; amount: number; percentage: number };
  };
  onSelectBillForPrint: (request: any) => void;
  onAcceptHandover: (handoverId: string) => void;
}

export function CashierQueuesSection({
  activeQueueTab,
  setActiveQueueTab,
  billRequests,
  waiterHandovers,
  paymentBreakdown,
  onSelectBillForPrint,
  onAcceptHandover,
}: CashierQueuesSectionProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 space-y-4">
        <Card className="border-gray-200 shadow-xs overflow-hidden">
          <CardHeader className="bg-gray-50/70 border-b border-gray-100 pb-3 pt-4 px-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base font-bold text-gray-900 flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-emerald-600" />
                  Cashier Floor Service Hub
                </CardTitle>
                <p className="text-xs text-gray-500 mt-0.5">
                  Generate bills requested by waiters and reconcile floor cash handovers
                </p>
              </div>

              <div className="flex items-center gap-1 bg-gray-200/80 p-1 rounded-lg self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setActiveQueueTab('bill_requests')}
                  className={`px-3 py-1 text-xs font-bold rounded-md transition-all flex items-center gap-1.5 ${
                    activeQueueTab === 'bill_requests'
                      ? 'bg-white text-gray-900 shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <span>Print Bill Requests</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                      activeQueueTab === 'bill_requests'
                        ? 'bg-red-600 text-white'
                        : 'bg-gray-300 text-gray-700'
                    }`}
                  >
                    {billRequests.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveQueueTab('waiter_handovers')}
                  className={`px-3 py-1 text-xs font-bold rounded-md transition-all flex items-center gap-1.5 ${
                    activeQueueTab === 'waiter_handovers'
                      ? 'bg-white text-gray-900 shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <span>Waiter Cash Handovers</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                    {waiterHandovers.filter((w) => w.status === 'PENDING').length} pending
                  </span>
                </button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {activeQueueTab === 'bill_requests' && (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-left">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Table
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Waiter
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Items Ordered
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Wait Time
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Total
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {billRequests.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-xs text-gray-500">
                          No pending bill requests right now.
                        </td>
                      </tr>
                    ) : (
                      billRequests.map((request: any) => (
                        <tr key={request.id} className="hover:bg-gray-50/80 transition-colors">
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200">
                              Table {request.tableNumber}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="text-xs font-semibold text-gray-900">
                              {request.waiterName}
                            </div>
                            <div className="text-[11px] text-gray-400">
                              {request.guestCount} guests
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1.5 flex-wrap max-w-xs">
                              {request.items.map((item: any, idx: number) => (
                                <span
                                  key={idx}
                                  className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded text-xs font-medium border border-gray-200/60 whitespace-nowrap"
                                >
                                  <span className="font-bold text-gray-900 mr-1">
                                    {item.quantity}x
                                  </span>
                                  {item.name}
                                </span>
                              ))}
                            </div>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span className="text-xs text-amber-600 font-medium flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {request.waitTime}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap text-right">
                            <div className="text-sm font-extrabold text-gray-900">
                              Br {request.total.toFixed(2)}
                            </div>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap text-right">
                            <Button
                              size="sm"
                              onClick={() => onSelectBillForPrint(request)}
                              className="h-8 px-3 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white gap-1.5 shadow-2xs"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              Print Bill
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeQueueTab === 'waiter_handovers' && (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-left">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Floor Waiter
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Tables Served
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Cash Orders
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Cash Collected
                      </th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {waiterHandovers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-xs text-gray-500">
                          No waiter cash handovers recorded today.
                        </td>
                      </tr>
                    ) : (
                      waiterHandovers.map((wh: any) => (
                        <tr key={wh.id} className="hover:bg-gray-50/80 transition-colors">
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">
                                {wh.waiterName.charAt(0)}
                              </div>
                              <span className="font-bold text-xs text-gray-900">
                                {wh.waiterName}
                              </span>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap text-xs text-gray-600 font-medium">
                            {wh.tablesServed}
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap text-xs text-gray-600">
                            {wh.cashOrdersCount} cash tickets
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap text-right">
                            <span className="text-sm font-extrabold text-emerald-700">
                              Br {wh.totalCashCollected.toFixed(2)}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap text-center">
                            {wh.status === 'PENDING' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                Pending Handover
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                <Check className="w-3 h-3 text-emerald-600" />
                                Received ({wh.receivedAt})
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap text-right">
                            {wh.status === 'PENDING' ? (
                              <Button
                                size="sm"
                                onClick={() => onAcceptHandover(wh.id)}
                                className="h-8 px-3 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Accept
                              </Button>
                            ) : (
                              <span className="text-xs text-gray-400 font-medium">Completed</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-4 space-y-4">
        <Card className="border-gray-200 shadow-xs">
          <CardHeader className="bg-gray-50/70 border-b border-gray-100 pb-3 pt-4 px-5">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-blue-600" />
                Payment Methods Distribution
              </CardTitle>
              <span className="text-[11px] text-gray-500 font-medium">
                {paymentBreakdown.totalTransactions} Tickets
              </span>
            </div>
          </CardHeader>
          <CardContent className="p-5">
            <div className="flex items-center justify-center my-2">
              <div className="relative w-40 h-40">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  {paymentBreakdown.totalSales === 0 && (
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      fill="none"
                      stroke="#e5e7eb"
                      strokeWidth="18"
                    />
                  )}
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#00A3E0"
                    strokeWidth="18"
                    strokeDasharray={`${paymentBreakdown.telebirr.percentage * 2.513} ${
                      100 * 2.513
                    }`}
                    strokeDashoffset="0"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="18"
                    strokeDasharray={`${paymentBreakdown.cash.percentage * 2.513} ${100 * 2.513}`}
                    strokeDashoffset={`-${paymentBreakdown.telebirr.percentage * 2.513}`}
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#7B2CBF"
                    strokeWidth="18"
                    strokeDasharray={`${paymentBreakdown.cbe.percentage * 2.513} ${100 * 2.513}`}
                    strokeDashoffset={`-${
                      (paymentBreakdown.telebirr.percentage + paymentBreakdown.cash.percentage) *
                      2.513
                    }`}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <p className="text-2xl font-extrabold text-gray-900">
                      {paymentBreakdown.totalTransactions}
                    </p>
                    <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wider">
                      Tickets
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t border-gray-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#00A3E0] shrink-0" />
                  <div>
                    <span className="text-xs font-bold text-gray-800">Telebirr Transfer</span>
                    <span className="text-[11px] text-gray-400 ml-1.5">
                      ({paymentBreakdown.telebirr.count} tickets)
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-gray-900">
                    Br {paymentBreakdown.telebirr.amount.toFixed(2)}
                  </span>
                  <span className="text-[11px] text-gray-500 ml-1">
                    ({paymentBreakdown.telebirr.percentage}%)
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-emerald-500 shrink-0" />
                  <div>
                    <span className="text-xs font-bold text-gray-800">Cash Handover</span>
                    <span className="text-[11px] text-gray-400 ml-1.5">
                      ({paymentBreakdown.cash.count} tickets)
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-gray-900">
                    Br {paymentBreakdown.cash.amount.toFixed(2)}
                  </span>
                  <span className="text-[11px] text-gray-500 ml-1">
                    ({paymentBreakdown.cash.percentage}%)
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-purple-600 shrink-0" />
                  <div>
                    <span className="text-xs font-bold text-gray-800">CBE Birr Transfer</span>
                    <span className="text-[11px] text-gray-400 ml-1.5">
                      ({paymentBreakdown.cbe.count} tickets)
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-gray-900">
                    Br {paymentBreakdown.cbe.amount.toFixed(2)}
                  </span>
                  <span className="text-[11px] text-gray-500 ml-1">
                    ({paymentBreakdown.cbe.percentage}%)
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
