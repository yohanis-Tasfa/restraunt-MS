import { Banknote, X } from 'lucide-react';
import type { Employee } from '../../api/employees';
import type { ProcessPayrollFormState } from './types';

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

  const grossPay =
    Number(processForm.basicSalary) +
    Number(processForm.allowances || 0) +
    Number(processForm.overtime || 0);
  const netPay = grossPay - Number(processForm.deductions || 0);

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 animate-in fade-in">
      <div className="bg-white dark:bg-surface rounded-xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border dark:border-line">
        <div className="shrink-0 px-6 py-4 border-b border-gray-200 dark:border-line flex items-center justify-between bg-gray-50 dark:bg-surface-raised">
          <div className="flex items-center gap-2 text-gray-900 dark:text-white font-semibold text-lg">
            <Banknote className="w-5 h-5 text-amber-600 dark:text-brand" />
            Process Staff Payroll Slip
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4">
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
                className="w-full px-3 py-2 border border-gray-300 dark:border-line dark:bg-surface-raised dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-amber-500"
              >
                {employees.length > 0 ? (
                  employees.map((emp) => (
                    <option key={emp.id} value={emp.id} className="dark:bg-surface">
                      {emp.user.firstName} {emp.user.lastName} ({emp.employeeCode} - {emp.position}) -
                      Base: {formatCurrency(emp.salary)}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="emp-1" className="dark:bg-surface">
                      Malkitu Tasfa (W1 - Waiter) - Base: Br 10,000.00
                    </option>
                    <option value="emp-2" className="dark:bg-surface">
                      Sara Wolde (W2 - Head Waiter) - Base: Br 12,000.00
                    </option>
                    <option value="emp-3" className="dark:bg-surface">
                      Yonas Kebede (K1 - Lead Cook) - Base: Br 13,500.00
                    </option>
                    <option value="emp-4" className="dark:bg-surface">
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
                  className="w-full px-3 py-2 border border-gray-300 dark:border-line dark:bg-surface-raised dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-amber-500"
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
                  className="w-full px-3 py-2 border border-gray-300 dark:border-line dark:bg-surface-raised dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-amber-500 font-semibold"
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
                  className="w-full px-3 py-2 border border-gray-300 dark:border-line dark:bg-surface-raised dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-amber-500"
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
                  className="w-full px-3 py-2 border border-gray-300 dark:border-line dark:bg-surface-raised dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-amber-500"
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
                  className="w-full px-3 py-2 border border-gray-300 dark:border-line dark:bg-surface-raised dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-amber-500 text-red-600 dark:text-red-400"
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
                className="w-full px-3 py-2 border border-gray-300 dark:border-line dark:bg-surface-raised dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="bg-amber-50 dark:bg-surface-raised border border-amber-200 dark:border-line rounded-lg p-3.5">
              <div className="flex justify-between items-center text-xs text-amber-800 dark:text-brand mb-1">
                <span className="dark:text-gray-300">Gross Pay (Basic + Allowances + OT):</span>
                <span className="font-semibold">{formatCurrency(grossPay)}</span>
              </div>
              <div className="flex justify-between items-center text-xs text-red-700 dark:text-red-400 mb-2">
                <span className="dark:text-gray-300">Total Deductions:</span>
                <span className="font-semibold">
                  -{formatCurrency(Number(processForm.deductions || 0))}
                </span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-amber-200 dark:border-line">
                <span className="text-sm font-bold text-gray-900 dark:text-white">
                  Estimated Net Payout:
                </span>
                <span className="text-lg font-bold text-amber-800 dark:text-brand">
                  {formatCurrency(netPay)}
                </span>
              </div>
            </div>
          </div>

          <div className="shrink-0 flex justify-end gap-3 px-6 py-3.5 border-t border-gray-200 dark:border-line bg-white dark:bg-surface">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 dark:border-line text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-surface-raised text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 dark:bg-brand dark:hover:bg-brand-hover text-white dark:text-brand-ink rounded-lg text-sm font-bold shadow-sm transition-colors cursor-pointer"
            >
              Generate Payroll Slip
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
