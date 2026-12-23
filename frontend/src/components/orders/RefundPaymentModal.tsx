import { useState, useEffect } from 'react';
import { RotateCcw } from 'lucide-react';
import type { Order } from '../../api/orders';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';

interface RefundPaymentModalProps {
  order: Order | null;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: (payload: { paymentId: string; reason: string; amount?: number }) => void;
}

export default function RefundPaymentModal({
  order,
  isSubmitting,
  onClose,
  onConfirm,
}: RefundPaymentModalProps) {
  const [paymentId, setPaymentId] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (order) {
      const activePayment =
        order.payments?.find((p: any) => p.status !== 'refunded') || order.payments?.[0];
      setPaymentId(activePayment?.id || '');
      setAmount(activePayment ? String(activePayment.amount) : String(order.total));
      setReason('');
    }
  }, [order]);

  return (
    <Dialog open={!!order} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-gray-900 dark:text-white">
            <RotateCcw className="w-5 h-5 text-rose-600 dark:text-rose-400" />
            Refund Order #{order?.orderNumber}
          </DialogTitle>
          <DialogDescription className="text-xs text-gray-500 dark:text-gray-400">
            Refund recorded payment and mark order as REFUNDED.
          </DialogDescription>
        </DialogHeader>

        {order && (
          <div className="space-y-4 py-2">
            {!order.payments || order.payments.length === 0 ? (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-800 dark:text-amber-300">
                No payment transaction record is attached to this order. Only orders settled with a
                recorded payment entry can be refunded through this form.
              </div>
            ) : (
              <>
                {order.payments.length > 1 && (
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Payment Transaction
                    </label>
                    <Select
                      value={paymentId}
                      onValueChange={(val) => {
                        setPaymentId(val);
                        const p = order.payments?.find((x: any) => x.id === val);
                        if (p) setAmount(String(p.amount));
                      }}
                    >
                      <SelectTrigger className="dark:bg-[#071a12] dark:border-[#143225]">
                        <SelectValue placeholder="Select payment" />
                      </SelectTrigger>
                      <SelectContent>
                        {order.payments
                          .filter((p: any) => p.status !== 'refunded')
                          .map((p: any) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.method} • Br {Number(p.amount).toFixed(2)}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Refund Amount (ብር)
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Refund Reason *
                  </label>
                  <Input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g., Duplicate charge, wrong item, cancelled after pay"
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
              </>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          {order?.payments && order.payments.length > 0 && (
            <Button
              variant="destructive"
              disabled={
                isSubmitting || !paymentId || !reason.trim() || !(parseFloat(amount) > 0)
              }
              onClick={() =>
                onConfirm({
                  paymentId,
                  reason: reason.trim(),
                  amount: parseFloat(amount) || undefined,
                })
              }
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              {isSubmitting ? 'Refunding...' : 'Confirm Refund'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
