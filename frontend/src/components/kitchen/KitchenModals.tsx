import { useRef } from 'react';
import { History, Printer, RotateCcw } from 'lucide-react';
import { OrderStatus, type Order } from '../../api/orders';
import KitchenTicketSlip from './KitchenTicketSlip';
import { printThermalSlip } from '../../utils/printSlip';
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
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto bg-white dark:bg-[#0d111a] border-gray-200 dark:border-[#283044]">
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
                className="p-3 rounded-lg border border-gray-200 dark:border-[#283044] bg-gray-50 dark:bg-[#141b2b] flex items-center justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs bg-gray-200 dark:bg-[#283044] text-gray-800 dark:text-gray-200 px-2 py-0.5 rounded">
                      {histOrder.table?.number ? `Table ${histOrder.table.number}` : histOrder.type}
                    </span>
                    <span className="text-xs font-semibold text-gray-900 dark:text-white">
                      #
                      {histOrder.orderNumber
                        ? histOrder.orderNumber.slice(-8)
                        : histOrder.id.slice(0, 8)}
                    </span>
                    <Badge className="bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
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
      <DialogContent className="max-w-md bg-white dark:bg-[#0d111a] border-gray-200 dark:border-[#283044]">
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
                className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-[#283044] bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white"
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
              className="bg-white dark:bg-[#141b2b] border-gray-200 dark:border-[#283044] dark:text-white"
            />
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="dark:border-[#283044] dark:text-gray-300"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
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
  restaurantName: string;
  onClose: () => void;
}

export function KitchenPrintModal({ order, restaurantName, onClose }: KitchenPrintModalProps) {
  const slipContainerRef = useRef<HTMLDivElement>(null);

  return (
    <Dialog open={!!order} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md bg-white dark:bg-[#0d111a] border-gray-200 dark:border-[#283044]">
        <DialogHeader className="no-print">
          <DialogTitle className="text-base font-bold text-gray-900 dark:text-white">
            Kitchen Order Ticket (KOT)
          </DialogTitle>
          <DialogDescription className="text-xs text-gray-500 dark:text-gray-400">
            Ready for kitchen rail or 80mm thermal printer
          </DialogDescription>
        </DialogHeader>

        {order && (
          <div ref={slipContainerRef} className="max-h-[62vh] overflow-y-auto">
            <KitchenTicketSlip order={order} restaurantName={restaurantName} />
          </div>
        )}

        <DialogFooter className="no-print gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="cursor-pointer dark:border-[#283044]"
          >
            Close
          </Button>
          <Button
            type="button"
            className="flex-1 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold cursor-pointer"
            onClick={() => {
              const slipEl = slipContainerRef.current?.querySelector('.print-slip') as HTMLElement | null;
              printThermalSlip(slipEl, `KOT #${order?.orderNumber || ''}`);
            }}
          >
            <Printer className="w-4 h-4 mr-1.5" />
            Print Physical Chit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
