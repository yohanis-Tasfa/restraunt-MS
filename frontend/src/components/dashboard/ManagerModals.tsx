import { CheckCircle2, FileText, Package, Printer, X } from 'lucide-react';
import type { RecentOrder } from '../../data/demo/managerDemoData';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

interface LowStockSummaryItem {
  name: string;
  current: number;
  threshold: number;
  unit: string;
}

interface OrderReceiptQuickModalProps {
  order: RecentOrder | null;
  onClose: () => void;
}

export function OrderReceiptQuickModal({ order, onClose }: OrderReceiptQuickModalProps) {
  if (!order) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="print-slip bg-white dark:bg-[#060504] rounded-2xl max-w-md w-full shadow-2xl border border-gray-200 dark:border-[#332a1b] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="p-4 bg-gray-900 dark:bg-[#060504] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#eab308]" />
            <div>
              <h3 className="font-mono font-bold text-sm">Receipt #{order.orderNumber}</h3>
              <p className="text-[11px] text-gray-400">
                {order.customer} • {order.time}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 dark:hover:bg-[#262016] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex justify-between items-center text-xs pb-3 border-b border-gray-100 dark:border-[#332a1b]">
            <div>
              <span className="text-gray-400">Channel:</span>{' '}
              <strong className="text-gray-800 dark:text-gray-200 font-bold">{order.type}</strong>
            </div>
            <div>
              <span className="text-gray-400">Server:</span>{' '}
              <strong className="text-gray-800 dark:text-gray-200 font-bold">{order.waiter}</strong>
            </div>
            <div>
              <span className="text-gray-400">Table:</span>{' '}
              <strong className="text-gray-800 dark:text-gray-200 font-bold">
                {order.table || 'Counter'}
              </strong>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Items Ordered</p>
            {order.items.map((item, idx) => (
              <div key={idx} className="flex justify-between text-xs py-1">
                <span className="text-gray-800 dark:text-gray-200 font-medium">
                  {item.quantity}x {item.name}
                </span>
                <span className="font-mono text-gray-900 dark:text-white font-semibold">
                  Br {(item.quantity * item.price).toFixed(2)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-gray-200 dark:border-[#332a1b] space-y-1.5 text-xs">
            <div className="flex justify-between text-gray-600 dark:text-gray-400">
              <span>Subtotal:</span>
              <span className="font-mono text-gray-800 dark:text-gray-200 font-medium">
                Br {order.subtotal.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-gray-600 dark:text-gray-400">
              <span>VAT (15%):</span>
              <span className="font-mono text-gray-800 dark:text-gray-200 font-medium">
                Br {order.vat.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-gray-600 dark:text-gray-400">
              <span>Service Charge:</span>
              <span className="font-mono text-gray-800 dark:text-gray-200 font-medium">
                Br {order.serviceCharge.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-sm font-black text-gray-900 dark:text-white pt-2 border-t border-gray-100 dark:border-[#332a1b]">
              <span>Total Amount:</span>
              <span className="font-mono text-amber-700 dark:text-[#eab308]">
                Br {order.total.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 pt-1">
              <span>Payment Method:</span>
              <Badge
                variant="outline"
                className="font-bold text-gray-700 dark:text-gray-300 dark:border-[#332a1b]"
              >
                {order.paymentMethod}
              </Badge>
            </div>
          </div>
        </div>

        <div className="no-print p-4 bg-gray-50 dark:bg-[#100d09] border-t border-gray-200 dark:border-[#332a1b] flex items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs font-semibold dark:border-[#332a1b] dark:text-gray-200 dark:hover:bg-[#262016] cursor-pointer"
          >
            Close
          </Button>
          <Button
            size="sm"
            onClick={() => {
              window.print();
              onClose();
            }}
            className="text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white gap-1.5 cursor-pointer shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Receipt</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

interface QuickPurchaseRequisitionModalProps {
  open: boolean;
  poSubmitted: boolean;
  lowStockItems: LowStockSummaryItem[];
  onClose: () => void;
  onConfirm: () => void;
}

export function QuickPurchaseRequisitionModal({
  open,
  poSubmitted,
  lowStockItems,
  onClose,
  onConfirm,
}: QuickPurchaseRequisitionModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#060504] rounded-2xl max-w-md w-full shadow-2xl border border-gray-200 dark:border-[#332a1b] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="p-4 bg-amber-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-amber-200" />
            <h3 className="font-bold text-sm">Quick Purchase Requisition</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-amber-200 hover:text-white hover:bg-amber-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {poSubmitted ? (
            <div className="py-6 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-gray-900 dark:text-white">Purchase Order Sent!</h4>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                A stock requisition for 5 critical items has been dispatched to suppliers.
              </p>
            </div>
          ) : (
            <>
              <p className="text-xs text-gray-600 dark:text-gray-300">
                Generate an emergency restocking purchase order for all items currently below
                threshold:
              </p>

              <div className="space-y-1.5 bg-gray-50 dark:bg-[#100d09] p-3 rounded-lg border border-gray-200 dark:border-[#332a1b] text-xs">
                {lowStockItems.map((item, idx) => (
                  <div key={idx} className="flex justify-between py-0.5">
                    <span className="font-medium text-gray-800 dark:text-gray-200">{item.name}</span>
                    <span className="font-mono text-gray-600 dark:text-gray-400 font-bold">
                      +{(item.threshold * 2 - item.current).toFixed(1)} {item.unit}
                    </span>
                  </div>
                ))}
              </div>

              <div className="text-xs text-gray-500 dark:text-gray-400">
                Target Supplier:{' '}
                <strong className="text-gray-800 dark:text-gray-200">
                  Addis Agri-Wholesale Co.
                </strong>
              </div>
            </>
          )}
        </div>

        <div className="p-4 bg-gray-50 dark:bg-[#100d09] border-t border-gray-200 dark:border-[#332a1b] flex items-center justify-end gap-2">
          {poSubmitted ? (
            <Button
              size="sm"
              onClick={onClose}
              className="text-xs font-bold bg-gray-900 dark:bg-[#eab308] text-white dark:text-[#1a1203] cursor-pointer"
            >
              Done
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={onClose}
                className="text-xs font-semibold dark:border-[#332a1b] dark:text-gray-200 dark:hover:bg-[#262016] cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={onConfirm}
                className="text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white gap-1 cursor-pointer"
              >
                Confirm &amp; Send Order
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
