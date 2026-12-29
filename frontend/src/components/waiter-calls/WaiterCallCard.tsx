import { format } from 'date-fns';
import {
  Clock,
  ShoppingCart,
  PlusCircle,
  Ban,
  CreditCard,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import type { WaiterCall } from '../../api/waiter-calls';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Badge } from '../ui/badge';

export interface WaiterCallCardProps {
  call: WaiterCall;
  onViewDetails: (call: WaiterCall) => void;
  onAcknowledge: (call: WaiterCall) => void;
  onComplete: (call: WaiterCall) => void;
  onCreateOrder: (call: WaiterCall) => void;
  onAddRoundToOrder: (call: WaiterCall) => void;
  onApproveCancel: (call: WaiterCall) => void;
  onDeclineCancel: (call: WaiterCall) => void;
  onCollectPayment: (call: WaiterCall) => void;
  onMarkFake?: (call: WaiterCall) => void;
  getRequestTypeBadge: (type: string) => JSX.Element;
  getStatusBadge: (status: string) => JSX.Element;
  isActionLoading: boolean;
  isManagerOrAdmin: boolean;
  getCustomerCart: (sessionId: string) => any;
}

export default function WaiterCallCard({
  call,
  onViewDetails,
  onAcknowledge,
  onComplete,
  onCreateOrder,
  onAddRoundToOrder,
  onApproveCancel,
  onDeclineCancel,
  onCollectPayment,
  onMarkFake,
  getRequestTypeBadge,
  getStatusBadge,
  isActionLoading,
  isManagerOrAdmin,
  getCustomerCart,
}: WaiterCallCardProps) {
  const tableNum = call.table.number.replace(/^T/i, '');
  const cart = call.requestType === 'ORDER_READY' ? getCustomerCart(call.sessionId) : null;
  const isPending = call.status === 'PENDING';

  const getCallTimeInfo = () => {
    const callDate = new Date(call.createdAt);
    const now = new Date();
    const diffSec = Math.floor((now.getTime() - callDate.getTime()) / 1000);

    let waitStr = '';
    let isUrgent = false;

    if (diffSec < 60) {
      waitStr = `${Math.max(1, diffSec)}s wait`;
    } else if (diffSec < 3600) {
      const min = Math.floor(diffSec / 60);
      waitStr = `${min}m wait`;
      if (min > 5 && isPending) isUrgent = true;
    } else if (diffSec < 86400) {
      const hours = Math.floor(diffSec / 3600);
      const min = Math.floor((diffSec % 3600) / 60);
      waitStr = `${hours}h ${min}m wait`;
      if (isPending) isUrgent = true;
    } else {
      waitStr = format(callDate, 'MMM d');
    }

    const timeStr = format(callDate, 'h:mm a');
    return { timeStr, waitStr, isUrgent };
  };

  const { timeStr, waitStr, isUrgent } = getCallTimeInfo();

  return (
    <Card
      className={`border transition-all duration-200 shadow-xs hover:shadow-md cursor-pointer rounded-2xl overflow-hidden ${
        isPending
          ? 'border-rose-200/90 dark:border-rose-900/60 bg-gradient-to-b from-rose-50/20 to-white dark:from-rose-950/20 dark:to-[#060504]'
          : 'border-blue-200/80 dark:border-[#332a1b] bg-gradient-to-b from-blue-50/15 to-white dark:from-[#1c1812]/30 dark:to-[#060504]'
      }`}
      onClick={() => onViewDetails(call)}
    >
      <div className="p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center font-bold shrink-0 shadow-2xs ${
                isPending
                  ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900'
                  : 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-900'
              }`}
            >
              <span className="text-[9px] uppercase tracking-wider font-semibold opacity-75 leading-none">
                Table
              </span>
              <span className="text-sm font-extrabold leading-none mt-0.5">{tableNum}</span>
            </div>

            <div>
              <h3 className="font-bold text-base text-gray-900 dark:text-white leading-snug">
                Table {tableNum}
              </h3>
              <div className="mt-1">{getRequestTypeBadge(call.requestType)}</div>
            </div>
          </div>

          <div className="shrink-0">{getStatusBadge(call.status)}</div>
        </div>

        <div className="flex items-center gap-2 text-xs bg-gray-50/80 dark:bg-[#1c1812] px-2.5 py-1.5 rounded-lg border border-gray-100 dark:border-[#332a1b] text-gray-600 dark:text-gray-300">
          <Clock
            className={`w-3.5 h-3.5 ${isUrgent ? 'text-rose-500' : 'text-gray-400 dark:text-gray-500'}`}
          />
          <span className="font-medium text-gray-700 dark:text-gray-200">{timeStr}</span>
          <span className="text-gray-300 dark:text-gray-600">•</span>
          <span
            className={`font-semibold ${
              isUrgent ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            {waitStr}
          </span>
        </div>

        {call.requestType === 'CANCEL_REQUEST' &&
          (() => {
            const liveStatus =
              call.activeOrder?.status || (call.selectedItems as any)?.orderStatus || 'PENDING';
            const orderNum =
              call.activeOrder?.orderNumber || (call.selectedItems as any)?.orderNumber || 'N/A';
            const reasonText =
              (call.selectedItems as any)?.reason || call.notes || 'Customer requested cancel';
            const isPreKitchen = liveStatus === 'PENDING' || liveStatus === 'CONFIRMED';

            return (
              <div className="bg-rose-50/90 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/60 rounded-xl p-2.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-rose-900 dark:text-rose-200">
                    Order #{orderNum}
                  </span>
                  <Badge className="text-[10px] font-bold bg-white dark:bg-[#060504] text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                    Kitchen: {liveStatus}
                  </Badge>
                </div>
                <p className="text-[11px] text-rose-800 dark:text-rose-300 line-clamp-2">
                  Reason: {reasonText}
                </p>
                <p className="text-[10px] font-medium text-rose-700/80 dark:text-rose-400">
                  {isPreKitchen
                    ? 'Pre-kitchen: Waiter can cancel now.'
                    : isManagerOrAdmin
                    ? 'Cooking started: Manager override available.'
                    : 'Cooking started: Check with kitchen / escalate to Manager.'}
                </p>
              </div>
            );
          })()}

        {call.requestType === 'ORDER_READY' &&
          (() => {
            const rawPreviewItems: any[] = Array.isArray(call.selectedItems)
              ? call.selectedItems
              : (call.selectedItems as any)?.items &&
                Array.isArray((call.selectedItems as any).items)
              ? (call.selectedItems as any).items
              : cart?.items || [];

            if (rawPreviewItems.length === 0) return null;
            const cartTotal = rawPreviewItems.reduce(
              (sum, it) => sum + Number(it.price || 0) * Number(it.quantity || 1),
              0
            );

            return (
              <div className="bg-amber-50/90 dark:bg-[#1c1812] border border-amber-200/80 dark:border-[#332a1b] rounded-xl p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-amber-900 dark:text-[#eab308] flex items-center gap-1.5">
                    <ShoppingCart className="w-3.5 h-3.5 text-amber-600 dark:text-[#eab308]" />
                    {rawPreviewItems.length} item{rawPreviewItems.length !== 1 ? 's' : ''} in cart
                  </span>
                  <span className="font-extrabold text-amber-700 dark:text-[#eab308]">
                    Br {cartTotal.toFixed(2)}
                  </span>
                </div>
                {call.activeOrder && (
                  <p className="text-[10px] font-semibold text-blue-700 dark:text-blue-300">
                    Open Order #{call.activeOrder.orderNumber} active on table
                  </p>
                )}
                <div className="flex items-center gap-1 flex-wrap">
                  {rawPreviewItems.slice(0, 2).map((item: any, idx: number) => (
                    <span
                      key={idx}
                      className="bg-white dark:bg-[#060504] text-amber-800 dark:text-amber-300 text-[10px] font-medium px-2 py-0.5 rounded border border-amber-200 dark:border-[#332a1b]"
                    >
                      {item.quantity}x {item.menuItem?.name || item.name}
                    </span>
                  ))}
                  {rawPreviewItems.length > 2 && (
                    <span className="text-[10px] text-amber-700 dark:text-[#eab308] font-semibold">
                      +{rawPreviewItems.length - 2} more
                    </span>
                  )}
                </div>
              </div>
            );
          })()}

        <div
          className="flex items-center gap-2 pt-2 border-t border-gray-100 dark:border-[#332a1b]"
          onClick={(e) => e.stopPropagation()}
        >
          {isPending && (
            <Button
              size="sm"
              onClick={() => onAcknowledge(call)}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs h-8 font-semibold shadow-2xs gap-1 cursor-pointer"
              disabled={isActionLoading}
            >
              <Clock className="w-3.5 h-3.5" />
              {call.requestType === 'CANCEL_REQUEST' ? 'Check' : 'Accept'}
            </Button>
          )}

          {call.requestType === 'ORDER_READY' && (
            <Button
              size="sm"
              onClick={() => (call.activeOrder ? onAddRoundToOrder(call) : onCreateOrder(call))}
              className="flex-1 bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] font-bold text-xs h-8 shadow-2xs gap-1 cursor-pointer"
              disabled={isActionLoading}
            >
              {call.activeOrder ? (
                <>
                  <PlusCircle className="w-3.5 h-3.5" />
                  Add Round
                </>
              ) : (
                <>
                  <ShoppingCart className="w-3.5 h-3.5" />
                  Order
                </>
              )}
            </Button>
          )}

          {call.requestType === 'CANCEL_REQUEST' &&
            (() => {
              const liveStatus =
                call.activeOrder?.status || (call.selectedItems as any)?.orderStatus || 'PENDING';
              const canCancelHere =
                liveStatus === 'PENDING' || liveStatus === 'CONFIRMED' || isManagerOrAdmin;
              return canCancelHere ? (
                <Button
                  size="sm"
                  onClick={() => onApproveCancel(call)}
                  className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs h-8 shadow-2xs gap-1 cursor-pointer"
                  disabled={isActionLoading}
                >
                  <Ban className="w-3.5 h-3.5" />
                  Cancel Order
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => onDeclineCancel(call)}
                  variant="outline"
                  className="flex-1 border-amber-300 text-amber-800 hover:bg-amber-50 text-xs h-8 font-semibold cursor-pointer"
                  disabled={isActionLoading}
                >
                  Keep Order
                </Button>
              );
            })()}

          {call.requestType === 'BILL_REQUEST' && (
            <Button
              size="sm"
              onClick={() => onCollectPayment(call)}
              className="flex-1 bg-purple-600 hover:bg-purple-700 text-white text-xs h-8 font-semibold shadow-2xs gap-1 cursor-pointer"
              disabled={isActionLoading}
            >
              <CreditCard className="w-3.5 h-3.5" />
              Pay
            </Button>
          )}

          {!isPending &&
            call.requestType !== 'ORDER_READY' &&
            call.requestType !== 'BILL_REQUEST' &&
            call.requestType !== 'CANCEL_REQUEST' && (
              <Button
                size="sm"
                onClick={() => onComplete(call)}
                className="flex-1 bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] font-bold text-xs h-8 shadow-2xs gap-1 cursor-pointer"
                disabled={isActionLoading}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Complete
              </Button>
            )}

          <Button
            size="sm"
            variant="outline"
            onClick={() => onViewDetails(call)}
            className="px-3 text-xs h-8 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1c1812] font-semibold border-gray-200 dark:border-[#332a1b] cursor-pointer"
          >
            Details
          </Button>
          {onMarkFake && call.status === 'PENDING' && (
            <Button
              size="sm"
              variant="ghost"
              title="Mark as fake / prank call"
              onClick={() => onMarkFake(call)}
              disabled={isActionLoading}
              className="px-2 text-xs h-8 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
