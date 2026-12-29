import {
  CheckCircle,
  CreditCard,
  FileText,
  Printer,
  Receipt,
  ShieldCheck,
  X,
} from 'lucide-react';
import { OrderStatus, type Order } from '../../api/orders';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import {
  getHandoverButtonLabel,
  getHandoverNextStatus,
  getTransitMinutes,
  hasOpenDeliveryIssue,
  isDeliveryOverdue,
} from './orderDisplayHelpers';

interface OrdersTableProps {
  sortedOrders: Order[];
  searchTerm: string;
  page: number;
  limit: number;
  isCashier: boolean;
  isWaiter: boolean;
  isManagerOrOwner: boolean;
  isUpdatingStatus: boolean;
  isMarkingServed: boolean;
  getBillRequestForOrder: (orderId: string) => any;
  onViewDetails: (order: Order, openProofReview?: boolean) => void;
  onOpenPrintSlip: (order: Order, mode: 'BILL' | 'RECEIPT') => void;
  onStatusChange: (orderId: string, status: OrderStatus) => void;
  onMarkAsServed: (orderId: string) => void;
  onRequestBill: (order: Order) => void;
  onProcessPayment: (order: Order) => void;
  onCancelOrder: (orderId: string) => void;
  isPaperKotMode?: boolean;
}

export function OrdersTable({
  sortedOrders,
  searchTerm,
  page,
  limit,
  isCashier,
  isWaiter,
  isManagerOrOwner,
  isUpdatingStatus,
  isMarkingServed,
  getBillRequestForOrder,
  onViewDetails,
  onOpenPrintSlip,
  onStatusChange,
  onMarkAsServed,
  onRequestBill,
  onProcessPayment,
  onCancelOrder,
  isPaperKotMode = false,
}: OrdersTableProps) {
  return (
    <div className="bg-white dark:bg-[#060504] rounded-xl border border-gray-200 dark:border-[#332a1b] overflow-hidden shadow-xs w-full">
      <div className="grid grid-cols-[135px_50px_65px_1fr] sm:grid-cols-[170px_70px_90px_1fr] gap-2 sm:gap-4 px-3 sm:px-4 py-3 bg-gray-50/90 dark:bg-[#100d09] border-b border-gray-200 dark:border-[#332a1b] text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider items-center">
        <div>Action</div>
        <div>Order</div>
        <div>Table</div>
        <div className="text-right">Total</div>
      </div>

      <div className="divide-y divide-gray-200 dark:divide-[#332a1b]">
        {sortedOrders.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-400 dark:text-gray-500 mb-2">No orders found</div>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {searchTerm
                ? 'Try adjusting your search'
                : 'Orders will appear here once created'}
            </p>
          </div>
        ) : (
          sortedOrders.map((order: Order, index: number) => (
            <div
              key={order.id}
              onClick={() => onViewDetails(order)}
              className="grid grid-cols-[135px_50px_65px_1fr] sm:grid-cols-[170px_70px_90px_1fr] gap-2 sm:gap-4 px-3 sm:px-4 py-3 hover:bg-gray-50/80 dark:hover:bg-[#262016]/30 transition-colors items-center text-sm cursor-pointer"
              title="Tap to view full order details"
            >
              <div
                className="flex items-center gap-1 flex-wrap"
                onClick={(e) => e.stopPropagation()}
              >
                {(() => {
                  const billRequest = getBillRequestForOrder(order.id);
                  const isUnpaid = order.paymentStatus === 'UNPAID';
                  const isAwaitingHandover =
                    order.status === OrderStatus.READY ||
                    order.status === OrderStatus.HANDED_OVER ||
                    (isPaperKotMode && order.status === OrderStatus.PREPARING);

                  if (isCashier) {
                    return (
                      <div className="flex items-center gap-1 flex-wrap">
                        {order.status === OrderStatus.AWAITING_VERIFICATION ? (
                          <Button
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              onViewDetails(order, true);
                            }}
                            className="bg-amber-600 hover:bg-amber-700 text-white text-xs h-7 px-2.5 gap-1 font-semibold shadow-xs"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Verify &amp; Send to Kitchen
                          </Button>
                        ) : (
                          <>
                            {isAwaitingHandover && order.type !== 'DINE_IN' && (
                              <Button
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onStatusChange(order.id, OrderStatus.COMPLETED);
                                }}
                                disabled={isUpdatingStatus}
                                className="bg-green-600 hover:bg-green-700 text-white text-xs h-7 px-2 font-medium"
                              >
                                <CheckCircle className="w-3.5 h-3.5 mr-1" />
                                {getHandoverButtonLabel(order, true)}
                              </Button>
                            )}
                            {isUnpaid ? (
                              <Button
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenPrintSlip(order, 'BILL');
                                }}
                                className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-7 px-2.5 gap-1 font-semibold shadow-xs"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                Print Bill
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenPrintSlip(order, 'RECEIPT');
                                }}
                                className="border-gray-300 dark:border-[#332a1b] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#1c1812] text-xs h-7 px-2.5 gap-1 font-semibold"
                              >
                                <Receipt className="w-3.5 h-3.5 text-amber-600 dark:text-[#eab308]" />
                                Receipt
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    );
                  }

                  const canRequestBill =
                    (isWaiter || isManagerOrOwner) &&
                    ['SERVED', 'COMPLETED'].includes(order.status) &&
                    isUnpaid &&
                    !billRequest;

                  const billReady = billRequest?.status === 'COMPLETED' && isUnpaid;
                  const billInProgress = billRequest && billRequest.status !== 'COMPLETED';

                  return (
                    <div className="flex items-center gap-1 flex-wrap">
                      {order.status === OrderStatus.AWAITING_VERIFICATION &&
                        isManagerOrOwner && (
                          <Button
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              onViewDetails(order, true);
                            }}
                            className="bg-amber-600 hover:bg-amber-700 text-white text-xs h-7 px-2 font-semibold shadow-xs"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                            Verify &amp; Send to Kitchen
                          </Button>
                        )}

                      {isAwaitingHandover && (isWaiter || isManagerOrOwner) && (
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            const nextStatus = getHandoverNextStatus(order);
                            if (nextStatus === OrderStatus.SERVED) {
                              onMarkAsServed(order.id);
                            } else {
                              onStatusChange(order.id, nextStatus);
                            }
                          }}
                          disabled={isMarkingServed || isUpdatingStatus}
                          className="bg-green-600 hover:bg-green-700 text-white text-xs h-7 px-2 font-medium"
                        >
                          <CheckCircle className="w-3.5 h-3.5 mr-1" />
                          {getHandoverButtonLabel(order, true)}
                        </Button>
                      )}

                      {billInProgress && (
                        <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 border-blue-300 dark:border-blue-800 font-normal text-xs py-0.5 px-2">
                          {billRequest.status === 'PENDING' && 'Bill Req.'}
                          {billRequest.status === 'PROCESSING' && 'In Progress'}
                        </Badge>
                      )}

                      {canRequestBill && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRequestBill(order);
                          }}
                          className="border-blue-300 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950/40 text-xs h-7 px-2 font-medium"
                        >
                          <FileText className="w-3.5 h-3.5 mr-1" />
                          Request Bill
                        </Button>
                      )}

                      {(billReady ||
                        (isUnpaid &&
                          !billRequest &&
                          !canRequestBill &&
                          order.status !== OrderStatus.AWAITING_VERIFICATION)) && (
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onProcessPayment(order);
                          }}
                          className="bg-amber-600 hover:bg-amber-700 text-white text-xs h-7 px-2 font-medium shadow-xs"
                        >
                          <CreditCard className="w-3.5 h-3.5 mr-1" />
                          Collect
                        </Button>
                      )}

                      {order.paymentStatus === 'PAID' && (
                        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/40">
                          Paid
                        </span>
                      )}

                      {order.status !== OrderStatus.CANCELLED &&
                        order.status !== OrderStatus.COMPLETED &&
                        order.paymentStatus !== 'PAID' &&
                        (isManagerOrOwner ||
                          (isWaiter &&
                            (order.status === OrderStatus.PENDING ||
                              order.status === OrderStatus.CONFIRMED))) && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onCancelOrder(order.id);
                            }}
                            className="p-1 hover:bg-red-50 dark:hover:bg-red-950/40 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded transition-colors cursor-pointer"
                            title="Cancel / Void Order"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                    </div>
                  );
                })()}
              </div>

              <div className="font-semibold text-gray-900 dark:text-white">
                #{(page - 1) * limit + index + 1}
              </div>

              <div className="text-gray-800 dark:text-gray-200 font-medium min-w-0">
                <div className="truncate">
                  {order.table
                    ? `T-${order.table.number}`
                    : order.customerName || order.type.replace('_', ' ')}
                </div>
                {order.type === 'DELIVERY' && (
                  <div className="flex items-center gap-1 flex-wrap mt-0.5">
                    {order.deliveryDriverName && (
                      <span className="text-[10px] text-gray-500 dark:text-gray-400 truncate max-w-[130px]">
                        Rider: {order.deliveryDriverName}
                      </span>
                    )}
                    {hasOpenDeliveryIssue(order) && (
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 border border-rose-300">
                        Issue
                      </span>
                    )}
                    {!hasOpenDeliveryIssue(order) && isDeliveryOverdue(order) && (
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-300">
                        Late {getTransitMinutes(order)}m
                      </span>
                    )}
                    {order.customerConfirmedAt ? (
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">
                        Customer Confirmed
                      </span>
                    ) : order.status === OrderStatus.COMPLETED ? (
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-300">
                        Needs Customer Confirm
                      </span>
                    ) : null}
                  </div>
                )}
              </div>

              <div className="text-right font-bold text-gray-900 dark:text-[#eab308]">
                Br {order.total.toFixed(2)}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
