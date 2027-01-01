import { useState } from 'react';
import { CheckCircle, Printer, Receipt } from 'lucide-react';
import { OrderType } from '../../../api/orders';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Dialog, DialogContent } from '../../ui/dialog';
import { KitchenPrintModal } from '../../kitchen/KitchenModals';
import ThermalReceiptModal from '../../orders/ThermalReceiptModal';

interface CheckoutSuccessViewProps {
  open: boolean;
  orderNumber: string;
  createdOrderType: OrderType;
  createdOrder: any;
  createdTotal: number;
  createdPaidStatus: 'UNPAID' | 'PAID';
  paymentMethod: string;
  settledCashSummary: { received: number; change: number } | null;
  transactionRef: string;
  restaurantName: string;
  onClose: () => void;
}

export function CheckoutSuccessView({
  open,
  orderNumber,
  createdOrderType,
  createdOrder,
  createdTotal,
  createdPaidStatus,
  paymentMethod,
  settledCashSummary,
  transactionRef,
  restaurantName,
  onClose,
}: CheckoutSuccessViewProps) {
  const [showKotPrintModal, setShowKotPrintModal] = useState(false);
  const [showReceiptPrintModal, setShowReceiptPrintModal] = useState(false);

  const isDineIn = createdOrderType === OrderType.DINE_IN;
  const isPrePaidOrSettled = createdPaidStatus === 'PAID';
  const displayOrderTotal = Number(createdOrder?.total ?? createdTotal ?? 0);

  return (
    <>
      <Dialog
        open={open && !showKotPrintModal && !showReceiptPrintModal}
        onOpenChange={onClose}
      >
        <DialogContent className="sm:max-w-md bg-white dark:bg-[#0d111a] border-gray-200 dark:border-[#283044]">
          <div className="text-center py-6">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-[#141b2b] flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-10 h-10 text-emerald-600 dark:text-emerald-400" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              {isDineIn ? 'Order Sent to Kitchen!' : 'Order Placed!'}
            </h2>
            <p className="text-gray-600 dark:text-gray-400 mb-4">Order #{orderNumber}</p>

            {isPrePaidOrSettled ? (
              <div className="bg-gray-50 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] rounded-xl p-4 mb-6 space-y-2">
                <p className="text-sm text-gray-600 dark:text-gray-400">Total Amount</p>
                <p className="text-3xl font-extrabold text-amber-600 dark:text-[#eab308]">
                  {displayOrderTotal.toFixed(2)} ብር
                </p>
                <div>
                  <Badge className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800/60">
                    {isDineIn ? `PRE-PAID DINE-IN - ${paymentMethod}` : `PAID - ${paymentMethod}`}
                  </Badge>
                </div>
                {paymentMethod === 'CASH' && settledCashSummary && (
                  <div className="pt-2 border-t border-gray-200 dark:border-[#283044] flex justify-center gap-4 text-xs text-gray-600 dark:text-gray-300">
                    <span>
                      Cash: <strong>{settledCashSummary.received.toFixed(2)} ብር</strong>
                    </span>
                    <span>
                      Change:{' '}
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        {settledCashSummary.change.toFixed(2)} ብር
                      </strong>
                    </span>
                  </div>
                )}
                {paymentMethod !== 'CASH' && transactionRef.trim() && (
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    Ref:{' '}
                    <span className="font-mono font-semibold text-gray-800 dark:text-gray-200">
                      {transactionRef.trim()}
                    </span>
                  </p>
                )}
              </div>
            ) : (
              <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded-xl p-4 mb-6">
                <p className="text-sm text-blue-800 dark:text-blue-300 font-medium mb-2">
                  Payment Status
                </p>
                <Badge className="bg-orange-100 dark:bg-amber-950/60 text-orange-700 dark:text-amber-300 border-orange-300 dark:border-amber-800">
                  UNPAID - Collect After Service
                </Badge>
                <p className="text-sm text-blue-700 dark:text-blue-300 mt-3">
                  Order Total:{' '}
                  <strong className="text-gray-900 dark:text-white">
                    {displayOrderTotal.toFixed(2)} ብር
                  </strong>
                </p>
                <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                  Payment will be collected when customer requests bill
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="flex-1 min-w-[130px] dark:border-[#283044] dark:text-gray-300 dark:hover:bg-[#141b2b] cursor-pointer"
                onClick={() => setShowKotPrintModal(true)}
              >
                <Printer className="w-4 h-4 mr-1.5" />
                Print KOT
              </Button>
              {isPrePaidOrSettled && (
                <Button
                  variant="outline"
                  className="flex-1 min-w-[130px] dark:border-[#283044] dark:text-gray-300 dark:hover:bg-[#141b2b] cursor-pointer"
                  onClick={() => setShowReceiptPrintModal(true)}
                >
                  <Receipt className="w-4 h-4 mr-1.5" />
                  Print Receipt
                </Button>
              )}
              <Button
                className="flex-1 min-w-[130px] bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                onClick={onClose}
              >
                New Order
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <KitchenPrintModal
        order={showKotPrintModal ? createdOrder : null}
        restaurantName={restaurantName}
        onClose={() => setShowKotPrintModal(false)}
      />

      <ThermalReceiptModal
        orderToPrint={
          showReceiptPrintModal && createdOrder
            ? { order: createdOrder, type: 'RECEIPT' }
            : null
        }
        restaurantName={restaurantName}
        onClose={() => setShowReceiptPrintModal(false)}
      />
    </>
  );
}
