import { format } from 'date-fns';
import {
  Ban,
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  Loader2,
  PlusCircle,
  ShieldAlert,
  ShoppingCart,
  User,
  XCircle,
} from 'lucide-react';
import type { WaiterCall } from '../../api/waiter-calls';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';

export interface WaiterCallDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  call: WaiterCall | null;
  notes: string;
  setNotes: (notes: string) => void;
  extractCallItems: (call: WaiterCall) => any[];
  getRequestTypeIcon: (type: string) => React.ReactNode;
  getRequestTypeLabel: (type: string) => string;
  getStatusBadge: (status: string) => React.ReactNode;
  isActionLoading: boolean;
  isProcessingCancelOrRound: boolean;
  isManagerOrAdmin: boolean;
  onClose: () => void;
  onAcknowledge: (call: WaiterCall) => void;
  onApproveCancel: (call: WaiterCall) => void;
  onDeclineCancel: (call: WaiterCall) => void;
  onAddRoundToOrder: (call: WaiterCall) => void;
  onCreateOrder: (call: WaiterCall) => void;
  onCollectPayment: (call: WaiterCall) => void;
  onComplete: (call: WaiterCall) => void;
  onCancel: (call: WaiterCall) => void;
  onMarkFake?: (call: WaiterCall) => void;
}

export default function WaiterCallDetailsModal({
  open,
  onOpenChange,
  call,
  notes,
  setNotes,
  extractCallItems,
  getRequestTypeIcon,
  getRequestTypeLabel,
  getStatusBadge,
  isActionLoading,
  isProcessingCancelOrRound,
  isManagerOrAdmin,
  onClose,
  onAcknowledge,
  onApproveCancel,
  onDeclineCancel,
  onAddRoundToOrder,
  onCreateOrder,
  onCollectPayment,
  onComplete,
  onCancel,
  onMarkFake,
}: WaiterCallDetailsModalProps) {
  if (!call) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-lg p-6 bg-white dark:bg-[#14110d] border dark:border-[#332a1b]"
        hideCloseButton
      >
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between text-base font-bold text-gray-900 dark:text-white">
            <span className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-[#1c1812] flex items-center justify-center text-amber-600 dark:text-[#eab308]">
                {getRequestTypeIcon(call.requestType)}
              </div>
              Table {call.table.number.replace(/^T/i, '')} • {getRequestTypeLabel(call.requestType)}
            </span>
            {getStatusBadge(call.status)}
          </DialogTitle>
          <DialogDescription className="text-xs text-gray-500 dark:text-gray-400 pt-1">
            Requested on {format(new Date(call.createdAt), 'EEEE, MMM d, yyyy • h:mm:ss a')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Waiter Info */}
          {call.waiter && (
            <div className="bg-gray-50 dark:bg-[#1c1812] p-3 rounded-xl border border-gray-200 dark:border-[#332a1b] text-xs flex items-center justify-between">
              <span className="text-gray-500 dark:text-gray-400 font-medium">Assigned Server:</span>
              <span className="font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
                {call.waiter.firstName} {call.waiter.lastName}
              </span>
            </div>
          )}

          {/* Cancel Request Kitchen Check Details */}
          {call.requestType === 'CANCEL_REQUEST' && (() => {
            const liveOrder = call.activeOrder;
            const liveStatus =
              liveOrder?.status || (call.selectedItems as any)?.orderStatus || 'PENDING';
            const isPreKitchen = liveStatus === 'PENDING' || liveStatus === 'CONFIRMED';
            const reasonText =
              (call.selectedItems as any)?.reason ||
              call.notes ||
              'Customer requested cancellation';
            const orderNum =
              liveOrder?.orderNumber || (call.selectedItems as any)?.orderNumber || 'N/A';

            return (
              <div className="space-y-3">
                <div
                  className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                    isPreKitchen
                      ? 'bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/60'
                      : 'bg-rose-50 dark:bg-rose-950/25 border-rose-200 dark:border-rose-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-gray-900 dark:text-white">
                      Order #{orderNum} Live Kitchen Status
                    </span>
                    <Badge
                      className={`text-[10px] font-bold ${
                        isPreKitchen
                          ? 'bg-amber-200 text-amber-950'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      {liveStatus}
                    </Badge>
                  </div>
                  <p className="text-gray-700 dark:text-gray-300">
                    <span className="font-semibold">Customer Reason:</span> {reasonText}
                  </p>
                  <p className="text-[11px] font-medium text-gray-600 dark:text-gray-400 flex items-center gap-1.5">
                    <ChefHat className="w-3.5 h-3.5" />
                    {isPreKitchen
                      ? 'Kitchen has not started cooking yet. Waiter can safely approve cancellation.'
                      : 'Dishes are already cooking/plated in the kitchen. Check with the chef; only Manager/Owner can override cancellation.'}
                  </p>
                </div>

                {liveOrder?.items && liveOrder.items.length > 0 && (
                  <div className="border border-gray-200 dark:border-[#332a1b] rounded-xl overflow-hidden divide-y divide-gray-100 dark:divide-[#332a1b] text-xs">
                    {liveOrder.items.map((item: any, idx: number) => (
                      <div
                        key={idx}
                        className="p-2.5 flex items-center justify-between bg-white dark:bg-[#1c1812]"
                      >
                        <span className="font-semibold text-gray-900 dark:text-white">
                          {item.quantity}x {item.menuItem?.name || 'Dish'}
                        </span>
                        <span className="font-bold text-gray-700 dark:text-gray-300">
                          Br {Number(item.subtotal || item.price * item.quantity).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Customer Cart Items */}
          {call.requestType === 'ORDER_READY' && (() => {
            const modalItems = extractCallItems(call);
            if (modalItems.length === 0) return null;
            return (
              <div>
                <label className="text-xs font-bold text-gray-700 dark:text-gray-300 mb-2 block uppercase tracking-wider">
                  Customer Pre-Selected Items
                </label>
                {call.activeOrder && (
                  <div className="mb-2 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-xs text-blue-900 dark:text-blue-200">
                    Open Order <span className="font-bold">#{call.activeOrder.orderNumber}</span>{' '}
                    exists on this table ({call.activeOrder.status}). You can add these items
                    directly as a new round.
                  </div>
                )}
                <div className="border border-gray-200 dark:border-[#332a1b] rounded-xl overflow-hidden divide-y divide-gray-100 dark:divide-[#332a1b] text-xs">
                  {modalItems.map((item: any, idx: number) => {
                    const qty = Number(item.quantity || 1);
                    const price = Number(item.price || item.menuItem?.price || 0);
                    const sub = Number(item.subtotal || price * qty);
                    return (
                      <div
                        key={idx}
                        className="p-2.5 flex items-center justify-between bg-white dark:bg-[#1c1812]"
                      >
                        <div>
                          <span className="font-semibold text-gray-900 dark:text-white">
                            {qty}x {item.name || item.menuItem?.name || 'Dish'}
                            {item.variantName ? ` (${item.variantName})` : ''}
                          </span>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400">
                            Br {price.toFixed(2)} each
                          </p>
                        </div>
                        <span className="font-bold text-gray-900 dark:text-[#eab308]">
                          Br {sub.toFixed(2)}
                        </span>
                      </div>
                    );
                  })}
                  <div className="p-3 bg-gray-50 dark:bg-[#1c1812] flex items-center justify-between font-bold text-xs text-gray-900 dark:text-white">
                    <span>Cart Total</span>
                    <span className="text-sm font-extrabold text-amber-700 dark:text-[#eab308]">
                      Br{' '}
                      {modalItems
                        .reduce(
                          (sum: number, item: any) =>
                            sum +
                            Number(
                              item.subtotal || Number(item.price || 0) * Number(item.quantity || 1)
                            ),
                          0
                        )
                        .toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Notes */}
          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-gray-300 block mb-1.5 uppercase tracking-wider">
              Service Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add optional notes about this table request..."
              className="w-full px-3 py-2 text-xs border border-gray-200 dark:border-[#332a1b] rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 bg-gray-50/50 dark:bg-[#1c1812] text-gray-900 dark:text-white"
              rows={2}
            />
          </div>
        </div>

        <DialogFooter className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-[#332a1b]">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs dark:border-[#332a1b] dark:text-gray-300 dark:hover:bg-[#1c1812] cursor-pointer"
          >
            Close
          </Button>

          {call.status === 'PENDING' && (
            <Button
              size="sm"
              onClick={() => onAcknowledge(call)}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5 cursor-pointer"
              disabled={isActionLoading || isProcessingCancelOrRound}
            >
              <Clock className="w-3.5 h-3.5" />
              {call.requestType === 'CANCEL_REQUEST' ? 'Checking Kitchen' : 'Accept Call'}
            </Button>
          )}

          {call.requestType === 'CANCEL_REQUEST' && (() => {
            const liveStatus =
              call.activeOrder?.status || (call.selectedItems as any)?.orderStatus || 'PENDING';
            const canCancelHere =
              liveStatus === 'PENDING' || liveStatus === 'CONFIRMED' || isManagerOrAdmin;
            return (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onDeclineCancel(call)}
                  className="text-xs gap-1.5 border-amber-300 text-amber-800 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 cursor-pointer"
                  disabled={isActionLoading || isProcessingCancelOrRound}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Keep Order Active
                </Button>
                {canCancelHere && (
                  <Button
                    size="sm"
                    onClick={() => onApproveCancel(call)}
                    className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold gap-1.5 cursor-pointer"
                    disabled={isActionLoading || isProcessingCancelOrRound}
                  >
                    {isProcessingCancelOrRound ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Ban className="w-3.5 h-3.5" />
                    )}
                    {liveStatus === 'PENDING' || liveStatus === 'CONFIRMED'
                      ? 'Approve & Cancel Order'
                      : 'Manager Override Cancel'}
                  </Button>
                )}
              </>
            );
          })()}

          {call.requestType === 'ORDER_READY' && call.activeOrder && (
            <Button
              size="sm"
              onClick={() => onAddRoundToOrder(call)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs gap-1.5 cursor-pointer"
              disabled={isActionLoading || isProcessingCancelOrRound}
            >
              {isProcessingCancelOrRound ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <PlusCircle className="w-3.5 h-3.5" />
              )}
              Add Round to #{call.activeOrder.orderNumber}
            </Button>
          )}

          {call.requestType === 'ORDER_READY' && (
            <Button
              size="sm"
              onClick={() => onCreateOrder(call)}
              className="bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] font-bold text-xs gap-1.5 cursor-pointer"
              disabled={isActionLoading || isProcessingCancelOrRound}
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              {call.activeOrder ? 'Open in POS Instead' : 'Create POS Order'}
            </Button>
          )}

          {call.requestType === 'BILL_REQUEST' && (
            <Button
              size="sm"
              onClick={() => onCollectPayment(call)}
              className="bg-purple-600 hover:bg-purple-700 text-white text-xs gap-1.5 cursor-pointer"
              disabled={isActionLoading}
            >
              <CreditCard className="w-3.5 h-3.5" />
              Collect Payment
            </Button>
          )}

          {call.status === 'ACKNOWLEDGED' &&
            call.requestType !== 'BILL_REQUEST' &&
            call.requestType !== 'ORDER_READY' &&
            call.requestType !== 'CANCEL_REQUEST' && (
              <Button
                size="sm"
                onClick={() => onComplete(call)}
                className="bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] font-bold text-xs gap-1.5 cursor-pointer"
                disabled={isActionLoading}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Mark Complete
              </Button>
            )}

          <Button
            size="sm"
            onClick={() => onCancel(call)}
            variant="ghost"
            className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs gap-1 cursor-pointer"
            disabled={isActionLoading}
          >
            <XCircle className="w-3.5 h-3.5" />
            Cancel Call
          </Button>
          {onMarkFake && (call.status === 'PENDING' || call.status === 'ACKNOWLEDGED') && (
            <Button
              size="sm"
              onClick={() => onMarkFake(call)}
              variant="ghost"
              className="text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs gap-1 cursor-pointer"
              disabled={isActionLoading}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Mark Fake
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
