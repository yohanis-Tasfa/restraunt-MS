import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  Ban,
  Printer,
  Receipt,
  FileText,
  CreditCard,
  X,
  RotateCcw,
  ArrowRightLeft,
  Split,
  ExternalLink,
} from 'lucide-react';
import { OrderStatus, ordersApi, type Order } from '../../api/orders';
import { tablesApi } from '../../api/tables';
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
  const queryClient = useQueryClient();
  const [showTransferPanel, setShowTransferPanel] = useState(false);
  const [targetTableId, setTargetTableId] = useState('');
  const [showSplitPanel, setShowSplitPanel] = useState(false);
  const [splitSelections, setSplitSelections] = useState<Record<string, number>>({});
  const [showProofVerification, setShowProofVerification] = useState(false);
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    if (open) {
      setShowProofVerification(Boolean(initialReviewProof));
      setShowRejectInput(false);
      setRejectReason('');
    }
  }, [open, order?.id, initialReviewProof]);

  const { data: branchTablesResp } = useQuery({
    queryKey: ['tables', order?.branchId],
    queryFn: () => tablesApi.getTables(order?.branchId),
    enabled: Boolean(open && showTransferPanel && order?.branchId),
  });

  const transferTables = (branchTablesResp?.data || []).filter(
    (t: any) => t.id !== order?.tableId
  );

  const transferMutation = useMutation({
    mutationFn: () => ordersApi.transferTable(order!.id, targetTableId),
    onSuccess: (updated) => {
      toast.success('Order transferred to new table!');
      setShowTransferPanel(false);
      setTargetTableId('');
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      onOrderMutated?.(updated);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to transfer table');
    },
  });

  const splitMutation = useMutation({
    mutationFn: (itemsPayload: Array<{ orderItemId: string; quantity?: number }>) =>
      ordersApi.splitOrder(order!.id, itemsPayload),
    onSuccess: (res) => {
      toast.success(
        `Created split check #${res.splitOrder.orderNumber} (${res.splitOrder.total.toFixed(2)} ETB)`
      );
      setShowSplitPanel(false);
      setSplitSelections({});
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      onOrderMutated?.(res.parentOrder);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to split order');
    },
  });

  const totalUnitsCount = order
    ? (order.items || []).reduce((sum: number, it: any) => sum + Number(it.quantity || 0), 0)
    : 0;

  const canModifyTableOrSplit =
    Boolean(order) &&
    order!.paymentStatus === 'UNPAID' &&
    !['COMPLETED', 'CANCELLED', 'REFUNDED', 'AWAITING_VERIFICATION'].includes(order!.status);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#060504] border border-gray-200 dark:border-[#332a1b] text-gray-900 dark:text-gray-100 p-4 sm:p-6 rounded-2xl shadow-2xl">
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
              {(order.customer || order.customerName) && (
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Customer</p>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {order.customerName?.trim() ||
                      (order.customer
                        ? `${order.customer.firstName} ${order.customer.lastName}`.trim()
                        : '')}
                    {order.customerPhone || order.customer?.phone
                      ? ` (${order.customerPhone || order.customer?.phone})`
                      : ''}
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
                    <div className="col-span-2 p-3 rounded-xl bg-amber-50/70 dark:bg-[#1c1812] border border-amber-200 dark:border-[#332a1b] space-y-2.5">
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
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-[#3d301c] bg-white dark:bg-[#060504] text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-[#1c1812] cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            Copy Link
                          </button>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-amber-200/80 dark:border-[#332a1b] flex items-center justify-between gap-2 flex-wrap text-xs">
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
                      ? 'bg-gray-50 dark:bg-[#1c1812] border-gray-200 dark:border-[#332a1b]'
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
              (isCashier || isManagerOrOwner) &&
              (() => {
                const latestPayment = order.payments?.[0];
                const proofUrl = latestPayment?.proofImageUrl || latestPayment?.receiptUrl;
                const txnRef = latestPayment?.transactionRef || latestPayment?.transactionId;
                return (
                  <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/25 border border-amber-300 dark:border-amber-700/60 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" />
                          Pre-Payment Receipt Inspection
                        </h4>
                        <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                          Check receipt image &amp; payment details, then Send to Kitchen or Reject.
                        </p>
                      </div>
                      <Badge className="bg-amber-200 text-amber-950 font-bold">
                        {order.paymentMethod || latestPayment?.method || 'PREPAID'} &bull; Br{' '}
                        {Number(order.total || 0).toFixed(2)}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-white/80 dark:bg-[#1c1812] p-2.5 rounded-lg border border-amber-200/70 dark:border-[#332a1b]">
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">Customer:</span>{' '}
                        <strong className="text-gray-900 dark:text-white">
                          {order.customerName || 'Online Guest'}{' '}
                          {order.customerPhone ? `(${order.customerPhone})` : ''}
                        </strong>
                      </div>
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">Transaction Ref:</span>{' '}
                        <span className="font-mono font-semibold text-gray-900 dark:text-white">
                          {txnRef || 'Not provided (Optional)'}
                        </span>
                      </div>
                    </div>

                    {proofUrl ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                            Uploaded Payment Screenshot
                          </span>
                          <a
                            href={proofUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-[#eab308] hover:underline"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Open Full Image
                          </a>
                        </div>
                        <div className="rounded-lg overflow-hidden border border-amber-200 dark:border-amber-800 bg-white dark:bg-[#1c1812]">
                          <img
                            src={proofUrl}
                            alt="Customer payment proof"
                            className="max-h-64 w-full object-contain"
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">
                        No payment screenshot attached.
                      </p>
                    )}

                    {!showRejectInput ? (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => onVerifyPayment({ orderId: order.id, approved: true })}
                          disabled={isVerifyingPayment}
                          className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                        >
                          <CheckCircle className="w-4 h-4 mr-1.5" />
                          {isVerifyingPayment ? 'Sending...' : 'Send to Kitchen'}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setShowRejectInput(true)}
                          disabled={isVerifyingPayment}
                          className="cursor-pointer"
                        >
                          <Ban className="w-4 h-4 mr-1.5" />
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2 pt-1">
                        <input
                          type="text"
                          placeholder="Reason for rejecting payment proof (optional)"
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-[#060504] text-gray-900 dark:text-white"
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() =>
                              onVerifyPayment({
                                orderId: order.id,
                                approved: false,
                                reason:
                                  rejectReason.trim() || 'Payment proof could not be verified',
                              })
                            }
                            disabled={isVerifyingPayment}
                            className="flex-1 cursor-pointer"
                          >
                            Confirm Reject &amp; Cancel Order
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setShowRejectInput(false)}
                            className="cursor-pointer"
                          >
                            Back
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

            {/* Order Actions: Table Transfer & Split Check */}
            {canModifyTableOrSplit && (order.type === 'DINE_IN' || totalUnitsCount >= 2) && (
              <div className="p-3 rounded-xl bg-gray-50 dark:bg-[#1c1812] border border-gray-200 dark:border-[#332a1b] space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {order.type === 'DINE_IN' && !isCashier && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setShowTransferPanel((v) => !v);
                        setShowSplitPanel(false);
                      }}
                      className="h-8 text-xs font-semibold gap-1 cursor-pointer"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      Transfer Table
                    </Button>
                  )}

                  {totalUnitsCount >= 2 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setShowSplitPanel((v) => !v);
                        setShowTransferPanel(false);
                      }}
                      className="h-8 text-xs font-semibold gap-1 cursor-pointer"
                    >
                      <Split className="w-3.5 h-3.5" />
                      Split Check By Item
                    </Button>
                  )}
                </div>

                {showTransferPanel && (
                  <div className="pt-2 border-t border-gray-200 dark:border-[#332a1b] flex flex-wrap items-center gap-2">
                    <select
                      value={targetTableId}
                      onChange={(e) => setTargetTableId(e.target.value)}
                      className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs rounded-lg border border-gray-300 dark:border-[#332a1b] bg-white dark:bg-[#060504] text-gray-900 dark:text-white"
                    >
                      <option value="">Select destination table...</option>
                      {transferTables.map((t: any) => (
                        <option key={t.id} value={t.id}>
                          Table {t.number} ({t.capacity} seats • {t.status})
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!targetTableId || transferMutation.isPending}
                      onClick={() => transferMutation.mutate()}
                      className="h-8 text-xs bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                    >
                      {transferMutation.isPending ? 'Moving...' : 'Confirm Move'}
                    </Button>
                  </div>
                )}

                {showSplitPanel && (
                  <div className="pt-2 border-t border-gray-200 dark:border-[#332a1b] space-y-2 text-xs">
                    <p className="font-semibold text-gray-700 dark:text-gray-300">
                      Select item quantities to move onto a separate printable check (at least 1 item stays here):
                    </p>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {(order.items || []).map((item: any) => {
                        const qtySelected = splitSelections[item.id] || 0;
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white dark:bg-[#060504] border border-gray-200 dark:border-[#332a1b]"
                          >
                            <span className="font-medium text-gray-900 dark:text-white truncate">
                              {item.quantity}x {item.menuItem?.name || 'Dish'} (Br {Number(item.price).toFixed(2)})
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-gray-500 dark:text-gray-400">Move:</span>
                              <input
                                type="number"
                                min={0}
                                max={item.quantity}
                                value={qtySelected}
                                onChange={(e) => {
                                  const v = Math.max(
                                    0,
                                    Math.min(item.quantity, parseInt(e.target.value, 10) || 0)
                                  );
                                  setSplitSelections((prev) => ({ ...prev, [item.id]: v }));
                                }}
                                className="w-14 px-2 py-1 text-center rounded border border-gray-300 dark:border-[#332a1b] bg-gray-50 dark:bg-[#1c1812] text-gray-900 dark:text-white"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        splitMutation.isPending ||
                        Object.values(splitSelections).every((q) => !q || q <= 0)
                      }
                      onClick={() => {
                        const payload = Object.entries(splitSelections)
                          .filter(([, q]) => q > 0)
                          .map(([orderItemId, quantity]) => ({ orderItemId, quantity }));
                        splitMutation.mutate(payload);
                      }}
                      className="w-full h-8 text-xs bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                    >
                      {splitMutation.isPending ? 'Splitting Bill...' : 'Create Separate Check'}
                    </Button>
                  </div>
                )}
              </div>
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
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-[#1c1812] border border-gray-100 dark:border-[#332a1b] rounded-lg"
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
            <div className="border-t border-gray-200 dark:border-[#332a1b] pt-4 space-y-2">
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
              <div className="flex justify-between text-lg font-bold pt-2 border-t border-gray-200 dark:border-[#332a1b]">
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
            <div className="flex gap-2 pt-4 border-t border-gray-200 dark:border-[#332a1b] flex-wrap">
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
                          className="gap-1.5 dark:border-[#332a1b] dark:text-gray-200 cursor-pointer"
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
                      <div className="w-full mb-2 p-3 bg-green-50 dark:bg-emerald-950/30 border border-green-200 dark:border-[#332a1b] rounded-lg">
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
                  className="gap-1.5 dark:border-[#332a1b] dark:text-gray-200 cursor-pointer"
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
