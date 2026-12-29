import { format } from 'date-fns';
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
  FileCheck,
  Filter,
  Receipt,
  Smartphone,
} from 'lucide-react';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

type WaiterPaymentFilter = 'all' | 'cash' | 'transfer' | 'telebirr' | 'cbe';

interface WaiterReconciliationSectionProps {
  periodLabel: string;
  cashOrders: any[];
  transferOrders: any[];
  telebirrOrders: any[];
  cbeOrders: any[];
  effectivePaidOrders: any[];
  filteredPaidOrders: any[];
  paginatedPaidOrders: any[];
  totalCashAmount: number;
  totalTransferAmount: number;
  totalTelebirrAmount: number;
  totalCbeAmount: number;
  paymentTypeFilter: WaiterPaymentFilter;
  setPaymentTypeFilter: (filter: WaiterPaymentFilter) => void;
  totalPaidOrders: number;
  startOrderIndex: number;
  endOrderIndex: number;
  totalPaidPages: number;
  currentPaidPage: number;
  setPaidOrdersPage: React.Dispatch<React.SetStateAction<number>>;
  getPaymentMethodBadge: (method: string) => React.ReactNode;
  onOpenHandoverModal: () => void;
  onViewOrderDetails: (order: any) => void;
  onViewAllOrders: () => void;
}

export function WaiterReconciliationSection({
  periodLabel,
  cashOrders,
  transferOrders,
  telebirrOrders,
  cbeOrders,
  effectivePaidOrders,
  filteredPaidOrders,
  paginatedPaidOrders,
  totalCashAmount,
  totalTransferAmount,
  totalTelebirrAmount,
  totalCbeAmount,
  paymentTypeFilter,
  setPaymentTypeFilter,
  totalPaidOrders,
  startOrderIndex,
  endOrderIndex,
  totalPaidPages,
  currentPaidPage,
  setPaidOrdersPage,
  getPaymentMethodBadge,
  onOpenHandoverModal,
  onViewOrderDetails,
  onViewAllOrders,
}: WaiterReconciliationSectionProps) {
  return (
    <>
      <div className="bg-gradient-to-r from-amber-50/90 dark:from-[#0d111a] via-amber-50/40 dark:via-[#141b2b] to-stone-50 dark:to-[#0d111a] border border-amber-200/90 dark:border-[#283044] rounded-2xl p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Banknote className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                Cashier Handover & Reconciliation ({periodLabel})
                <Badge className="bg-amber-100 dark:bg-[#1e273b] text-amber-800 dark:text-[#eab308] border-amber-300 dark:border-[#283044] text-[10px] font-semibold">
                  Shift Settle
                </Badge>
              </h3>
              <p className="text-xs text-gray-600 dark:text-gray-400">
                Track physical cash collected to surrender to cashier vs. direct digital customer
                transfers
              </p>
            </div>
          </div>

          <Button
            size="sm"
            onClick={onOpenHandoverModal}
            className="bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs h-8 gap-1.5 shadow-xs self-start sm:self-auto cursor-pointer"
          >
            <FileCheck className="w-3.5 h-3.5" />
            Cashier Handover Slip
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
          <div className="bg-white/95 dark:bg-[#0d111a] backdrop-blur-xs p-3.5 sm:p-4 rounded-xl border border-emerald-200 dark:border-[#283044] shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5 truncate">
                <Banknote className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                Cash in Hand
              </span>
              <Badge className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 text-[10px] font-bold">
                {cashOrders.length}
              </Badge>
            </div>
            <div className="text-base sm:text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-2 truncate">
              Br{' '}
              {totalCashAmount.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </div>
            <p className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 mt-1 truncate">
              Physical cash to handover
            </p>
          </div>

          <div className="bg-white/95 dark:bg-[#0d111a] backdrop-blur-xs p-3.5 sm:p-4 rounded-xl border border-blue-200 dark:border-[#283044] shadow-2xs">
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
              Br{' '}
              {totalTransferAmount.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </div>
            <div className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-1 sm:gap-2 truncate">
              <span>
                Telebirr: <b>Br {totalTelebirrAmount.toFixed(0)}</b>
              </span>
              <span>•</span>
              <span>
                CBE: <b>Br {totalCbeAmount.toFixed(0)}</b>
              </span>
            </div>
          </div>

          <div className="col-span-2 sm:col-span-1 bg-white/95 dark:bg-[#0d111a] backdrop-blur-xs p-3.5 sm:p-4 rounded-xl border border-gray-200 dark:border-[#283044] shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5 truncate">
                <Receipt className="w-4 h-4 text-gray-600 dark:text-gray-400 shrink-0" />
                Total Shift Sales
              </span>
              <Badge
                variant="outline"
                className="text-[10px] font-semibold dark:border-[#283044] dark:text-gray-300"
              >
                {effectivePaidOrders.length} orders
              </Badge>
            </div>
            <div className="text-base sm:text-2xl font-extrabold text-gray-900 dark:text-white mt-2 truncate">
              Br{' '}
              {(totalCashAmount + totalTransferAmount).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </div>
            <p className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 mt-1 truncate">
              Combined Cash + Digital payment receipts
            </p>
          </div>
        </div>
      </div>

      <Card className="border-gray-200/80 dark:border-[#283044] bg-white dark:bg-[#0d111a] shadow-xs overflow-hidden">
        <CardHeader className="bg-gray-50/60 dark:bg-[#141b2b] border-b border-gray-100 dark:border-[#283044] py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Receipt className="w-4.5 h-4.5 text-amber-600 dark:text-[#eab308]" />
                My Paid Orders ({periodLabel})
              </CardTitle>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Completed &amp; paid tickets attributed to your service station
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={onViewAllOrders}
              className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 dark:border-[#283044] h-8 self-start sm:self-auto cursor-pointer"
            >
              All Orders Page &rarr;
            </Button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 mt-3.5 pt-3 border-t border-gray-100 dark:border-[#283044]">
            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1 shrink-0">
              <Filter className="w-3.5 h-3.5" />
              Filter by:
            </span>
            <button
              type="button"
              onClick={() => setPaymentTypeFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all shrink-0 cursor-pointer ${
                paymentTypeFilter === 'all'
                  ? 'bg-gray-900 dark:bg-[#eab308] text-white dark:text-[#1a1203] shadow-xs font-bold'
                  : 'bg-gray-100 dark:bg-[#141b2b] text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#1e273b]'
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
                No{' '}
                {paymentTypeFilter === 'cash'
                  ? 'cash'
                  : paymentTypeFilter === 'transfer'
                  ? 'digital transfer'
                  : paymentTypeFilter}{' '}
                orders found for {periodLabel.toLowerCase()}.
              </p>
              <button
                type="button"
                onClick={() => setPaymentTypeFilter('all')}
                className="text-blue-600 dark:text-blue-400 text-xs font-medium hover:underline mt-2 cursor-pointer"
              >
                Clear filter &amp; show all ({effectivePaidOrders.length}) orders
              </button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-[#283044] text-left">
                  <thead className="bg-gray-50 dark:bg-[#141b2b] border-b border-gray-200 dark:border-[#283044]">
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
                  <tbody className="divide-y divide-gray-200 dark:divide-[#283044] bg-white dark:bg-[#0d111a]">
                    {paginatedPaidOrders.map((order: any) => (
                      <tr
                        key={order.id}
                        className="hover:bg-gray-50/80 dark:hover:bg-[#1e273b] transition-colors"
                      >
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="flex flex-col items-start">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold bg-gray-100 dark:bg-[#141b2b] text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-[#283044]">
                              {order.table?.number
                                ? String(order.table.number).toLowerCase().startsWith('t')
                                  ? order.table.number
                                  : `Table ${order.table.number}`
                                : 'Walk-in'}
                            </span>
                            {(order.customerName?.trim() || order.customer?.firstName) && (
                              <span className="text-[11px] text-gray-500 dark:text-gray-400 font-medium mt-1 truncate max-w-[120px]">
                                {order.customerName?.trim() ||
                                  `${order.customer?.firstName || ''} ${order.customer?.lastName || ''}`.trim()}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span className="text-sm font-bold text-gray-900 dark:text-white">
                            Br{' '}
                            {Number(order.total).toLocaleString('en-US', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </span>
                        </td>

                        <td className="px-5 py-3.5 whitespace-nowrap">
                          {getPaymentMethodBadge(order.paymentMethod)}
                        </td>

                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-1.5 flex-wrap max-w-md">
                            {(order.items || []).map((item: any, idx: number) => (
                              <span
                                key={idx}
                                className="bg-gray-100/90 dark:bg-[#141b2b] text-gray-700 dark:text-gray-300 px-2 py-0.5 rounded-md text-xs font-medium border border-gray-200/60 dark:border-[#283044] whitespace-nowrap"
                              >
                                <span className="font-bold text-gray-900 dark:text-white mr-1">
                                  {item.quantity}x
                                </span>
                                {item.menuItem?.name || item.name || 'Dish'}
                              </span>
                            ))}
                            {(!order.items || order.items.length === 0) && (
                              <span className="text-xs text-gray-400 italic">
                                No items recorded
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-5 py-3.5 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          <div className="font-medium text-gray-900 dark:text-white">
                            {order.createdAt
                              ? format(new Date(order.createdAt), 'MMM dd, yyyy')
                              : 'Recent'}
                          </div>
                          <div className="text-xs text-gray-400 dark:text-gray-500">
                            {order.createdAt ? format(new Date(order.createdAt), 'hh:mm a') : ''}
                          </div>
                        </td>

                        <td className="px-5 py-3.5 whitespace-nowrap text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onViewOrderDetails(order)}
                            className="text-xs font-semibold h-8 px-3 border-gray-300 dark:border-[#283044] text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#1e273b] shadow-2xs cursor-pointer"
                          >
                            View
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="px-5 py-3.5 bg-gray-50/70 dark:bg-[#141b2b] border-t border-gray-200/80 dark:border-[#283044] flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                  Showing{' '}
                  <span className="font-bold text-gray-900 dark:text-white">
                    {totalPaidOrders === 0 ? 0 : startOrderIndex + 1}
                  </span>{' '}
                  to <span className="font-bold text-gray-900 dark:text-white">{endOrderIndex}</span>{' '}
                  of <span className="font-bold text-gray-900 dark:text-white">{totalPaidOrders}</span>{' '}
                  orders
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
                      className="h-8 px-2.5 text-xs font-semibold gap-1 border-gray-300 dark:border-[#283044] dark:text-gray-200 dark:hover:bg-[#1e273b] disabled:opacity-40 cursor-pointer"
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
                            return (
                              <span key="ellipsis-start" className="px-1 text-xs text-gray-400">
                                ...
                              </span>
                            );
                          }
                          if (pageNum === totalPaidPages - 1 && currentPaidPage < totalPaidPages - 2) {
                            return (
                              <span key="ellipsis-end" className="px-1 text-xs text-gray-400">
                                ...
                              </span>
                            );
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
                                ? 'bg-amber-600 text-white shadow-xs'
                                : 'text-gray-700 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-[#1e273b]'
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
                      className="h-8 px-2.5 text-xs font-semibold gap-1 border-gray-300 dark:border-[#283044] dark:text-gray-200 dark:hover:bg-[#1e273b] disabled:opacity-40 cursor-pointer"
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
    </>
  );
}
