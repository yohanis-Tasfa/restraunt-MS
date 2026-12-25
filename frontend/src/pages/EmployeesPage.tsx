import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Users,
  UserPlus,
  Search,
  Filter,
  Edit2,
  Trash2,
  Eye,
  Mail,
  Phone,
  Calendar,
  DollarSign,
  Building2,
  Briefcase,
  X,
  Shield,
  Banknote,
  CheckCircle2,
  Clock,
  Printer,
  FileText,
  AlertCircle,
  Plus,
  Upload,
  Image as ImageIcon,
  Camera,
} from 'lucide-react';
import {
  PayPayrollModal,
  TransferProofViewerModal,
  ProcessPayrollModal,
  PayslipModal,
} from '../components/employees/PayrollModals';
import {
  AddEmployeeModal,
  EditEmployeeModal,
  ViewEmployeeModal,
} from '../components/employees/EmployeeModals';
import {
  employeesApi,
  type Employee,
  type Payroll,
  type CreateEmployeeData,
  type UpdateEmployeeData,
} from '../api/employees';
import {
  getStoredPayrolls,
  saveStoredPayrolls,
  recordExpenseFromPaidPayroll,
  generateSampleTransferProof,
} from '../utils/mockPersistence';
import { useAuthStore } from '../store/authStore';
import { useDemoModeStore } from '../store/demoModeStore';
import apiClient from '../api/client';

interface Role {
  id: string;
  name: string;
}

interface Branch {
  id: string;
  name: string;
}

interface EmployeesPageProps {
  defaultTab?: 'employees' | 'payroll';
}

export default function EmployeesPage({ defaultTab }: EmployeesPageProps) {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const { user } = useAuthStore();
  const { isDemoMode } = useDemoModeStore();

  // Tab State: staff directory vs payroll & salaries
  const initialTab =
    defaultTab ||
    (location.pathname.includes('payroll') || searchParams.get('tab') === 'payroll'
      ? 'payroll'
      : 'employees');
  const [activeTab, setActiveTab] = useState<'employees' | 'payroll'>(initialTab);

  // Staff Directory state
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);

  // Payroll state
  const [payrolls, setPayrolls] = useState<Payroll[]>(() => (isDemoMode ? getStoredPayrolls() : []));
  const [payrollSearch, setPayrollSearch] = useState('');
  const [payrollStatusFilter, setPayrollStatusFilter] = useState('');
  const [payrollPeriodFilter, setPayrollPeriodFilter] = useState('');
  const [showProcessModal, setShowProcessModal] = useState(false);
  const [showSlipModal, setShowSlipModal] = useState(false);
  const [selectedPayroll, setSelectedPayroll] = useState<Payroll | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Disbursal & Transfer Screenshot Modal State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [payingPayroll, setPayingPayroll] = useState<Payroll | null>(null);
  const [paymentChannel, setPaymentChannel] = useState('Telebirr Mobile Transfer');
  const [destinationAccount, setDestinationAccount] = useState('');
  const [autoFilledFromProfile, setAutoFilledFromProfile] = useState(false);
  const [transactionRef, setTransactionRef] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [receiptImage, setReceiptImage] = useState<string>('');

  // Transfer Proof Viewer Modal State
  const [showProofViewerModal, setShowProofViewerModal] = useState(false);
  const [viewingProof, setViewingProof] = useState<{
    image: string;
    empName: string;
    amount: number;
    ref: string;
    channel: string;
  } | null>(null);

  // Process Payroll Form State
  const [processForm, setProcessForm] = useState({
    employeeId: '',
    period: new Date().toISOString().slice(0, 7), // "YYYY-MM"
    basicSalary: 0,
    allowances: 0,
    overtime: 0,
    deductions: 0,
    notes: '',
  });

  // Form state for add/edit employee
  const [formData, setFormData] = useState<Partial<CreateEmployeeData>>({
    employmentType: 'FULL_TIME',
    salary: 0,
  });

  const departments = [
    'Kitchen',
    'Service',
    'Management',
    'Finance',
    'HR',
    'Maintenance',
    'Security',
  ];

  const employmentTypes = [
    { value: 'FULL_TIME', label: 'Full Time' },
    { value: 'PART_TIME', label: 'Part Time' },
    { value: 'CONTRACT', label: 'Contract' },
    { value: 'INTERN', label: 'Intern' },
  ];

  const statuses = [
    { value: 'ACTIVE', label: 'Active', color: 'bg-green-100 text-green-800' },
    { value: 'ON_LEAVE', label: 'On Leave', color: 'bg-yellow-100 text-yellow-800' },
    { value: 'SUSPENDED', label: 'Suspended', color: 'bg-red-100 text-red-800' },
    { value: 'TERMINATED', label: 'Terminated', color: 'bg-gray-100 text-gray-800' },
  ];

  useEffect(() => {
    loadEmployees();
    loadRoles();
    loadBranches();
  }, [searchTerm, departmentFilter, statusFilter]);

  // Sync tab if URL changes
  useEffect(() => {
    if (location.pathname.includes('payroll') || searchParams.get('tab') === 'payroll') {
      setActiveTab('payroll');
    }
  }, [location.pathname, location.search]);

  // Load and listen to payroll updates
  useEffect(() => {
    loadPayrolls();

    if (!isDemoMode) return;
    const handleStorageChange = () => {
      setPayrolls(getStoredPayrolls());
    };

    window.addEventListener('rms_storage_change', handleStorageChange);
    return () => window.removeEventListener('rms_storage_change', handleStorageChange);
  }, [isDemoMode]);

  const loadPayrolls = async () => {
    if (isDemoMode) {
      setPayrolls(getStoredPayrolls());
      return;
    }
    try {
      const res = await employeesApi.getPayrolls();
      setPayrolls(res?.payrolls || []);
    } catch (err) {
      console.error('Error loading payrolls:', err);
      setPayrolls([]);
    }
  };

  const loadEmployees = async () => {
    try {
      setLoading(true);
      const data = await employeesApi.getEmployees({
        search: searchTerm || undefined,
        department: departmentFilter || undefined,
        status: statusFilter || undefined,
      });
      if (data && data.employees) {
        setEmployees(data.employees);
      } else {
        setEmployees([]);
      }
    } catch (error) {
      console.error('Error loading employees:', error);
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  };

  const loadRoles = async () => {
    try {
      const result: any = await apiClient.get('/users/roles/all');
      setRoles(result?.data || result || []);
    } catch (error) {
      console.error('Error loading roles:', error);
      setRoles([]);
    }
  };

  const loadBranches = async () => {
    try {
      const result: any = await apiClient.get('/branches');
      if (Array.isArray(result?.data?.data)) {
        setBranches(result.data.data);
      } else if (Array.isArray(result?.data)) {
        setBranches(result.data);
      } else {
        setBranches([]);
      }
    } catch (error) {
      console.error('Error loading branches:', error);
      setBranches([]);
    }
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!formData.hireDate) {
        alert('Hire Date is required');
        return;
      }
      const cleanedData = {
        ...formData,
        branchId: formData.branchId || undefined,
        restaurantId: formData.restaurantId || undefined,
      };

      await employeesApi.createEmployee(cleanedData as CreateEmployeeData);
      setShowAddModal(false);
      setFormData({ employmentType: 'FULL_TIME', salary: 0 });
      loadEmployees();
    } catch (error: any) {
      console.error('Error creating employee:', error);
      alert(`Failed to create employee: ${error.response?.data?.error || error.message}`);
    }
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) return;
    try {
      await employeesApi.updateEmployee(selectedEmployee.id, formData as UpdateEmployeeData);
      setShowEditModal(false);
      setSelectedEmployee(null);
      setFormData({ employmentType: 'FULL_TIME', salary: 0 });
      loadEmployees();
    } catch (error) {
      console.error('Error updating employee:', error);
    }
  };

  const handleDeleteEmployee = async (id: string) => {
    if (!confirm('Are you sure you want to delete this employee?')) return;
    try {
      await employeesApi.deleteEmployee(id);
      loadEmployees();
    } catch (error) {
      console.error('Error deleting employee:', error);
    }
  };

  const openEditModal = (employee: Employee) => {
    setSelectedEmployee(employee);
    setFormData({
      firstName: employee.user.firstName,
      lastName: employee.user.lastName,
      email: employee.user.email,
      phone: employee.user.phone || '',
      department: employee.department,
      position: employee.position,
      employmentType: employee.employmentType,
      salary: employee.salary,
      status: employee.status,
      emergencyContact: employee.emergencyContact || '',
      emergencyPhone: employee.emergencyPhone || '',
      bankAccount: employee.bankAccount || '',
      taxNumber: employee.taxNumber || '',
    });
    setShowEditModal(true);
  };

  const formatCurrency = (amount: number) => {
    return `Br ${(amount || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-ET', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = statuses.find((s) => s.value === status);
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusConfig?.color}`}>
        {statusConfig?.label}
      </span>
    );
  };

  // --- DISBURSAL & TRANSFER SCREENSHOT ACTIONS ---

  const openPaymentModal = (payroll: Payroll) => {
    const defaultTxn = `TXN-${Date.now().toString().slice(-6)}`;
    setPayingPayroll(payroll);

    // Look up saved bank account from employee profile
    const emp = employees.find(
      (e) => e.id === payroll.employeeId || e.id === payroll.employee?.id
    );
    const profileBank =
      payroll.employee?.bankAccount ||
      emp?.bankAccount ||
      (emp as any)?.user?.bankAccount ||
      '';

    if (profileBank && profileBank.trim()) {
      setDestinationAccount(profileBank.trim());
      setAutoFilledFromProfile(true);

      const lower = profileBank.toLowerCase();
      if (lower.includes('cbe') || profileBank.startsWith('1000')) {
        setPaymentChannel('Commercial Bank of Ethiopia (CBE) Direct');
      } else if (
        lower.includes('telebirr') ||
        profileBank.startsWith('09') ||
        profileBank.startsWith('07') ||
        profileBank.startsWith('+251')
      ) {
        setPaymentChannel('Telebirr Mobile Transfer');
      } else if (lower.includes('awash')) {
        setPaymentChannel('Awash Bank (Awash Pay)');
      } else if (lower.includes('abyssinia') || lower.includes('boa')) {
        setPaymentChannel('Bank of Abyssinia (BOA)');
      } else if (lower.includes('cash')) {
        setPaymentChannel('Cash in Hand');
      } else {
        setPaymentChannel('Telebirr Mobile Transfer');
      }
    } else {
      const fallbackPhone = payroll.employee?.user?.phone || emp?.user?.phone;
      if (fallbackPhone) {
        setDestinationAccount(`Telebirr: ${fallbackPhone}`);
        setAutoFilledFromProfile(true);
      } else {
        setDestinationAccount('');
        setAutoFilledFromProfile(false);
      }
      setPaymentChannel('Telebirr Mobile Transfer');
    }

    setTransactionRef(defaultTxn);
    setPaymentNotes('Monthly salary payout disbursed');
    setReceiptImage('');
    setShowPaymentModal(true);
  };

  const handleScreenshotFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setReceiptImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGenerateSampleScreenshot = () => {
    if (!payingPayroll) return;
    const empName = payingPayroll.employee?.user
      ? `${payingPayroll.employee.user.firstName} ${payingPayroll.employee.user.lastName}`
      : 'Staff Member';
    const sampleImage = generateSampleTransferProof(
      empName,
      payingPayroll.netSalary,
      paymentChannel,
      transactionRef || `TXN-${Date.now().toString().slice(-6)}`,
      destinationAccount || undefined
    );
    setReceiptImage(sampleImage);
  };

  const handleConfirmDisbursal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingPayroll) return;

    try {
      const nowIso = new Date().toISOString();
      const empName = payingPayroll.employee?.user
        ? `${payingPayroll.employee.user.firstName} ${payingPayroll.employee.user.lastName}`
        : 'Employee';

      const targetAccount = destinationAccount.trim() || 'Direct Disbursal';

      if (isDemoMode) {
        const finalProofImage =
          receiptImage ||
          generateSampleTransferProof(
            empName,
            payingPayroll.netSalary,
            paymentChannel,
            transactionRef || `PAY-${payingPayroll.id.slice(-5).toUpperCase()}`,
            targetAccount
          );

        const updatedPayroll: Payroll = {
          ...payingPayroll,
          status: 'PAID',
          paidAt: nowIso,
          paymentMethod: `${paymentChannel} (${targetAccount})`,
          transactionRef: transactionRef || `TXN-${payingPayroll.id.slice(-5).toUpperCase()}`,
          receiptImage: finalProofImage,
          transferProofUrl: finalProofImage,
          notes: paymentNotes || `Paid to ${targetAccount}`,
        };

        const updatedList = payrolls.map((p) => (p.id === payingPayroll.id ? updatedPayroll : p));
        setPayrolls(updatedList);
        saveStoredPayrolls(updatedList);
        recordExpenseFromPaidPayroll(updatedPayroll, user);

        setShowPaymentModal(false);
        setPayingPayroll(null);
        setToastMessage(
          `Payroll for ${empName} marked as PAID! ${formatCurrency(payingPayroll.netSalary)} & transfer screenshot recorded in Expenses. (Demo)`
        );
        setTimeout(() => setToastMessage(null), 4000);
        return;
      }

      await employeesApi.updatePayrollStatus(payingPayroll.id, 'PAID');
      await loadPayrolls();

      setShowPaymentModal(false);
      setPayingPayroll(null);
      setToastMessage(`Payroll for ${empName} marked as PAID (${formatCurrency(payingPayroll.netSalary)}).`);
      setTimeout(() => setToastMessage(null), 4000);
    } catch (error: any) {
      console.error('Error confirming disbursal:', error);
      alert(`Failed to update payroll status: ${error?.response?.data?.error || error?.message}`);
    }
  };

  const openProcessModalForEmployee = (employee?: Employee) => {
    const targetEmp = employee || employees[0];
    const initialBase = targetEmp ? targetEmp.salary : 0;
    setProcessForm({
      employeeId: targetEmp ? targetEmp.id : '',
      period: new Date().toISOString().slice(0, 7),
      basicSalary: initialBase,
      allowances: 0,
      overtime: 0,
      deductions: 0,
      notes: 'Monthly standard salary payout',
    });
    setShowProcessModal(true);
  };

  const handleProcessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!processForm.employeeId) {
        alert('Please select an employee');
        return;
      }

      const netSalary =
        Number(processForm.basicSalary) +
        Number(processForm.allowances || 0) +
        Number(processForm.overtime || 0) -
        Number(processForm.deductions || 0);

      if (isDemoMode) {
        const empObj = employees.find((emp) => emp.id === processForm.employeeId);
        const newSlip: Payroll = {
          id: `pay-${Date.now().toString().slice(-5)}`,
          employeeId: processForm.employeeId,
          period: new Date(`${processForm.period}-01T00:00:00.000Z`).toISOString(),
          basicSalary: Number(processForm.basicSalary),
          allowances: Number(processForm.allowances || 0),
          overtime: Number(processForm.overtime || 0),
          deductions: Number(processForm.deductions || 0),
          netSalary,
          status: 'PENDING',
          notes: processForm.notes,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          employee: {
            id: empObj?.id || processForm.employeeId,
            employeeCode: empObj?.employeeCode || 'EMP',
            user: {
              firstName: empObj?.user?.firstName || 'Staff',
              lastName: empObj?.user?.lastName || 'Member',
              email: empObj?.user?.email || 'staff@rms.com',
            },
          },
        };
        const updated = [newSlip, ...payrolls];
        setPayrolls(updated);
        saveStoredPayrolls(updated);
        setShowProcessModal(false);
        setToastMessage(
          `Payroll slip created for ${newSlip.employee?.user.firstName} ${newSlip.employee?.user.lastName} (${formatCurrency(netSalary)}) (Demo)`
        );
        setTimeout(() => setToastMessage(null), 4000);
        return;
      }

      await employeesApi.createPayroll({
        employeeId: processForm.employeeId,
        period: new Date(`${processForm.period}-01T00:00:00.000Z`).toISOString(),
        basicSalary: Number(processForm.basicSalary),
        allowances: Number(processForm.allowances || 0),
        deductions: Number(processForm.deductions || 0),
        overtime: Number(processForm.overtime || 0),
        notes: processForm.notes,
      });
      await loadPayrolls();
      setShowProcessModal(false);
      setToastMessage(`Payroll slip created (${formatCurrency(netSalary)}).`);
      setTimeout(() => setToastMessage(null), 4000);
    } catch (error: any) {
      console.error('Error creating payroll slip:', error);
      alert(`Failed to create payroll: ${error?.response?.data?.error || error?.message}`);
    }
  };

  // Payroll Metrics & Filtering
  const filteredPayrolls = payrolls.filter((p) => {
    const q = payrollSearch.toLowerCase().trim();
    const empName = `${p.employee?.user?.firstName || ''} ${p.employee?.user?.lastName || ''}`.toLowerCase();
    const empCode = (p.employee?.employeeCode || '').toLowerCase();
    const slipId = p.id.toLowerCase();
    const notes = (p.notes || '').toLowerCase();

    const matchesSearch =
      !q || empName.includes(q) || empCode.includes(q) || slipId.includes(q) || notes.includes(q);
    const matchesStatus = !payrollStatusFilter || p.status === payrollStatusFilter;
    const matchesPeriod = !payrollPeriodFilter || (p.period && p.period.startsWith(payrollPeriodFilter));

    return matchesSearch && matchesStatus && matchesPeriod;
  });

  const totalPayrollAmount = payrolls.reduce((sum, p) => sum + (p.netSalary || 0), 0);
  const pendingPayrolls = payrolls.filter((p) => p.status === 'PENDING' || p.status === 'APPROVED');
  const pendingDisbursalAmount = pendingPayrolls.reduce((sum, p) => sum + (p.netSalary || 0), 0);
  const paidPayrolls = payrolls.filter((p) => p.status === 'PAID');
  const paidOutAmount = paidPayrolls.reduce((sum, p) => sum + (p.netSalary || 0), 0);

  return (
    <div className="p-3 sm:p-5 lg:p-6 w-full max-w-full">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-emerald-700 text-white px-5 py-3 rounded-lg shadow-xl text-sm font-medium animate-in fade-in slide-in-from-top-4">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span>{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="ml-3 hover:opacity-80">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Payroll &amp; Salary Management</h1>
            <p className="text-gray-600 dark:text-gray-400 text-sm mt-0.5">
              Track monthly employee payroll, attach transfer screenshots, and sync with Expenses
            </p>
          </div>

          <button
            onClick={() => openProcessModalForEmployee()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium text-sm shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Process Monthly Payroll
          </button>
        </div>
      </div>

      {/* Payroll KPI Cards - 2x2 Grid on Mobile */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 mb-6">
            <div className="bg-white dark:bg-[#091a13] p-3.5 sm:p-5 rounded-xl border border-gray-200 dark:border-[#143225] shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider truncate">
                  Monthly Payroll
                </span>
              </div>
              <p className="text-base sm:text-2xl font-bold text-gray-900 dark:text-[#00e676] mt-1 sm:mt-2 truncate">{formatCurrency(totalPayrollAmount)}</p>
              <p className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">{payrolls.length} payslips recorded</p>
            </div>

            <div className="bg-white dark:bg-[#091a13] p-3.5 sm:p-5 rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/20 dark:bg-amber-950/10 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider truncate">
                  Pending Disbursal
                </span>
              </div>
              <p className="text-base sm:text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1 sm:mt-2 truncate">
                {formatCurrency(pendingDisbursalAmount)}
              </p>
              <p className="text-[10px] sm:text-xs text-amber-700 dark:text-amber-300 mt-1 truncate">
                {pendingPayrolls.length} slip{pendingPayrolls.length === 1 ? '' : 's'} waiting
              </p>
            </div>

            <div className="bg-white dark:bg-[#091a13] p-3.5 sm:p-5 rounded-xl border border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/20 dark:bg-emerald-950/10 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-semibold text-emerald-700 dark:text-[#00e676] uppercase tracking-wider truncate">
                  Paid Out
                </span>
              </div>
              <p className="text-base sm:text-2xl font-bold text-emerald-600 dark:text-[#00e676] mt-1 sm:mt-2 truncate">{formatCurrency(paidOutAmount)}</p>
              <p className="text-[10px] sm:text-xs text-emerald-700 dark:text-emerald-300 mt-1 truncate">Recorded transfers</p>
            </div>

            <div className="bg-white dark:bg-[#091a13] p-3.5 sm:p-5 rounded-xl border border-gray-200 dark:border-[#143225] shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider truncate">
                  Staff Enrolled
                </span>
              </div>
              <p className="text-base sm:text-2xl font-bold text-gray-900 dark:text-white mt-1 sm:mt-2">{employees.length || 4}</p>
              <p className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">Active staff</p>
            </div>
          </div>

          {/* Payroll Slips Table with Integrated Toolbar */}
          <div className="bg-white dark:bg-[#091a13] rounded-lg shadow-sm border border-gray-200 dark:border-[#143225] overflow-hidden">
            {/* Integrated Toolbar inside the table card */}
            <div className="px-4 py-3 border-b border-gray-200 dark:border-[#143225] bg-white dark:bg-[#091a13] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">Payroll Records</h3>
                <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-[#0c2219] text-gray-600 dark:text-gray-300 font-medium">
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
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-emerald-500 placeholder-gray-400 dark:placeholder-gray-500"
                  />
                </div>

                <select
                  value={payrollStatusFilter}
                  onChange={(e) => setPayrollStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">All Statuses</option>
                  <option value="PENDING">Pending Disbursal</option>
                  <option value="PAID">Disbursed (Paid)</option>
                </select>

                <select
                  value={payrollPeriodFilter}
                  onChange={(e) => setPayrollPeriodFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-emerald-500"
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
                    className="px-2.5 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white bg-gray-100 dark:bg-[#0c2219] hover:bg-gray-200 dark:hover:bg-[#12281d] rounded-lg transition-colors cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {filteredPayrolls.length === 0 ? (
              <div className="p-12 text-center">
                <Banknote className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">No payroll records found</h3>
                <p className="text-gray-600 dark:text-gray-400 mb-4 text-sm">
                  Generate monthly payslips to disburse staff salaries and track payroll expenses.
                </p>
                <button
                  onClick={() => openProcessModalForEmployee()}
                  className="px-5 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 text-sm font-medium cursor-pointer"
                >
                  + Process Monthly Payroll
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full divide-y divide-gray-200 dark:divide-[#143225]">
                  <thead className="bg-gray-50 dark:bg-[#071a12]">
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
                  <tbody className="bg-white dark:bg-[#091a13] divide-y divide-gray-200 dark:divide-[#143225]">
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
                        <tr key={payroll.id} className="hover:bg-gray-50 dark:hover:bg-[#0c2f21]/30 transition-colors">
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="font-mono text-xs font-bold text-gray-900 dark:text-white">
                              PAY-{payroll.id.slice(-5).toUpperCase()}
                            </div>
                            <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{periodLabel}</div>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="flex-shrink-0 h-9 w-9 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-[#00e676] rounded-full flex items-center justify-center font-bold text-xs">
                                {payroll.employee?.user?.firstName?.[0] || 'E'}
                                {payroll.employee?.user?.lastName?.[0] || ''}
                              </div>
                              <div className="ml-3">
                                <div className="text-sm font-medium text-gray-900 dark:text-white flex items-center gap-1.5">
                                  {empName}
                                  <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 dark:bg-[#0c2219] font-mono text-gray-600 dark:text-gray-300 font-semibold border border-transparent dark:border-[#143225]">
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

                          <td className="px-4 py-3.5 whitespace-nowrap text-sm text-emerald-700 dark:text-[#00e676] font-medium">
                            +{formatCurrency(allowancesOt)}
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap text-sm text-red-600 dark:text-red-400 font-medium">
                            -{formatCurrency(payroll.deductions || 0)}
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="text-base font-bold text-gray-900 dark:text-[#00e676]">
                              {formatCurrency(payroll.netSalary)}
                            </div>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap">
                            {payroll.status === 'PAID' ? (
                              <div>
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-[#00e676] border border-emerald-300 dark:border-emerald-800/60">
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
                                  onClick={() => openPaymentModal(payroll)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                                >
                                  <Camera className="w-4 h-4" />
                                  Pay &amp; Attach Proof
                                </button>
                              ) : (
                                <>
                                  {payroll.receiptImage && (
                                    <button
                                      onClick={() => {
                                        setViewingProof({
                                          image: payroll.receiptImage!,
                                          empName,
                                          amount: payroll.netSalary,
                                          ref: payroll.transactionRef || `PAY-${payroll.id.slice(-5).toUpperCase()}`,
                                          channel: payroll.paymentMethod || 'Mobile/Bank Transfer',
                                        });
                                        setShowProofViewerModal(true);
                                      }}
                                      title="View Uploaded Transfer Screenshot"
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-[#00e676] bg-emerald-50 dark:bg-[#0c2219] hover:bg-emerald-100 dark:hover:bg-[#123627] border border-emerald-200 dark:border-[#143225] rounded-lg transition-colors cursor-pointer"
                                    >
                                      <ImageIcon className="w-3.5 h-3.5" />
                                      Screenshot
                                    </button>
                                  )}

                                  <button
                                    onClick={() => {
                                      setSelectedPayroll(payroll);
                                      setShowSlipModal(true);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-[#0c2219] hover:bg-gray-200 dark:hover:bg-[#12281d] rounded-lg transition-colors cursor-pointer"
                                  >
                                    <FileText className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
                                    View Slip
                                  </button>
                                </>
                              )}

                              <button
                                onClick={() => {
                                  setSelectedPayroll(payroll);
                                  setShowSlipModal(true);
                                }}
                                title="Full Details"
                                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#0c2219] rounded-lg transition-colors cursor-pointer"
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

      <PayPayrollModal
        open={showPaymentModal}
        payroll={payingPayroll}
        isDemoMode={isDemoMode}
        paymentChannel={paymentChannel}
        setPaymentChannel={setPaymentChannel}
        transactionRef={transactionRef}
        setTransactionRef={setTransactionRef}
        destinationAccount={destinationAccount}
        setDestinationAccount={setDestinationAccount}
        autoFilledFromProfile={autoFilledFromProfile}
        setAutoFilledFromProfile={setAutoFilledFromProfile}
        receiptImage={receiptImage}
        setReceiptImage={setReceiptImage}
        paymentNotes={paymentNotes}
        setPaymentNotes={setPaymentNotes}
        formatCurrency={formatCurrency}
        onGenerateSampleScreenshot={handleGenerateSampleScreenshot}
        onScreenshotFileChange={handleScreenshotFileChange}
        onSubmit={handleConfirmDisbursal}
        onClose={() => {
          setShowPaymentModal(false);
          setPayingPayroll(null);
        }}
      />

      <TransferProofViewerModal
        open={showProofViewerModal}
        proof={viewingProof}
        formatCurrency={formatCurrency}
        onClose={() => {
          setShowProofViewerModal(false);
          setViewingProof(null);
        }}
      />

      <ProcessPayrollModal
        open={showProcessModal}
        employees={employees}
        processForm={processForm}
        setProcessForm={setProcessForm}
        formatCurrency={formatCurrency}
        onClose={() => setShowProcessModal(false)}
        onSubmit={handleProcessSubmit}
      />

      <PayslipModal
        open={showSlipModal}
        payroll={selectedPayroll}
        formatCurrency={formatCurrency}
        onClose={() => {
          setShowSlipModal(false);
          setSelectedPayroll(null);
        }}
        onViewProof={(proof) => {
          setViewingProof(proof);
          setShowProofViewerModal(true);
        }}
        onOpenPayment={openPaymentModal}
      />

      <AddEmployeeModal
        open={showAddModal}
        formData={formData}
        setFormData={setFormData}
        roles={roles}
        branches={branches}
        departments={departments}
        employmentTypes={employmentTypes}
        onClose={() => {
          setShowAddModal(false);
          setFormData({ employmentType: 'FULL_TIME', salary: 0 });
        }}
        onSubmit={handleAddEmployee}
      />

      <EditEmployeeModal
        open={showEditModal}
        employee={selectedEmployee}
        formData={formData}
        setFormData={setFormData}
        departments={departments}
        statuses={statuses}
        onClose={() => {
          setShowEditModal(false);
          setSelectedEmployee(null);
          setFormData({ employmentType: 'FULL_TIME', salary: 0 });
        }}
        onSubmit={handleUpdateEmployee}
      />

      <ViewEmployeeModal
        open={showViewModal}
        employee={selectedEmployee}
        formatCurrency={formatCurrency}
        onClose={() => {
          setShowViewModal(false);
          setSelectedEmployee(null);
        }}
        onEdit={openEditModal}
      />
    </div>
  );
}
