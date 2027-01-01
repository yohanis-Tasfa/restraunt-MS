import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { formatCurrency } from '../utils/format';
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
import { PayrollKpiCards } from '../components/employees/PayrollKpiCards';
import { PayrollRecordsTable } from '../components/employees/PayrollRecordsTable';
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

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!formData.hireDate) {
        alert('Hire Date is required');
        return;
      }
      const cleanedData = {
        ...formData,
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
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-amber-700 text-white px-5 py-3 rounded-lg shadow-xl text-sm font-medium animate-in fade-in slide-in-from-top-4">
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
            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-medium text-sm shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Process Monthly Payroll
          </button>
        </div>
      </div>

      {/* Payroll KPI Cards - 2x2 Grid on Mobile */}
      <PayrollKpiCards
        totalPayrollAmount={totalPayrollAmount}
        payrollCount={payrolls.length}
        pendingDisbursalAmount={pendingDisbursalAmount}
        pendingCount={pendingPayrolls.length}
        paidOutAmount={paidOutAmount}
        staffCount={employees.length}
      />

      {/* Payroll Slips Table with Integrated Toolbar */}
      <PayrollRecordsTable
        filteredPayrolls={filteredPayrolls}
        payrollSearch={payrollSearch}
        setPayrollSearch={setPayrollSearch}
        payrollStatusFilter={payrollStatusFilter}
        setPayrollStatusFilter={setPayrollStatusFilter}
        payrollPeriodFilter={payrollPeriodFilter}
        setPayrollPeriodFilter={setPayrollPeriodFilter}
        onProcessPayroll={() => openProcessModalForEmployee()}
        onOpenPayment={openPaymentModal}
        onViewProof={(proof) => {
          setViewingProof(proof);
          setShowProofViewerModal(true);
        }}
        onViewSlip={(payroll) => {
          setSelectedPayroll(payroll);
          setShowSlipModal(true);
        }}
      />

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
