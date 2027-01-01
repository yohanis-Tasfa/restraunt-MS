import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Filter,
  Package,
  AlertTriangle,
  TrendingDown,
  Edit2,
  Trash2,
  ArrowUpDown,
  History,
  Download,
  ShoppingCart,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import inventoryApi from '../api/inventory';
import type { AddMovementInput, InventoryItem, CreateInventoryInput, UpdateInventoryInput } from '../api/inventory';
import {
  ItemModal,
  MovementModal,
  MovementHistoryModal,
  DEFAULT_INVENTORY_CATEGORIES,
} from '../components/inventory/InventoryModals';
import { useAuthStore } from '../store/authStore';
import { useDemoModeStore } from '../store/demoModeStore';
import { getStoredInventoryItems, saveStoredInventoryItems } from '../utils/mockPersistence';

export default function InventoryPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { isDemoMode } = useDemoModeStore();
  const queryClient = useQueryClient();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);
  const [view, setView] = useState<'all' | 'low-stock' | 'expiring'>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isMovementModalOpen, setIsMovementModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);

  // Persistent storage for inventory items
  const [storedItems, setStoredItems] = useState<InventoryItem[]>(() => getStoredInventoryItems());

  useEffect(() => {
    const handleStorageChange = () => {
      setStoredItems(getStoredInventoryItems());
    };
    window.addEventListener('rms_storage_change', handleStorageChange);
    window.addEventListener('focus', handleStorageChange);
    return () => {
      window.removeEventListener('rms_storage_change', handleStorageChange);
      window.removeEventListener('focus', handleStorageChange);
    };
  }, []);

  // Queries
  const { data: inventoryData, isLoading } = useQuery({
    queryKey: ['inventory', selectedCategory, searchTerm, view],
    queryFn: () => inventoryApi.getAll({
      category: selectedCategory || undefined,
      search: searchTerm || undefined,
      lowStock: view === 'low-stock',
      expiring: view === 'expiring',
      limit: 200,
    }),
    enabled: !!user && !isDemoMode,
    retry: 1,
  });

  const { data: categories } = useQuery({
    queryKey: ['inventory-categories'],
    queryFn: () => inventoryApi.getCategories(),
    enabled: !!user && !isDemoMode,
    retry: 1,
  });

  // Strictly separate Demo data vs Live DB data (never mask live stock with localStorage)
  const baseItems: InventoryItem[] = useMemo(() => {
    if (isDemoMode) {
      return storedItems;
    }
    return Array.isArray(inventoryData?.items) ? inventoryData.items : [];
  }, [isDemoMode, inventoryData, storedItems]);

  const items = useMemo(() => {
    return baseItems.filter((item) => {
      if (selectedCategory && item.category !== selectedCategory) return false;
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchName = item.name.toLowerCase().includes(q);
        const matchSku = item.sku?.toLowerCase().includes(q);
        const matchCat = item.category?.toLowerCase().includes(q);
        if (!matchName && !matchSku && !matchCat) return false;
      }
      if (view === 'low-stock') {
        return item.quantity <= item.minQuantity;
      }
      if (view === 'expiring') {
        if (!item.expiryDate) return false;
        const diffDays = (new Date(item.expiryDate).getTime() - Date.now()) / (1000 * 3600 * 24);
        return diffDays <= 7 && diffDays >= 0;
      }
      return true;
    });
  }, [baseItems, selectedCategory, searchTerm, view]);

  const lowStockCount = useMemo(() => baseItems.filter((i) => i.quantity <= i.minQuantity).length, [baseItems]);
  const expiringCount = useMemo(() => baseItems.filter((i) => {
    if (!i.expiryDate) return false;
    const diffDays = (new Date(i.expiryDate).getTime() - Date.now()) / (1000 * 3600 * 24);
    return diffDays <= 7 && diffDays >= 0;
  }).length, [baseItems]);
  const totalStockValue = useMemo(
    () => baseItems.reduce((sum, i) => sum + Math.max(0, i.quantity) * (i.cost || 0), 0),
    [baseItems]
  );
  const filterCategories = useMemo(
    () => Array.from(new Set([...(categories || []), ...DEFAULT_INVENTORY_CATEGORIES])).sort(),
    [categories]
  );

  const handleExportCsv = () => {
    const escapeCsv = (val: string | number | undefined) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Name', 'SKU', 'Category', 'Quantity', 'Min Qty', 'Unit', 'Unit Cost (ETB)', 'Stock Value (ETB)', 'Status', 'Expiry Date'],
      ...items.map((item) => [
        item.name,
        item.sku || '',
        item.category || '',
        item.quantity,
        item.minQuantity,
        item.unit,
        item.cost.toFixed(2),
        (Math.max(0, item.quantity) * item.cost).toFixed(2),
        item.quantity <= item.minQuantity ? 'Low Stock' : 'Normal',
        item.expiryDate ? new Date(item.expiryDate).toLocaleDateString() : '',
      ]),
    ];
    const csv = '\uFEFF' + rows.map((r) => r.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `inventory-stocktake-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Mutations: Live DB mode calls backend API directly; Demo Mode updates localStorage preview
  const createMutation = useMutation({
    mutationFn: async (data: CreateInventoryInput) => {
      if (isDemoMode) {
        const newItem: InventoryItem = {
          ...data,
          id: `inv-${Date.now()}`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        const updated = [newItem, ...getStoredInventoryItems()];
        saveStoredInventoryItems(updated);
        setStoredItems(updated);
        return;
      }
      await inventoryApi.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      toast.success('Inventory item created');
      setIsAddModalOpen(false);
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to create item'),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateInventoryInput }) => {
      if (isDemoMode) {
        const updated = getStoredInventoryItems().map((it) =>
          it.id === id ? { ...it, ...data, updatedAt: new Date().toISOString() } : it
        );
        saveStoredInventoryItems(updated);
        setStoredItems(updated);
        return;
      }
      await inventoryApi.update(id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      toast.success('Inventory item updated');
      setIsEditModalOpen(false);
      setSelectedItem(null);
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to update item'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (isDemoMode) {
        const updated = getStoredInventoryItems().filter((it) => it.id !== id);
        saveStoredInventoryItems(updated);
        setStoredItems(updated);
        return;
      }
      await inventoryApi.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      toast.success('Inventory item deleted');
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to delete item'),
  });

  const addMovementMutation = useMutation({
    mutationFn: async (data: AddMovementInput) => {
      if (isDemoMode) {
        const updated = getStoredInventoryItems().map((it) => {
          if (it.id !== data.inventoryId) return it;
          let nextQty = it.quantity;
          if (data.type === 'IN') nextQty = it.quantity + Number(data.quantity);
          else if (data.type === 'ADJUSTMENT') nextQty = Number(data.quantity);
          else nextQty = Math.max(0, it.quantity - Number(data.quantity));

          let nextCost = it.cost;
          if (data.type === 'IN' && data.costPerUnit && data.costPerUnit > 0) {
            nextCost = Math.round(data.costPerUnit * 100) / 100;
          }
          return {
            ...it,
            quantity: Math.round(nextQty * 10000) / 10000,
            cost: nextCost,
            ...(data.type === 'IN' && data.expiryDate ? { expiryDate: data.expiryDate } : {}),
            updatedAt: new Date().toISOString(),
          };
        });
        saveStoredInventoryItems(updated);
        setStoredItems(updated);
        return;
      }
      await inventoryApi.addMovement(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-movements'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['expense-stats'] });
      toast.success('Stock movement recorded');
      setIsMovementModalOpen(false);
      setSelectedItem(null);
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.message || 'Failed to record movement'),
  });

  const handleDelete = (item: InventoryItem) => {
    if (window.confirm(`Delete "${item.name}"? This action cannot be undone.`)) {
      deleteMutation.mutate(item.id);
    }
  };

  const getStockStatus = (item: InventoryItem) => {
    if (item.quantity <= item.minQuantity) {
      return { label: 'Low Stock', color: 'text-red-600 bg-red-50', icon: AlertTriangle };
    }
    if (item.maxQuantity && item.quantity >= item.maxQuantity * 0.9) {
      return { label: 'Overstocked', color: 'text-yellow-600 bg-yellow-50', icon: TrendingDown };
    }
    return { label: 'Normal', color: 'text-green-600 bg-green-50', icon: Package };
  };

  if (isLoading && baseItems.length === 0) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading inventory...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-5 md:p-6 space-y-4 sm:space-y-6 text-gray-900 dark:text-gray-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Inventory Management</h1>
          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mt-0.5 sm:mt-1">Track and manage your stock levels</p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={handleExportCsv}
            disabled={items.length === 0}
            className="flex items-center justify-center gap-2 px-3 py-2 bg-white dark:bg-[#141b2b] hover:bg-gray-50 dark:hover:bg-[#1e273b] text-gray-700 dark:text-gray-200 border border-gray-300 dark:border-[#283044] font-semibold rounded-lg cursor-pointer text-xs sm:text-sm disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center justify-center gap-2 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg cursor-pointer shadow-sm text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
            Add Item
          </button>
        </div>
      </div>

      {/* Alert Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-white dark:bg-[#0d111a] rounded-lg shadow-sm border border-gray-200 dark:border-[#283044] p-3 sm:p-4">
          <div className="min-w-0 pr-1">
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 truncate">Total Items</p>
            <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mt-1">{baseItems.length}</p>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0d111a] rounded-lg shadow-sm border border-gray-200 dark:border-[#283044] p-3 sm:p-4">
          <div className="min-w-0 pr-1">
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 truncate">Stock Value</p>
            <p className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 truncate">
              Br {totalStockValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0d111a] rounded-lg shadow-sm border border-gray-200 dark:border-[#283044] p-3 sm:p-4">
          <div className="min-w-0 pr-1">
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 truncate">Low Stock</p>
            <p className="text-xl sm:text-2xl font-bold text-red-600 dark:text-red-400 mt-1 truncate">
              {lowStockCount}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0d111a] rounded-lg shadow-sm border border-gray-200 dark:border-[#283044] p-3 sm:p-4">
          <div className="min-w-0 pr-1">
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 truncate">Expiring Soon</p>
            <p className="text-xl sm:text-2xl font-bold text-yellow-600 dark:text-yellow-400 mt-1 truncate">
              {expiringCount}
            </p>
          </div>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="bg-white dark:bg-[#0d111a] rounded-lg shadow-sm border border-gray-200 dark:border-[#283044] p-4">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500 w-5 h-5" />
            <input
              type="text"
              placeholder="Search by name, SKU, or category..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent placeholder-gray-400 dark:placeholder-gray-500"
            />
          </div>

          {/* View Filter */}
          <div className="flex gap-2">
            <button
              onClick={() => setView('all')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer ${
                view === 'all'
                  ? 'bg-amber-600 text-white font-bold'
                  : 'bg-gray-100 dark:bg-[#141b2b] text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#1e273b]'
              }`}
            >
              All Items
            </button>
            <button
              onClick={() => setView('low-stock')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer ${
                view === 'low-stock'
                  ? 'bg-amber-600 text-white font-bold'
                  : 'bg-gray-100 dark:bg-[#141b2b] text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#1e273b]'
              }`}
            >
              Low Stock
            </button>

            <button
              onClick={() => setView('expiring')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer ${
                view === 'expiring'
                  ? 'bg-amber-600 text-white font-bold'
                  : 'bg-gray-100 dark:bg-[#141b2b] text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#1e273b]'
              }`}
            >
              Expiring
            </button>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="px-4 py-2 bg-gray-100 dark:bg-[#141b2b] text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-[#1e273b] cursor-pointer"
            >
              <Filter className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Category Filter */}
        {showFilters && (
          <div className="mt-4 pt-4 border-t border-gray-200 dark:border-[#283044]">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Category</label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full md:w-64 px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            >
              <option value="" className="text-gray-900 dark:text-white bg-white dark:bg-[#0d111a]">All Categories</option>
              {filterCategories.map((category) => (
                <option key={category} value={category} className="text-gray-900 dark:text-white bg-white dark:bg-[#0d111a]">
                  {category}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Inventory List */}
      {items.length === 0 ? (
        <div className="bg-white dark:bg-[#0d111a] rounded-lg shadow-sm border border-gray-200 dark:border-[#283044] p-12">
          <div className="text-center">
            <div className="w-20 h-20 rounded-full bg-gray-100 dark:bg-[#141b2b] flex items-center justify-center mx-auto mb-4">
              <Package className="w-10 h-10 text-gray-400 dark:text-gray-500" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">No inventory items</h3>
            <p className="text-gray-500 dark:text-gray-400 mb-6">Start by adding your first inventory item</p>
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center gap-2 px-6 py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg cursor-pointer"
            >
              <Plus className="w-5 h-5" />
              Add First Item
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#0d111a] rounded-lg shadow-sm border border-gray-200 dark:border-[#283044] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-[#121622] border-b border-gray-200 dark:border-[#283044]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Item
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    SKU
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Category
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Quantity
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Unit
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Cost
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Expiry
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-[#0d111a] divide-y divide-gray-200 dark:divide-[#283044]">
                {items.map((item) => {
                  const status = getStockStatus(item);
                  const StatusIcon = status.icon;
                  const totalItemValue = Math.max(0, item.quantity) * (item.cost || 0);
                  const daysToExpiry = item.expiryDate
                    ? Math.ceil((new Date(item.expiryDate).getTime() - Date.now()) / (1000 * 3600 * 24))
                    : null;
                  
                  return (
                    <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-[#1e273b]/30 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div>
                          <div className="font-medium text-sm text-gray-900 dark:text-white">{item.name}</div>
                          {item.description && (
                            <div className="text-xs text-gray-500 dark:text-gray-400">{item.description}</div>
                          )}
                          {(item._count?.recipeItems ?? 0) > 0 && (
                            <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-medium rounded-full bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                              Used in {item._count!.recipeItems} {item._count!.recipeItems === 1 ? 'dish' : 'dishes'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-600 dark:text-gray-400">
                        {item.sku || '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-600 dark:text-gray-400">
                        {item.category || '—'}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`text-lg font-bold ${
                          item.quantity <= item.minQuantity ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-white'
                        }`}>
                          {item.quantity}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-600 dark:text-gray-400">
                        {item.unit}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="leading-tight">
                          <div className="text-xs font-bold text-gray-900 dark:text-[#eab308]">
                            Br {item.cost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            <span className="text-[10px] font-normal text-gray-500 dark:text-gray-400">/{item.unit}</span>
                          </div>
                          <div className="text-[11px] text-gray-500 dark:text-gray-400 font-medium mt-0.5">
                            Total: Br {totalItemValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                          <StatusIcon className="w-3.5 h-3.5" />
                          {status.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs">
                        {item.expiryDate ? (
                          <div className="leading-tight">
                            <div
                              className={
                                daysToExpiry !== null && daysToExpiry < 0
                                  ? 'text-red-600 dark:text-red-400 font-semibold'
                                  : daysToExpiry !== null && daysToExpiry <= 7
                                  ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                  : 'text-gray-600 dark:text-gray-300'
                              }
                            >
                              {new Date(item.expiryDate).toLocaleDateString()}
                            </div>
                            {daysToExpiry !== null && daysToExpiry < 0 && (
                              <span className="text-[10px] font-semibold text-red-500 dark:text-red-400">Expired</span>
                            )}
                            {daysToExpiry !== null && daysToExpiry >= 0 && daysToExpiry <= 7 && (
                              <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                                {daysToExpiry === 0 ? 'Today' : `${daysToExpiry}d left`}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400 dark:text-gray-500">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right text-sm">
                        <div className="flex items-center justify-end gap-2">
                          {item.quantity <= item.minQuantity && (
                            <button
                              onClick={() => navigate('/admin/purchase-orders')}
                              className="p-2 text-amber-700 dark:text-[#eab308] bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 rounded-lg cursor-pointer"
                              title="Create Purchase Order"
                            >
                              <ShoppingCart className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setSelectedItem(item);
                              setIsHistoryModalOpen(true);
                            }}
                            className="p-2 text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-[#141b2b] hover:bg-gray-200 dark:hover:bg-[#1e273b] rounded-lg cursor-pointer"
                            title="Movement History"
                          >
                            <History className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedItem(item);
                              setIsMovementModalOpen(true);
                            }}
                            className="p-2 text-white bg-amber-600 hover:bg-amber-700 rounded-lg cursor-pointer"
                            title="Record Movement"
                          >
                            <ArrowUpDown className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedItem(item);
                              setIsEditModalOpen(true);
                            }}
                            className="p-2 text-white bg-amber-600 hover:bg-amber-700 rounded-lg cursor-pointer"
                            title="Edit"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(item)}
                            className="p-2 text-white bg-red-500 hover:bg-red-600 rounded-lg cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Item Modal */}
      {(isAddModalOpen || isEditModalOpen) && (
        <ItemModal
          isOpen={isAddModalOpen || isEditModalOpen}
          onClose={() => {
            setIsAddModalOpen(false);
            setIsEditModalOpen(false);
            setSelectedItem(null);
          }}
          item={selectedItem}
          onSubmit={(data) => {
            if (selectedItem) {
              updateMutation.mutate({ id: selectedItem.id, data: data as UpdateInventoryInput });
            } else {
              createMutation.mutate({ ...(data as CreateInventoryInput), restaurantId: user?.restaurant?.id });
            }
          }}
          categories={categories || []}
        />
      )}

      {/* Movement Modal */}
      {isMovementModalOpen && selectedItem && (
        <MovementModal
          isOpen={isMovementModalOpen}
          onClose={() => {
            setIsMovementModalOpen(false);
            setSelectedItem(null);
          }}
          item={selectedItem}
          onSubmit={(data) => addMovementMutation.mutate(data)}
        />
      )}

      {/* Movement History Modal */}
      {isHistoryModalOpen && selectedItem && (
        <MovementHistoryModal
          isOpen={isHistoryModalOpen}
          onClose={() => {
            setIsHistoryModalOpen(false);
            setSelectedItem(null);
          }}
          item={selectedItem}
          isDemoMode={isDemoMode}
        />
      )}
    </div>
  );
}
