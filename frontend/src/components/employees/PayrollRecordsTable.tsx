import {
  Banknote,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Image as ImageIcon,
  Search,
} from 'lucide-react';
import type { Payroll } from '../../api/employees';
import { formatCurrency } from '../../utils/format';

interface PayrollRecordsTableProps {
  filteredPayrolls: Payroll[];
  payrollSearch: string;
  setPayrollSearch: (value: string) => void;
  payrollStatusFilter: string;
  setPayrollStatusFilter: (value: string) => void;
  payrollPeriodFilter: string;
  setPayrollPeriodFilter: (value: string) => void;
  onProcessPayroll: () => void;
  onOpenPayment: (payroll: Payroll) => void;
  onViewProof: (proof: {
    image: string;
    empName: string;
    amount: number;
    ref: string;
    channel: string;
  }) => void;
  onViewSlip: (payroll: Payroll) => void;
}

export function PayrollRecordsTable({
  filteredPayrolls,
  payrollSearch,
  setPayrollSearch,
  payrollStatusFilter,
  setPayrollStatusFilter,
  payrollPeriodFilter,
  setPayrollPeriodFilter,
  onProcessPayroll,
  onOpenPayment,
  onViewProof,
  onViewSlip,
}: PayrollRecordsTableProps) {
  return (
    <div className="bg-white dark:bg-[#0d111a] rounded-lg shadow-sm border border-gray-200 dark:border-[#283044] overflow-hidden">
      {/* Integrated Toolbar inside the table card */}
      <div className="px-4 py-3 border-b border-gray-200 dark:border-[#283044] bg-white dark:bg-[#0d111a] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">Payroll Records</h3>
          <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-[#141b2b] text-gray-600 dark:text-gray-300 font-medium">
            {filteredPayrolls.length} slips
          </span>
        </div>

        {/* Reduced size search & filter controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative w-56 sm:w-64">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 w-4 h-4" />
            <input
              type="text"
              placeholder="Search staff, code, slip #..."
              value={payrollSearch}
              onChange={(e) => setPayrollSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-amber-500 placeholder-gray-400 dark:placeholder-gray-500"
            />
          </div>

          <select
            value={payrollStatusFilter}
            onChange={(e) => setPayrollStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-amber-500"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending Disbursal</option>
            <option value="PAID">Disbursed (Paid)</option>
          </select>

          <select
            value={payrollPeriodFilter}
            onChange={(e) => setPayrollPeriodFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-amber-500"
          >
            <option value="">All Periods</option>
            <option value="2026-10">October 2026</option>
            <option value="2026-09">September 2026</option>
            <option value="2026-08">August 2026</option>
          </select>

          {(payrollSearch || payrollStatusFilter || payrollPeriodFilter) && (
            <button
              onClick={() => {
                setPayrollSearch('');
                setPayrollStatusFilter('');
                setPayrollPeriodFilter('');
              }}
              className="px-2.5 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white bg-gray-100 dark:bg-[#141b2b] hover:bg-gray-200 dark:hover:bg-[#1e273b] rounded-lg transition-colors cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {filteredPayrolls.length === 0 ? (
        <div className="p-12 text-center">
          <Banknote className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
            No payroll records found
          </h3>
          <p className="text-gray-600 dark:text-gray-400 mb-4 text-sm">
            Generate monthly payslips to disburse staff salaries and track payroll expenses.
          </p>
          <button
            onClick={onProcessPayroll}
            className="px-5 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 text-sm font-medium cursor-pointer"
          >
            + Process Monthly Payroll
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full divide-y divide-gray-200 dark:divide-[#283044]">
            <thead className="bg-gray-50 dark:bg-[#141b2b]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Slip / Period
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Employee
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Basic Salary
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Allowances &amp; OT
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Deductions
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Net Payout
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Status &amp; Channel
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-[#0d111a] divide-y divide-gray-200 dark:divide-[#283044]">
              {filteredPayrolls.map((payroll) => {
                const periodDate = payroll.period ? new Date(payroll.period) : new Date();
                const periodLabel = periodDate.toLocaleDateString('en-US', {
                  month: 'short',
                  year: 'numeric',
                });
                const empName = payroll.employee?.user
                  ? `${payroll.employee.user.firstName} ${payroll.employee.user.lastName}`
                  : 'Staff Member';
                const empEmail = payroll.employee?.user?.email || 'staff@rms.com';
                const empCode = payroll.employee?.employeeCode || 'EMP';
                const allowancesOt = (payroll.allowances || 0) + (payroll.overtime || 0);

                return (
                  <tr
                    key={payroll.id}
                    className="hover:bg-gray-50 dark:hover:bg-[#1e273b]/30 transition-colors"
                  >
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="font-mono text-xs font-bold text-gray-900 dark:text-white">
                        PAY-{payroll.id.slice(-5).toUpperCase()}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                        {periodLabel}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-9 w-9 bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-[#eab308] rounded-full flex items-center justify-center font-bold text-xs">
                          {payroll.employee?.user?.firstName?.[0] || 'E'}
                          {payroll.employee?.user?.lastName?.[0] || ''}
                        </div>
                        <div className="ml-3">
                          <div className="text-sm font-medium text-gray-900 dark:text-white flex items-center gap-1.5">
                            {empName}
                            <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 dark:bg-[#141b2b] font-mono text-gray-600 dark:text-gray-300 font-semibold border border-transparent dark:border-[#283044]">
                              {empCode}
                            </span>
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">{empEmail}</div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap text-sm text-gray-800 dark:text-gray-200 font-medium">
                      {formatCurrency(payroll.basicSalary)}
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap text-sm text-amber-700 dark:text-[#eab308] font-medium">
                      +{formatCurrency(allowancesOt)}
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap text-sm text-red-600 dark:text-red-400 font-medium">
                      -{formatCurrency(payroll.deductions || 0)}
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="text-base font-bold text-gray-900 dark:text-[#eab308]">
                        {formatCurrency(payroll.netSalary)}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {payroll.status === 'PAID' ? (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800/60">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Disbursed
                          </span>
                          {payroll.paymentMethod && (
                            <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 font-medium">
                              {payroll.paymentMethod}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800/60">
                          <Clock className="w-3.5 h-3.5" />
                          Pending
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {payroll.status !== 'PAID' ? (
                          <button
                            onClick={() => onOpenPayment(payroll)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                          >
                            <Camera className="w-4 h-4" />
                            Pay &amp; Attach Proof
                          </button>
                        ) : (
                          <>
                            {payroll.receiptImage && (
                              <button
                                onClick={() =>
                                  onViewProof({
                                    image: payroll.receiptImage!,
                                    empName,
                                    amount: payroll.netSalary,
                                    ref:
                                      payroll.transactionRef ||
                                      `PAY-${payroll.id.slice(-5).toUpperCase()}`,
                                    channel: payroll.paymentMethod || 'Mobile/Bank Transfer',
                                  })
                                }
                                title="View Uploaded Transfer Screenshot"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-700 dark:text-[#eab308] bg-amber-50 dark:bg-[#141b2b] hover:bg-amber-100 dark:hover:bg-[#1e273b] border border-amber-200 dark:border-[#283044] rounded-lg transition-colors cursor-pointer"
                              >
                                <ImageIcon className="w-3.5 h-3.5" />
                                Screenshot
                              </button>
                            )}

                            <button
                              onClick={() => onViewSlip(payroll)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-[#141b2b] hover:bg-gray-200 dark:hover:bg-[#1e273b] rounded-lg transition-colors cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
                              View Slip
                            </button>
                          </>
                        )}

                        <button
                          onClick={() => onViewSlip(payroll)}
                          title="Full Details"
                          className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#141b2b] rounded-lg transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
