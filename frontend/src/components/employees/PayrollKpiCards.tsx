import { formatCurrency } from '../../utils/format';

interface PayrollKpiCardsProps {
  totalPayrollAmount: number;
  payrollCount: number;
  pendingDisbursalAmount: number;
  pendingCount: number;
  paidOutAmount: number;
  staffCount: number;
}

export function PayrollKpiCards({
  totalPayrollAmount,
  payrollCount,
  pendingDisbursalAmount,
  pendingCount,
  paidOutAmount,
  staffCount,
}: PayrollKpiCardsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 mb-6">
      <div className="bg-white dark:bg-[#0d111a] p-3.5 sm:p-5 rounded-xl border border-gray-200 dark:border-[#283044] shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider truncate">
            Monthly Payroll
          </span>
        </div>
        <p className="text-base sm:text-2xl font-bold text-gray-900 dark:text-[#eab308] mt-1 sm:mt-2 truncate">
          {formatCurrency(totalPayrollAmount)}
        </p>
        <p className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">
          {payrollCount} payslips recorded
        </p>
      </div>

      <div className="bg-white dark:bg-[#0d111a] p-3.5 sm:p-5 rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/20 dark:bg-amber-950/10 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[10px] sm:text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider truncate">
            Pending Disbursal
          </span>
        </div>
        <p className="text-base sm:text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1 sm:mt-2 truncate">
          {formatCurrency(pendingDisbursalAmount)}
        </p>
        <p className="text-[10px] sm:text-xs text-amber-700 dark:text-amber-300 mt-1 truncate">
          {pendingCount} slip{pendingCount === 1 ? '' : 's'} waiting
        </p>
      </div>

      <div className="bg-white dark:bg-[#0d111a] p-3.5 sm:p-5 rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/20 dark:bg-amber-950/10 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[10px] sm:text-xs font-semibold text-amber-700 dark:text-[#eab308] uppercase tracking-wider truncate">
            Paid Out
          </span>
        </div>
        <p className="text-base sm:text-2xl font-bold text-amber-600 dark:text-[#eab308] mt-1 sm:mt-2 truncate">
          {formatCurrency(paidOutAmount)}
        </p>
        <p className="text-[10px] sm:text-xs text-amber-700 dark:text-amber-300 mt-1 truncate">
          Recorded transfers
        </p>
      </div>

      <div className="bg-white dark:bg-[#0d111a] p-3.5 sm:p-5 rounded-xl border border-gray-200 dark:border-[#283044] shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider truncate">
            Staff Enrolled
          </span>
        </div>
        <p className="text-base sm:text-2xl font-bold text-gray-900 dark:text-white mt-1 sm:mt-2">
          {staffCount || 4}
        </p>
        <p className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">
          Active staff
        </p>
      </div>
    </div>
  );
}
