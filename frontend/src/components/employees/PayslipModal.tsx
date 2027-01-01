import { Banknote, Camera, CheckCircle2, Clock, ExternalLink, Printer, X } from 'lucide-react';
import type { Payroll } from '../../api/employees';
import type { ViewingProof } from './types';

interface PayslipModalProps {
  open: boolean;
  payroll: Payroll | null;
  formatCurrency: (val: number) => string;
  onClose: () => void;
  onViewProof: (proof: ViewingProof) => void;
  onOpenPayment: (payroll: Payroll) => void;
}

export function PayslipModal({
  open,
  payroll,
  formatCurrency,
  onClose,
  onViewProof,
  onOpenPayment,
}: PayslipModalProps) {
  if (!open || !payroll) return null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 animate-in fade-in">
      <div className="print-slip print-slip-wide bg-white dark:bg-surface rounded-xl max-w-lg w-full shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto border dark:border-line">
        <div className="p-6 border-b border-gray-200 dark:border-line flex justify-between items-center bg-gray-50 dark:bg-surface-raised sticky top-0">
          <div>
            <span className="text-xs uppercase font-mono font-bold tracking-wider text-amber-700 dark:text-brand">
              PAYROLL SLIP
            </span>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              PAY-{payroll.id.slice(-5).toUpperCase()}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="no-print text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="bg-gray-50 dark:bg-surface-raised rounded-lg p-3.5 border border-gray-200 dark:border-line">
            <div className="flex justify-between items-start mb-2">
              <div>
                <h4 className="font-bold text-gray-900 dark:text-white text-sm">
                  {payroll.employee?.user?.firstName} {payroll.employee?.user?.lastName}
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {payroll.employee?.user?.email}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-surface-raised text-blue-800 dark:text-amber-300 border dark:border-line font-mono text-xs font-semibold">
                {payroll.employee?.employeeCode || 'EMP'}
              </span>
            </div>
            <div className="text-xs text-gray-600 dark:text-gray-300">
              <span className="font-medium text-gray-900 dark:text-white">Period:</span>{' '}
              {payroll.period
                ? new Date(payroll.period).toLocaleDateString('en-US', {
                    month: 'long',
                    year: 'numeric',
                  })
                : 'Current Month'}
            </div>
          </div>

          <div className="space-y-2 text-sm border-t border-b border-gray-200 dark:border-line py-3">
            <div className="flex justify-between text-gray-700 dark:text-gray-300">
              <span>Basic Base Salary:</span>
              <span className="font-mono font-medium text-gray-900 dark:text-white">
                {formatCurrency(payroll.basicSalary)}
              </span>
            </div>
            <div className="flex justify-between text-gray-700 dark:text-gray-300">
              <span>Allowances:</span>
              <span className="font-mono font-medium text-amber-700 dark:text-brand">
                +{formatCurrency(payroll.allowances || 0)}
              </span>
            </div>
            <div className="flex justify-between text-gray-700 dark:text-gray-300">
              <span>Overtime Pay:</span>
              <span className="font-mono font-medium text-amber-700 dark:text-brand">
                +{formatCurrency(payroll.overtime || 0)}
              </span>
            </div>
            <div className="flex justify-between text-gray-700 dark:text-gray-300">
              <span>Statutory &amp; Advance Deductions:</span>
              <span className="font-mono font-medium text-red-600 dark:text-red-400">
                -{formatCurrency(payroll.deductions || 0)}
              </span>
            </div>
          </div>

          <div className="flex justify-between items-center bg-gray-50 dark:bg-surface-raised p-4 rounded-lg border dark:border-line">
            <span className="text-base font-bold text-gray-900 dark:text-white">
              Net Take-Home Pay:
            </span>
            <span className="text-xl font-bold text-amber-700 dark:text-brand font-mono">
              {formatCurrency(payroll.netSalary)}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs text-gray-600 dark:text-gray-400">
            <span>Payment Status:</span>
            {payroll.status === 'PAID' ? (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-brand">
                <CheckCircle2 className="w-4 h-4" /> Paid &amp; Disbursed
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                <Clock className="w-4 h-4" /> Pending Disbursal
              </span>
            )}
          </div>

          {payroll.paymentMethod && (
            <div className="text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-surface-raised p-2.5 rounded border border-gray-200 dark:border-line flex justify-between">
              <span>
                Channel: <strong className="text-gray-900 dark:text-white">{payroll.paymentMethod}</strong>
              </span>
              {payroll.transactionRef && (
                <span>
                  Ref:{' '}
                  <strong className="font-mono text-gray-900 dark:text-white">
                    {payroll.transactionRef}
                  </strong>
                </span>
              )}
            </div>
          )}

          {payroll.receiptImage && (
            <div className="border border-amber-200 dark:border-line bg-amber-50/30 dark:bg-surface-raised rounded-xl p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-amber-900 dark:text-brand flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5 text-amber-700 dark:text-brand" />
                  Verified Transfer Proof
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onViewProof({
                      image: payroll.receiptImage!,
                      empName: `${payroll.employee?.user?.firstName || ''} ${payroll.employee?.user?.lastName || ''}`,
                      amount: payroll.netSalary,
                      ref: payroll.transactionRef || `PAY-${payroll.id.slice(-5).toUpperCase()}`,
                      channel: payroll.paymentMethod || 'Transfer',
                    })
                  }
                  className="text-xs text-amber-700 dark:text-brand hover:text-amber-900 dark:hover:text-amber-300 font-semibold underline flex items-center gap-1 cursor-pointer"
                >
                  <ExternalLink className="w-3 h-3" /> Full View
                </button>
              </div>
              <div className="max-h-48 overflow-hidden rounded-lg border border-gray-200 dark:border-line bg-white dark:bg-surface flex justify-center">
                <img
                  src={payroll.receiptImage}
                  alt="Transfer Receipt"
                  className="max-h-44 object-contain"
                />
              </div>
            </div>
          )}

          {payroll.notes && (
            <p className="text-xs text-gray-500 dark:text-gray-400 italic bg-gray-50 dark:bg-surface-raised p-2 rounded border dark:border-line">
              Note: "{payroll.notes}"
            </p>
          )}

          <div className="no-print flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-line">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 dark:border-line rounded-lg text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-surface-raised cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print Payslip
            </button>
            {payroll.status !== 'PAID' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPayment(payroll);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 dark:bg-brand dark:hover:bg-brand-hover text-white dark:text-brand-ink rounded-lg text-xs font-bold shadow-sm cursor-pointer"
              >
                <Banknote className="w-4 h-4" />
                Pay &amp; Attach Proof
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-gray-200 dark:bg-line hover:bg-gray-300 dark:hover:bg-line text-gray-800 dark:text-white rounded-lg text-xs font-medium cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
