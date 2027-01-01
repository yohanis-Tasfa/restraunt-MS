import { useEffect, useState } from 'react';
import { ShieldCheck, CheckCircle, Ban, ExternalLink } from 'lucide-react';
import type { Order } from '../../../api/orders';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';

interface OrderProofVerificationPanelProps {
  order: Order;
  isVerifyingPayment: boolean;
  onVerifyPayment: (payload: { orderId: string; approved: boolean; reason?: string }) => void;
}

export function OrderProofVerificationPanel({
  order,
  isVerifyingPayment,
  onVerifyPayment,
}: OrderProofVerificationPanelProps) {
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    setShowRejectInput(false);
    setRejectReason('');
  }, [order.id]);

  const latestPayment = order.payments?.[0];
  const proofUrl = latestPayment?.proofImageUrl || latestPayment?.receiptUrl;
  const txnRef = latestPayment?.transactionRef || latestPayment?.transactionId;

  return (
    <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/25 border border-amber-300 dark:border-amber-700/60 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            Pre-Payment Receipt Inspection
          </h4>
          <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
            Check receipt image &amp; payment details, then Send to Kitchen or Reject.
          </p>
        </div>
        <Badge className="bg-amber-200 text-amber-950 font-bold">
          {order.paymentMethod || latestPayment?.method || 'PREPAID'} &bull; Br{' '}
          {Number(order.total || 0).toFixed(2)}
        </Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-white/80 dark:bg-[#141b2b] p-2.5 rounded-lg border border-amber-200/70 dark:border-[#283044]">
        <div>
          <span className="text-gray-500 dark:text-gray-400">Customer:</span>{' '}
          <strong className="text-gray-900 dark:text-white">
            {order.customerName || 'Online Guest'}{' '}
            {order.customerPhone ? `(${order.customerPhone})` : ''}
          </strong>
        </div>
        <div>
          <span className="text-gray-500 dark:text-gray-400">Transaction Ref:</span>{' '}
          <span className="font-mono font-semibold text-gray-900 dark:text-white">
            {txnRef || 'Not provided (Optional)'}
          </span>
        </div>
      </div>

      {proofUrl ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
              Uploaded Payment Screenshot
            </span>
            <a
              href={proofUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-[#eab308] hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Full Image
            </a>
          </div>
          <div className="rounded-lg overflow-hidden border border-amber-200 dark:border-amber-800 bg-white dark:bg-[#141b2b]">
            <img
              src={proofUrl}
              alt="Customer payment proof"
              className="max-h-64 w-full object-contain"
            />
          </div>
        </div>
      ) : (
        <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">
          No payment screenshot attached.
        </p>
      )}

      {!showRejectInput ? (
        <div className="flex gap-2">
          <Button
            size="sm"
            onClick={() => onVerifyPayment({ orderId: order.id, approved: true })}
            disabled={isVerifyingPayment}
            className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
          >
            <CheckCircle className="w-4 h-4 mr-1.5" />
            {isVerifyingPayment ? 'Sending...' : 'Send to Kitchen'}
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => setShowRejectInput(true)}
            disabled={isVerifyingPayment}
            className="cursor-pointer"
          >
            <Ban className="w-4 h-4 mr-1.5" />
            Reject
          </Button>
        </div>
      ) : (
        <div className="space-y-2 pt-1">
          <input
            type="text"
            placeholder="Reason for rejecting payment proof (optional)"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white"
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="destructive"
              onClick={() =>
                onVerifyPayment({
                  orderId: order.id,
                  approved: false,
                  reason: rejectReason.trim() || 'Payment proof could not be verified',
                })
              }
              disabled={isVerifyingPayment}
              className="flex-1 cursor-pointer"
            >
              Confirm Reject &amp; Cancel Order
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowRejectInput(false)}
              className="cursor-pointer"
            >
              Back
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
