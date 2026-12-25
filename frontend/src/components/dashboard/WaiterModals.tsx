import { format } from 'date-fns';
import { Banknote, FileCheck, Printer, Receipt, Smartphone } from 'lucide-react';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';

interface WaiterShiftHandoverModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  periodLabel: string;
  waiterName: string;
  branchName: string;
  totalCashAmount: number;
  cashOrdersCount: number;
  totalTransferAmount: number;
  transferOrdersCount: number;
  totalTelebirrAmount: number;
  telebirrOrdersCount: number;
  totalCbeAmount: number;
  cbeOrdersCount: number;
}

export function WaiterShiftHandoverModal({
  open,
  onOpenChange,
  periodLabel,
  waiterName,
  branchName,
  totalCashAmount,
  cashOrdersCount,
  totalTransferAmount,
  transferOrdersCount,
  totalTelebirrAmount,
  telebirrOrdersCount,
  totalCbeAmount,
  cbeOrdersCount,
}: WaiterShiftHandoverModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-lg p-6 bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] text-gray-900 dark:text-white"
        hideCloseButton
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-bold flex items-center justify-between text-gray-900 dark:text-white">
            <span className="flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-emerald-600 dark:text-[#00e676]" />
              Cashier Shift Handover Slip
            </span>
            <Badge className="bg-emerald-100 dark:bg-[#123627] text-emerald-800 dark:text-[#00e676] border-none font-semibold text-xs">
              {periodLabel}
            </Badge>
          </DialogTitle>
          <DialogDescription className="text-xs text-gray-500 dark:text-gray-400">
            Official shift reconciliation slip showing physical cash in hand to surrender to
            cashier vs. customer transfer confirmations.
          </DialogDescription>
        </DialogHeader>

        <div className="print-slip print-slip-wide space-y-4 pt-2">
          <div className="bg-gray-50 dark:bg-[#071a12] p-3.5 rounded-xl border border-gray-200 dark:border-[#143225] text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400 font-medium">
                Waiter / Server:
              </span>
              <span className="font-bold text-gray-900 dark:text-white">{waiterName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400 font-medium">
                Branch Location:
              </span>
              <span className="font-semibold text-gray-900 dark:text-white">{branchName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400 font-medium">
                Settlement Time:
              </span>
              <span className="font-medium text-gray-800 dark:text-gray-200">
                {format(new Date(), 'EEEE, MMM d, yyyy • h:mm a')}
              </span>
            </div>
          </div>

          <div className="border border-gray-200 dark:border-[#143225] rounded-xl overflow-hidden divide-y divide-gray-100 dark:divide-[#143225] text-xs">
            <div className="p-3.5 bg-emerald-50/70 dark:bg-[#0c2219] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-200/80 dark:bg-[#143d2c] flex items-center justify-center text-emerald-800 dark:text-[#00e676]">
                  <Banknote className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-emerald-950 dark:text-[#00e676] text-xs">
                    1. Physical Cash in Hand
                  </span>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    Must physically surrender to cashier
                  </p>
                </div>
              </div>
              <div className="text-right">
                <div className="font-extrabold text-base text-emerald-700 dark:text-[#00e676]">
                  Br{' '}
                  {totalCashAmount.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </div>
                <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">
                  {cashOrdersCount} cash orders
                </span>
              </div>
            </div>

            <div className="p-3.5 bg-blue-50/70 dark:bg-[#081a2e] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-200/80 dark:bg-[#0f2d4f] flex items-center justify-center text-blue-800 dark:text-blue-300">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-blue-950 dark:text-blue-200 text-xs">
                    2. Customer Digital Transfers
                  </span>
                  <p className="text-[11px] text-blue-700 dark:text-blue-400">
                    Telebirr, CBE Birr customer screenshots
                  </p>
                </div>
              </div>
              <div className="text-right">
                <div className="font-extrabold text-base text-blue-700 dark:text-blue-400">
                  Br{' '}
                  {totalTransferAmount.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </div>
                <span className="text-[10px] text-blue-700 dark:text-blue-400 font-medium">
                  {transferOrdersCount} transfers verified
                </span>
              </div>
            </div>

            <div className="p-3 bg-gray-50/90 dark:bg-[#071a12] pl-6 space-y-1.5 text-[11px] text-gray-600 dark:text-gray-400">
              <div className="flex justify-between items-center">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#00A3E0]" />
                  Telebirr Direct Payments:
                </span>
                <span className="font-bold text-gray-900 dark:text-white">
                  Br {totalTelebirrAmount.toFixed(2)} ({telebirrOrdersCount} orders)
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-purple-700" />
                  CBE Birr Direct Payments:
                </span>
                <span className="font-bold text-gray-900 dark:text-white">
                  Br {totalCbeAmount.toFixed(2)} ({cbeOrdersCount} orders)
                </span>
              </div>
            </div>

            <div className="p-3.5 bg-gray-100 dark:bg-[#0c2219] flex items-center justify-between font-bold text-sm text-gray-900 dark:text-white">
              <span>Total Shift Revenue Reconciled</span>
              <span className="text-base text-emerald-700 dark:text-[#00e676]">
                Br{' '}
                {(totalCashAmount + totalTransferAmount).toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
            <div className="border border-dashed border-gray-300 dark:border-[#143225] rounded-xl p-3 text-center bg-gray-50/50 dark:bg-[#071a12]">
              <div className="h-10 border-b border-gray-300 dark:border-[#143225] mb-1.5" />
              <span className="text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wider font-semibold">
                Waiter Signature
              </span>
            </div>
            <div className="border border-dashed border-gray-300 dark:border-[#143225] rounded-xl p-3 text-center bg-gray-50/50 dark:bg-[#071a12]">
              <div className="h-10 border-b border-gray-300 dark:border-[#143225] mb-1.5" />
              <span className="text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wider font-semibold">
                Cashier Received By
              </span>
            </div>
          </div>

          <div className="no-print flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-[#143225]">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs dark:border-[#143225] dark:text-gray-300 dark:hover:bg-[#0c2219] cursor-pointer"
            >
              Close
            </Button>
            <Button
              size="sm"
              onClick={() => window.print()}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5 shadow-xs cursor-pointer font-bold"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Handover Slip
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface WaiterOrderDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: any | null;
  getPaymentMethodBadge: (method: string) => React.ReactNode;
  onViewAllOrders: () => void;
}

export function WaiterOrderDetailsModal({
  open,
  onOpenChange,
  order,
  getPaymentMethodBadge,
  onViewAllOrders,
}: WaiterOrderDetailsModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-md p-6 bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] text-gray-900 dark:text-white"
        hideCloseButton
      >
        <DialogHeader>
          <DialogTitle className="text-base font-bold flex items-center justify-between text-gray-900 dark:text-white">
            <span className="flex items-center gap-2">
              <Receipt className="w-4.5 h-4.5 text-emerald-600 dark:text-[#00e676]" />
              Table {order?.table?.number || 'Walk-in'} Receipt
            </span>
            {order && getPaymentMethodBadge(order.paymentMethod)}
          </DialogTitle>
          <DialogDescription className="text-xs text-gray-500 dark:text-gray-400">
            Paid ticket •{' '}
            {order?.createdAt
              ? format(new Date(order.createdAt), 'MMM d, yyyy • h:mm a')
              : 'Recent'}
          </DialogDescription>
        </DialogHeader>

        {order && (
          <div className="space-y-4 pt-2">
            <div className="border border-gray-200 dark:border-[#143225] rounded-xl divide-y divide-gray-100 dark:divide-[#143225] overflow-hidden text-xs">
              {(order.items || []).map((item: any, idx: number) => (
                <div
                  key={idx}
                  className="p-3 flex items-center justify-between bg-white dark:bg-[#071a12]"
                >
                  <div>
                    <span className="font-semibold text-gray-900 dark:text-white">
                      {item.quantity}x {item.menuItem?.name || item.name || 'Dish'}
                    </span>
                    {item.price && (
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">
                        Br {Number(item.price).toFixed(2)} each
                      </p>
                    )}
                  </div>
                  <span className="font-bold text-gray-900 dark:text-[#00e676]">
                    Br{' '}
                    {(
                      Number(item.quantity || 1) *
                      Number(item.price || order.total / (order.items?.length || 1))
                    ).toFixed(2)}
                  </span>
                </div>
              ))}
              <div className="p-3 bg-gray-50 dark:bg-[#0c2219] flex items-center justify-between font-bold text-sm text-gray-900 dark:text-white">
                <span>Total Settled</span>
                <span className="text-base text-emerald-700 dark:text-[#00e676]">
                  Br {Number(order.total).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                className="text-xs dark:border-[#143225] dark:text-gray-300 dark:hover:bg-[#0c2219] cursor-pointer"
              >
                Close
              </Button>
              <Button
                size="sm"
                onClick={onViewAllOrders}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5 shadow-xs cursor-pointer font-semibold"
              >
                All Orders Page &rarr;
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
