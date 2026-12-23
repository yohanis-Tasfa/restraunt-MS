import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Truck,
  Plus,
  Search,
  Edit,
  Trash2,
  Phone,
  Mail,
  MapPin,
  UserCheck,
  X,
  Building2,
} from 'lucide-react';
import suppliersApi, { type Supplier, type CreateSupplierData } from '../api/suppliers';
import { useAuthStore } from '../store/authStore';
import { useDemoModeStore } from '../store/demoModeStore';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import toast from 'react-hot-toast';

const DEMO_SUPPLIERS: Supplier[] = [
  {
    id: 'demo-sup-1',
    name: 'Addis Agri-Wholesale PLC',
    contactPerson: 'Abebe Bekele',
    phone: '+251 911 234 567',
    email: 'orders@addisagri.et',
    city: 'Addis Ababa',
    address: 'Merkato, Addis Ketema Sub-city',
    restaurantId: 'demo-rest',
    isActive: true,
    createdAt: new Date(Date.now() - 45 * 86400000).toISOString(),
    _count: { purchaseOrders: 14 },
  },
  {
    id: 'demo-sup-2',
    name: 'Bishoftu Prime Meats',
    contactPerson: 'Dawit Tadesse',
    phone: '+251 922 876 543',
    email: 'supply@bishoftumeats.et',
    city: 'Bishoftu',
    address: 'Main Industrial Road Km 4',
    restaurantId: 'demo-rest',
    isActive: true,
    createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
    _count: { purchaseOrders: 9 },
  },
  {
    id: 'demo-sup-3',
    name: 'Ambo & Highland Beverages',
    contactPerson: 'Tigist Haile',
    phone: '+251 913 445 890',
    email: 'dispatch@highlandbev.et',
    city: 'Addis Ababa',
    address: 'Bole Bulbula Warehouse #12',
    restaurantId: 'demo-rest',
    isActive: true,
    createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
    _count: { purchaseOrders: 6 },
  },
];

export default function SuppliersPage() {
  const { user } = useAuthStore();
  const { isDemoMode } = useDemoModeStore();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [formState, setFormState] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    city: '',
    address: '',
    isActive: true,
  });

  const { data: liveSuppliers = [], isLoading } = useQuery({
    queryKey: ['suppliers', user?.restaurant?.id],
    queryFn: () => suppliersApi.getAll({ restaurantId: user?.restaurant?.id }),
    enabled: !isDemoMode,
  });

  const suppliers = isDemoMode ? DEMO_SUPPLIERS : liveSuppliers;

  const filteredSuppliers = useMemo(() => {
    return suppliers.filter((s) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.contactPerson?.toLowerCase().includes(q) ||
        s.phone?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q) ||
        s.city?.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && s.isActive) ||
        (statusFilter === 'inactive' && !s.isActive);
      return matchesSearch && matchesStatus;
    });
  }, [suppliers, searchQuery, statusFilter]);

  const stats = useMemo(() => {
    const activeCount = suppliers.filter((s) => s.isActive).length;
    const totalPOs = suppliers.reduce((sum, s) => sum + (s._count?.purchaseOrders || 0), 0);
    return { total: suppliers.length, active: activeCount, totalPOs };
  }, [suppliers]);

  const createMutation = useMutation({
    mutationFn: (data: CreateSupplierData) => suppliersApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      toast.success('Supplier created successfully');
      closeModal();
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to create supplier');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Omit<CreateSupplierData, 'restaurantId'>> }) =>
      suppliersApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      toast.success('Supplier updated successfully');
      closeModal();
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to update supplier');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => suppliersApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      toast.success('Supplier deleted');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to delete supplier');
    },
  });

  const openCreateModal = () => {
    setEditingSupplier(null);
    setFormState({
      name: '',
      contactPerson: '',
      phone: '',
      email: '',
      city: '',
      address: '',
      isActive: true,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (supplier: Supplier) => {
    setEditingSupplier(supplier);
    setFormState({
      name: supplier.name,
      contactPerson: supplier.contactPerson || '',
      phone: supplier.phone || '',
      email: supplier.email || '',
      city: supplier.city || '',
      address: supplier.address || '',
      isActive: supplier.isActive,
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingSupplier(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemoMode) {
      toast.error('Switch to Live Mode to save changes to database');
      return;
    }
    if (!formState.name.trim()) {
      toast.error('Supplier name is required');
      return;
    }

    if (editingSupplier) {
      updateMutation.mutate({
        id: editingSupplier.id,
        data: {
          name: formState.name.trim(),
          contactPerson: formState.contactPerson.trim() || undefined,
          phone: formState.phone.trim() || undefined,
          email: formState.email.trim() || undefined,
          city: formState.city.trim() || undefined,
          address: formState.address.trim() || undefined,
          isActive: formState.isActive,
        },
      });
    } else {
      const restaurantId = user?.restaurant?.id || '';
      if (!restaurantId) {
        toast.error('No restaurant context available');
        return;
      }
      createMutation.mutate({
        name: formState.name.trim(),
        contactPerson: formState.contactPerson.trim() || undefined,
        phone: formState.phone.trim() || undefined,
        email: formState.email.trim() || undefined,
        city: formState.city.trim() || undefined,
        address: formState.address.trim() || undefined,
        isActive: formState.isActive,
        restaurantId,
      });
    }
  };

  const handleDelete = (supplier: Supplier) => {
    if (isDemoMode) {
      toast.error('Switch to Live Mode to delete suppliers');
      return;
    }
    if (confirm(`Delete supplier "${supplier.name}"?`)) {
      deleteMutation.mutate(supplier.id);
    }
  };

  return (
    <div className="p-4 sm:p-6 bg-gray-50 dark:bg-[#07130e] text-gray-900 dark:text-gray-100 min-h-screen space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Truck className="w-6 h-6 text-emerald-600 dark:text-[#00e676]" />
            Suppliers
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Manage ingredient vendors, wholesalers, and procurement contacts.
          </p>
        </div>
        <Button
          onClick={openCreateModal}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-2"
        >
          <Plus className="w-4 h-4" />
          Add Supplier
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-4">
          <div className="text-xs font-medium text-gray-500 dark:text-gray-400">Total Suppliers</div>
          <div className="text-2xl font-extrabold text-gray-900 dark:text-white mt-1">{stats.total}</div>
        </div>
        <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-4">
          <div className="text-xs font-medium text-gray-500 dark:text-gray-400">Active Vendors</div>
          <div className="text-2xl font-extrabold text-emerald-600 dark:text-[#00e676] mt-1">{stats.active}</div>
        </div>
        <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-4">
          <div className="text-xs font-medium text-gray-500 dark:text-gray-400">Purchase Orders Issued</div>
          <div className="text-2xl font-extrabold text-blue-600 dark:text-blue-400 mt-1">{stats.totalPOs}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by supplier, contact, city, phone..."
            className="pl-9 dark:bg-[#071a12] dark:border-[#143225]"
          />
        </div>
        <div className="flex gap-2">
          {(['all', 'active', 'inactive'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                statusFilter === status
                  ? 'bg-emerald-600 text-white'
                  : 'bg-gray-100 dark:bg-[#0c2219] text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#123627]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Suppliers List */}
      {isLoading && !isDemoMode ? (
        <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-12 text-center text-gray-500 dark:text-gray-400">
          Loading suppliers...
        </div>
      ) : filteredSuppliers.length === 0 ? (
        <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-12 text-center">
          <Building2 className="w-10 h-10 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-600 dark:text-gray-400 font-medium">No suppliers found</p>
          <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
            Add your vendors to track purchase orders and ingredient sourcing.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSuppliers.map((supplier) => (
            <div
              key={supplier.id}
              className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-5 flex flex-col justify-between gap-4 hover:shadow-md transition-shadow"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-base text-gray-900 dark:text-white">{supplier.name}</h3>
                    {supplier.contactPerson && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1 mt-0.5">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                        {supplier.contactPerson}
                      </p>
                    )}
                  </div>
                  <Badge
                    className={
                      supplier.isActive
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-[#123627] dark:text-[#00e676]'
                        : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                    }
                  >
                    {supplier.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>

                <div className="space-y-1.5 text-xs text-gray-600 dark:text-gray-300">
                  {supplier.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>{supplier.phone}</span>
                    </div>
                  )}
                  {supplier.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="truncate">{supplier.email}</span>
                    </div>
                  )}
                  {(supplier.address || supplier.city) && (
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
                      <span>{[supplier.address, supplier.city].filter(Boolean).join(', ')}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 dark:border-[#143225] flex items-center justify-between">
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  {supplier._count?.purchaseOrders ?? 0} purchase orders
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEditModal(supplier)}
                    className="p-1.5 rounded-lg border border-gray-200 dark:border-[#143225] text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#12281d] cursor-pointer"
                    title="Edit"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(supplier)}
                    className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Supplier Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl max-w-lg w-full shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-[#143225]">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                {editingSupplier ? 'Edit Supplier' : 'Add Supplier'}
              </h2>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600 dark:hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Supplier Name *
                </label>
                <Input
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  placeholder="e.g., Addis Agri-Wholesale PLC"
                  required
                  className="dark:bg-[#071a12] dark:border-[#143225]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Contact Person
                  </label>
                  <Input
                    value={formState.contactPerson}
                    onChange={(e) => setFormState({ ...formState, contactPerson: e.target.value })}
                    placeholder="Full name"
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Phone
                  </label>
                  <Input
                    value={formState.phone}
                    onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                    placeholder="+251 9..."
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Email
                  </label>
                  <Input
                    type="email"
                    value={formState.email}
                    onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                    placeholder="supplier@example.com"
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    City
                  </label>
                  <Input
                    value={formState.city}
                    onChange={(e) => setFormState({ ...formState, city: e.target.value })}
                    placeholder="Addis Ababa"
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Address
                </label>
                <Input
                  value={formState.address}
                  onChange={(e) => setFormState({ ...formState, address: e.target.value })}
                  placeholder="Street, warehouse, sub-city..."
                  className="dark:bg-[#071a12] dark:border-[#143225]"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.isActive}
                  onChange={(e) => setFormState({ ...formState, isActive: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                Active supplier (available in Purchase Orders)
              </label>

              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" onClick={closeModal} className="flex-1">
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? 'Saving...'
                    : editingSupplier
                    ? 'Update Supplier'
                    : 'Add Supplier'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
