import { format } from 'date-fns';
import { History, Printer, RotateCcw } from 'lucide-react';
import { OrderStatus, type Order } from '../../api/orders';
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
import { Input } from '../ui/input';

interface KitchenHistoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  historyOrders: Order[];
  onRecallOrder: (orderId: string) => void;
}

export function KitchenHistoryModal({
  open,
  onOpenChange,
  historyOrders,
  onRecallOrder,
}: KitchenHistoryModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-gray-900 dark:text-white">
            <History className="w-5 h-5 text-gray-700 dark:text-gray-300" />
            <span>Recently Handed Over / Cleared Tickets</span>
          </DialogTitle>
          <DialogDescription className="text-gray-500 dark:text-gray-400">
            Review the last cleared tickets or recall an accidentally dismissed order back to the
            active board.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 mt-3">
          {historyOrders.length === 0 ? (
            <div className="text-center py-8 text-gray-400 dark:text-gray-500 text-sm">
              No recently completed orders found today
            </div>
          ) : (
            historyOrders.map((histOrder: Order) => (
              <div
                key={histOrder.id}
                className="p-3 rounded-lg border border-gray-200 dark:border-[#143225] bg-gray-50 dark:bg-[#071a12] flex items-center justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs bg-gray-200 dark:bg-[#143225] text-gray-800 dark:text-gray-200 px-2 py-0.5 rounded">
                      {histOrder.table?.number ? `Table ${histOrder.table.number}` : histOrder.type}
                    </span>
                    <span className="text-xs font-semibold text-gray-900 dark:text-white">
                      #
                      {histOrder.orderNumber
                        ? histOrder.orderNumber.slice(-8)
                        : histOrder.id.slice(0, 8)}
                    </span>
                    <Badge className="bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-[#00e676] text-[10px] font-bold">
                      {histOrder.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {(histOrder.items || [])
                      .map((it: any) => `${it.quantity}x ${it.menuItem?.name || 'Dish'}`)
                      .join(', ')}
                  </p>
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onRecallOrder(histOrder.id)}
                  className="h-8 text-xs font-semibold text-amber-700 dark:text-amber-400 border-amber-300 dark:border-amber-700/50 hover:bg-amber-50 dark:hover:bg-amber-950/30 gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Recall to Kitchen</span>
                </Button>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface DeliveryHandoverModalProps {
  order: Order | null;
  driverNameInput: string;
  setDriverNameInput: (name: string) => void;
  driverIdInput?: string;
  setDriverIdInput?: (id: string) => void;
  drivers?: Array<{ id: string; firstName: string; lastName: string; phone?: string; role: { name: string } }>;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (orderId: string, driverName?: string, driverId?: string) => void;
}

export function DeliveryHandoverModal({
  order,
  driverNameInput,
  setDriverNameInput,
  driverIdInput = '',
  setDriverIdInput,
  drivers = [],
  isPending,
  onClose,
  onSubmit,
}: DeliveryHandoverModalProps) {
  return (
    <Dialog
      open={!!order}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-md bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225]">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-gray-900 dark:text-white">
            Hand Over Delivery #{order?.orderNumber?.slice(-8)}
          </DialogTitle>
          <DialogDescription className="text-xs text-gray-500 dark:text-gray-400">
            Assign an active driver account or enter an external courier name for live delivery tracking.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!order) return;
            onSubmit(
              order.id,
              driverNameInput.trim() || undefined,
              driverIdInput || undefined
            );
          }}
          className="space-y-4 pt-1"
        >
          {drivers.length > 0 && setDriverIdInput && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                Assign Staff Driver Account
              </label>
              <select
                value={driverIdInput}
                onChange={(e) => {
                  const id = e.target.value;
                  setDriverIdInput(id);
                  const found = drivers.find((d) => d.id === id);
                  if (found) {
                    setDriverNameInput(
                      `${found.firstName} ${found.lastName}${found.phone ? ` (${found.phone})` : ''}`.trim()
                    );
                  }
                }}
                className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-[#143225] bg-white dark:bg-[#071a12] text-gray-900 dark:text-white"
              >
                <option value="">-- Select Rider / Or Enter Custom Below --</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.firstName} {d.lastName} ({d.role?.name}) {d.phone ? `• ${d.phone}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
              Delivery Driver Name / Phone *
            </label>
            <Input
              required
              autoFocus
              placeholder="e.g. Dawit T. (0911-234-567)"
              value={driverNameInput}
              onChange={(e) => setDriverNameInput(e.target.value)}
              className="bg-white dark:bg-[#071a12] border-gray-200 dark:border-[#143225] dark:text-white"
            />
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="dark:border-[#143225] dark:text-gray-300"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
            >
              {isPending ? 'Saving...' : 'Confirm Handover to Rider'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface KitchenPrintModalProps {
  order: Order | null;
  branchName: string;
  onClose: () => void;
}

export function KitchenPrintModal({ order, branchName, onClose }: KitchenPrintModalProps) {
  return (
    <Dialog open={!!order} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225]">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-gray-900 dark:text-white">
            Kitchen Order Ticket (KOT)
          </DialogTitle>
        </DialogHeader>

        {order && (
          <div className="print-slip border border-gray-200 dark:border-[#143225] p-4 rounded-lg bg-white dark:bg-[#071a12] font-mono text-xs space-y-3 text-gray-900 dark:text-gray-100">
            <div className="text-center border-b border-gray-200 dark:border-[#143225] pb-2">
              <h3 className="font-bold text-sm uppercase text-gray-900 dark:text-white">
                KITCHEN ORDER TICKET
              </h3>
              <p className="text-gray-500 dark:text-gray-400">{branchName}</p>
              <p className="text-gray-400 dark:text-gray-500 mt-0.5">
                {format(new Date(order.createdAt), 'MMM dd, yyyy HH:mm:ss')}
              </p>
            </div>

            <div className="flex justify-between border-b border-gray-200 dark:border-[#143225] pb-2 font-bold text-sm text-gray-900 dark:text-white">
              <span>{order.table?.number ? `TABLE: ${order.table.number}` : order.type}</span>
              <span>#{order.orderNumber ? order.orderNumber.slice(-8) : ''}</span>
            </div>

            <div className="space-y-1.5 py-1">
              {(order.items || []).map((it: any, i: number) => (
                <div key={i} className="flex justify-between">
                  <span className="font-bold text-gray-900 dark:text-white">
                    {it.quantity}x {it.menuItem?.name || it.name}
                  </span>
                  {it.notes && (
                    <span className="text-[10px] text-gray-500 dark:text-gray-400 italic block">
                      ({it.notes})
                    </span>
                  )}
                </div>
              ))}
            </div>

            {order.specialInstructions && (
              <div className="border-t border-gray-200 dark:border-[#143225] pt-2 font-bold text-red-600 dark:text-red-400">
                SPECIAL: {order.specialInstructions}
              </div>
            )}

            <div className="no-print pt-3 border-t border-gray-200 dark:border-[#143225] flex gap-2">
              <Button
                className="w-full bg-[#00e676] hover:bg-[#00c853] text-[#032314] font-bold cursor-pointer"
                onClick={() => window.print()}
              >
                <Printer className="w-4 h-4 mr-1.5" />
                Print Physical Chit
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
