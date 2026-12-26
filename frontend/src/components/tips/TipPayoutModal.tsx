import { Banknote, CheckCircle, X } from 'lucide-react';
import type { Tip } from '../../api/tips';

export type PayoutDisbursementMethod =
  | 'CASH_TILL'
  | 'TELEBIRR_TRANSFER'
  | 'CBE_TRANSFER';

interface TipPayoutModalProps {
  tip: Tip | null;
  payoutDisbursementMethod: PayoutDisbursementMethod;
  setPayoutDisbursementMethod: (method: PayoutDisbursementMethod) => void;
  payoutNotes: string;
  setPayoutNotes: (notes: string) => void;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: () => void;
}

export function TipPayoutModal({
  tip,
  payoutDisbursementMethod,
  setPayoutDisbursementMethod,
  payoutNotes,
  setPayoutNotes,
  isSubmitting,
  onClose,
  onSubmit,
}: TipPayoutModalProps) {
  if (!tip) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#14110d] rounded-2xl max-w-md w-full shadow-2xl border border-gray-200 dark:border-[#332a1b] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="p-4 bg-amber-700 dark:bg-[#1c1812] text-white flex items-center justify-between border-b dark:border-[#332a1b]">
          <div className="flex items-center gap-2">
            <Banknote className="w-5 h-5 text-amber-200 dark:text-[#eab308]" />
            <h3 className="font-bold text-sm">Disburse Waiter Tip Payout</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-amber-200 hover:text-white hover:bg-amber-800 dark:hover:bg-[#332a1b] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-amber-50 dark:bg-[#1c1812] border border-amber-200 dark:border-[#332a1b] rounded-xl p-4 text-center">
            <span className="text-xs uppercase tracking-wider font-bold text-amber-800 dark:text-[#eab308]">
              Payout Amount
            </span>
            <div className="text-3xl font-black text-amber-950 dark:text-[#eab308] font-mono mt-1">
              Br {tip.amount.toFixed(2)}
            </div>
            <p className="text-xs text-amber-700 dark:text-emerald-400 font-medium mt-1">
              For Waiter:{' '}
              <strong className="text-amber-950 dark:text-white">
                {tip.waiter ? `${tip.waiter.firstName} ${tip.waiter.lastName}` : 'Assigned Waiter'}
              </strong>
            </p>
          </div>

          <div className="bg-gray-50 dark:bg-[#1c1812] p-3 rounded-lg border border-gray-200 dark:border-[#332a1b] text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400">Order Reference:</span>
              <span className="font-mono font-bold text-gray-900 dark:text-white">
                {tip.order?.orderNumber || tip.orderId}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400">Table:</span>
              <span className="font-bold text-gray-900 dark:text-white">
                {tip.order?.table?.number ? `Table ${tip.order.table.number}` : 'Counter'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400">Customer Paid Via:</span>
              <span className="font-bold text-gray-900 dark:text-white">{tip.method}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
              Disbursement Method
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPayoutDisbursementMethod('CASH_TILL')}
                className={`py-2 px-2 text-xs font-bold rounded-lg border text-center transition-all cursor-pointer ${
                  payoutDisbursementMethod === 'CASH_TILL'
                    ? 'bg-amber-600 dark:bg-[#eab308] text-white dark:text-[#1a1203] border-amber-600 dark:border-[#eab308] shadow-xs'
                    : 'bg-white dark:bg-[#1c1812] text-gray-700 dark:text-gray-300 border-gray-300 dark:border-[#332a1b] hover:bg-gray-50 dark:hover:bg-[#1c1812]'
                }`}
              >
                Cash from Till
              </button>
              <button
                type="button"
                onClick={() => setPayoutDisbursementMethod('TELEBIRR_TRANSFER')}
                className={`py-2 px-2 text-xs font-bold rounded-lg border text-center transition-all cursor-pointer ${
                  payoutDisbursementMethod === 'TELEBIRR_TRANSFER'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-white dark:bg-[#1c1812] text-gray-700 dark:text-gray-300 border-gray-300 dark:border-[#332a1b] hover:bg-gray-50 dark:hover:bg-[#1c1812]'
                }`}
              >
                Telebirr
              </button>
              <button
                type="button"
                onClick={() => setPayoutDisbursementMethod('CBE_TRANSFER')}
                className={`py-2 px-2 text-xs font-bold rounded-lg border text-center transition-all cursor-pointer ${
                  payoutDisbursementMethod === 'CBE_TRANSFER'
                    ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                    : 'bg-white dark:bg-[#1c1812] text-gray-700 dark:text-gray-300 border-gray-300 dark:border-[#332a1b] hover:bg-gray-50 dark:hover:bg-[#1c1812]'
                }`}
              >
                CBE Birr
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              Reconciliation Notes{' '}
              <span className="text-gray-400 dark:text-gray-500 font-normal">(Optional)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Shift closing cash envelope #4"
              value={payoutNotes}
              onChange={(e) => setPayoutNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-gray-300 dark:border-[#332a1b] dark:bg-[#1c1812] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
            />
          </div>
        </div>

        <div className="p-4 bg-gray-50 dark:bg-[#1c1812] border-t border-gray-200 dark:border-[#332a1b] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1c1812] rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onSubmit}
            className="px-4 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] rounded-lg transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle className="w-4 h-4" />
            <span>Confirm & Mark as Paid</span>
          </button>
        </div>
      </div>
    </div>
  );
}
