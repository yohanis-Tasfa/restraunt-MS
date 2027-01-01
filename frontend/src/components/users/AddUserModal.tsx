import { UserPlus, X, Eye, EyeOff, Mail, Sparkles } from 'lucide-react';
import type { Role } from '../../api/users';
import type { UserFormState } from './types';

interface AddUserModalProps {
  open: boolean;
  formData: UserFormState;
  setFormData: React.Dispatch<React.SetStateAction<UserFormState>>;
  roles: Role[];
  showPassword: boolean;
  setShowPassword: (show: boolean) => void;
  actionLoading: boolean;
  generateRandomPassword: () => string;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function AddUserModal({
  open,
  formData,
  setFormData,
  roles,
  showPassword,
  setShowPassword,
  actionLoading,
  generateRandomPassword,
  onClose,
  onSubmit,
}: AddUserModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#0d111a] rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-gray-100 dark:border-[#283044]">
        <div className="p-5 border-b border-gray-200 dark:border-[#283044] flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-amber-600 dark:text-[#eab308]" />
              Add New User / Staff Member
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Create login credentials and assign access permissions
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 space-y-4 overflow-y-auto flex-1 min-h-0">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  First Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.firstName}
                  onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
                  placeholder="Malkitu"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Last Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.lastName}
                  onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
                  placeholder="Tasfa"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => {
                  const emailVal = e.target.value;
                  setFormData({
                    ...formData,
                    email: emailVal,
                    username: formData.username || emailVal.split('@')[0],
                  });
                }}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
                placeholder="malkitu@gmail.com"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Username (Login ID)
                </label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-xl focus:ring-2 focus:ring-amber-500 outline-none font-mono"
                  placeholder="malkitu"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
                  placeholder="+251 911 000 000"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Initial Password *
                </label>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, password: generateRandomPassword() })}
                  className="text-[11px] text-amber-600 dark:text-[#eab308] hover:underline font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" /> Generate Secure Password
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full pl-3 pr-10 py-2 text-sm bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-xl focus:ring-2 focus:ring-amber-500 outline-none font-mono"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  System Role *
                </label>
                <select
                  required
                  value={formData.roleId}
                  onChange={(e) => setFormData({ ...formData, roleId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-[#283044] rounded-xl focus:ring-2 focus:ring-amber-500 outline-none bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white"
                >
                  <option value="">Select Role</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-3.5 bg-gray-50 dark:bg-[#141b2b] rounded-xl border border-gray-200 dark:border-[#283044] space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                  <span>Payout & Bank Account (For Payroll Disbursal)</span>
                </label>
                {formData.phone && (
                  <button
                    type="button"
                    onClick={() =>
                      setFormData({
                        ...formData,
                        bankProvider: 'Telebirr',
                        bankAccountNumber: formData.phone,
                      })
                    }
                    className="text-[11px] text-amber-700 dark:text-[#eab308] hover:underline font-medium flex items-center gap-1 cursor-pointer"
                  >
                    Use Phone for Telebirr
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-0.5">
                    Bank / Wallet Provider
                  </label>
                  <select
                    value={formData.bankProvider}
                    onChange={(e) => setFormData({ ...formData, bankProvider: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="Telebirr">Telebirr Mobile Money</option>
                    <option value="Commercial Bank of Ethiopia (CBE)">
                      Commercial Bank of Ethiopia (CBE)
                    </option>
                    <option value="Awash Bank">Awash Bank</option>
                    <option value="Bank of Abyssinia">Bank of Abyssinia (BOA)</option>
                    <option value="Dashen Bank">Dashen Bank</option>
                    <option value="Cash in Hand">Cash in Hand</option>
                    <option value="Other">Other Wallet / Bank</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-0.5">
                    Account / Mobile Number
                  </label>
                  <input
                    type="text"
                    value={formData.bankAccountNumber}
                    onChange={(e) =>
                      setFormData({ ...formData, bankAccountNumber: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                    placeholder="e.g. 0912345678 or 100012345678"
                  />
                </div>
              </div>
              <p className="text-[10px] text-gray-500 dark:text-gray-400">
                Autofills during monthly payroll disbursals and records on official transfer receipts.
              </p>
            </div>

            <div className="p-3.5 bg-amber-50/60 dark:bg-[#141b2b] rounded-xl border border-amber-100 dark:border-amber-900/40 space-y-2.5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.enrollPayroll}
                  onChange={(e) => setFormData({ ...formData, enrollPayroll: e.target.checked })}
                  className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500 border-gray-300"
                />
                <span className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                  Also enroll as Salaried Employee in Payroll
                </span>
              </label>

              {formData.enrollPayroll && (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <label className="block text-[11px] font-medium text-amber-800 dark:text-amber-300 mb-0.5">
                      Employee Code
                    </label>
                    <input
                      type="text"
                      value={formData.employeeCode}
                      onChange={(e) => setFormData({ ...formData, employeeCode: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white border border-amber-200 dark:border-[#283044] rounded-lg outline-none font-mono"
                      placeholder="W1"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-amber-800 dark:text-amber-300 mb-0.5">
                      Base Salary (ETB)
                    </label>
                    <input
                      type="number"
                      value={formData.salary}
                      onChange={(e) =>
                        setFormData({ ...formData, salary: Number(e.target.value) })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white border border-amber-200 dark:border-[#283044] rounded-lg outline-none"
                      placeholder="10000"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-start gap-3 p-3.5 bg-blue-50/70 dark:bg-[#092233] border border-blue-200/80 dark:border-blue-900/50 rounded-xl">
              <input
                type="checkbox"
                id="sendEmailAdd"
                checked={formData.sendEmail}
                onChange={(e) => setFormData({ ...formData, sendEmail: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded border-blue-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <div className="flex-1">
                <label
                  htmlFor="sendEmailAdd"
                  className="text-xs font-bold text-blue-950 dark:text-blue-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Mail className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  Email login credentials to staff member
                </label>
                <p className="text-[11px] text-blue-700/80 dark:text-blue-300/80 mt-0.5 leading-relaxed">
                  Sends a welcome email with their login ID, temporary password, role info, and
                  direct link to the staff login portal.
                </p>
              </div>
            </div>
          </div>

          <div className="px-5 py-3.5 border-t border-gray-200 dark:border-[#283044] flex justify-end gap-2 shrink-0 bg-white dark:bg-[#0d111a]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 dark:border-[#283044] text-gray-700 dark:text-gray-300 text-sm font-medium rounded-xl hover:bg-gray-50 dark:hover:bg-[#141b2b] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading}
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold rounded-xl shadow-sm transition disabled:opacity-50 cursor-pointer"
            >
              {actionLoading ? 'Creating User...' : 'Create Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
