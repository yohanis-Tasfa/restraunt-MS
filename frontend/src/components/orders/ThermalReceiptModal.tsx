import { Printer } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import type { Order } from '../../api/orders';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';

interface ThermalReceiptModalProps {
  orderToPrint: { order: Order; type: 'BILL' | 'RECEIPT' } | null;
  restaurantName?: string;
  onClose: () => void;
}

export default function ThermalReceiptModal({
  orderToPrint,
  restaurantName,
  onClose,
}: ThermalReceiptModalProps) {
  return (
    <Dialog open={!!orderToPrint} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md p-6 bg-white dark:bg-[#0d111a] border-gray-200 dark:border-[#283044] rounded-2xl shadow-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
            <Printer className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            {orderToPrint?.type === 'BILL'
              ? 'Print Official Customer Bill'
              : 'Print Settled Payment Receipt'}
          </DialogTitle>
          <DialogDescription className="text-xs text-gray-500 dark:text-gray-400">
            Thermal receipt slip preview for Table {orderToPrint?.order.table?.number || 'Takeaway'}
          </DialogDescription>
        </DialogHeader>

        {orderToPrint && (
          <div className="print-slip bg-gray-50 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] rounded-xl p-4 font-mono text-xs space-y-2.5">
            <div className="text-center pb-2 border-b border-gray-300 dark:border-[#283044]">
              <h4 className="font-extrabold text-sm uppercase text-gray-900 dark:text-white">
                {restaurantName || 'Yoni Restaurant'}
              </h4>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">Bole, Addis Ababa, Ethiopia</p>
              <p className="text-[11px] font-bold text-gray-800 dark:text-gray-200 mt-1">
                {orderToPrint.type === 'BILL'
                  ? '*** CUSTOMER BILL ***'
                  : '*** OFFICIAL PAYMENT RECEIPT ***'}
              </p>
            </div>

            <div className="text-[11px] space-y-0.5 text-gray-600 dark:text-gray-400">
              <div className="flex justify-between">
                <span>Order: #{orderToPrint.order.orderNumber}</span>
                <span className="font-bold text-gray-900 dark:text-white">
                  {orderToPrint.order.table
                    ? `Table ${orderToPrint.order.table.number}`
                    : orderToPrint.order.type.replace('_', ' ')}
                </span>
              </div>
              <div className="flex justify-between">
                <span>
                  {orderToPrint.order.createdBy
                    ? `Waiter: ${orderToPrint.order.createdBy.firstName}`
                    : `Guest: ${orderToPrint.order.customerName || 'Online'}`}
                </span>
                <span>{format(new Date(orderToPrint.order.createdAt), 'MMM dd, HH:mm')}</span>
              </div>
              {orderToPrint.order.customerPhone && (
                <div>Phone: {orderToPrint.order.customerPhone}</div>
              )}
              {orderToPrint.order.deliveryAddress && (
                <div>Deliver To: {orderToPrint.order.deliveryAddress}</div>
              )}
              {orderToPrint.order.deliveryLatitude != null &&
                orderToPrint.order.deliveryLongitude != null && (
                  <div>
                    Map GPS: {orderToPrint.order.deliveryLatitude.toFixed(6)},{' '}
                    {orderToPrint.order.deliveryLongitude.toFixed(6)}
                  </div>
                )}
              {orderToPrint.type === 'RECEIPT' && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-semibold">
                  <span>Payment: {orderToPrint.order.paymentMethod || 'SETTLED'}</span>
                  <span>Status: PAID</span>
                </div>
              )}
            </div>

            <div className="border-t border-b border-dashed border-gray-300 dark:border-[#283044] py-2 space-y-1.5">
              {(orderToPrint.order.items || []).map((item: any, idx: number) => (
                <div key={idx} className="flex justify-between text-gray-900 dark:text-gray-200">
                  <span className="truncate pr-2">
                    {item.quantity}x {item.menuItem?.name || 'Item'}
                  </span>
                  <span className="font-semibold shrink-0">
                    Br {(item.subtotal || item.price * item.quantity || 0).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-[11px] text-gray-600 dark:text-gray-400">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>
                  Br {orderToPrint.order.subtotal?.toFixed(2) || orderToPrint.order.total.toFixed(2)}
                </span>
              </div>
              {orderToPrint.order.tax > 0 && (
                <div className="flex justify-between">
                  <span>Tax:</span>
                  <span>Br {orderToPrint.order.tax.toFixed(2)}</span>
                </div>
              )}
              {orderToPrint.order.vat > 0 && (
                <div className="flex justify-between">
                  <span>VAT (15%):</span>
                  <span>Br {orderToPrint.order.vat.toFixed(2)}</span>
                </div>
              )}
              {orderToPrint.order.serviceCharge > 0 && (
                <div className="flex justify-between">
                  <span>Service Charge:</span>
                  <span>Br {orderToPrint.order.serviceCharge.toFixed(2)}</span>
                </div>
              )}
              {(orderToPrint.order.deliveryFee ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span>Delivery Fee:</span>
                  <span>Br {Number(orderToPrint.order.deliveryFee).toFixed(2)}</span>
                </div>
              )}
              {orderToPrint.order.discount > 0 && (
                <div className="flex justify-between text-rose-600 dark:text-rose-400">
                  <span>Discount:</span>
                  <span>-Br {orderToPrint.order.discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-extrabold text-gray-900 dark:text-white pt-1 border-t border-gray-300 dark:border-[#283044]">
                <span>TOTAL DUE:</span>
                <span className="text-amber-700 dark:text-[#eab308]">
                  Br {orderToPrint.order.total.toFixed(2)}
                </span>
              </div>
            </div>

            <div className="text-center pt-2 text-[10px] text-gray-400">
              <p>Thank you for dining with us!</p>
              <p>Ameseginalehu</p>
            </div>
          </div>
        )}

        <DialogFooter className="no-print flex flex-col sm:flex-row gap-2 mt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="flex-1 text-xs dark:border-[#283044] dark:text-gray-300 dark:hover:bg-[#141b2b]"
          >
            Close
          </Button>
          <Button
            size="sm"
            onClick={() => {
              window.print();
              toast.success(
                orderToPrint?.type === 'BILL' ? 'Bill sent to printer!' : 'Receipt sent to printer!'
              );
            }}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5 font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Thermal Slip
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
