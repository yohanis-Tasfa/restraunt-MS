import { Banknote, Camera, CheckCircle2, X } from 'lucide-react';
import type { Payroll } from '../../api/employees';

interface PayPayrollModalProps {
  open: boolean;
  payroll: Payroll | null;
  isDemoMode: boolean;
  paymentChannel: string;
  setPaymentChannel: (val: string) => void;
  transactionRef: string;
  setTransactionRef: (val: string) => void;
  destinationAccount: string;
  setDestinationAccount: (val: string) => void;
  autoFilledFromProfile: boolean;
  setAutoFilledFromProfile: (val: boolean) => void;
  receiptImage: string;
  setReceiptImage: (val: string) => void;
  paymentNotes: string;
  setPaymentNotes: (val: string) => void;
  formatCurrency: (val: number) => string;
  onGenerateSampleScreenshot: () => void;
  onScreenshotFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function PayPayrollModal({
  open,
  payroll,
  isDemoMode,
  paymentChannel,
  setPaymentChannel,
  transactionRef,
  setTransactionRef,
  destinationAccount,
  setDestinationAccount,
  autoFilledFromProfile,
  setAutoFilledFromProfile,
  receiptImage,
  setReceiptImage,
  paymentNotes,
  setPaymentNotes,
  formatCurrency,
  onGenerateSampleScreenshot,
  onScreenshotFileChange,
  onSubmit,
  onClose,
}: PayPayrollModalProps) {
  if (!open || !payroll) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in">
      <div className="bg-white dark:bg-[#0d111a] rounded-xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-gray-200 dark:border-[#283044] overflow-hidden">
        <div className="shrink-0 px-6 py-4 border-b border-gray-200 dark:border-[#283044] flex items-center justify-between bg-amber-50/50 dark:bg-[#141b2b]">
          <div className="flex items-center gap-2 text-gray-900 dark:text-white font-semibold text-lg">
            <Banknote className="w-5 h-5 text-amber-600 dark:text-[#eab308]" />
            Disburse Payroll &amp; Attach Transfer Proof
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-1 rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4">
            <div className="bg-gradient-to-r from-amber-600 to-amber-700 dark:from-amber-600 dark:to-amber-800 text-white rounded-xl p-4 shadow-sm">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-xs uppercase font-semibold text-amber-100 tracking-wider">
                    Staff Recipient
                  </span>
                  <h3 className="text-lg font-bold">
                    {payroll.employee?.user?.firstName} {payroll.employee?.user?.lastName}
                  </h3>
                  <p className="text-xs text-amber-100 font-mono">
                    Code: {payroll.employee?.employeeCode || 'EMP'} &bull; Period:{' '}
                    {payroll.period
                      ? new Date(payroll.period).toLocaleDateString('en-US', {
                          month: 'short',
                          year: 'numeric',
                        })
                      : 'Current Month'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs uppercase font-semibold text-amber-100 tracking-wider">
                    Net Payout
                  </span>
                  <p className="text-2xl font-bold font-mono">{formatCurrency(payroll.netSalary)}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase mb-1">
                  Payment Method / Channel *
                </label>
                <select
                  required
                  value={paymentChannel}
                  onChange={(e) => setPaymentChannel(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] rounded-lg text-sm focus:ring-2 focus:ring-amber-500 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white"
                >
                  <option value="Telebirr Mobile Transfer">Telebirr Mobile Transfer</option>
                  <option value="CBE Birr Mobile Transfer">CBE Birr Mobile Transfer</option>
                  <option value="Commercial Bank of Ethiopia (CBE) Direct">
                    Commercial Bank of Ethiopia (CBE) Direct
                  </option>
                  <option value="Awash Bank (Awash Pay)">Awash Bank (Awash Pay)</option>
                  <option value="Bank of Abyssinia (BOA)">Bank of Abyssinia (BOA)</option>
                  <option value="Cash in Hand">Cash in Hand</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase mb-1">
                  Transaction / Transfer Ref *
                </label>
                <input
                  type="text"
                  required
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="e.g. TB-892182 or CBE-10938"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] rounded-lg text-sm focus:ring-2 focus:ring-amber-500 font-mono bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white"
                />
              </div>
            </div>

            <div className="bg-amber-50/60 dark:bg-[#141b2b] border border-amber-200 dark:border-amber-900/40 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-gray-800 dark:text-gray-200 uppercase flex items-center gap-1.5">
                  <span>Destination Bank / Mobile Account *</span>
                </label>
                {autoFilledFromProfile ? (
                  <span className="text-[11px] bg-amber-100 dark:bg-emerald-950/60 text-amber-800 dark:text-[#eab308] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 dark:text-[#eab308]" />
                    Auto-filled from Profile
                  </span>
                ) : (
                  <span className="text-[11px] text-gray-500 dark:text-gray-400 italic">
                    Manual / Dynamic entry
                  </span>
                )}
              </div>

              <input
                type="text"
                required
                value={destinationAccount}
                onChange={(e) => {
                  setDestinationAccount(e.target.value);
                  setAutoFilledFromProfile(false);
                }}
                placeholder="e.g. Telebirr: 0912345678 or CBE: 100012345678"
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] rounded-lg text-sm focus:ring-2 focus:ring-amber-500 font-mono bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white"
              />

              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                <span className="text-[11px] text-gray-500 dark:text-gray-400">Quick format:</span>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentChannel('Telebirr Mobile Transfer');
                    const phone = payroll.employee?.user?.phone || '09...';
                    setDestinationAccount(
                      `Telebirr: ${destinationAccount.replace(/^[^:]+:\s*/, '') || phone}`
                    );
                    setAutoFilledFromProfile(false);
                  }}
                  className="text-[11px] px-2 py-0.5 bg-white dark:bg-[#141b2b] hover:bg-amber-50 dark:hover:bg-[#1e273b] text-gray-700 dark:text-gray-200 hover:text-amber-700 dark:hover:text-[#eab308] rounded border border-gray-200 dark:border-[#283044] transition cursor-pointer"
                >
                  Telebirr
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentChannel('Commercial Bank of Ethiopia (CBE) Direct');
                    setDestinationAccount(
                      `CBE: ${destinationAccount.replace(/^[^:]+:\s*/, '') || '1000...'}`
                    );
                    setAutoFilledFromProfile(false);
                  }}
                  className="text-[11px] px-2 py-0.5 bg-white dark:bg-[#141b2b] hover:bg-amber-50 dark:hover:bg-[#1e273b] text-gray-700 dark:text-gray-200 hover:text-amber-700 dark:hover:text-[#eab308] rounded border border-gray-200 dark:border-[#283044] transition cursor-pointer"
                >
                  CBE Direct
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentChannel('Awash Bank (Awash Pay)');
                    setDestinationAccount(
                      `Awash Bank: ${destinationAccount.replace(/^[^:]+:\s*/, '') || '0132...'}`
                    );
                    setAutoFilledFromProfile(false);
                  }}
                  className="text-[11px] px-2 py-0.5 bg-white dark:bg-[#141b2b] hover:bg-amber-50 dark:hover:bg-[#1e273b] text-gray-700 dark:text-gray-200 hover:text-amber-700 dark:hover:text-[#eab308] rounded border border-gray-200 dark:border-[#283044] transition cursor-pointer"
                >
                  Awash
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentChannel('Cash in Hand');
                    setDestinationAccount('Cash in Hand (Physical Disbursal)');
                    setAutoFilledFromProfile(false);
                  }}
                  className="text-[11px] px-2 py-0.5 bg-white dark:bg-[#141b2b] hover:bg-amber-50 dark:hover:bg-[#1e273b] text-gray-700 dark:text-gray-200 hover:text-amber-700 dark:hover:text-[#eab308] rounded border border-gray-200 dark:border-[#283044] transition cursor-pointer"
                >
                  Cash
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase">
                  Transfer Screenshot / Proof {isDemoMode ? '*' : '(Optional)'}
                </label>
                {isDemoMode && (
                  <button
                    type="button"
                    onClick={onGenerateSampleScreenshot}
                    className="text-xs text-amber-700 dark:text-[#eab308] hover:underline font-semibold cursor-pointer"
                  >
                    Use Verified Transfer Voucher
                  </button>
                )}
              </div>

              {receiptImage ? (
                <div className="border border-amber-300 dark:border-[#283044] bg-amber-50/40 dark:bg-[#141b2b] rounded-xl p-3 flex flex-col items-center">
                  <div className="relative max-h-56 overflow-hidden rounded-lg border border-gray-200 dark:border-[#283044] shadow-sm bg-white dark:bg-black/40">
                    <img
                      src={receiptImage}
                      alt="Transfer Screenshot Preview"
                      className="max-h-52 object-contain"
                    />
                  </div>
                  <div className="flex items-center gap-3 mt-2.5">
                    <span className="text-xs text-amber-800 dark:text-[#eab308] font-medium flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 dark:text-[#eab308]" />
                      Transfer Screenshot Attached
                    </span>
                    <button
                      type="button"
                      onClick={() => setReceiptImage('')}
                      className="text-xs text-red-600 dark:text-red-400 hover:underline font-medium cursor-pointer"
                    >
                      Remove / Re-upload
                    </button>
                  </div>
                </div>
              ) : (
                <label className="border-2 border-dashed border-gray-300 dark:border-[#283044] hover:border-amber-500 bg-gray-50 dark:bg-[#141b2b] hover:bg-amber-50/20 dark:hover:bg-[#1e273b]/20 rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer transition-colors">
                  <Camera className="w-8 h-8 text-gray-400 dark:text-gray-500 mb-2" />
                  <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                    Click to upload transfer screenshot
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    PNG, JPG, or screenshot from Telebirr / CBE mobile app
                  </p>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={onScreenshotFileChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase mb-1">
                Disbursal Notes
              </label>
              <input
                type="text"
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
                placeholder="e.g. October 2026 salary paid via Telebirr"
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] rounded-lg text-sm focus:ring-2 focus:ring-amber-500 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white"
              />
            </div>
          </div>

          <div className="shrink-0 flex justify-end gap-3 px-6 py-3.5 border-t border-gray-200 dark:border-[#283044] bg-white dark:bg-[#0d111a]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 dark:border-[#283044] text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-[#141b2b] text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-sm font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Confirm Payout &amp; Record in Expenses
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
