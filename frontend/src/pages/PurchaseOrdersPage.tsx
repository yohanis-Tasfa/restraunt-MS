import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  ShoppingCart,
  Plus,
  Search,
  PackageCheck,
  Clock,
  CheckCircle2,
  CheckCircle,
  Truck,
  Building2,
  Calendar,
  DollarSign,
} from 'lucide-react';
import {
  ApprovePurchaseOrderModal,
  CreatePurchaseOrderModal,
  ReceivePurchaseOrderModal,
  type POFormItem,
} from '../components/purchase-orders/PurchaseOrderModals';
import purchaseOrdersApi, {
  type PurchaseOrder,
  type POStatus,
} from '../api/purchaseOrders';
import suppliersApi, { type Supplier } from '../api/suppliers';
import inventoryApi from '../api/inventory';
import { useAuthStore } from '../store/authStore';
import { useDemoModeStore } from '../store/demoModeStore';
import toast from 'react-hot-toast';
import {
  PREDEFINED_INGREDIENTS,
  getStoredPurchaseOrders,
  saveStoredPurchaseOrders,
  recordExpenseFromReceivedPO,
  incrementInventoryStockFromPO,
  type PredefinedIngredient,
} from '../utils/mockPersistence';

export default function PurchaseOrdersPage() {
  const { user } = useAuthStore();
  const { isDemoMode } = useDemoModeStore();
  const queryClient = useQueryClient();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');

  // Persistent orders from localStorage
  const [ordersList, setOrdersList] = useState<PurchaseOrder[]>(() => getStoredPurchaseOrders());

  // Modals
  const [receivingOrder, setReceivingOrder] = useState<PurchaseOrder | null>(null);
  const [approvingOrder, setApprovingOrder] = useState<PurchaseOrder | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // New PO Form State
  const [newPoSupplierId, setNewPoSupplierId] = useState('');
  const [newPoNotes, setNewPoNotes] = useState('');
  const [newPoExpectedDate, setNewPoExpectedDate] = useState(() => {
    const d = new Date(Date.now() + 24 * 3600 * 1000);
    return d.toISOString().split('T')[0];
  });

  const [formItems, setFormItems] = useState<POFormItem[]>([
    {
      id: 'row-1',
      inventoryId: 'ing-1',
      name: 'Teff Flour Grade-1 (White)',
      quantity: 50,
      price: 130,
      unit: 'kg',
      isCustom: false,
    },
  ]);

  // Sync with storage events (e.g. across tabs or routes)
  useEffect(() => {
    const handleStorageChange = () => {
      setOrdersList(getStoredPurchaseOrders());
    };
    window.addEventListener('rms_storage_change', handleStorageChange);
    return () => window.removeEventListener('rms_storage_change', handleStorageChange);
  }, []);

  // Fetch real purchase orders from backend if available
  const { data: posData, isLoading, refetch } = useQuery({
    queryKey: ['purchase-orders', selectedStatus],
    queryFn: async () => {
      const res = await purchaseOrdersApi.getAll({
        status: selectedStatus === 'ALL' ? undefined : selectedStatus,
      });
      return res?.data || [];
    },
    enabled: !isDemoMode,
  });

  // Fetch suppliers list
  const { data: suppliersData } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => suppliersApi.getAll(),
    enabled: !isDemoMode,
  });

  // Effective suppliers list (Live DB vs Demo preview)
  const suppliers: Supplier[] = isDemoMode
    ? [
        {
          id: 'sup-1',
          name: 'Addis Agri-Wholesale & Grain Trading',
          phone: '+251 911 234 567',
          contactPerson: 'Mulugeta Tadesse',
          isActive: true,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'sup-2',
          name: 'Abyssinia Premium Butchery Co.',
          phone: '+251 922 456 789',
          contactPerson: 'Dawit Bekele',
          isActive: true,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'sup-3',
          name: 'Rift Valley Fresh Dairy & Butter',
          phone: '+251 933 789 012',
          contactPerson: 'Genet Alemu',
          isActive: true,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'sup-4',
          name: 'Ambo Beverage Distributors',
          phone: '+251 944 321 654',
          contactPerson: 'Kassahun Worku',
          isActive: true,
          createdAt: new Date().toISOString(),
        },
      ]
    : (suppliersData || []);

  // Fetch inventory items for ingredient options
  const { data: inventoryData } = useQuery({
    queryKey: ['inventory-dropdown'],
    queryFn: () => inventoryApi.getAll({ limit: 100 }),
    enabled: !isDemoMode,
  });

  const availableIngredients: PredefinedIngredient[] = isDemoMode
    ? PREDEFINED_INGREDIENTS
    : (inventoryData?.items || []).map((inv) => ({
        id: inv.id,
        name: inv.name,
        unit: inv.unit || 'unit',
        defaultPrice: inv.cost || 0,
        category: inv.category || 'General',
      }));

  // Effective orders list (strictly separated)
  const activeOrders = isDemoMode ? ordersList : (posData || []);

  const filteredOrders = activeOrders
    .filter((order) => {
      if (selectedStatus !== 'ALL' && order.status !== selectedStatus) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesNum = order.orderNumber.toLowerCase().includes(q);
        const matchesSup = order.supplier?.name.toLowerCase().includes(q);
        const matchesNotes = order.notes?.toLowerCase().includes(q);
        const matchesItem = order.items?.some((i) =>
          i.inventory?.name.toLowerCase().includes(q)
        );
        if (!matchesNum && !matchesSup && !matchesNotes && !matchesItem) return false;
      }
      return true;
    });

  // Summary Metrics
  const totalProcuredAmount = activeOrders.reduce((sum, o) => sum + o.total, 0);
  const pendingOrders = activeOrders.filter((o) => o.status === 'SUBMITTED');
  const pendingAmount = pendingOrders.reduce((sum, o) => sum + o.total, 0);
  const approvedOrders = activeOrders.filter((o) => o.status === 'APPROVED');
  const approvedAmount = approvedOrders.reduce((sum, o) => sum + o.total, 0);
  const receivedOrders = activeOrders.filter((o) => o.status === 'RECEIVED');
  const receivedAmount = receivedOrders.reduce((sum, o) => sum + o.total, 0);

  // Form Item Handlers
  const handleAddItemRow = () => {
    const nextId = `row-${Date.now()}-${formItems.length + 1}`;
    setFormItems((prev) => [
      ...prev,
      {
        id: nextId,
        inventoryId: availableIngredients[0]?.id || 'ing-1',
        name: availableIngredients[0]?.name || 'Teff Flour Grade-1 (White)',
        quantity: 10,
        price: availableIngredients[0]?.defaultPrice || 100,
        unit: availableIngredients[0]?.unit || 'kg',
        isCustom: false,
      },
    ]);
  };

  const handleRemoveItemRow = (id: string) => {
    if (formItems.length <= 1) {
      toast.error('Order must contain at least one item');
      return;
    }
    setFormItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleIngredientChange = (rowId: string, ingredientId: string) => {
    if (ingredientId === '__custom__') {
      setFormItems((prev) =>
        prev.map((row) =>
          row.id === rowId
            ? {
              ...row,
              inventoryId: '__custom__',
              name: '',
              unit: 'kg',
              price: 100,
              isCustom: true,
            }
            : row
        )
      );
      return;
    }

    const matched = availableIngredients.find((i) => i.id === ingredientId);
    if (!matched) return;

    setFormItems((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
            ...row,
            inventoryId: matched.id,
            name: matched.name,
            unit: matched.unit,
            price: matched.defaultPrice,
            isCustom: false,
          }
          : row
      )
    );
  };

  const handleFieldChange = (
    rowId: string,
    field: 'name' | 'quantity' | 'price' | 'unit',
    value: any
  ) => {
    setFormItems((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, [field]: value } : row))
    );
  };

  const estimatedTotal = formItems.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.price) || 0),
    0
  );

  // 1. Create Purchase Order (with status: 'SUBMITTED' or 'APPROVED')
  const handleSavePurchaseOrder = async (targetStatus: 'SUBMITTED' | 'APPROVED') => {
    if (!newPoSupplierId) {
      toast.error('Please select a supplier');
      return;
    }
    for (const it of formItems) {
      if (!it.name.trim()) {
        toast.error('Please specify an item name for all order rows');
        return;
      }
      if (it.quantity <= 0) {
        toast.error('Quantity must be greater than zero');
        return;
      }
      if (it.price < 0) {
        toast.error('Price cannot be negative');
        return;
      }
    }

    const selectedSup = suppliers.find((s) => s.id === newPoSupplierId);
    if (!selectedSup) {
      toast.error('Selected supplier is invalid');
      return;
    }

    if (isDemoMode) {
      const subtotal = estimatedTotal;
      const poNumber = `PO-2026-00${ordersList.length + 43}`;

      const newOrder: PurchaseOrder = {
        id: `po-${Date.now()}`,
        orderNumber: poNumber,
        supplierId: selectedSup.id,
        supplier: {
          id: selectedSup.id,
          name: selectedSup.name,
          phone: selectedSup.phone,
          contactPerson: selectedSup.contactPerson,
        },
        status: targetStatus,
        subtotal,
        tax: 0,
        total: subtotal,
        notes: newPoNotes || 'Kitchen Restocking Procurement Order',
        expectedDate: newPoExpectedDate,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        items: formItems.map((item, idx) => ({
          id: `poi-${Date.now()}-${idx}`,
          purchaseOrderId: `po-${Date.now()}`,
          inventoryId: item.inventoryId === '__custom__' ? `cust-${idx}` : item.inventoryId,
          quantity: Number(item.quantity),
          receivedQty: 0,
          price: Number(item.price),
          subtotal: Number(item.quantity) * Number(item.price),
          inventory: {
            id: item.inventoryId,
            name: item.name,
            unit: item.unit,
          },
        })),
      };

      const updated = [newOrder, ...ordersList];
      setOrdersList(updated);
      saveStoredPurchaseOrders(updated);
      toast.success(`Purchase Order ${poNumber} ${targetStatus === 'APPROVED' ? 'created and Approved' : 'submitted'}! (Demo)`);
      setIsCreateModalOpen(false);
      setNewPoNotes('');
      return;
    }

    try {
      const created = await purchaseOrdersApi.create({
        supplierId: selectedSup.id,
        items: formItems.map((item) => ({
          inventoryId: item.inventoryId,
          quantity: Number(item.quantity),
          price: Number(item.price),
        })),
        notes: newPoNotes,
        expectedDate: newPoExpectedDate,
      });

      if (targetStatus === 'APPROVED' && created?.id) {
        await purchaseOrdersApi.updateStatus(created.id, 'APPROVED');
      }

      toast.success(
        targetStatus === 'APPROVED'
          ? `Purchase Order ${created?.orderNumber || ''} created and Approved!`
          : `Purchase Order ${created?.orderNumber || ''} submitted!`
      );

      setIsCreateModalOpen(false);
      setNewPoNotes('');
      setFormItems([
        {
          id: 'row-1',
          inventoryId: availableIngredients[0]?.id || '',
          name: availableIngredients[0]?.name || '',
          quantity: 10,
          price: availableIngredients[0]?.defaultPrice || 0,
          unit: availableIngredients[0]?.unit || 'kg',
          isCustom: false,
        },
      ]);
      refetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to create purchase order');
    }
  };

  // 2. Approve Purchase Order
  const handleConfirmApproval = async () => {
    if (!approvingOrder) return;
    setIsSubmitting(true);

    const targetId = approvingOrder.id;
    const targetOrderNumber = approvingOrder.orderNumber;

    if (isDemoMode) {
      const updated = ordersList.map((po) =>
        po.id === targetId ? { ...po, status: 'APPROVED' as POStatus, updatedAt: new Date().toISOString() } : po
      );
      setOrdersList(updated);
      saveStoredPurchaseOrders(updated);
      toast.success(`Purchase Order ${targetOrderNumber} approved! (Demo)`);
      setApprovingOrder(null);
      setIsSubmitting(false);
      return;
    }

    try {
      await purchaseOrdersApi.updateStatus(targetId, 'APPROVED');
      toast.success(`Purchase Order ${targetOrderNumber} approved!`);
      setApprovingOrder(null);
      refetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to approve purchase order');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 3. Receive Goods & Auto-Log Expense
  const handleConfirmReceive = async (expiryDates?: Record<string, string>) => {
    if (!receivingOrder) return;
    setIsSubmitting(true);

    const targetId = receivingOrder.id;
    const targetTotal = receivingOrder.total;
    const targetOrderNum = receivingOrder.orderNumber;

    if (isDemoMode) {
      const nowIso = new Date().toISOString();
      const updated = ordersList.map((po) =>
        po.id === targetId
          ? {
            ...po,
            status: 'RECEIVED' as POStatus,
            receivedDate: nowIso,
            updatedAt: nowIso,
            items: po.items?.map((it) => ({ ...it, receivedQty: it.quantity })),
          }
          : po
      );
      setOrdersList(updated);
      saveStoredPurchaseOrders(updated);
      incrementInventoryStockFromPO(receivingOrder);
      recordExpenseFromReceivedPO(receivingOrder, user);
      toast.success(
        `Shipment for ${targetOrderNum} received! (Demo)\nStock incremented & Br ${targetTotal.toLocaleString()} logged to Expenses.`,
        { duration: 4000 }
      );
      setReceivingOrder(null);
      setIsSubmitting(false);
      return;
    }

    try {
      const itemsPayload = (receivingOrder.items || []).map((item) => ({
        itemId: item.id,
        receivedQty: item.quantity,
        ...(expiryDates?.[item.id] ? { expiryDate: expiryDates[item.id] } : {}),
      }));
      await purchaseOrdersApi.receiveGoods(targetId, itemsPayload);
      toast.success(`Shipment for ${targetOrderNum} received and inventory updated!`);
      setReceivingOrder(null);
      refetch();
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to receive shipment');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusBadge = (status: POStatus) => {
    switch (status) {
      case 'RECEIVED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/50">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Received
          </span>
        );
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-700/50">
            <Truck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            Approved
          </span>
        );
      case 'SUBMITTED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700/50">
            <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            Submitted
          </span>
        );
      case 'DRAFT':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 dark:bg-[#141b2b] text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-[#283044]">
            Draft
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-700/50">
            Cancelled
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="w-full p-3 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 text-gray-900 dark:text-gray-100">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tight">
            Purchase Orders & Procurement
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
            Order raw ingredients from suppliers, approve orders, receive stock, and track expenses.
          </p>
        </div>

        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs sm:text-sm font-bold transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Purchase Order</span>
        </button>
      </div>

      {/* KPI Cards - 2x2 Grid on Mobile */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 md:gap-5">
        <div className="bg-white dark:bg-[#0d111a] rounded-xl border border-gray-200 dark:border-[#283044] shadow-2xs p-3.5 sm:p-5">
          <div className="flex items-center justify-between mb-2 sm:mb-3">
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 truncate">Total Procured</span>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-blue-100 dark:bg-blue-950/50 flex items-center justify-center text-blue-700 dark:text-blue-400 shrink-0">
              <DollarSign className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="text-base sm:text-2xl md:text-3xl font-black text-gray-900 dark:text-[#eab308] tracking-tight truncate">
            Br {totalProcuredAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 mt-1 font-medium truncate">{activeOrders.length} total orders</p>
        </div>

        <div className="bg-white dark:bg-[#0d111a] rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/20 dark:bg-amber-950/10 shadow-2xs p-3.5 sm:p-5">
          <div className="flex items-center justify-between mb-2 sm:mb-3">
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400 truncate">Pending</span>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-amber-100 dark:bg-amber-950/50 flex items-center justify-center text-amber-700 dark:text-amber-400 shrink-0">
              <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="text-base sm:text-2xl md:text-3xl font-black text-amber-900 dark:text-amber-400 tracking-tight truncate">
            Br {pendingAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] sm:text-xs text-amber-700 dark:text-amber-300 mt-1 font-medium truncate">{pendingOrders.length} orders awaiting</p>
        </div>

        <div className="bg-white dark:bg-[#0d111a] rounded-xl border border-blue-200 dark:border-blue-900/40 bg-blue-50/20 dark:bg-blue-950/10 shadow-2xs p-3.5 sm:p-5">
          <div className="flex items-center justify-between mb-2 sm:mb-3">
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400 truncate">In Transit</span>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-blue-100 dark:bg-blue-950/50 flex items-center justify-center text-blue-700 dark:text-blue-400 shrink-0">
              <Truck className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="text-base sm:text-2xl md:text-3xl font-black text-blue-900 dark:text-blue-400 tracking-tight truncate">
            Br {approvedAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] sm:text-xs text-blue-700 dark:text-blue-300 mt-1 font-medium truncate">{approvedOrders.length} ready to receive</p>
        </div>

        <div className="bg-white dark:bg-[#0d111a] rounded-xl border border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/20 dark:bg-emerald-950/10 shadow-2xs p-3.5 sm:p-5">
          <div className="flex items-center justify-between mb-2 sm:mb-3">
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400 truncate">Received</span>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
              <PackageCheck className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="text-base sm:text-2xl md:text-3xl font-black text-emerald-900 dark:text-emerald-400 tracking-tight truncate">
            Br {receivedAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] sm:text-xs text-emerald-700 dark:text-emerald-300 mt-1 font-medium truncate">{receivedOrders.length} received to stock</p>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white dark:bg-[#0d111a] rounded-xl border border-gray-200 dark:border-[#283044] shadow-2xs overflow-hidden">
        {/* Compact In-Table Toolbar */}
        <div className="p-3 sm:p-4 border-b border-gray-200 dark:border-[#283044] flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#0d111a]">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
            {/* Search Input */}
            <div className="relative w-48 sm:w-64">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search PO #, supplier, items..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent bg-gray-50/50 dark:bg-[#141b2b] text-gray-900 dark:text-white hover:bg-white dark:hover:bg-[#141b2b] transition-colors"
              />
            </div>

            {/* Status Dropdown */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent bg-white dark:bg-[#141b2b] font-medium text-gray-700 dark:text-gray-200"
            >
              <option value="ALL">All Statuses</option>
              <option value="SUBMITTED">Submitted (Pending Approval)</option>
              <option value="APPROVED">Approved (Awaiting Delivery)</option>
              <option value="RECEIVED">Received & Expensed</option>
              <option value="DRAFT">Draft</option>
            </select>

            {(selectedStatus !== 'ALL' || searchTerm) && (
              <button
                onClick={() => {
                  setSelectedStatus('ALL');
                  setSearchTerm('');
                }}
                className="text-xs font-semibold text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white px-2 py-1 hover:bg-gray-100 dark:hover:bg-[#141b2b] rounded-md transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="text-xs font-semibold text-gray-500 dark:text-gray-400">
            {filteredOrders.length} orders
          </div>
        </div>

        {/* Orders Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50/80 dark:bg-[#141b2b] border-b border-gray-200 dark:border-[#283044] text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">PO Number & Date</th>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-4">Ingredients Ordered</th>
                <th className="py-3 px-4 text-right">Total (Br)</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-[#283044] text-xs sm:text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                    Loading purchase orders...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                    No purchase orders match your filter criteria
                  </td>
                </tr>
              ) : (
                filteredOrders.map((po) => (
                  <tr key={po.id} className="hover:bg-gray-50/80 dark:hover:bg-[#1e273b]/30 transition-colors">
                    {/* PO Number & Date */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-gray-900 dark:text-white text-xs sm:text-sm">{po.orderNumber}</div>
                      <div className="text-[11px] text-gray-400 dark:text-gray-500 flex items-center gap-1 mt-0.5">
                        <Calendar className="w-3 h-3" />
                        {format(new Date(po.createdAt), 'MMM dd, yyyy')}
                      </div>
                    </td>

                    {/* Supplier */}
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-gray-900 dark:text-white text-xs sm:text-sm">{po.supplier?.name}</div>
                      <div className="text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                        {po.supplier?.phone || po.supplier?.contactPerson || 'Verified Supplier'}
                      </div>
                    </td>

                    {/* Ingredients Ordered */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        {po.items?.map((item) => (
                          <div key={item.id} className="text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                            <span className="font-medium text-gray-900 dark:text-gray-200">{item.inventory?.name || 'Item'}</span>
                            <span className="text-gray-400 dark:text-gray-500 font-mono text-[11px]">
                              ({item.quantity} {item.inventory?.unit || 'unit'} @ Br {item.price})
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>

                    {/* Total Amount */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono font-black text-gray-900 dark:text-[#eab308] text-sm sm:text-base">
                      Br {po.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">{getStatusBadge(po.status)}</td>

                    {/* Action Column */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {po.status === 'SUBMITTED' || po.status === 'DRAFT' ? (
                        <button
                          onClick={() => setApprovingOrder(po)}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer hover:scale-102"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Approve PO</span>
                        </button>
                      ) : po.status === 'APPROVED' ? (
                        <button
                          onClick={() => setReceivingOrder(po)}
                          className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer hover:scale-102"
                        >
                          <PackageCheck className="w-3.5 h-3.5" />
                          <span>Receive Goods</span>
                        </button>
                      ) : po.status === 'RECEIVED' ? (
                        <div className="flex flex-col items-start gap-0.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/50">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Received</span>
                          </span>
                          <span className="text-[10px] text-gray-400 dark:text-gray-500 font-medium">
                            {po.receivedDate ? format(new Date(po.receivedDate), 'MMM dd, HH:mm') : 'Logged in Expenses'}
                          </span>
                        </div>
                      ) : (
                        <span className="text-gray-400 dark:text-gray-500 text-xs italic">-</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ApprovePurchaseOrderModal
        order={approvingOrder}
        isSubmitting={isSubmitting}
        onClose={() => setApprovingOrder(null)}
        onConfirm={handleConfirmApproval}
      />

      <ReceivePurchaseOrderModal
        order={receivingOrder}
        isSubmitting={isSubmitting}
        onClose={() => setReceivingOrder(null)}
        onConfirm={handleConfirmReceive}
      />

      <CreatePurchaseOrderModal
        open={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        suppliers={suppliers}
        availableIngredients={availableIngredients}
        newPoSupplierId={newPoSupplierId}
        setNewPoSupplierId={setNewPoSupplierId}
        newPoExpectedDate={newPoExpectedDate}
        setNewPoExpectedDate={setNewPoExpectedDate}
        newPoNotes={newPoNotes}
        setNewPoNotes={setNewPoNotes}
        formItems={formItems}
        estimatedTotal={estimatedTotal}
        onAddItemRow={handleAddItemRow}
        onRemoveItemRow={handleRemoveItemRow}
        onIngredientChange={handleIngredientChange}
        onFieldChange={handleFieldChange}
        onSaveOrder={handleSavePurchaseOrder}
      />
    </div>
  );
}
