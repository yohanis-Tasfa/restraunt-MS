import {
  Banknote,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Printer,
  X,
} from 'lucide-react';
import type { Employee, Payroll } from '../../api/employees';

interface ViewingProof {
  image: string;
  empName: string;
  amount: number;
  ref: string;
  channel: string;
}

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
      <div className="bg-white dark:bg-[#091a13] rounded-xl max-w-xl w-full shadow-2xl border border-gray-200 dark:border-[#143225] overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-[#143225] flex items-center justify-between bg-emerald-50/50 dark:bg-[#072417]">
          <div className="flex items-center gap-2 text-gray-900 dark:text-white font-semibold text-lg">
            <Banknote className="w-5 h-5 text-emerald-600 dark:text-[#00e676]" />
            Disburse Payroll &amp; Attach Transfer Proof
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-1 rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-6 space-y-4">
          <div className="bg-gradient-to-r from-emerald-600 to-teal-700 dark:from-[#00c853] dark:to-[#00796b] text-white rounded-xl p-4 shadow-sm">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-xs uppercase font-semibold text-emerald-100 tracking-wider">
                  Staff Recipient
                </span>
                <h3 className="text-lg font-bold">
                  {payroll.employee?.user?.firstName} {payroll.employee?.user?.lastName}
                </h3>
                <p className="text-xs text-emerald-100 font-mono">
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
                <span className="text-xs uppercase font-semibold text-emerald-100 tracking-wider">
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
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#143225] rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white"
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
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#143225] rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 font-mono bg-white dark:bg-[#071a12] text-gray-900 dark:text-white"
              />
            </div>
          </div>

          <div className="bg-emerald-50/60 dark:bg-[#072417] border border-emerald-200 dark:border-emerald-900/40 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-gray-800 dark:text-gray-200 uppercase flex items-center gap-1.5">
                <span>Destination Bank / Mobile Account *</span>
              </label>
              {autoFilledFromProfile ? (
                <span className="text-[11px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-[#00e676] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00e676]" />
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
              className="w-full px-3 py-2 border border-gray-300 dark:border-[#143225] rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 font-mono bg-white dark:bg-[#071a12] text-gray-900 dark:text-white"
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
                className="text-[11px] px-2 py-0.5 bg-white dark:bg-[#0c2219] hover:bg-emerald-50 dark:hover:bg-[#123627] text-gray-700 dark:text-gray-200 hover:text-emerald-700 dark:hover:text-[#00e676] rounded border border-gray-200 dark:border-[#143225] transition cursor-pointer"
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
                className="text-[11px] px-2 py-0.5 bg-white dark:bg-[#0c2219] hover:bg-emerald-50 dark:hover:bg-[#123627] text-gray-700 dark:text-gray-200 hover:text-emerald-700 dark:hover:text-[#00e676] rounded border border-gray-200 dark:border-[#143225] transition cursor-pointer"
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
                className="text-[11px] px-2 py-0.5 bg-white dark:bg-[#0c2219] hover:bg-emerald-50 dark:hover:bg-[#123627] text-gray-700 dark:text-gray-200 hover:text-emerald-700 dark:hover:text-[#00e676] rounded border border-gray-200 dark:border-[#143225] transition cursor-pointer"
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
                className="text-[11px] px-2 py-0.5 bg-white dark:bg-[#0c2219] hover:bg-emerald-50 dark:hover:bg-[#123627] text-gray-700 dark:text-gray-200 hover:text-emerald-700 dark:hover:text-[#00e676] rounded border border-gray-200 dark:border-[#143225] transition cursor-pointer"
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
                  className="text-xs text-emerald-700 dark:text-[#00e676] hover:underline font-semibold cursor-pointer"
                >
                  Use Verified Transfer Voucher
                </button>
              )}
            </div>

            {receiptImage ? (
              <div className="border border-emerald-300 dark:border-[#143225] bg-emerald-50/40 dark:bg-[#071a12] rounded-xl p-3 flex flex-col items-center">
                <div className="relative max-h-56 overflow-hidden rounded-lg border border-gray-200 dark:border-[#143225] shadow-sm bg-white dark:bg-black/40">
                  <img
                    src={receiptImage}
                    alt="Transfer Screenshot Preview"
                    className="max-h-52 object-contain"
                  />
                </div>
                <div className="flex items-center gap-3 mt-2.5">
                  <span className="text-xs text-emerald-800 dark:text-[#00e676] font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00e676]" />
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
              <label className="border-2 border-dashed border-gray-300 dark:border-[#143225] hover:border-emerald-500 bg-gray-50 dark:bg-[#071a12] hover:bg-emerald-50/20 dark:hover:bg-[#0c2f21]/20 rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer transition-colors">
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
              className="w-full px-3 py-2 border border-gray-300 dark:border-[#143225] rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-gray-200 dark:border-[#143225]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 dark:border-[#143225] text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-[#0c2219] text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold shadow-sm transition-colors cursor-pointer"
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

interface TransferProofViewerModalProps {
  open: boolean;
  proof: ViewingProof | null;
  formatCurrency: (val: number) => string;
  onClose: () => void;
}

export function TransferProofViewerModal({
  open,
  proof,
  formatCurrency,
  onClose,
}: TransferProofViewerModalProps) {
  if (!open || !proof) return null;

  return (
    <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4 animate-in fade-in">
      <div className="bg-white dark:bg-[#091a13] rounded-xl max-w-lg w-full shadow-2xl overflow-hidden border dark:border-[#143225]">
        <div className="p-4 border-b border-gray-200 dark:border-[#143225] flex justify-between items-center bg-gray-50 dark:bg-[#0c2219]">
          <div>
            <span className="text-xs uppercase font-mono font-bold tracking-wider text-emerald-700 dark:text-[#00e676]">
              OFFICIAL TRANSFER PROOF
            </span>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              {proof.empName} &bull;{' '}
              <span className="dark:text-[#00e676]">{formatCurrency(proof.amount)}</span>
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center">
          <div className="max-h-[70vh] overflow-auto border border-gray-200 dark:border-[#143225] rounded-xl shadow-inner bg-gray-100 dark:bg-[#071a12] flex items-center justify-center p-2">
            <img
              src={proof.image}
              alt="Transfer Screenshot"
              className="max-h-[60vh] object-contain rounded-lg"
            />
          </div>

          <div className="w-full mt-4 bg-gray-50 dark:bg-[#0c2219] p-3 rounded-lg border border-gray-200 dark:border-[#143225] flex justify-between items-center text-xs text-gray-600 dark:text-gray-300">
            <div>
              <span className="font-semibold text-gray-800 dark:text-white">Channel:</span>{' '}
              {proof.channel}
            </div>
            <div>
              <span className="font-semibold text-gray-800 dark:text-white">Ref:</span>{' '}
              <span className="font-mono">{proof.ref}</span>
            </div>
          </div>

          <div className="w-full flex justify-end gap-2 mt-4 pt-3 border-t border-gray-200 dark:border-[#143225]">
            <a
              href={proof.image}
              download={`Transfer-Proof-${proof.ref}.png`}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 dark:border-[#143225] rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#0c2219] cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download Screenshot
            </a>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-gray-800 hover:bg-gray-900 dark:bg-[#143225] dark:hover:bg-[#1a4030] text-white rounded-lg text-xs font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ProcessPayrollFormState {
  employeeId: string;
  period: string;
  basicSalary: number;
  allowances: number;
  overtime: number;
  deductions: number;
  notes: string;
}

interface ProcessPayrollModalProps {
  open: boolean;
  employees: Employee[];
  processForm: ProcessPayrollFormState;
  setProcessForm: React.Dispatch<React.SetStateAction<ProcessPayrollFormState>>;
  formatCurrency: (val: number) => string;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function ProcessPayrollModal({
  open,
  employees,
  processForm,
  setProcessForm,
  formatCurrency,
  onClose,
  onSubmit,
}: ProcessPayrollModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 animate-in fade-in">
      <div className="bg-white dark:bg-[#091a13] rounded-xl max-w-xl w-full shadow-2xl overflow-hidden border dark:border-[#143225]">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-[#143225] flex items-center justify-between bg-gray-50 dark:bg-[#0c2219]">
          <div className="flex items-center gap-2 text-gray-900 dark:text-white font-semibold text-lg">
            <Banknote className="w-5 h-5 text-emerald-600 dark:text-[#00e676]" />
            Process Staff Payroll Slip
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase mb-1">
              Select Employee *
            </label>
            <select
              required
              value={processForm.employeeId}
              onChange={(e) => {
                const empId = e.target.value;
                const selected = employees.find((emp) => emp.id === empId);
                setProcessForm({
                  ...processForm,
                  employeeId: empId,
                  basicSalary: selected ? selected.salary : processForm.basicSalary,
                });
              }}
              className="w-full px-3 py-2 border border-gray-300 dark:border-[#143225] dark:bg-[#071a12] dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
            >
              {employees.length > 0 ? (
                employees.map((emp) => (
                  <option key={emp.id} value={emp.id} className="dark:bg-[#091a13]">
                    {emp.user.firstName} {emp.user.lastName} ({emp.employeeCode} - {emp.position}) -
                    Base: {formatCurrency(emp.salary)}
                  </option>
                ))
              ) : (
                <>
                  <option value="emp-1" className="dark:bg-[#091a13]">
                    Malkitu Tasfa (W1 - Waiter) - Base: Br 10,000.00
                  </option>
                  <option value="emp-2" className="dark:bg-[#091a13]">
                    Sara Wolde (W2 - Head Waiter) - Base: Br 12,000.00
                  </option>
                  <option value="emp-3" className="dark:bg-[#091a13]">
                    Yonas Kebede (K1 - Lead Cook) - Base: Br 13,500.00
                  </option>
                  <option value="emp-4" className="dark:bg-[#091a13]">
                    Betelhem Desta (K2 - Prep Cook) - Base: Br 9,000.00
                  </option>
                </>
              )}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase mb-1">
                Pay Period (Month) *
              </label>
              <input
                type="month"
                required
                value={processForm.period}
                onChange={(e) => setProcessForm({ ...processForm, period: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#143225] dark:bg-[#071a12] dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase mb-1">
                Basic Salary (ETB) *
              </label>
              <input
                type="number"
                min="0"
                step="50"
                required
                value={processForm.basicSalary}
                onChange={(e) =>
                  setProcessForm({
                    ...processForm,
                    basicSalary: parseFloat(e.target.value) || 0,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#143225] dark:bg-[#071a12] dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase mb-1">
                Allowances (ETB)
              </label>
              <input
                type="number"
                min="0"
                step="50"
                value={processForm.allowances}
                onChange={(e) =>
                  setProcessForm({
                    ...processForm,
                    allowances: parseFloat(e.target.value) || 0,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#143225] dark:bg-[#071a12] dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
                placeholder="Transport, meals..."
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase mb-1">
                Overtime (ETB)
              </label>
              <input
                type="number"
                min="0"
                step="50"
                value={processForm.overtime}
                onChange={(e) =>
                  setProcessForm({
                    ...processForm,
                    overtime: parseFloat(e.target.value) || 0,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#143225] dark:bg-[#071a12] dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
                placeholder="Extra hours..."
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase mb-1">
                Deductions (ETB)
              </label>
              <input
                type="number"
                min="0"
                step="50"
                value={processForm.deductions}
                onChange={(e) =>
                  setProcessForm({
                    ...processForm,
                    deductions: parseFloat(e.target.value) || 0,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#143225] dark:bg-[#071a12] dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 text-red-600 dark:text-red-400"
                placeholder="Tax, advances..."
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase mb-1">
              Notes / Reference
            </label>
            <input
              type="text"
              value={processForm.notes}
              onChange={(e) => setProcessForm({ ...processForm, notes: e.target.value })}
              placeholder="e.g. Standard monthly salary payout"
              className="w-full px-3 py-2 border border-gray-300 dark:border-[#143225] dark:bg-[#071a12] dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="bg-emerald-50 dark:bg-[#071a12] border border-emerald-200 dark:border-[#143225] rounded-lg p-3.5">
            <div className="flex justify-between items-center text-xs text-emerald-800 dark:text-[#00e676] mb-1">
              <span className="dark:text-gray-300">Gross Pay (Basic + Allowances + OT):</span>
              <span className="font-semibold">
                {formatCurrency(
                  Number(processForm.basicSalary) +
                    Number(processForm.allowances || 0) +
                    Number(processForm.overtime || 0)
                )}
              </span>
            </div>
            <div className="flex justify-between items-center text-xs text-red-700 dark:text-red-400 mb-2">
              <span className="dark:text-gray-300">Total Deductions:</span>
              <span className="font-semibold">
                -{formatCurrency(Number(processForm.deductions || 0))}
              </span>
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-emerald-200 dark:border-[#143225]">
              <span className="text-sm font-bold text-gray-900 dark:text-white">
                Estimated Net Payout:
              </span>
              <span className="text-lg font-bold text-emerald-800 dark:text-[#00e676]">
                {formatCurrency(
                  Number(processForm.basicSalary) +
                    Number(processForm.allowances || 0) +
                    Number(processForm.overtime || 0) -
                    Number(processForm.deductions || 0)
                )}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-gray-200 dark:border-[#143225]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 dark:border-[#143225] text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-[#0c2219] text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 dark:bg-[#00e676] dark:hover:bg-[#00c853] text-white dark:text-[#032314] rounded-lg text-sm font-bold shadow-sm transition-colors cursor-pointer"
            >
              Generate Payroll Slip
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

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
      <div className="print-slip print-slip-wide bg-white dark:bg-[#091a13] rounded-xl max-w-lg w-full shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto border dark:border-[#143225]">
        <div className="p-6 border-b border-gray-200 dark:border-[#143225] flex justify-between items-center bg-gray-50 dark:bg-[#0c2219] sticky top-0">
          <div>
            <span className="text-xs uppercase font-mono font-bold tracking-wider text-emerald-700 dark:text-[#00e676]">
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
          <div className="bg-gray-50 dark:bg-[#0c2219] rounded-lg p-3.5 border border-gray-200 dark:border-[#143225]">
            <div className="flex justify-between items-start mb-2">
              <div>
                <h4 className="font-bold text-gray-900 dark:text-white text-sm">
                  {payroll.employee?.user?.firstName} {payroll.employee?.user?.lastName}
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {payroll.employee?.user?.email}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-[#071a12] text-blue-800 dark:text-emerald-300 border dark:border-[#143225] font-mono text-xs font-semibold">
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

          <div className="space-y-2 text-sm border-t border-b border-gray-200 dark:border-[#143225] py-3">
            <div className="flex justify-between text-gray-700 dark:text-gray-300">
              <span>Basic Base Salary:</span>
              <span className="font-mono font-medium text-gray-900 dark:text-white">
                {formatCurrency(payroll.basicSalary)}
              </span>
            </div>
            <div className="flex justify-between text-gray-700 dark:text-gray-300">
              <span>Allowances:</span>
              <span className="font-mono font-medium text-emerald-700 dark:text-[#00e676]">
                +{formatCurrency(payroll.allowances || 0)}
              </span>
            </div>
            <div className="flex justify-between text-gray-700 dark:text-gray-300">
              <span>Overtime Pay:</span>
              <span className="font-mono font-medium text-emerald-700 dark:text-[#00e676]">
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

          <div className="flex justify-between items-center bg-gray-50 dark:bg-[#071a12] p-4 rounded-lg border dark:border-[#143225]">
            <span className="text-base font-bold text-gray-900 dark:text-white">
              Net Take-Home Pay:
            </span>
            <span className="text-xl font-bold text-emerald-700 dark:text-[#00e676] font-mono">
              {formatCurrency(payroll.netSalary)}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs text-gray-600 dark:text-gray-400">
            <span>Payment Status:</span>
            {payroll.status === 'PAID' ? (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-[#00e676]">
                <CheckCircle2 className="w-4 h-4" /> Paid &amp; Disbursed
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                <Clock className="w-4 h-4" /> Pending Disbursal
              </span>
            )}
          </div>

          {payroll.paymentMethod && (
            <div className="text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-[#0c2219] p-2.5 rounded border border-gray-200 dark:border-[#143225] flex justify-between">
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
            <div className="border border-emerald-200 dark:border-[#143225] bg-emerald-50/30 dark:bg-[#071a12] rounded-xl p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-emerald-900 dark:text-[#00e676] flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5 text-emerald-700 dark:text-[#00e676]" />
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
                  className="text-xs text-emerald-700 dark:text-[#00e676] hover:text-emerald-900 dark:hover:text-emerald-300 font-semibold underline flex items-center gap-1 cursor-pointer"
                >
                  <ExternalLink className="w-3 h-3" /> Full View
                </button>
              </div>
              <div className="max-h-48 overflow-hidden rounded-lg border border-gray-200 dark:border-[#143225] bg-white dark:bg-[#091a13] flex justify-center">
                <img
                  src={payroll.receiptImage}
                  alt="Transfer Receipt"
                  className="max-h-44 object-contain"
                />
              </div>
            </div>
          )}

          {payroll.notes && (
            <p className="text-xs text-gray-500 dark:text-gray-400 italic bg-gray-50 dark:bg-[#0c2219] p-2 rounded border dark:border-[#143225]">
              Note: "{payroll.notes}"
            </p>
          )}

          <div className="no-print flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-[#143225]">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 dark:border-[#143225] rounded-lg text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#0c2219] cursor-pointer"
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
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 dark:bg-[#00e676] dark:hover:bg-[#00c853] text-white dark:text-[#032314] rounded-lg text-xs font-bold shadow-sm cursor-pointer"
              >
                <Banknote className="w-4 h-4" />
                Pay &amp; Attach Proof
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-gray-200 dark:bg-[#143225] hover:bg-gray-300 dark:hover:bg-[#1a4030] text-gray-800 dark:text-white rounded-lg text-xs font-medium cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
