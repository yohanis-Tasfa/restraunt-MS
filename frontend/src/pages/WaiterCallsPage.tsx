import { useState } from 'react';
import { useActiveCalls, useWaiterCallActions } from '../hooks/useWaiterCalls';
import { type WaiterCall } from '../api/waiter-calls';
import { ordersApi } from '../api/orders';
import { useAuthStore } from '../store/authStore';
import { useCustomerCartStore } from '../store/customerCartStore';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import PaymentCollectionDialog from '../components/pos/PaymentCollectionDialog';
import WaiterCallCard from '../components/waiter-calls/WaiterCallCard';
import WaiterCallDetailsModal from '../components/waiter-calls/WaiterCallDetailsModal';
import FakeCallConfirmDialog from '../components/waiter-calls/FakeCallConfirmDialog';
import {
  Bell,
  CheckCircle2,
  Loader2,
  ShoppingCart,
  CreditCard,
  Phone,
  Filter,
  Search,
  X,
  Wifi,
  Ban,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';

export default function WaiterCallsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const userRole = user?.role?.name || '';
  const isManagerOrAdmin = ['Owner', 'Admin', 'Super Admin', 'Manager'].includes(userRole);

  const { calls, isLoading, refetch, isConnected } = useActiveCalls();
  const { acknowledge, complete, cancel, markFake, isLoading: isActionLoading } = useWaiterCallActions();
  const { getCustomerCart } = useCustomerCartStore();

  const [selectedCall, setSelectedCall] = useState<WaiterCall | null>(null);
  const [fakeTargetCall, setFakeTargetCall] = useState<WaiterCall | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [notes, setNotes] = useState('');
  const [isProcessingCancelOrRound, setIsProcessingCancelOrRound] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [selectedBillRequest, setSelectedBillRequest] = useState<any>(null);

  const extractCallItems = (call: WaiterCall): any[] => {
    if (Array.isArray(call.selectedItems)) return call.selectedItems;
    if (call.selectedItems && Array.isArray((call.selectedItems as any).items)) {
      return (call.selectedItems as any).items;
    }
    return getCustomerCart(call.sessionId)?.items || [];
  };

  // Filter and sort calls
  const filteredCalls = calls
    .filter((call) => {
      const matchesStatus = filterStatus === 'all' || call.status === filterStatus;
      const matchesType = filterType === 'all' || call.requestType === filterType;
      const cleanTableNumber = call.table.number.replace(/^T/i, '');
      const matchesSearch =
        searchQuery === '' ||
        call.table.number.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cleanTableNumber.includes(searchQuery.trim());
      return matchesStatus && matchesType && matchesSearch;
    })
    .sort((a, b) => {
      // Sort by priority (higher first), then by creation date
      if (a.priority !== b.priority) return b.priority - a.priority;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  // Group calls by status
  const pendingCalls = calls.filter((c) => c.status === 'PENDING');
  const acknowledgedCalls = calls.filter((c) => c.status === 'ACKNOWLEDGED');

  const handleViewDetails = (call: WaiterCall) => {
    setSelectedCall(call);
    setNotes(call.notes || '');
    setShowDetailsModal(true);
  };

  const handleAcknowledge = (call: WaiterCall) => {
    acknowledge({ id: call.id, notes: notes || undefined });
    setShowDetailsModal(false);
    setSelectedCall(null);
  };

  const handleComplete = (call: WaiterCall) => {
    complete({ id: call.id, notes: notes || undefined });
    setShowDetailsModal(false);
    setSelectedCall(null);
  };

  const handleCancel = (call: WaiterCall) => {
    cancel({ id: call.id, reason: notes || undefined });
    setShowDetailsModal(false);
    setSelectedCall(null);
  };

  const handleOpenMarkFake = (call: WaiterCall) => {
    setShowDetailsModal(false);
    setFakeTargetCall(call);
  };

  const handleConfirmMarkFake = (reason: string) => {
    if (!fakeTargetCall) return;
    markFake(
      { id: fakeTargetCall.id, reason },
      {
        onSuccess: () => {
          setFakeTargetCall(null);
          setSelectedCall(null);
        },
      }
    );
  };

  const handleCollectPayment = (call: WaiterCall) => {
    setSelectedBillRequest(call);
    setShowPaymentDialog(true);
    setShowDetailsModal(false);
  };

  const handlePaymentComplete = () => {
    setShowPaymentDialog(false);
    setSelectedBillRequest(null);
    refetch();
  };

  const handleCreateOrder = (call: WaiterCall) => {
    // 1. Extract selected items from call.selectedItems (database) or customerCartStore
    const itemsToLoad = extractCallItems(call);

    if (itemsToLoad.length === 0) {
      toast.error('No customer dishes attached to this call. Opening POS for Table ' + call.table.number);
      acknowledge({ id: call.id, notes: 'Opening POS for table' });
      navigate('/admin/pos', {
        state: {
          tableId: call.tableId,
          tableNumber: call.table.number,
          orderType: 'DINE_IN',
          callId: call.id,
        },
      });
      return;
    }

    const customerCart = {
      sessionId: call.sessionId,
      tableId: call.tableId,
      tableNumber: call.table.number,
      existingOrderId: (call.selectedItems as any)?.existingOrderId || call.activeOrder?.id,
      items: itemsToLoad.map((item: any, idx: number) => ({
        menuItemId: item.menuItemId || item.id || `item-pos-${idx}-${Date.now()}`,
        name: item.name || item.menuItem?.name || 'Selected Dish',
        price: Number(item.price || item.menuItem?.price || 0),
        quantity: Number(item.quantity || 1),
        subtotal: Number(
          item.subtotal || Number(item.price || item.menuItem?.price || 0) * Number(item.quantity || 1)
        ),
        image: item.image || item.menuItem?.image,
        variantId: item.variantId,
        variantName: item.variantName || item.variant,
        addonIds: item.addonIds,
        addons: item.addons,
        notes: item.notes,
      })),
      total: itemsToLoad.reduce(
        (sum: number, it: any) =>
          sum + Number(it.price || it.menuItem?.price || 0) * Number(it.quantity || 1),
        0
      ),
    };

    // Acknowledge the call
    acknowledge({ id: call.id, notes: 'Taking customer order into POS' });

    // Navigate to POS with pre-filled customer cart, callId, and autoOpenCheckout
    navigate('/admin/pos', {
      state: {
        tableId: call.tableId,
        tableNumber: call.table.number,
        orderType: 'DINE_IN',
        callId: call.id, // IMPORTANT: Used by CheckoutDialog to complete the call when placed!
        customerCart,
        autoOpenCheckout: true,
      },
    });
  };

  const handleAddRoundToOrder = async (call: WaiterCall) => {
    const orderId = call.activeOrder?.id || (call.selectedItems as any)?.existingOrderId;
    const orderNum =
      call.activeOrder?.orderNumber || (call.selectedItems as any)?.existingOrderNumber || '';
    const itemsToAdd = extractCallItems(call);

    if (!orderId || itemsToAdd.length === 0) {
      handleCreateOrder(call);
      return;
    }

    setIsProcessingCancelOrRound(true);
    try {
      await ordersApi.addItems(
        orderId,
        itemsToAdd.map((item: any) => ({
          menuItemId: item.menuItemId || item.id,
          quantity: Number(item.quantity || 1),
          price: Number(item.price || 0),
          variantId: item.variantId,
          variantName: item.variantName || item.variant,
          addonIds: Array.isArray(item.addonIds) ? item.addonIds : undefined,
          addons: Array.isArray(item.addons)
            ? item.addons.map((a: any) => (typeof a === 'string' ? { name: a } : a))
            : undefined,
          notes: item.notes,
        })),
        call.id,
        typeof window !== 'undefined' && window.innerWidth < 1024 ? 'MOBILE' : 'DESKTOP'
      );
      toast.success(`Added ${itemsToAdd.length} item(s) to Open Order #${orderNum}`);
      setShowDetailsModal(false);
      setSelectedCall(null);
      queryClient.invalidateQueries({ queryKey: ['waiter-calls-active'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      refetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to add round to existing order');
    } finally {
      setIsProcessingCancelOrRound(false);
    }
  };

  const handleApproveCancelOrder = async (call: WaiterCall) => {
    const orderId = call.activeOrder?.id || (call.selectedItems as any)?.orderId;
    if (!orderId) {
      toast.error('Order ID not found on this request. Please cancel from Orders page.');
      return;
    }

    const reasonText =
      notes.trim() ||
      (call.selectedItems as any)?.reason ||
      'Waiter approved customer cancellation request after status check';

    setIsProcessingCancelOrRound(true);
    try {
      await ordersApi.cancelOrder(orderId, reasonText);
      toast.success(
        `Order #${call.activeOrder?.orderNumber || (call.selectedItems as any)?.orderNumber || ''} cancelled`
      );
      setShowDetailsModal(false);
      setSelectedCall(null);
      queryClient.invalidateQueries({ queryKey: ['waiter-calls-active'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      refetch();
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message ||
          'Cannot cancel this order directly (Manager approval required once cooking starts).'
      );
    } finally {
      setIsProcessingCancelOrRound(false);
    }
  };

  const handleDeclineCancelOrder = (call: WaiterCall) => {
    const declineNote =
      notes.trim() ||
      'Waiter checked kitchen status — order is already being prepared and remains active.';
    complete({ id: call.id, notes: declineNote });
    setShowDetailsModal(false);
    setSelectedCall(null);
  };

  const getRequestTypeIcon = (type: string) => {
    switch (type) {
      case 'ASSISTANCE':
        return <Bell className="w-4 h-4" />;
      case 'ORDER_READY':
        return <ShoppingCart className="w-4 h-4" />;
      case 'BILL_REQUEST':
        return <CreditCard className="w-4 h-4" />;
      case 'CANCEL_REQUEST':
        return <Ban className="w-4 h-4" />;
      default:
        return <Phone className="w-4 h-4" />;
    }
  };

  const getRequestTypeLabel = (type: string) => {
    switch (type) {
      case 'ASSISTANCE':
        return 'Assistance';
      case 'ORDER_READY':
        return 'Ready to Order';
      case 'BILL_REQUEST':
        return 'Bill Request';
      case 'CANCEL_REQUEST':
        return 'Cancel Order';
      default:
        return 'Other';
    }
  };

  const getRequestTypeBadge = (type: string) => {
    switch (type) {
      case 'ORDER_READY':
        return (
          <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200/90 font-semibold text-[11px] gap-1 shadow-2xs">
            <ShoppingCart className="w-3 h-3 text-emerald-600" />
            Ready to Order
          </Badge>
        );
      case 'CANCEL_REQUEST':
        return (
          <Badge className="bg-rose-50 text-rose-800 border-rose-300 font-semibold text-[11px] gap-1 shadow-2xs">
            <Ban className="w-3 h-3 text-rose-600" />
            Cancel Order
          </Badge>
        );
      case 'BILL_REQUEST':
        return (
          <Badge className="bg-purple-50 text-purple-800 border-purple-200/90 font-semibold text-[11px] gap-1 shadow-2xs">
            <CreditCard className="w-3 h-3 text-purple-600" />
            Bill Request
          </Badge>
        );
      case 'ASSISTANCE':
        return (
          <Badge className="bg-blue-50 text-blue-800 border-blue-200/90 font-semibold text-[11px] gap-1 shadow-2xs">
            <Bell className="w-3 h-3 text-blue-600" />
            Assistance
          </Badge>
        );
      default:
        return (
          <Badge className="bg-gray-50 text-gray-800 border-gray-200 font-semibold text-[11px] gap-1">
            <Phone className="w-3 h-3 text-gray-500" />
            General Request
          </Badge>
        );
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return (
          <Badge className="bg-rose-100 text-rose-800 border-rose-300 font-semibold text-[11px] gap-1.5 shadow-2xs animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
            Pending
          </Badge>
        );
      case 'ACKNOWLEDGED':
        return (
          <Badge className="bg-blue-100 text-blue-800 border-blue-300 font-semibold text-[11px] gap-1.5 shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
            In Progress
          </Badge>
        );
      case 'COMPLETED':
        return (
          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-semibold text-[11px] gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Completed
          </Badge>
        );
      case 'CANCELLED':
        return <Badge variant="outline" className="text-gray-500 text-[11px]">Cancelled</Badge>;
      default:
        return <Badge variant="outline" className="text-[11px]">{status}</Badge>;
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-xs font-medium text-gray-500">Loading table calls...</p>
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-5 md:p-6 max-w-[1500px] mx-auto space-y-4 sm:space-y-6 text-gray-900 dark:text-gray-100">
      {/* ========================================================================= */}
      {/* PAGE HEADER                                                               */}
      {/* ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 bg-white dark:bg-[#0d111a] p-3.5 sm:p-5 rounded-2xl border border-gray-200/80 dark:border-[#283044] shadow-xs">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-base sm:text-xl font-bold text-gray-900 dark:text-white">
              Waiter Calls
            </h1>
            {isConnected ? (
              <Badge className="bg-emerald-50 dark:bg-[#141b2b] text-emerald-700 dark:text-emerald-400 border-emerald-200/80 dark:border-[#283044] text-[10px] sm:text-[11px] font-semibold gap-1.5 py-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Connected
              </Badge>
            ) : (
              <Badge variant="outline" className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 dark:border-[#283044] gap-1 py-0.5">
                <Wifi className="w-3 h-3" />
                Connecting...
              </Badge>
            )}
          </div>
          <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Live customer service alerts, assistance requests, and QR order alerts
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            size="sm"
            onClick={() => navigate('/admin/pos')}
            className="text-xs font-semibold h-8 sm:h-9 gap-1.5 bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] shadow-xs cursor-pointer"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            POS Terminal
          </Button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* BALANCED 3-COLUMN KPI METRIC CARDS (Side-by-side on Mobile & Desktop)     */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3.5">
        {/* Card 1: Pending */}
        <div
          onClick={() => setFilterStatus(filterStatus === 'PENDING' ? 'all' : 'PENDING')}
          className={`p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border transition-all cursor-pointer shadow-xs text-left ${
            filterStatus === 'PENDING'
              ? 'bg-rose-50/80 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 ring-2 ring-rose-500/30'
              : 'bg-white dark:bg-[#0d111a] border-gray-200/80 dark:border-[#283044] hover:border-rose-300/80 hover:bg-rose-50/20 dark:hover:bg-rose-950/20'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 truncate">
              Pending Calls
            </p>
            {filterStatus === 'PENDING' ? (
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
            ) : (
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500/40" />
            )}
          </div>
          <p className="text-lg sm:text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">
            {pendingCalls.length}
          </p>
        </div>

        {/* Card 2: In Progress */}
        <div
          onClick={() => setFilterStatus(filterStatus === 'ACKNOWLEDGED' ? 'all' : 'ACKNOWLEDGED')}
          className={`p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border transition-all cursor-pointer shadow-xs text-left ${
            filterStatus === 'ACKNOWLEDGED'
              ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800 ring-2 ring-blue-500/30'
              : 'bg-white dark:bg-[#0d111a] border-gray-200/80 dark:border-[#283044] hover:border-blue-300/80 hover:bg-blue-50/20 dark:hover:bg-blue-950/20'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 truncate">
              In Progress
            </p>
            {filterStatus === 'ACKNOWLEDGED' ? (
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            ) : (
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500/40" />
            )}
          </div>
          <p className="text-lg sm:text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
            {acknowledgedCalls.length}
          </p>
        </div>

        {/* Card 3: Total Active */}
        <div
          onClick={() => setFilterStatus('all')}
          className={`p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border transition-all cursor-pointer shadow-xs text-left ${
            filterStatus === 'all'
              ? 'bg-emerald-50/80 dark:bg-[#141b2b] border-emerald-300 dark:border-emerald-700 ring-2 ring-emerald-500/30'
              : 'bg-white dark:bg-[#0d111a] border-gray-200/80 dark:border-[#283044] hover:border-emerald-300/80 hover:bg-emerald-50/20 dark:hover:bg-[#141b2b]'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 truncate">
              Total Active
            </p>
            {filterStatus === 'all' ? (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            ) : (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/40" />
            )}
          </div>
          <p className="text-lg sm:text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">
            {calls.length}
          </p>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* RESTRUCTURED SEARCH & FILTER TOOLBAR                                      */}
      {/* ========================================================================= */}
      <div className="bg-white dark:bg-[#0d111a] p-3 sm:p-4 rounded-2xl border border-gray-200/80 dark:border-[#283044] shadow-xs space-y-3">
        {/* Row 1: Search Input (flex-1) + Request Type Dropdown side-by-side */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Search Table */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <Input
              placeholder="Search table # (e.g. 4, T-10)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-8 h-10 text-xs sm:text-sm bg-gray-50/80 dark:bg-[#141b2b] border-gray-200 dark:border-[#283044] dark:text-white rounded-xl focus:bg-white dark:focus:bg-[#141b2b] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 rounded-full hover:bg-gray-200 dark:hover:bg-[#283044] transition-colors cursor-pointer"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Request Type Select */}
          <div className="w-36 sm:w-48 shrink-0">
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-full h-10 text-xs font-semibold rounded-xl bg-gray-50/80 dark:bg-[#141b2b] border-gray-200 dark:border-[#283044] text-gray-800 dark:text-gray-200 shadow-2xs">
                <div className="flex items-center gap-1.5 truncate">
                  <Filter className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400 shrink-0" />
                  <SelectValue placeholder="All Types" />
                </div>
              </SelectTrigger>
              <SelectContent className="bg-white dark:bg-[#0d111a] border-gray-200 dark:border-[#283044] text-gray-900 dark:text-gray-100">
                <SelectItem value="all" className="text-xs font-medium">All Types</SelectItem>
                <SelectItem value="ORDER_READY" className="text-xs font-medium">Ready to Order</SelectItem>
                <SelectItem value="CANCEL_REQUEST" className="text-xs font-medium">Cancel Order</SelectItem>
                <SelectItem value="ASSISTANCE" className="text-xs font-medium">Assistance</SelectItem>
                <SelectItem value="BILL_REQUEST" className="text-xs font-medium">Bill Request</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Row 2: Status Pills (All, Pending, In Progress) */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100 dark:border-[#283044]/60 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 no-scrollbar">
            <button
              type="button"
              onClick={() => setFilterStatus('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                filterStatus === 'all'
                  ? 'bg-gray-900 text-white dark:bg-[#eab308] dark:text-[#1a1203] shadow-xs'
                  : 'bg-gray-100/90 dark:bg-[#141b2b] text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-[#141b2b]'
              }`}
            >
              All ({calls.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('PENDING')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                filterStatus === 'PENDING'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/30'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
              Pending ({pendingCalls.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('ACKNOWLEDGED')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                filterStatus === 'ACKNOWLEDGED'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
              In Progress ({acknowledgedCalls.length})
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* CALLS GRID LIST                                                           */}
      {/* ========================================================================= */}
      {filteredCalls.length === 0 ? (
        <Card className="border-gray-200/80 dark:border-[#283044] bg-white dark:bg-[#0d111a] shadow-xs">
          <CardContent className="p-12 text-center">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-[#141b2b] border border-blue-200/80 dark:border-[#283044] flex items-center justify-center text-amber-600 dark:text-[#eab308] mx-auto mb-3 shadow-2xs">
              <Bell className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-gray-900 dark:text-white mb-1">
              No Active Calls Matching Filter
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 max-w-sm mx-auto">
              {calls.length === 0
                ? 'All caught up! No customer table requests or assistance calls at the moment.'
                : 'No calls found matching the current search or status filter.'}
            </p>
            {(filterStatus !== 'all' || filterType !== 'all' || searchQuery) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setFilterStatus('all');
                  setFilterType('all');
                  setSearchQuery('');
                }}
                className="mt-4 text-xs dark:border-[#283044] dark:text-gray-300 dark:hover:bg-[#141b2b]"
              >
                Clear all filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Pending Calls Section */}
          {pendingCalls.filter((c) => filteredCalls.some((fc) => fc.id === c.id)).length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse" />
                <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wide">
                  Pending Attention
                </h2>
                <Badge className="bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-900 font-bold text-[10px]">
                  {pendingCalls.filter((c) => filteredCalls.some((fc) => fc.id === c.id)).length} waiting
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pendingCalls
                  .filter((c) => filteredCalls.some((fc) => fc.id === c.id))
                  .map((call) => (
                    <WaiterCallCard
                      key={call.id}
                      call={call}
                      onViewDetails={handleViewDetails}
                      onAcknowledge={handleAcknowledge}
                      onComplete={handleComplete}
                      onCreateOrder={handleCreateOrder}
                      onAddRoundToOrder={handleAddRoundToOrder}
                      onApproveCancel={handleApproveCancelOrder}
                      onDeclineCancel={handleDeclineCancelOrder}
                      onCollectPayment={handleCollectPayment}
                      onMarkFake={handleOpenMarkFake}
                      getRequestTypeBadge={getRequestTypeBadge}
                      getStatusBadge={getStatusBadge}
                      isActionLoading={isActionLoading || isProcessingCancelOrRound}
                      isManagerOrAdmin={isManagerOrAdmin}
                      getCustomerCart={getCustomerCart}
                    />
                  ))}
              </div>
            </div>
          )}

          {/* In Progress Calls Section */}
          {acknowledgedCalls.filter((c) => filteredCalls.some((fc) => fc.id === c.id)).length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wide">
                  In Progress / Attending
                </h2>
                <Badge className="bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-900 font-bold text-[10px]">
                  {acknowledgedCalls.filter((c) => filteredCalls.some((fc) => fc.id === c.id)).length} active
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {acknowledgedCalls
                  .filter((c) => filteredCalls.some((fc) => fc.id === c.id))
                  .map((call) => (
                    <WaiterCallCard
                      key={call.id}
                      call={call}
                      onViewDetails={handleViewDetails}
                      onAcknowledge={handleAcknowledge}
                      onComplete={handleComplete}
                      onCreateOrder={handleCreateOrder}
                      onAddRoundToOrder={handleAddRoundToOrder}
                      onApproveCancel={handleApproveCancelOrder}
                      onDeclineCancel={handleDeclineCancelOrder}
                      onCollectPayment={handleCollectPayment}
                      onMarkFake={handleOpenMarkFake}
                      getRequestTypeBadge={getRequestTypeBadge}
                      getStatusBadge={getStatusBadge}
                      isActionLoading={isActionLoading || isProcessingCancelOrRound}
                      isManagerOrAdmin={isManagerOrAdmin}
                      getCustomerCart={getCustomerCart}
                    />
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      <WaiterCallDetailsModal
        open={showDetailsModal}
        onOpenChange={setShowDetailsModal}
        call={selectedCall}
        notes={notes}
        setNotes={setNotes}
        extractCallItems={extractCallItems}
        getRequestTypeIcon={getRequestTypeIcon}
        getRequestTypeLabel={getRequestTypeLabel}
        getStatusBadge={getStatusBadge}
        isActionLoading={isActionLoading}
        isProcessingCancelOrRound={isProcessingCancelOrRound}
        isManagerOrAdmin={isManagerOrAdmin}
        onClose={() => setShowDetailsModal(false)}
        onAcknowledge={handleAcknowledge}
        onApproveCancel={handleApproveCancelOrder}
        onDeclineCancel={handleDeclineCancelOrder}
        onAddRoundToOrder={handleAddRoundToOrder}
        onCreateOrder={handleCreateOrder}
        onCollectPayment={handleCollectPayment}
        onComplete={handleComplete}
        onCancel={handleCancel}
        onMarkFake={handleOpenMarkFake}
      />

      <FakeCallConfirmDialog
        open={Boolean(fakeTargetCall)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setFakeTargetCall(null);
        }}
        tableNumber={fakeTargetCall?.table?.number?.replace(/^T/i, '')}
        requestTypeLabel={
          fakeTargetCall ? getRequestTypeLabel(fakeTargetCall.requestType) : undefined
        }
        isLoading={isActionLoading}
        onConfirm={handleConfirmMarkFake}
      />

      {/* Payment Collection Dialog */}
      {selectedBillRequest && (
        <PaymentCollectionDialog
          open={showPaymentDialog}
          onOpenChange={setShowPaymentDialog}
          billRequest={selectedBillRequest}
          onPaymentComplete={handlePaymentComplete}
        />
      )}
    </div>
  );
}
