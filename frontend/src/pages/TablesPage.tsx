import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tablesApi, TableStatus, type Table } from '../api/tables';
import { employeesApi, type Employee } from '../api/employees';
import { useAuthStore } from '../store/authStore';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import {
  TableFormModal,
  TableQRModal,
  WaiterAssignmentModal,
} from '../components/tables/TableModals';
import {
  Plus,
  Edit,
  Trash2,
  Users,
  CheckCircle,
  MoreVertical,
  QrCode,
  RefreshCw,
  UserCheck,
  UserMinus,
  ShoppingCart,
} from 'lucide-react';
import toast from 'react-hot-toast';

type TableFilter = 'all' | 'my' | 'available' | 'occupied' | 'unassigned';

function formatTableLabel(number: string): string {
  const trimmed = number.trim();
  return /^t\d/i.test(trimmed) ? trimmed : `Table ${trimmed}`;
}

function getStatusMeta(status: TableStatus) {
  switch (status) {
    case TableStatus.AVAILABLE:
      return {
        label: 'Available',
        accent: 'border-l-emerald-500',
        pill: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400',
      };
    case TableStatus.OCCUPIED:
      return {
        label: 'Occupied',
        accent: 'border-l-rose-500',
        pill: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400',
      };
    case TableStatus.RESERVED:
      return {
        label: 'Reserved',
        accent: 'border-l-blue-500',
        pill: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400',
      };
    case TableStatus.CLEANING:
      return {
        label: 'Cleaning',
        accent: 'border-l-amber-500',
        pill: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400',
      };
    default:
      return {
        label: status.replace('_', ' '),
        accent: 'border-l-gray-400',
        pill: 'bg-gray-100 text-gray-700 dark:bg-[#1e273b] dark:text-gray-300',
      };
  }
}

export default function TablesPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Role permissions
  const userRole = user?.role?.name || '';
  const isManager = userRole === 'Manager' || userRole === 'Owner' || userRole === 'Super Admin' || userRole === 'Admin';
  const isWaiter = userRole === 'Waiter';

  const [activeFilter, setActiveFilter] = useState<TableFilter>('all');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [isWaiterModalOpen, setIsWaiterModalOpen] = useState(false);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [selectedWaiterId, setSelectedWaiterId] = useState<string>('');
  const [formData, setFormData] = useState({
    number: '',
    capacity: '',
  });

  // Fetch tables
  const { data: tablesData, isLoading, refetch } = useQuery({
    queryKey: ['tables', user?.branch?.id],
    queryFn: () => tablesApi.getTables(user?.branch?.id),
    enabled: !!user?.branch?.id,
  });

  const tables = tablesData?.data || [];

  // Table accessibility:
  // - Managers / Admins see ALL tables
  // - Waiters see ONLY:
  //   1) Their own assigned tables (table.assignedWaiterId === user.id)
  //   2) Unassigned tables (open to all waiters)
  //   * Tables assigned to other waiters are NOT displayed.
  const accessibleTables = useMemo(() => {
    if (!isWaiter) return tables;
    return tables.filter(
      (table: Table) => !table.assignedWaiterId || table.assignedWaiterId === user?.id
    );
  }, [tables, isWaiter, user?.id]);

  // Fetch waiters (employees with waiter role) - only managers have access to manage employees
  const { data: employeesData } = useQuery({
    queryKey: ['employees', 'ACTIVE'],
    queryFn: () => employeesApi.getEmployees({ status: 'ACTIVE' }),
    enabled: isManager,
  });

  // Filter waiters from employees for assignment modal
  const waiters = (employeesData?.employees || []).filter(
    (emp: Employee) => {
      const roleName = emp.user?.role?.name?.toLowerCase() || '';
      const position = emp.position?.toLowerCase() || '';
      return (
        roleName.includes('waiter') ||
        roleName.includes('server') ||
        position.includes('waiter') ||
        position.includes('server')
      );
    }
  );

  // Statistics (based on accessible tables)
  const stats = useMemo(() => {
    return {
      total: accessibleTables.length,
      available: accessibleTables.filter((t: Table) => t.status === TableStatus.AVAILABLE).length,
      occupied: accessibleTables.filter((t: Table) => t.status === TableStatus.OCCUPIED).length,
      reserved: accessibleTables.filter((t: Table) => t.status === TableStatus.RESERVED).length,
      myTables: accessibleTables.filter((t: Table) => t.assignedWaiterId === user?.id).length,
      unassigned: accessibleTables.filter((t: Table) => !t.assignedWaiterId).length,
    };
  }, [accessibleTables, user?.id]);

  // Filtered & naturally sorted tables (T1, T2, ..., T9, T10)
  const filteredTables = useMemo(() => {
    return accessibleTables
      .filter((table: Table) => {
        if (activeFilter === 'my') return table.assignedWaiterId === user?.id;
        if (activeFilter === 'available') return table.status === TableStatus.AVAILABLE;
        if (activeFilter === 'occupied') return table.status === TableStatus.OCCUPIED;
        if (activeFilter === 'unassigned') return !table.assignedWaiterId;
        return true;
      })
      .sort((a: Table, b: Table) =>
        a.number.localeCompare(b.number, undefined, { numeric: true, sensitivity: 'base' })
      );
  }, [accessibleTables, activeFilter, user?.id]);

  // Create table mutation (Manager only)
  const createTableMutation = useMutation({
    mutationFn: tablesApi.createTable,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      toast.success('Table created successfully');
      setIsCreateModalOpen(false);
      setFormData({ number: '', capacity: '' });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create table');
    },
  });

  // Update table mutation (Manager only)
  const updateTableMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Table> }) =>
      tablesApi.updateTable(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      toast.success('Table updated successfully');
      setIsEditModalOpen(false);
      setSelectedTable(null);
      setFormData({ number: '', capacity: '' });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update table');
    },
  });

  // Delete table mutation (Manager only)
  const deleteTableMutation = useMutation({
    mutationFn: tablesApi.deleteTable,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      toast.success('Table deleted successfully');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to delete table');
    },
  });

  // Helper: patch a single table optimistically in the React Query cache
  const patchCachedTable = (tableId: string, patch: Partial<Table>) => {
    queryClient.setQueriesData<{ data: Table[]; pagination: any }>(
      { queryKey: ['tables'] },
      (old) =>
        old?.data
          ? {
              ...old,
              data: old.data.map((t) => (t.id === tableId ? { ...t, ...patch } : t)),
            }
          : old
    );
  };

  // Update table status mutation (Waiter & Manager) — optimistic for instant UI response
  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TableStatus }) =>
      tablesApi.updateTableStatus(id, status),
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: ['tables'] });
      const previous = queryClient.getQueriesData<{ data: Table[]; pagination: any }>({
        queryKey: ['tables'],
      });
      patchCachedTable(id, {
        status,
        ...(status === TableStatus.AVAILABLE ? { customerSessions: [] } : {}),
      });
      return { previous };
    },
    onSuccess: (updated, { id }) => {
      patchCachedTable(id, {
        status: updated.status,
        tablePin: updated.tablePin,
        ...(updated.status === TableStatus.AVAILABLE ? { customerSessions: [] } : {}),
      });
      toast.success('Table status updated');
    },
    onError: (error: any, _vars, context) => {
      context?.previous?.forEach(([key, value]) => {
        queryClient.setQueryData(key, value);
      });
      toast.error(error.response?.data?.message || 'Failed to update status');
    },
  });

  // Keep modal table synced with latest fetched table data (QR, PIN, waiter, status)
  const liveSelectedTable = useMemo(() => {
    if (!selectedTable) return null;
    return tables.find((t: Table) => t.id === selectedTable.id) ?? selectedTable;
  }, [tables, selectedTable]);

  // Generate QR code mutation (Manager only)
  const generateQRMutation = useMutation({
    mutationFn: tablesApi.generateQRCode,
    onSuccess: (updated) => {
      setSelectedTable((prev) =>
        prev && prev.id === updated.id
          ? { ...prev, qrCodeUrl: updated.qrCodeUrl, qrCodeData: updated.qrCodeData }
          : prev
      );
      queryClient.setQueriesData<{ data: Table[]; pagination: any }>(
        { queryKey: ['tables'] },
        (old) =>
          old?.data
            ? {
                ...old,
                data: old.data.map((t) =>
                  t.id === updated.id
                    ? { ...t, qrCodeUrl: updated.qrCodeUrl, qrCodeData: updated.qrCodeData }
                    : t
                ),
              }
            : old
      );
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      toast.success('QR code generated successfully');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to generate QR code');
    },
  });

  // Regenerate QR code mutation (Manager only)
  const regenerateQRMutation = useMutation({
    mutationFn: tablesApi.regenerateQRCode,
    onSuccess: (updated) => {
      setSelectedTable((prev) =>
        prev && prev.id === updated.id
          ? { ...prev, qrCodeUrl: updated.qrCodeUrl, qrCodeData: updated.qrCodeData }
          : prev
      );
      queryClient.setQueriesData<{ data: Table[]; pagination: any }>(
        { queryKey: ['tables'] },
        (old) =>
          old?.data
            ? {
                ...old,
                data: old.data.map((t) =>
                  t.id === updated.id
                    ? { ...t, qrCodeUrl: updated.qrCodeUrl, qrCodeData: updated.qrCodeData }
                    : t
                ),
              }
            : old
      );
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      toast.success('QR code regenerated successfully');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to regenerate QR code');
    },
  });

  // Rotate 4-digit PIN mutation
  const rotatePinMutation = useMutation({
    mutationFn: tablesApi.rotatePin,
    onSuccess: (updatedTable) => {
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      setSelectedTable((prev) =>
        prev && prev.id === updatedTable.id
          ? { ...prev, tablePin: updatedTable.tablePin }
          : prev
      );
      toast.success(`New Table ${updatedTable.number} PIN: ${updatedTable.tablePin}`);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to rotate table PIN');
    },
  });

  // Assign waiter mutation (Manager only)
  const assignWaiterMutation = useMutation({
    mutationFn: ({ tableId, waiterId }: { tableId: string; waiterId: string }) =>
      tablesApi.assignWaiter(tableId, waiterId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      toast.success('Waiter assigned successfully');
      setIsWaiterModalOpen(false);
      setSelectedTable(null);
      setSelectedWaiterId('');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to assign waiter');
    },
  });

  // Unassign waiter mutation (Manager only)
  const unassignWaiterMutation = useMutation({
    mutationFn: tablesApi.unassignWaiter,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      toast.success('Waiter unassigned successfully');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to unassign waiter');
    },
  });

  // Clear table & end active sessions in a single backend call (optimistic UI)
  const clearTableMutation = useMutation({
    mutationFn: (table: Table) =>
      tablesApi.updateTableStatus(table.id, TableStatus.AVAILABLE),
    onMutate: async (table) => {
      await queryClient.cancelQueries({ queryKey: ['tables'] });
      const previous = queryClient.getQueriesData<{ data: Table[]; pagination: any }>({
        queryKey: ['tables'],
      });
      patchCachedTable(table.id, {
        status: TableStatus.AVAILABLE,
        customerSessions: [],
      });
      return { previous };
    },
    onSuccess: (updated, table) => {
      patchCachedTable(table.id, {
        status: TableStatus.AVAILABLE,
        tablePin: updated.tablePin,
        customerSessions: [],
      });
      toast.success(`Table ${table.number} cleared and is now Available`);
    },
    onError: (error: any, _table, context) => {
      context?.previous?.forEach(([key, value]) => {
        queryClient.setQueryData(key, value);
      });
      toast.error(error.response?.data?.message || 'Failed to clear table');
    },
  });

  const handleCreateTable = () => {
    if (!isManager) {
      toast.error('Only managers can create tables');
      return;
    }
    if (!formData.number || !formData.capacity) {
      toast.error('Please fill all required fields');
      return;
    }

    createTableMutation.mutate({
      number: formData.number,
      capacity: parseInt(formData.capacity),
      branchId: user?.branch?.id || '',
    });
  };

  const handleEditTable = () => {
    if (!isManager) {
      toast.error('Only managers can edit table layouts');
      return;
    }
    if (!selectedTable || !formData.number || !formData.capacity) {
      toast.error('Please fill all required fields');
      return;
    }

    updateTableMutation.mutate({
      id: selectedTable.id,
      data: {
        number: formData.number,
        capacity: parseInt(formData.capacity),
      },
    });
  };

  const handleDeleteTable = (tableId: string) => {
    if (!isManager) {
      toast.error('Only managers can delete tables');
      return;
    }
    if (window.confirm('Are you sure you want to delete this table?')) {
      deleteTableMutation.mutate(tableId);
    }
  };

  const openEditModal = (table: Table) => {
    if (!isManager) return;
    setSelectedTable(table);
    setFormData({
      number: table.number,
      capacity: table.capacity.toString(),
    });
    setIsEditModalOpen(true);
  };

  const openQRModal = (table: Table) => {
    setSelectedTable(table);
    setIsQRModalOpen(true);
  };

  const openWaiterModal = (table: Table) => {
    if (!isManager) {
      toast.error('Only managers can assign waiters to tables');
      return;
    }
    setSelectedTable(table);
    setSelectedWaiterId(table.assignedWaiterId || '');
    setIsWaiterModalOpen(true);
  };

  const handleDownloadQR = async (tableId: string, tableNumber: string) => {
    try {
      const token = localStorage.getItem('token');
      const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
      const downloadUrl = `${baseUrl}/tables/${tableId}/qr-code/download`;

      const response = await fetch(downloadUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to download QR code');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `table-${tableNumber}-qr.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success('QR code downloaded');
    } catch (error: any) {
      console.error('Download error:', error);
      toast.error('Failed to download QR code');
    }
  };

  const handleAssignWaiter = () => {
    if (!isManager) {
      toast.error('Only managers can assign waiters');
      return;
    }
    if (!selectedTable || !selectedWaiterId) {
      toast.error('Please select a waiter');
      return;
    }
    assignWaiterMutation.mutate({
      tableId: selectedTable.id,
      waiterId: selectedWaiterId,
    });
  };

  if (isLoading) {
    return (
      <div className="p-4 sm:p-6 max-w-[1600px] mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-9 bg-gray-200 dark:bg-[#141b2b] rounded-lg w-40" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-18 bg-gray-200 dark:bg-[#141b2b] rounded-xl" />
            ))}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="h-36 bg-gray-200 dark:bg-[#141b2b] rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-[1600px] mx-auto text-gray-900 dark:text-gray-100">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
          {isWaiter ? 'My Tables' : 'Tables'}
        </h1>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="h-9 px-3 text-xs border-gray-200 dark:border-[#283044] bg-white dark:bg-[#0d111a] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#141b2b] gap-1.5 cursor-pointer"
            title="Refresh tables"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>

          {isWaiter && (
            <Button
              size="sm"
              onClick={() => navigate('/admin/pos')}
              className="h-9 px-3.5 bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] font-semibold text-xs gap-1.5 cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              Open POS
            </Button>
          )}

          {isManager && (
            <Button
              size="sm"
              onClick={() => setIsCreateModalOpen(true)}
              className="h-9 px-3.5 bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] font-semibold text-xs gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Table
            </Button>
          )}
        </div>
      </div>

      {/* Compact Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="px-4 py-3 rounded-xl bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044]">
          <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Total</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white leading-tight mt-0.5">{stats.total}</p>
        </div>

        <div className="px-4 py-3 rounded-xl bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044]">
          <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Available</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 leading-tight mt-0.5">{stats.available}</p>
        </div>

        <div className="px-4 py-3 rounded-xl bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044]">
          <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Occupied</p>
          <p className="text-2xl font-bold text-rose-600 dark:text-rose-400 leading-tight mt-0.5">{stats.occupied}</p>
        </div>

        <div className="px-4 py-3 rounded-xl bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044]">
          <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            {isWaiter ? 'My Assigned' : 'Unassigned'}
          </p>
          <p
            className={`text-2xl font-bold leading-tight mt-0.5 ${
              isWaiter ? 'text-blue-600 dark:text-blue-400' : 'text-amber-600 dark:text-[#eab308]'
            }`}
          >
            {isWaiter ? stats.myTables : stats.unassigned}
          </p>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          onClick={() => setActiveFilter('all')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
            activeFilter === 'all'
              ? 'bg-gray-900 dark:bg-[#1e273b] text-white dark:text-[#eab308]'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#141b2b]'
          }`}
        >
          All <span className="opacity-70 ml-0.5">{stats.total}</span>
        </button>

        {isWaiter && (
          <button
            onClick={() => setActiveFilter('my')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              activeFilter === 'my'
                ? 'bg-blue-600 text-white'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#141b2b]'
            }`}
          >
            My Tables <span className="opacity-70 ml-0.5">{stats.myTables}</span>
          </button>
        )}

        <button
          onClick={() => setActiveFilter('available')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
            activeFilter === 'available'
              ? 'bg-emerald-600 text-white'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#141b2b]'
          }`}
        >
          Available <span className="opacity-70 ml-0.5">{stats.available}</span>
        </button>

        <button
          onClick={() => setActiveFilter('occupied')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
            activeFilter === 'occupied'
              ? 'bg-rose-600 text-white'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#141b2b]'
          }`}
        >
          Occupied <span className="opacity-70 ml-0.5">{stats.occupied}</span>
        </button>

        <button
          onClick={() => setActiveFilter('unassigned')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
            activeFilter === 'unassigned'
              ? 'bg-amber-600 dark:bg-[#eab308] text-white dark:text-[#1a1203]'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#141b2b]'
          }`}
        >
          Unassigned <span className="opacity-70 ml-0.5">{stats.unassigned}</span>
        </button>
      </div>

      {/* Tables Grid */}
      {filteredTables.length === 0 ? (
        <Card className="p-12 text-center bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] rounded-xl">
          <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-[#141b2b] flex items-center justify-center mx-auto mb-3">
            <Users className="w-6 h-6 text-gray-400 dark:text-gray-500" />
          </div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-1">No tables found</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            {activeFilter === 'my'
              ? 'No tables are assigned to you yet.'
              : activeFilter === 'unassigned'
              ? 'All tables currently have an assigned waiter.'
              : 'No tables match the current filter.'}
          </p>
          {isManager && tables.length === 0 && (
            <Button
              size="sm"
              onClick={() => setIsCreateModalOpen(true)}
              className="bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] cursor-pointer"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              Add First Table
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {filteredTables.map((table: Table) => {
            const isAssignedToMe = isWaiter && table.assignedWaiterId === user?.id;
            const hasActiveSession = Boolean(table.customerSessions && table.customerSessions.length > 0);
            const isClearingThis =
              clearTableMutation.isPending && clearTableMutation.variables?.id === table.id;
            const isUpdatingThis =
              updateStatusMutation.isPending && updateStatusMutation.variables?.id === table.id;
            const isMenuOpen = openMenuId === table.id;
            const statusMeta = getStatusMeta(table.status);

            return (
              <div
                key={table.id}
                className={`relative flex flex-col justify-between gap-3 rounded-xl bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] border-l-[3px] ${statusMeta.accent} p-3.5 transition-colors hover:bg-gray-50/60 dark:hover:bg-[#141b2b]/80 ${
                  isAssignedToMe ? 'ring-1 ring-amber-500/40 dark:ring-[#eab308]/40' : ''
                }`}
              >
                {/* Row 1: Title, Status Pill & Overflow Menu */}
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-bold text-base text-gray-900 dark:text-white truncate">
                      {formatTableLabel(table.number)}
                    </span>
                    {hasActiveSession && (
                      <span
                        title="Active QR session"
                        className="relative flex h-2 w-2 shrink-0"
                      >
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500" />
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium leading-none ${statusMeta.pill}`}>
                      {statusMeta.label}
                    </span>

                    {isWaiter ? (
                      <button
                        onClick={() => openQRModal(table)}
                        title="QR Code & PIN"
                        className="p-1 rounded-md text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#1e273b] transition-colors cursor-pointer"
                      >
                        <QrCode className="w-4 h-4" />
                      </button>
                    ) : (
                      <div className="relative">
                        <button
                          onClick={() => setOpenMenuId(isMenuOpen ? null : table.id)}
                          aria-label="Table options"
                          className={`p-1 rounded-md transition-colors cursor-pointer ${
                            isMenuOpen
                              ? 'bg-gray-100 dark:bg-[#1e273b] text-gray-900 dark:text-white'
                              : 'text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#1e273b]'
                          }`}
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {isMenuOpen && (
                          <>
                            <div
                              className="fixed inset-0 z-20"
                              onClick={() => setOpenMenuId(null)}
                            />
                            <div className="absolute right-0 top-8 z-30 w-44 rounded-xl bg-white dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] shadow-lg py-1">
                              <button
                                onClick={() => {
                                  setOpenMenuId(null);
                                  openEditModal(table);
                                }}
                                className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-gray-50 dark:hover:bg-[#1e273b] flex items-center gap-2 text-gray-700 dark:text-gray-200 cursor-pointer"
                              >
                                <Edit className="w-3.5 h-3.5 text-blue-500" />
                                Edit Table
                              </button>
                              <button
                                onClick={() => {
                                  setOpenMenuId(null);
                                  openQRModal(table);
                                }}
                                className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-gray-50 dark:hover:bg-[#1e273b] flex items-center gap-2 text-gray-700 dark:text-gray-200 cursor-pointer"
                              >
                                <QrCode className="w-3.5 h-3.5 text-amber-500 dark:text-[#eab308]" />
                                QR Code & PIN
                              </button>
                              <button
                                onClick={() => {
                                  setOpenMenuId(null);
                                  openWaiterModal(table);
                                }}
                                className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-gray-50 dark:hover:bg-[#1e273b] flex items-center gap-2 text-gray-700 dark:text-gray-200 cursor-pointer"
                              >
                                <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                                {table.assignedWaiter ? 'Change Waiter' : 'Assign Waiter'}
                              </button>
                              {table.assignedWaiter && (
                                <button
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    unassignWaiterMutation.mutate(table.id);
                                  }}
                                  className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-gray-50 dark:hover:bg-[#1e273b] flex items-center gap-2 text-gray-700 dark:text-gray-200 cursor-pointer"
                                >
                                  <UserMinus className="w-3.5 h-3.5 text-gray-400" />
                                  Unassign Waiter
                                </button>
                              )}
                              <div className="my-1 border-t border-gray-100 dark:border-[#283044]" />
                              <button
                                onClick={() => {
                                  setOpenMenuId(null);
                                  handleDeleteTable(table.id);
                                }}
                                className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 text-rose-600 dark:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Delete Table
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Row 2: Compact Metadata (seats, QR/PIN, waiter) */}
                <div className="space-y-1 text-xs text-gray-500 dark:text-gray-400">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      {table.capacity} seats
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {table.qrCodeUrl && (
                        <button
                          onClick={() => openQRModal(table)}
                          title="QR active — click to view"
                          className="text-amber-600 dark:text-[#eab308] hover:opacity-80 cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {table.tablePin && (
                        <button
                          onClick={() => openQRModal(table)}
                          title="Click to view QR & rotate PIN"
                          className="font-mono text-[11px] text-gray-500 dark:text-gray-400 hover:text-amber-600 dark:hover:text-[#eab308] transition-colors cursor-pointer"
                        >
                          PIN {table.tablePin}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center min-w-0">
                    {isManager ? (
                      <button
                        onClick={() => openWaiterModal(table)}
                        className="inline-flex items-center gap-1 text-xs truncate hover:text-amber-600 dark:hover:text-[#eab308] transition-colors cursor-pointer"
                        title={table.assignedWaiter ? 'Change waiter' : 'Assign waiter'}
                      >
                        <UserCheck
                          className={`w-3.5 h-3.5 shrink-0 ${
                            table.assignedWaiter
                              ? 'text-amber-600 dark:text-[#eab308]'
                              : 'text-gray-400 dark:text-gray-500'
                          }`}
                        />
                        <span
                          className={`truncate ${
                            table.assignedWaiter
                              ? 'font-medium text-gray-700 dark:text-gray-200'
                              : 'text-gray-400 dark:text-gray-500'
                          }`}
                        >
                          {table.assignedWaiter
                            ? `${table.assignedWaiter.firstName} ${table.assignedWaiter.lastName}`
                            : 'Assign waiter'}
                        </span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 truncate">
                        <UserCheck
                          className={`w-3.5 h-3.5 shrink-0 ${
                            table.assignedWaiter ? 'text-amber-600 dark:text-[#eab308]' : 'text-gray-400'
                          }`}
                        />
                        <span
                          className={
                            table.assignedWaiter
                              ? 'font-medium text-amber-700 dark:text-[#eab308]'
                              : 'text-gray-400 dark:text-gray-500'
                          }
                        >
                          {table.assignedWaiter ? 'Assigned to you' : 'Open table'}
                        </span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Row 3: Uniform Single-Row Actions */}
                <div className="mt-auto pt-2.5 border-t border-gray-100 dark:border-[#1e273b] flex items-center gap-2">
                  {table.status === TableStatus.AVAILABLE && (
                    <>
                      <Button
                        size="sm"
                        className="flex-1 h-8 px-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] gap-1 cursor-pointer"
                        onClick={() =>
                          navigate('/admin/pos', {
                            state: { tableNumber: table.number },
                          })
                        }
                      >
                        <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                        Order
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isUpdatingThis}
                        className="h-8 px-2.5 text-xs font-medium border-gray-200 dark:border-[#283044] bg-transparent text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1e273b] cursor-pointer"
                        onClick={() =>
                          updateStatusMutation.mutate({
                            id: table.id,
                            status: TableStatus.OCCUPIED,
                          })
                        }
                      >
                        Seat
                      </Button>
                    </>
                  )}

                  {table.status === TableStatus.OCCUPIED && (
                    <>
                      <Button
                        size="sm"
                        className="flex-1 h-8 px-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] gap-1 cursor-pointer"
                        onClick={() =>
                          navigate('/admin/pos', {
                            state: { tableNumber: table.number },
                          })
                        }
                      >
                        <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                        Order
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        title={
                          hasActiveSession
                            ? 'End active QR session & clear table'
                            : 'Clear table and mark available'
                        }
                        className="h-8 px-2.5 text-xs font-medium border-orange-300 dark:border-orange-800/60 bg-transparent text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/30 cursor-pointer"
                        onClick={() => clearTableMutation.mutate(table)}
                        disabled={isClearingThis}
                      >
                        {isClearingThis ? '...' : 'Clear'}
                      </Button>
                    </>
                  )}

                  {table.status !== TableStatus.AVAILABLE && table.status !== TableStatus.OCCUPIED && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isUpdatingThis}
                      className="w-full h-8 px-2 text-xs font-medium border-emerald-300 dark:border-emerald-800/60 bg-transparent text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer gap-1.5"
                      onClick={() =>
                        updateStatusMutation.mutate({
                          id: table.id,
                          status: TableStatus.AVAILABLE,
                        })
                      }
                    >
                      <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                      {isUpdatingThis ? 'Updating...' : 'Set Available'}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODALS (ROLE GUARDED)                                                     */}
      {/* ========================================================================= */}
      {isManager && (
        <TableFormModal
          mode="create"
          open={isCreateModalOpen}
          onOpenChange={setIsCreateModalOpen}
          formData={formData}
          setFormData={setFormData}
          isPending={createTableMutation.isPending}
          onSubmit={handleCreateTable}
        />
      )}

      {isManager && (
        <TableFormModal
          mode="edit"
          open={isEditModalOpen}
          onOpenChange={setIsEditModalOpen}
          formData={formData}
          setFormData={setFormData}
          isPending={updateTableMutation.isPending}
          onSubmit={handleEditTable}
        />
      )}

      <TableQRModal
        open={isQRModalOpen}
        onOpenChange={setIsQRModalOpen}
        table={liveSelectedTable}
        isManager={isManager}
        isRotatingPin={rotatePinMutation.isPending}
        isGeneratingQR={generateQRMutation.isPending}
        isRegeneratingQR={regenerateQRMutation.isPending}
        onRotatePin={(tableId) => rotatePinMutation.mutate(tableId)}
        onGenerateQR={(tableId) => generateQRMutation.mutate(tableId)}
        onRegenerateQR={(tableId) => regenerateQRMutation.mutate(tableId)}
        onDownloadQR={handleDownloadQR}
      />

      {isManager && (
        <WaiterAssignmentModal
          open={isWaiterModalOpen}
          onOpenChange={setIsWaiterModalOpen}
          table={liveSelectedTable}
          waiters={waiters}
          selectedWaiterId={selectedWaiterId}
          setSelectedWaiterId={setSelectedWaiterId}
          isAssigning={assignWaiterMutation.isPending}
          isUnassigning={unassignWaiterMutation.isPending}
          onAssign={handleAssignWaiter}
          onUnassign={(tableId) => unassignWaiterMutation.mutate(tableId)}
        />
      )}
    </div>
  );
}
