import {
  AlertTriangle,
  Bell,
  CheckCircle,
  CheckCircle2,
  ChefHat,
  Clock,
  Printer,
  RotateCcw,
  User,
} from 'lucide-react';
import { OrderStatus, type Order } from '../../api/orders';
import { Button } from '../ui/button';
import { Card } from '../ui/card';

interface KitchenTicketCardProps {
  order: Order;
  status: OrderStatus;
  currentTime: Date;
  checkedItems: Record<string, boolean>;
  isUpdating: boolean;
  isNotifying: boolean;
  onToggleItemCheck: (itemKey: string) => void;
  onUpdateStatus: (orderId: string, nextStatus: OrderStatus) => void;
  onPrintOrder: (order: Order) => void;
  onOpenDeliveryHandover: (order: Order) => void;
  onNotifyWaiter: (orderId: string) => void;
}

function getTimeElapsed(createdAt: string, currentTime: Date) {
  const orderTime = new Date(createdAt);
  const diffMs = currentTime.getTime() - orderTime.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return '< 1m';
  if (diffMins < 60) return `${diffMins}m`;
  const hours = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  return `${hours}h ${mins}m`;
}

function getUrgencyConfig(createdAt: string, currentTime: Date) {
  const diffMins = Math.floor((currentTime.getTime() - new Date(createdAt).getTime()) / 60000);
  if (diffMins >= 25) {
    return {
      badgeClass: 'bg-red-600 text-white animate-pulse font-extrabold',
      borderClass: 'border-red-500 ring-2 ring-red-400/40',
      label: 'URGENT (25m+)',
    };
  }
  if (diffMins >= 15) {
    return {
      badgeClass: 'bg-amber-500 text-white font-bold',
      borderClass: 'border-amber-400',
      label: 'Delayed (15m+)',
    };
  }
  return {
    badgeClass: 'bg-emerald-100 text-emerald-800 font-semibold',
    borderClass: 'border-emerald-300',
    label: 'Normal',
  };
}

export function KitchenTicketCard({
  order,
  status,
  currentTime,
  checkedItems,
  isUpdating,
  isNotifying,
  onToggleItemCheck,
  onUpdateStatus,
  onPrintOrder,
  onOpenDeliveryHandover,
  onNotifyWaiter,
}: KitchenTicketCardProps) {
  const urgency = getUrgencyConfig(order.createdAt, currentTime);
  const tableText = order.table?.number
    ? `Table ${order.table.number}`
    : order.type === 'DELIVERY'
    ? 'Delivery'
    : order.type === 'DINE_IN'
    ? 'Dine-In'
    : 'Takeaway';
  const serverName = order.createdBy
    ? `${order.createdBy.firstName || ''} ${order.createdBy.lastName || ''}`.trim() || 'Floor Staff'
    : order.customerName
    ? `Online (${order.customerName})`
    : 'Online Pre-Paid';
  const items = order.items || [];

  return (
    <Card
      className={`bg-white dark:bg-[#0d111a] border-2 rounded-xl p-3.5 shadow-sm transition-all hover:shadow-md ${urgency.borderClass}`}
    >
      {/* Ticket Header */}
      <div className="flex items-start justify-between pb-2.5 mb-2.5 border-b border-gray-100 dark:border-[#283044]">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-sm font-extrabold bg-amber-500 text-white shadow-2xs">
              {tableText}
            </span>
            <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
              #{order.orderNumber ? order.orderNumber.slice(-8) : order.id.slice(0, 8)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 font-medium mt-1">
            <User className="w-3.5 h-3.5 text-gray-400 dark:text-gray-500" />
            <span>
              Server: <strong className="text-gray-900 dark:text-white">{serverName}</strong>
            </span>
          </div>
        </div>

        {/* Elapsed Timer */}
        <div className="text-right">
          <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${urgency.badgeClass}`}>
            <Clock className="w-3.5 h-3.5" />
            <span>{getTimeElapsed(order.createdAt, currentTime)}</span>
          </div>
          <p className="text-[10px] text-gray-400 dark:text-gray-500 font-medium mt-0.5">
            {items.length} {items.length === 1 ? 'dish' : 'dishes'}
          </p>
        </div>
      </div>

      {/* Special Instructions Warning Banner */}
      {(order.specialInstructions || order.notes) && (
        <div className="mb-3 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-700/50 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs font-bold text-amber-900 dark:text-amber-200 leading-snug">
            {order.specialInstructions || order.notes}
          </div>
        </div>
      )}

      {/* Order Items (Click to Check Off) */}
      <div className="space-y-1.5 mb-3.5">
        {items.map((item: any, idx: number) => {
          const itemKey = `${order.id}-${item.id || idx}`;
          const isChecked = !!checkedItems[itemKey];
          return (
            <div
              key={item.id || idx}
              onClick={() => onToggleItemCheck(itemKey)}
              className={`p-2 rounded-lg border text-xs cursor-pointer transition-all flex items-start justify-between ${
                isChecked
                  ? 'bg-emerald-50/80 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40 text-gray-400 dark:text-gray-500 line-through'
                  : 'bg-gray-50/80 dark:bg-[#141b2b] border-gray-200/80 dark:border-[#283044] text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-[#141b2b]'
              }`}
              title="Click to check off item"
            >
              <div className="flex items-start gap-2 flex-1">
                <span
                  className={`inline-block w-5 h-5 rounded-md text-center text-xs font-black leading-5 shrink-0 ${
                    isChecked ? 'bg-emerald-600 text-white' : 'bg-gray-900 dark:bg-[#283044] text-white'
                  }`}
                >
                  {item.quantity}
                </span>
                <div>
                  <div className="font-bold flex items-center gap-1.5 flex-wrap">
                    <span className="text-gray-900 dark:text-white">
                      {item.menuItem?.name || item.name || 'Dish'}
                      {item.variantName ? ` (${item.variantName})` : ''}
                    </span>
                    {item.menuItem?.isSpicy && (
                      <span className="text-[10px] px-1 bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-400 font-bold rounded">
                        Spicy
                      </span>
                    )}
                    {item.menuItem?.preparationTime && (
                      <span className="text-[10px] text-gray-400 dark:text-gray-500 font-normal">
                        ~{item.menuItem.preparationTime}m
                      </span>
                    )}
                  </div>
                  {Array.isArray(item.addons) && item.addons.length > 0 && (
                    <p className="text-[11px] text-amber-700 dark:text-[#eab308] font-medium mt-0.5">
                      +{' '}
                      {item.addons
                        .map((a: any) => (typeof a === 'string' ? a : a.name))
                        .join(', ')}
                    </p>
                  )}
                  {item.notes && (
                    <p className="text-[11px] text-amber-800 dark:text-amber-300 italic mt-0.5 font-medium">
                      Note: {item.notes}
                    </p>
                  )}
                </div>
              </div>
              <div className="shrink-0 ml-2">
                {isChecked ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <div className="w-4 h-4 rounded border border-gray-300 dark:border-[#283044]" />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Ticket Action Buttons Based on Status */}
      <div className="pt-2 border-t border-gray-100 dark:border-[#283044] flex items-center gap-2">
        {status === OrderStatus.PENDING && (
          <Button
            className="w-full h-9 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-2xs gap-1.5 cursor-pointer"
            onClick={() => onUpdateStatus(order.id, OrderStatus.PREPARING)}
            disabled={isUpdating}
          >
            <ChefHat className="w-4 h-4" />
            <span>Start Cooking</span>
          </Button>
        )}

        {status === OrderStatus.PREPARING && (
          <>
            <Button
              className="flex-1 h-9 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs gap-1.5 cursor-pointer"
              onClick={() => onUpdateStatus(order.id, OrderStatus.READY)}
              disabled={isUpdating}
            >
              <CheckCircle className="w-4 h-4" />
              <span>Food Ready! (Notify Server)</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPrintOrder(order)}
              className="h-9 px-2.5 text-xs text-gray-700 border-gray-300 hover:bg-gray-100 cursor-pointer"
              title="Print Kitchen Ticket Chit"
            >
              <Printer className="w-3.5 h-3.5" />
            </Button>
          </>
        )}

        {status === OrderStatus.READY && (
          <>
            <Button
              className="flex-1 h-9 text-xs font-extrabold bg-green-700 hover:bg-green-800 text-white shadow-2xs gap-1.5 cursor-pointer"
              onClick={() => {
                if (order.type === 'DELIVERY') {
                  onOpenDeliveryHandover(order);
                } else {
                  onUpdateStatus(order.id, OrderStatus.HANDED_OVER);
                }
              }}
              disabled={isUpdating}
              title={
                order.type === 'DELIVERY'
                  ? 'Hand packed bag to delivery rider (clears from KDS pass)'
                  : order.type === 'TAKEAWAY' || order.type === 'ONLINE'
                  ? 'Hand packed order to front counter'
                  : 'Hand plated food to waiter (waiter confirms delivered to table)'
              }
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {order.type === 'DELIVERY'
                  ? 'Hand to Delivery'
                  : order.type === 'TAKEAWAY' || order.type === 'ONLINE'
                  ? 'Hand to Counter'
                  : 'Hand to Waiter'}
              </span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => onNotifyWaiter(order.id)}
              disabled={isNotifying}
              className="h-9 px-2.5 text-xs font-bold text-amber-700 border-amber-300 hover:bg-amber-50 gap-1 cursor-pointer"
              title="Re-ring Server buzzer"
            >
              <Bell className="w-3.5 h-3.5 text-amber-600" />
              <span>Ring</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => onUpdateStatus(order.id, OrderStatus.PREPARING)}
              className="h-9 px-2 text-xs text-gray-500 hover:text-gray-900 hover:bg-gray-100 cursor-pointer"
              title="Recall back to Cooking"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
