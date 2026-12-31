import { Edit2, X } from 'lucide-react';
import type { CreateEmployeeData, Employee } from '../../api/employees';

interface OptionItem {
  value: string;
  label: string;
}

interface Role {
  id: string;
  name: string;
}

interface Branch {
  id: string;
  name: string;
}

interface AddEmployeeModalProps {
  open: boolean;
  formData: Partial<CreateEmployeeData>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<CreateEmployeeData>>>;
  roles: Role[];
  branches: Branch[];
  departments: string[];
  employmentTypes: OptionItem[];
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function AddEmployeeModal({
  open,
  formData,
  setFormData,
  roles,
  branches,
  departments,
  employmentTypes,
  onClose,
  onSubmit,
}: AddEmployeeModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#0d111a] rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border dark:border-[#283044]">
        <div className="sticky top-0 bg-white dark:bg-[#141b2b] border-b border-gray-200 dark:border-[#283044] px-6 py-4 flex items-center justify-between z-10">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Add New Employee</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div className="col-span-2">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                Personal Information
              </h3>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                First Name *
              </label>
              <input
                type="text"
                required
                value={formData.firstName || ''}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Last Name *
              </label>
              <input
                type="text"
                required
                value={formData.lastName || ''}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Email *
              </label>
              <input
                type="email"
                required
                value={formData.email || ''}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Phone
              </label>
              <input
                type="tel"
                value={formData.phone || ''}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="col-span-2 mt-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                Account Information
              </h3>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Username *
              </label>
              <input
                type="text"
                required
                value={formData.username || ''}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Password *
              </label>
              <input
                type="password"
                required
                value={formData.password || ''}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Role *
              </label>
              <select
                required
                value={formData.roleId || ''}
                onChange={(e) => setFormData({ ...formData, roleId: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              >
                <option value="" className="dark:bg-[#0d111a]">
                  Select Role
                </option>
                {roles.map((role) => (
                  <option key={role.id} value={role.id} className="dark:bg-[#0d111a]">
                    {role.name}
                  </option>
                ))}
              </select>
            </div>
            {branches.length > 1 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Branch
                </label>
                <select
                  value={formData.branchId || ''}
                  onChange={(e) => setFormData({ ...formData, branchId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
                >
                  <option value="" className="dark:bg-[#0d111a]">
                    Select Branch
                  </option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id} className="dark:bg-[#0d111a]">
                      {branch.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="col-span-2 mt-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                Employment Details
              </h3>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Employee Code *
              </label>
              <input
                type="text"
                required
                value={formData.employeeCode || ''}
                onChange={(e) => setFormData({ ...formData, employeeCode: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Department *
              </label>
              <select
                required
                value={formData.department || ''}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              >
                <option value="" className="dark:bg-[#0d111a]">
                  Select Department
                </option>
                {departments.map((dept) => (
                  <option key={dept} value={dept} className="dark:bg-[#0d111a]">
                    {dept}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Position *
              </label>
              <input
                type="text"
                required
                value={formData.position || ''}
                onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Employment Type *
              </label>
              <select
                required
                value={formData.employmentType}
                onChange={(e) =>
                  setFormData({ ...formData, employmentType: e.target.value as any })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              >
                {employmentTypes.map((type) => (
                  <option key={type.value} value={type.value} className="dark:bg-[#0d111a]">
                    {type.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Salary (ETB) *
              </label>
              <input
                type="number"
                required
                value={formData.salary}
                onChange={(e) =>
                  setFormData({ ...formData, salary: parseFloat(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500 font-semibold"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Hire Date *
              </label>
              <input
                type="date"
                required
                value={formData.hireDate || ''}
                onChange={(e) => setFormData({ ...formData, hireDate: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="col-span-2 mt-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                Banking &amp; Emergency
              </h3>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Bank Account Number
              </label>
              <input
                type="text"
                value={formData.bankAccount || ''}
                onChange={(e) => setFormData({ ...formData, bankAccount: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
                placeholder="e.g. 100012345678"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Emergency Contact
              </label>
              <input
                type="text"
                value={formData.emergencyContact || ''}
                onChange={(e) => setFormData({ ...formData, emergencyContact: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-200 dark:border-[#283044]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 dark:border-[#283044] text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-[#141b2b] text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] rounded-lg text-sm font-bold shadow-sm cursor-pointer"
            >
              Add Employee
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface EditEmployeeModalProps {
  open: boolean;
  employee: Employee | null;
  formData: Partial<CreateEmployeeData>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<CreateEmployeeData>>>;
  departments: string[];
  statuses: OptionItem[];
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function EditEmployeeModal({
  open,
  employee,
  formData,
  setFormData,
  departments,
  statuses,
  onClose,
  onSubmit,
}: EditEmployeeModalProps) {
  if (!open || !employee) return null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#0d111a] rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border dark:border-[#283044]">
        <div className="sticky top-0 bg-white dark:bg-[#141b2b] border-b border-gray-200 dark:border-[#283044] px-6 py-4 flex items-center justify-between z-10">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Edit Employee</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                First Name
              </label>
              <input
                type="text"
                value={formData.firstName || ''}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Last Name
              </label>
              <input
                type="text"
                value={formData.lastName || ''}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Email
              </label>
              <input
                type="email"
                value={formData.email || ''}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Phone
              </label>
              <input
                type="tel"
                value={formData.phone || ''}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Department
              </label>
              <select
                value={formData.department || ''}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              >
                {departments.map((dept) => (
                  <option key={dept} value={dept} className="dark:bg-[#0d111a]">
                    {dept}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Position
              </label>
              <input
                type="text"
                value={formData.position || ''}
                onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Monthly Salary (ETB)
              </label>
              <input
                type="number"
                value={formData.salary || 0}
                onChange={(e) =>
                  setFormData({ ...formData, salary: parseFloat(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500 font-semibold"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Status
              </label>
              <select
                value={formData.status || ''}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
              >
                {statuses.map((status) => (
                  <option key={status.value} value={status.value} className="dark:bg-[#0d111a]">
                    {status.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-200 dark:border-[#283044]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 dark:border-[#283044] text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-[#141b2b] text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] rounded-lg text-sm font-bold shadow-sm cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ViewEmployeeModalProps {
  open: boolean;
  employee: Employee | null;
  formatCurrency: (val: number) => string;
  onClose: () => void;
  onEdit: (emp: Employee) => void;
}

export function ViewEmployeeModal({
  open,
  employee,
  formatCurrency,
  onClose,
  onEdit,
}: ViewEmployeeModalProps) {
  if (!open || !employee) return null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#0d111a] rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border dark:border-[#283044]">
        <div className="sticky top-0 bg-white dark:bg-[#141b2b] border-b border-gray-200 dark:border-[#283044] px-6 py-4 flex items-center justify-between z-10">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Employee Details</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="p-6">
          <div className="flex items-center gap-4 mb-6 pb-6 border-b border-gray-200 dark:border-[#283044]">
            <div className="w-16 h-16 bg-amber-100 dark:bg-[#141b2b] rounded-full flex items-center justify-center text-amber-700 dark:text-[#eab308] font-bold text-xl">
              {employee.user.firstName[0]}
              {employee.user.lastName[0]}
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                {employee.user.firstName} {employee.user.lastName}
              </h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                {employee.position} &bull; {employee.department}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-gray-50 dark:bg-[#141b2b] p-4 rounded-lg border dark:border-[#283044]">
              <h4 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-2">
                Role &amp; Access
              </h4>
              <p className="text-sm font-medium text-gray-900 dark:text-white">
                {employee.user.role.name}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{employee.user.email}</p>
            </div>

            <div className="bg-gray-50 dark:bg-[#141b2b] p-4 rounded-lg border dark:border-[#283044]">
              <h4 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-2">
                Compensation
              </h4>
              <p className="text-lg font-bold text-gray-900 dark:text-[#eab308]">
                {formatCurrency(employee.salary)}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Monthly Basic</p>
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-200 dark:border-[#283044]">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 dark:border-[#283044] text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-[#141b2b] text-sm font-medium cursor-pointer"
            >
              Close
            </button>
            <button
              onClick={() => {
                onClose();
                onEdit(employee);
              }}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] rounded-lg text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <Edit2 className="w-4 h-4" />
              Edit Employee
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
