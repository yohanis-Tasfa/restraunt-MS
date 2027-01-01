import { Edit2, X } from 'lucide-react';
import type { AppUser, Role } from '../../api/users';
import type { EditUserFormState } from './types';

interface EditUserModalProps {
  open: boolean;
  user: AppUser | null;
  editFormData: EditUserFormState;
  setEditFormData: React.Dispatch<React.SetStateAction<EditUserFormState>>;
  roles: Role[];
  actionLoading: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function EditUserModal({
  open,
  user,
  editFormData,
  setEditFormData,
  roles,
  actionLoading,
  onClose,
  onSubmit,
}: EditUserModalProps) {
  if (!open || !user) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#0d111a] rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-gray-100 dark:border-[#283044]">
        <div className="px-6 py-4 flex items-center justify-between border-b border-gray-200 dark:border-[#283044] shrink-0">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Edit2 className="w-5 h-5 text-amber-600 dark:text-[#eab308]" />
            Edit User Details
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  First Name *
                </label>
                <input
                  type="text"
                  required
                  value={editFormData.firstName}
                  onChange={(e) => setEditFormData({ ...editFormData, firstName: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Last Name *
                </label>
                <input
                  type="text"
                  required
                  value={editFormData.lastName}
                  onChange={(e) => setEditFormData({ ...editFormData, lastName: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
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
                value={editFormData.email}
                onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Username
                </label>
                <input
                  type="text"
                  value={editFormData.username}
                  onChange={(e) => setEditFormData({ ...editFormData, username: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-xl focus:ring-2 focus:ring-amber-500 outline-none font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Phone
                </label>
                <input
                  type="tel"
                  value={editFormData.phone}
                  onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Role *
                </label>
                <select
                  required
                  value={editFormData.roleId}
                  onChange={(e) => setEditFormData({ ...editFormData, roleId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-[#283044] rounded-xl focus:ring-2 focus:ring-amber-500 outline-none bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white"
                >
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
                {editFormData.phone && (
                  <button
                    type="button"
                    onClick={() =>
                      setEditFormData({
                        ...editFormData,
                        bankProvider: 'Telebirr',
                        bankAccountNumber: editFormData.phone,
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
                    value={editFormData.bankProvider}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, bankProvider: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="Telebirr">Telebirr Mobile Money</option>
                    <option value="Commercial Bank of Ethiopia (CBE)">
                      Commercial Bank of Ethiopia (CBE)
                    </option>
                    <option value="Awash Bank">Awash Bank</option>
                    <option value="Bank of Abyssinia">Bank of Abyssinia (BOA)</option>
                    <option value="Dashen Bank">Dashen Bank</option>
                    <option value="Cash">Cash in Hand</option>
                    <option value="Other">Other Wallet / Bank</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-0.5">
                    Account / Mobile Number
                  </label>
                  <input
                    type="text"
                    value={editFormData.bankAccountNumber}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, bankAccountNumber: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                    placeholder="e.g. 0912345678 or 100012345678"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-gray-200 dark:border-[#283044]">
                <div>
                  <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-0.5">
                    Staff Code
                  </label>
                  <input
                    type="text"
                    value={editFormData.employeeCode}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, employeeCode: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg outline-none font-mono"
                    placeholder="EMP-101"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-0.5">
                    Base Monthly Salary (ETB)
                  </label>
                  <input
                    type="number"
                    value={editFormData.salary}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, salary: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#0d111a] text-gray-900 dark:text-[#eab308] border border-gray-300 dark:border-[#283044] rounded-lg outline-none font-semibold"
                    placeholder="10000"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="px-6 py-3.5 border-t border-gray-200 dark:border-[#283044] flex justify-end gap-2 shrink-0 bg-white dark:bg-[#0d111a]">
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
              {actionLoading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
