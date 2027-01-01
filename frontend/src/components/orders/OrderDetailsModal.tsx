import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import {
  MapPin,
  Navigation,
  Copy,
  Truck,
  UserCheck,
  AlertTriangle,
  ShieldCheck,
  CheckCircle,
  Printer,
  Receipt,
  FileText,
  CreditCard,
  X,
  RotateCcw,
} from 'lucide-react';
import { OrderStatus, type Order } from '../../api/orders';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import {
  formatOrderStatusDisplay,
  getHandoverButtonLabel,
  getHandoverNextStatus,
  getOrderStatusColor,
  getPaymentStatusColor,
  getTransitMinutes,
  isDeliveryOverdue,
} from './orderDisplayHelpers';
import { OrderProofVerificationPanel } from './order-details/OrderProofVerificationPanel';
import { OrderTableTransferSplitPanel } from './order-details/OrderTableTransferSplitPanel';

interface OrderDetailsModalProps {
  open: boolean;
  order: Order | null;
  initialReviewProof?: boolean;
  billRequest: any;
  isCashier: boolean;
  isWaiter: boolean;
  isManagerOrOwner: boolean;
  isUpdatingStatus: boolean;
  isVerifyingPayment: boolean;
  isResolvingIssue: boolean;
  onOpenChange: (open: boolean) => void;
  onStatusChange: (orderId: string, status: OrderStatus) => void;
  onCancelOrder: (orderId: string) => void;
  onRequestBill: (order: Order) => void;
  onProcessPayment: (order: Order) => void;
  onOpenPrintSlip: (order: Order, type: 'BILL' | 'RECEIPT') => void;
  onPrintKot?: (order: Order) => void;
  isPaperKotMode?: boolean;
  onVerifyPayment: (payload: { orderId: string; approved: boolean; reason?: string }) => void;
  onResolveIssue: (payload: { orderId: string; note?: string }) => void;
  onOpenRefundModal: (order: Order) => void;
  onOrderMutated?: (updated?: Order) => void;
}

export default function OrderDetailsModal({
  open,
  order,
  initialReviewProof = false,
  billRequest,
  isCashier,
  isWaiter,
  isManagerOrOwner,
  isUpdatingStatus,
  isVerifyingPayment,
  isResolvingIssue,
  onOpenChange,
  onStatusChange,
  onCancelOrder,
  onRequestBill,
  onProcessPayment,
  onOpenPrintSlip,
  onPrintKot,
  isPaperKotMode = false,
  onVerifyPayment,
  onResolveIssue,
  onOpenRefundModal,
  onOrderMutated,
}: OrderDetailsModalProps) {
  const [showProofVerification, setShowProofVerification] = useState(false);

  useEffect(() => {
    if (open) {
      setShowProofVerification(Boolean(initialReviewProof));
    }
  }, [open, order?.id, initialReviewProof]);

  const totalUnitsCount = order
    ? (order.items || []).reduce((sum: number, it: any) => sum + Number(it.quantity || 0), 0)
    : 0;

  const canModifyTableOrSplit =
    Boolean(order) &&
    order!.paymentStatus === 'UNPAID' &&
    !['COMPLETED', 'CANCELLED', 'REFUNDED', 'AWAITING_VERIFICATION'].includes(order!.status);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] text-gray-900 dark:text-gray-100 p-4 sm:p-6 rounded-2xl shadow-2xl">
        <DialogHeader>
          <DialogTitle>Order Details</DialogTitle>
          <DialogDescription>
            #{order?.orderNumber} •{' '}
            {order && format(new Date(order.createdAt), 'MMM dd, yyyy HH:mm')}
          </DialogDescription>
        </DialogHeader>

        {order && (
          <div className="space-y-6">
            {/* Order Info */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Order Type</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {order.type.replace('_', ' ')}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Status</p>
                <Badge className={getOrderStatusColor(order.status)}>
                  {formatOrderStatusDisplay(order)}
                </Badge>
              </div>
              {order.table && (
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Table</p>
                  <p className="font-medium text-gray-900 dark:text-white">
                    Table {order.table.number}
                  </p>
                </div>
              )}
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Payment Status</p>
                <Badge className={getPaymentStatusColor(order.paymentStatus)}>
                  {order.paymentStatus}
                </Badge>
              </div>
              {order.createdBy && (
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Waiter</p>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {order.createdBy.firstName} {order.createdBy.lastName}
                  </p>
                </div>
              )}
              {(order.customerName || order.customerPhone) && (
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Customer</p>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {order.customerName?.trim() || 'Guest'}
                    {order.customerPhone ? ` (${order.customerPhone})` : ''}
                  </p>
                </div>
              )}

              {(order.deliveryAddress ||
                order.deliveryMapUrl ||
                (order.deliveryLatitude != null && order.deliveryLongitude != null)) &&
                (() => {
                  const hasCoords =
                    order.deliveryLatitude != null && order.deliveryLongitude != null;
                  const navUrl =
                    order.deliveryMapUrl ||
                    (hasCoords
                      ? `https://www.google.com/maps/dir/?api=1&destination=${order.deliveryLatitude},${order.deliveryLongitude}`
                      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          order.deliveryAddress || ''
                        )}`);

                  return (
                    <div className="col-span-2 p-3 rounded-xl bg-amber-50/70 dark:bg-[#141b2b] border border-amber-200 dark:border-[#283044] space-y-2.5">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="space-y-0.5">
                          <p className="text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-[#eab308] flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5" />
                            Delivery Destination
                          </p>
                          {order.deliveryAddress && (
                            <p className="font-medium text-sm text-gray-900 dark:text-white">
                              {order.deliveryAddress}
                            </p>
                          )}
                          {hasCoords && (
                            <p className="text-[11px] font-mono text-gray-500 dark:text-gray-400">
                              GPS Pin: {order.deliveryLatitude!.toFixed(6)},{' '}
                              {order.deliveryLongitude!.toFixed(6)}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={navUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold text-xs transition-colors"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            {hasCoords || order.deliveryMapUrl
                              ? 'Navigate in Google Maps'
                              : 'Open in Maps'}
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(navUrl);
                              toast.success('Delivery map link copied for rider');
                            }}
                            title="Copy map link to send to delivery driver"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-[#283044] bg-white dark:bg-[#0d111a] text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-[#141b2b] cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            Copy Link
                          </button>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-amber-200/80 dark:border-[#283044] flex items-center justify-between gap-2 flex-wrap text-xs">
                        <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300">
                          <Truck className="w-3.5 h-3.5 text-amber-600 dark:text-[#eab308]" />
                          <span>
                            Rider:{' '}
                            <strong className="text-gray-900 dark:text-white">
                              {order.deliveryDriverName || 'Not assigned yet'}
                            </strong>
                          </span>
                          {order.handedOverAt && (
                            <span
                              className={`ml-1 font-medium ${
                                isDeliveryOverdue(order)
                                  ? 'text-rose-600 font-bold'
                                  : 'text-gray-500 dark:text-gray-400'
                              }`}
                            >
                              (Out {getTransitMinutes(order)}m ago)
                            </span>
                          )}
                        </div>

                        {order.customerConfirmedAt ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-[#eab308] font-bold text-[11px]">
                            <UserCheck className="w-3.5 h-3.5" />
                            Customer Confirmed Receipt
                          </span>
                        ) : order.status === OrderStatus.COMPLETED ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-semibold text-[11px]">
                            Staff Marked Delivered (Awaiting Customer Confirm)
                          </span>
                        ) : order.status === OrderStatus.HANDED_OVER ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-100 dark:bg-cyan-950/50 text-cyan-800 dark:text-cyan-300 font-semibold text-[11px]">
                            In Transit with Rider
                          </span>
                        ) : null}
                      </div>
                    </div>
                  );
                })()}

              {order.deliveryIssue && (
                <div
                  className={`col-span-2 p-3.5 rounded-xl border space-y-2 ${
                    order.deliveryIssueResolved
                      ? 'bg-gray-50 dark:bg-[#141b2b] border-gray-200 dark:border-[#283044]'
                      : 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="space-y-0.5">
                      <p
                        className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                          order.deliveryIssueResolved
                            ? 'text-amber-700 dark:text-[#eab308]'
                            : 'text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        <AlertTriangle className="w-4 h-4" />
                        {order.deliveryIssueResolved
                          ? 'Customer Delivery Issue (Resolved)'
                          : 'URGENT: Customer Reported Delivery Issue'}
                      </p>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        {order.deliveryIssue}
                      </p>
                      {order.deliveryIssueAt && (
                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                          Reported at {format(new Date(order.deliveryIssueAt), 'MMM dd, HH:mm')}
                        </p>
                      )}
                    </div>

                    {!order.deliveryIssueResolved && (isCashier || isManagerOrOwner) && (
                      <Button
                        size="sm"
                        onClick={() => {
                          const note =
                            window.prompt('Resolution note (e.g., Called driver & customer confirmed):') ??
                            undefined;
                          onResolveIssue({ orderId: order.id, note });
                        }}
                        disabled={isResolvingIssue}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Resolve Issue
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {order.pickupTime && (
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Pickup Time</p>
                  <p className="font-medium text-gray-900 dark:text-white">{order.pickupTime}</p>
                </div>
              )}
              {order.trackingToken && (
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Tracking Code</p>
                  <p className="font-mono font-bold text-amber-700 dark:text-[#eab308]">
                    {order.trackingToken}
                  </p>
                </div>
              )}
            </div>

            {/* Online Pre-Paid Proof Review Panel (opened when clicking Verify & Send to Kitchen) */}
            {showProofVerification &&
              order.status === OrderStatus.AWAITING_VERIFICATION &&
              (isCashier || isManagerOrOwner) && (
                <OrderProofVerificationPanel
                  order={order}
                  isVerifyingPayment={isVerifyingPayment}
                  onVerifyPayment={onVerifyPayment}
                />
              )}

            {/* Order Actions: Table Transfer & Split Check */}
            {canModifyTableOrSplit && (order.type === 'DINE_IN' || totalUnitsCount >= 2) && (
              <OrderTableTransferSplitPanel
                open={open}
                order={order}
                isCashier={isCashier}
                totalUnitsCount={totalUnitsCount}
                onOrderMutated={onOrderMutated}
              />
            )}

            {/* Split Checks Summary */}
            {(order.splitOrders && order.splitOrders.length > 0) && (
              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/50 text-xs space-y-1.5">
                <p className="font-bold text-blue-900 dark:text-blue-200">
                  Split Checks Linked to This Order:
                </p>
                {order.splitOrders.map((sp: any) => (
                  <div key={sp.id} className="flex justify-between text-blue-800 dark:text-blue-300">
                    <span>#{sp.orderNumber} ({sp.status})</span>
                    <span className="font-bold">Br {Number(sp.total).toFixed(2)} • {sp.paymentStatus}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Items */}
            <div>
              <h3 className="font-semibold mb-3 text-gray-900 dark:text-white">Order Items</h3>
              <div className="space-y-2">
                {(order.items || []).map((item: any) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-[#141b2b] border border-gray-100 dark:border-[#283044] rounded-lg"
                  >
                    <div className="flex-1">
                      <p className="font-medium text-gray-900 dark:text-white">
                        {item.menuItem?.name || 'Unknown Item'}
                        {item.variantName ? ` (${item.variantName})` : ''}
                      </p>
                      {Array.isArray(item.addons) && item.addons.length > 0 && (
                        <p className="text-xs text-amber-700 dark:text-[#eab308]">
                          + {item.addons.map((a: any) => (typeof a === 'string' ? a : a.name)).join(', ')}
                        </p>
                      )}
                      <p className="text-sm text-gray-600 dark:text-gray-400">Qty: {item.quantity}</p>
                      {item.notes && (
                        <p className="text-sm text-gray-500 dark:text-gray-400 italic">Note: {item.notes}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-gray-900 dark:text-white">
                        Br {(item.subtotal || 0).toFixed(2)}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        @ Br {(item.price || 0).toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals */}
            <div className="border-t border-gray-200 dark:border-[#283044] pt-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-400">Subtotal</span>
                <span className="font-medium text-gray-900 dark:text-white">
                  Br {order.subtotal.toFixed(2)}
                </span>
              </div>
              {order.tax > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Tax</span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    Br {order.tax.toFixed(2)}
                  </span>
                </div>
              )}
              {order.vat > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">VAT (15%)</span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    Br {order.vat.toFixed(2)}
                  </span>
                </div>
              )}
              {order.serviceCharge > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Service Charge</span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    Br {order.serviceCharge.toFixed(2)}
                  </span>
                </div>
              )}
              {(order.deliveryFee ?? 0) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Delivery Fee</span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    Br {Number(order.deliveryFee).toFixed(2)}
                  </span>
                </div>
              )}
              {order.discount > 0 && (
                <div className="flex justify-between text-sm text-red-600 dark:text-red-400">
                  <span>Discount</span>
                  <span className="font-medium">-Br {order.discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold pt-2 border-t border-gray-200 dark:border-[#283044]">
                <span className="text-gray-900 dark:text-white">Total</span>
                <span className="font-extrabold text-amber-800 dark:text-[#eab308]">
                  Br {order.total.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Notes */}
            {(order.notes || order.specialInstructions) && (
              <div>
                <h3 className="font-semibold mb-2 text-gray-900 dark:text-white">Notes</h3>
                {order.notes && <p className="text-sm text-gray-600 dark:text-gray-400">{order.notes}</p>}
                {order.specialInstructions && (
                  <p className="text-sm text-gray-600 dark:text-gray-400 italic">
                    Special: {order.specialInstructions}
                  </p>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-2 pt-4 border-t border-gray-200 dark:border-[#283044] flex-wrap">
              {(() => {
                const isUnpaid = order.paymentStatus === 'UNPAID';

                if (isCashier) {
                  const canConfirmOffPremise =
                    order.type !== 'DINE_IN' &&
                    (order.status === OrderStatus.READY ||
                      order.status === OrderStatus.HANDED_OVER ||
                      (isPaperKotMode && order.status === OrderStatus.PREPARING));
                  return (
                    <div className="flex gap-2 w-full flex-wrap">
                      {canConfirmOffPremise && (
                        <Button
                          onClick={() => onStatusChange(order.id, OrderStatus.COMPLETED)}
                          disabled={isUpdatingStatus}
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold gap-1.5"
                        >
                          <CheckCircle className="w-4 h-4" />
                          {getHandoverButtonLabel(order)}
                        </Button>
                      )}
                      {isUnpaid ? (
                        <Button
                          onClick={() => {
                            onOpenChange(false);
                            onOpenPrintSlip(order, 'BILL');
                          }}
                          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold gap-1.5"
                        >
                          <Printer className="w-4 h-4" />
                          Print Customer Bill
                        </Button>
                      ) : (
                        <Button
                          onClick={() => {
                            onOpenChange(false);
                            onOpenPrintSlip(order, 'RECEIPT');
                          }}
                          className="flex-1 bg-amber-600 hover:bg-amber-700 text-white font-semibold gap-1.5"
                        >
                          <Receipt className="w-4 h-4" />
                          Print Payment Receipt
                        </Button>
                      )}
                      {onPrintKot && order.status !== OrderStatus.AWAITING_VERIFICATION && (
                        <Button
                          variant="outline"
                          onClick={() => {
                            onOpenChange(false);
                            onPrintKot(order);
                          }}
                          className="gap-1.5 dark:border-[#283044] dark:text-gray-200 cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                          Print KOT
                        </Button>
                      )}
                      <Button variant="outline" onClick={() => onOpenChange(false)} className="px-4">
                        Close
                      </Button>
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
                  <>
                    {billInProgress && (
                      <div className="w-full mb-2 p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded-lg">
                        <p className="text-sm text-blue-800 dark:text-blue-300 font-medium">
                          {billRequest.status === 'PENDING' && 'Bill request sent to cashier'}
                          {billRequest.status === 'PROCESSING' && 'Cashier is processing bill request'}
                        </p>
                      </div>
                    )}

                    {billReady && (
                      <div className="w-full mb-2 p-3 bg-green-50 dark:bg-emerald-950/30 border border-green-200 dark:border-[#283044] rounded-lg">
                        <p className="text-sm text-green-800 dark:text-[#eab308] font-medium">
                          Bill is ready! You can now collect payment from customer
                        </p>
                      </div>
                    )}

                    {canRequestBill && (
                      <Button
                        onClick={() => {
                          onOpenChange(false);
                          onRequestBill(order);
                        }}
                        variant="outline"
                        className="flex-1 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                      >
                        <FileText className="w-4 h-4 mr-2" />
                        Request Bill
                      </Button>
                    )}

                    {billReady && (
                      <Button
                        onClick={() => {
                          onOpenChange(false);
                          onProcessPayment(order);
                        }}
                        className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
                      >
                        <CreditCard className="w-4 h-4 mr-2" />
                        Collect Payment
                      </Button>
                    )}

                    {isManagerOrOwner &&
                      isUnpaid &&
                      order.status !== OrderStatus.AWAITING_VERIFICATION &&
                      !billRequest &&
                      !canRequestBill && (
                        <Button
                          onClick={() => {
                            onOpenChange(false);
                            onProcessPayment(order);
                          }}
                          className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
                        >
                          <CreditCard className="w-4 h-4 mr-2" />
                          Collect Payment
                        </Button>
                      )}

                    {order.status === OrderStatus.AWAITING_VERIFICATION &&
                      (isCashier || isManagerOrOwner) &&
                      !showProofVerification && (
                        <Button
                          onClick={() => setShowProofVerification(true)}
                          className="flex-1 bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                        >
                          <ShieldCheck className="w-4 h-4 mr-2" />
                          Verify &amp; Send to Kitchen
                        </Button>
                      )}
                  </>
                );
              })()}

              {!isCashier &&
                (order.status === OrderStatus.READY ||
                  order.status === OrderStatus.HANDED_OVER ||
                  (isPaperKotMode && order.status === OrderStatus.PREPARING)) && (
                  <Button
                    onClick={() => onStatusChange(order.id, getHandoverNextStatus(order))}
                    disabled={isUpdatingStatus}
                    className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold"
                  >
                    <CheckCircle className="w-4 h-4 mr-2" />
                    {getHandoverButtonLabel(order)}
                  </Button>
                )}

              {onPrintKot && !isCashier && order.status !== OrderStatus.AWAITING_VERIFICATION && (
                <Button
                  variant="outline"
                  onClick={() => {
                    onOpenChange(false);
                    onPrintKot(order);
                  }}
                  className="gap-1.5 dark:border-[#283044] dark:text-gray-200 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Print KOT
                </Button>
              )}

              {!isCashier &&
                order.status !== OrderStatus.CANCELLED &&
                order.status !== OrderStatus.COMPLETED &&
                order.paymentStatus !== 'PAID' && (
                  <>
                    {order.status === OrderStatus.PENDING && (
                      <Button
                        onClick={() => onStatusChange(order.id, OrderStatus.CONFIRMED)}
                        className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                      >
                        Confirm Order
                      </Button>
                    )}
                    {order.status === OrderStatus.CONFIRMED && (
                      <Button
                        onClick={() => onStatusChange(order.id, OrderStatus.PREPARING)}
                        className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                      >
                        Start Preparing
                      </Button>
                    )}
                    {!isPaperKotMode && order.status === OrderStatus.PREPARING && (
                      <Button
                        onClick={() => onStatusChange(order.id, OrderStatus.READY)}
                        className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                      >
                        Mark as Ready
                      </Button>
                    )}
                    {order.status === OrderStatus.SERVED && (
                      <Button
                        onClick={() => onStatusChange(order.id, OrderStatus.COMPLETED)}
                        className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                      >
                        Complete Order
                      </Button>
                    )}
                    {order.status !== OrderStatus.CANCELLED &&
                      order.status !== OrderStatus.COMPLETED &&
                      order.paymentStatus !== 'PAID' &&
                      (isManagerOrOwner ||
                        (isWaiter &&
                          (order.status === OrderStatus.PENDING ||
                            order.status === OrderStatus.CONFIRMED))) && (
                        <Button
                          variant="destructive"
                          onClick={() => onCancelOrder(order.id)}
                          className="bg-red-600 hover:bg-red-700 text-white"
                        >
                          <X className="w-4 h-4 mr-2" />
                          Cancel Order
                        </Button>
                      )}
                  </>
                )}

              {isManagerOrOwner &&
                order.paymentStatus === 'PAID' &&
                order.status !== OrderStatus.REFUNDED && (
                  <Button
                    variant="outline"
                    onClick={() => onOpenRefundModal(order)}
                    className="border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Refund Payment
                  </Button>
                )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
