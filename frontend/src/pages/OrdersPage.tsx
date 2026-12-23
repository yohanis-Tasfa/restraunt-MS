import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getDateRangeBounds, getTimeAgo } from '../utils/dateFilters';
import {
  formatOrderStatusDisplay,
  getHandoverButtonLabel,
  getHandoverNextStatus,
  getOrderStatusColor as getStatusColor,
  getPaymentStatusColor,
  hasOpenDeliveryIssue,
  isDeliveryOverdue,
} from '../components/orders/orderDisplayHelpers';
import OrderDetailsModal from '../components/orders/OrderDetailsModal';
import ThermalReceiptModal from '../components/orders/ThermalReceiptModal';
import RefundPaymentModal from '../components/orders/RefundPaymentModal';
import { ordersApi, OrderStatus, OrderType, type Order } from '../api/orders';
import { paymentsApi } from '../api/payments';
import { billRequestsApi } from '../api/billRequests';
import { useAuthStore } from '../store/authStore';
import { useNotificationStore } from '../store/notificationStore';
import { useBillRequestNotifications } from '../hooks/useBillRequestNotifications';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { Card } from '../components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import {
  Search,
  X,
  Clock,
  ShoppingBag,
  ChefHat,
  CheckCircle,
  DollarSign,
  CreditCard,
  FileText,
  Printer,
  Receipt,
  Calendar,
  Filter,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PaymentDialog from '../components/orders/PaymentDialog';

export default function OrdersPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const userRole = user?.role?.name;
  const isWaiter = userRole === 'Waiter';
  const isCashier = userRole === 'Cashier';
  const isManagerOrOwner = ['Owner', 'Manager'].includes(userRole || '');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [orderToPrint, setOrderToPrint] = useState<{ order: Order; type: 'BILL' | 'RECEIPT' } | null>(null);
  const [refundModalOrder, setRefundModalOrder] = useState<Order | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');

  // Combined filter value for mobile dropdown selector
  const combinedFilter = useMemo(() => {
    if (paymentFilter === 'unpaid') return 'unpaid';
    if (paymentFilter === 'paid') return 'paid';
    return statusFilter;
  }, [statusFilter, paymentFilter]);

  const handleCombinedFilterChange = (val: string) => {
    if (val === 'unpaid') {
      setStatusFilter('all');
      setPaymentFilter('unpaid');
    } else if (val === 'paid') {
      setStatusFilter('all');
      setPaymentFilter('paid');
    } else {
      setStatusFilter(val);
      setPaymentFilter('all');
    }
  };
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month' | 'custom'>('all');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [page, setPage] = useState(1);
  const limit = 20;

  // Calculate start & end ISO dates based on active date filter preset or custom date picker
  const dateParams = useMemo(
    () => getDateRangeBounds(dateFilter, selectedDate),
    [dateFilter, selectedDate]
  );

  const handlePresetChange = (preset: 'all' | 'today' | 'week' | 'month') => {
    setDateFilter(preset);
    setSelectedDate('');
    setPage(1);
  };

  const handleDateSelect = (dateStr: string) => {
    setSelectedDate(dateStr);
    if (dateStr) {
      setDateFilter('custom');
    } else {
      setDateFilter('all');
    }
    setPage(1);
  };

  const handleClearDate = () => {
    setSelectedDate('');
    setDateFilter('all');
    setPage(1);
  };

  const { resolveOrderNotifications, markOrderAsRead, syncOrdersStatus } = useNotificationStore();

  // Enable real-time bill request notifications
  useBillRequestNotifications();

  // Fetch bill requests to check status for orders
  const { data: billRequestsData } = useQuery({
    queryKey: ['bill-requests'],
    queryFn: () => billRequestsApi.getAll({ page: 1, limit: 100 }),
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  const billRequests = billRequestsData?.data || [];

  // Helper to get bill request for an order
  const getBillRequestForOrder = (orderId: string) => {
    return billRequests.find(
      (br: any) =>
        br.orderId === orderId && ['PENDING', 'PROCESSING', 'COMPLETED'].includes(br.status)
    );
  };

  const handleProcessPayment = (order: Order) => {
    setSelectedOrder(order);
    setIsPaymentModalOpen(true);
  };

  const handleOpenPrintSlip = async (order: Order, type: 'BILL' | 'RECEIPT') => {
    try {
      if (!order.items || order.items.length === 0) {
        const fullOrder = await ordersApi.getOrder(order.id);
        setOrderToPrint({ order: fullOrder, type });
      } else {
        setOrderToPrint({ order, type });
      }
    } catch {
      setOrderToPrint({ order, type });
    }
  };

  // Fetch orders (Waiters are strictly locked to their own orders at their assigned branch)
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['orders', user?.branch?.id, page, isWaiter ? 'my' : 'all', dateParams.startDate, dateParams.endDate],
    queryFn: () =>
      ordersApi.getOrders({
        branchId: user?.branch?.id,
        waiterId: isWaiter ? user?.id : undefined,
        page,
        limit,
        startDate: dateParams.startDate,
        endDate: dateParams.endDate,
      }),
    enabled: !!user?.branch?.id,
  });

  const orders = data?.data || [];
  const pagination = data?.pagination || null;

  // Auto-sync any existing order notifications with current orders status
  useEffect(() => {
    if (orders && orders.length > 0) {
      syncOrdersStatus(orders);
    }
  }, [orders, syncOrdersStatus]);

  // Filter orders by date range (client safety check in sync with server parameters)
  const dateScopedOrders = useMemo(() => {
    return (orders || []).filter((order: Order) => {
      if (dateFilter === 'all') return true;
      if (!order.createdAt) return true;
      const orderDate = new Date(order.createdAt).getTime();
      if (dateParams.startDate && orderDate < new Date(dateParams.startDate).getTime()) return false;
      if (dateParams.endDate && orderDate > new Date(dateParams.endDate).getTime()) return false;
      return true;
    });
  }, [orders, dateFilter, dateParams]);

  // Filter orders by search term, status, payment status, and waiter scope (client-side safety check)
  const filteredOrders = dateScopedOrders.filter((order: Order) => {
    const matchesWaiterScope =
      !isWaiter ||
      order.createdById === user?.id ||
      order.table?.assignedWaiterId === user?.id ||
      order.table?.assignedWaiter?.id === user?.id;

    // Search filter
    const matchesSearch =
      order.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.table?.number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.customer?.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.customer?.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.customerPhone?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.trackingToken?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.deliveryDriverName?.toLowerCase().includes(searchTerm.toLowerCase());

    // Status filter
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'awaiting_verification' && order.status === OrderStatus.AWAITING_VERIFICATION) ||
      (statusFilter === 'pending' && order.status === OrderStatus.PENDING) ||
      (statusFilter === 'ready' &&
        (order.status === OrderStatus.READY || order.status === OrderStatus.HANDED_OVER)) ||
      (statusFilter === 'delivery_alerts' &&
        (hasOpenDeliveryIssue(order) || isDeliveryOverdue(order))) ||
      (statusFilter === 'bill_requested' && !!getBillRequestForOrder(order.id));

    // Payment filter
    const matchesPayment =
      paymentFilter === 'all' ||
      (paymentFilter === 'unpaid' && order.paymentStatus === 'UNPAID') ||
      (paymentFilter === 'paid' && order.paymentStatus === 'PAID');

    return matchesWaiterScope && matchesSearch && matchesStatus && matchesPayment;
  });

  // Sort orders by date (newest first)
  const sortedOrders = [...filteredOrders].sort((a, b) => {
    const dateA = new Date(a.createdAt).getTime();
    const dateB = new Date(b.createdAt).getTime();
    return dateB - dateA; // Descending order (newest first)
  });

  // Update order status mutation
  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) =>
      ordersApi.updateOrderStatus(id, status),
    onSuccess: (updatedOrder) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['kitchen-orders'] });
      setSelectedOrder((prev) =>
        prev && updatedOrder && prev.id === updatedOrder.id
          ? { ...prev, status: updatedOrder.status }
          : prev
      );
      toast.success('Order status updated');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update status');
    },
  });

  // Cancel order mutation
  const cancelOrderMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      ordersApi.cancelOrder(id, reason),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      resolveOrderNotifications(vars.id, { newStatus: 'CANCELLED' });
      toast.success('Order cancelled');
      setIsDetailsModalOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to cancel order');
    },
  });

  // Verify or reject online pre-paid payment proof mutation (Cashier / Manager / Owner)
  const verifyPaymentMutation = useMutation({
    mutationFn: ({
      orderId,
      approved,
      reason,
    }: {
      orderId: string;
      approved: boolean;
      reason?: string;
    }) => ordersApi.verifyOnlinePayment(orderId, approved, reason),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['kitchen-orders'] });
      toast.success(
        vars.approved
          ? 'Online payment verified. Order sent to kitchen!'
          : 'Online payment rejected and order cancelled.'
      );
      setIsDetailsModalOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to verify payment');
    },
  });

  // Resolve customer delivery issue / dispute
  const resolveIssueMutation = useMutation({
    mutationFn: ({ orderId, note }: { orderId: string; note?: string }) =>
      ordersApi.resolveDeliveryIssue(orderId, note),
    onSuccess: (updatedOrder) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      setSelectedOrder((prev) =>
        prev && updatedOrder && prev.id === updatedOrder.id
          ? { ...prev, deliveryIssueResolved: true, notes: updatedOrder.notes }
          : prev
      );
      toast.success('Delivery issue marked as resolved');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to resolve delivery issue');
    },
  });

  // Refund payment mutation (Manager / Owner)
  const refundPaymentMutation = useMutation({
    mutationFn: ({ paymentId, reason, amount }: { paymentId: string; reason: string; amount?: number }) =>
      paymentsApi.refundPayment(paymentId, reason, amount),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast.success('Payment refunded successfully');
      setRefundModalOrder(null);
      setIsDetailsModalOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to refund payment');
    },
  });

  // Request bill mutation
  const requestBillMutation = useMutation({
    mutationFn: ({ orderId, tableId, notes }: { orderId: string; tableId?: string; notes?: string }) =>
      billRequestsApi.create({ orderId, tableId, notes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['bill-requests'] });
      toast.success('Bill request sent to cashier');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to request bill');
    },
  });

  // Mark order as SERVED mutation (when waiter delivers food to customer)
  const markAsServedMutation = useMutation({
    mutationFn: (orderId: string) => ordersApi.updateOrderStatus(orderId, OrderStatus.SERVED),
    onSuccess: (_data, orderId) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      // Instantly mark notification as SERVED & decrease unread badge counter
      resolveOrderNotifications(orderId, { newStatus: 'SERVED' });
      toast.success('Order marked as served!');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update status');
    },
  });

  const handleViewDetails = async (order: Order) => {
    try {
      // Mark notification as read when waiter inspects order
      markOrderAsRead(order.id);
      // Fetch full order details with all items
      const fullOrder = await ordersApi.getOrder(order.id);
      setSelectedOrder(fullOrder);
      setIsDetailsModalOpen(true);
    } catch (error: any) {
      toast.error('Failed to load order details');
      console.error('Error loading order:', error);
    }
  };

  const handleStatusChange = (orderId: string, status: OrderStatus) => {
    if (['HANDED_OVER', 'SERVED', 'COMPLETED', 'CANCELLED'].includes(status)) {
      resolveOrderNotifications(orderId, {
        newStatus: status === OrderStatus.HANDED_OVER ? 'ACKNOWLEDGED' : status,
      });
    }
    updateStatusMutation.mutate({ id: orderId, status });
  };

  const formatStatusDisplay = formatOrderStatusDisplay;

  const deliveryAlertsCount = dateScopedOrders.filter(
    (o: Order) => hasOpenDeliveryIssue(o) || isDeliveryOverdue(o)
  ).length;

  const handleCancelOrder = (orderId: string) => {
    const reason = window.prompt('Reason for cancelling this order? (optional)') ?? undefined;
    if (window.confirm('Confirm cancellation of this order?')) {
      cancelOrderMutation.mutate({ id: orderId, reason });
    }
  };

  const handleRequestBill = (order: Order) => {
    if (window.confirm('Request bill for this order?')) {
      requestBillMutation.mutate({
        orderId: order.id,
        tableId: order.tableId,
      });
    }
  };

  // Statistics
  const stats = {
    total: dateScopedOrders.length,
    awaitingVerification: dateScopedOrders.filter(
      (o: Order) => o.status === OrderStatus.AWAITING_VERIFICATION
    ).length,
    pending: dateScopedOrders.filter((o: Order) => o.status === OrderStatus.PENDING).length,
    ready: dateScopedOrders.filter(
      (o: Order) => o.status === OrderStatus.READY || o.status === OrderStatus.HANDED_OVER
    ).length,
    cancelled: dateScopedOrders.filter((o: Order) => o.status === OrderStatus.CANCELLED).length,
    completed: dateScopedOrders.filter((o: Order) => o.status === OrderStatus.COMPLETED).length,
    unpaid: dateScopedOrders.filter((o: Order) => o.paymentStatus === 'UNPAID').length,
    paid: dateScopedOrders.filter((o: Order) => o.paymentStatus === 'PAID').length,
    totalRevenue: dateScopedOrders.reduce((sum: number, o: Order) => sum + (o.total || 0), 0),
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4" />
          <div className="h-12 bg-gray-200 rounded" />
          <div className="space-y-3">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="h-16 bg-gray-200 rounded" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-5 md:p-6 text-gray-900 dark:text-gray-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Orders</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Manage and track all orders • Tap any row to view details
          </p>
        </div>

        {/* Date Filters & Date Picker (Top Right above KPI cards) */}
        <div className="flex items-center gap-2.5 flex-wrap self-start sm:self-auto">
          {/* Quick preset pills */}
          <div className="inline-flex items-center rounded-xl bg-gray-100 dark:bg-[#071a12] p-1 border border-gray-200 dark:border-[#143225]">
            <button
              type="button"
              onClick={() => handlePresetChange('all')}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                dateFilter === 'all'
                  ? 'bg-emerald-600 text-white shadow-sm font-semibold'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white font-medium'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => handlePresetChange('today')}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                dateFilter === 'today'
                  ? 'bg-emerald-600 text-white shadow-sm font-semibold'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white font-medium'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => handlePresetChange('week')}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                dateFilter === 'week'
                  ? 'bg-emerald-600 text-white shadow-sm font-semibold'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white font-medium'
              }`}
            >
              This Week
            </button>
            <button
              type="button"
              onClick={() => handlePresetChange('month')}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                dateFilter === 'month'
                  ? 'bg-emerald-600 text-white shadow-sm font-semibold'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white font-medium'
              }`}
            >
              This Month
            </button>
          </div>

          {/* Individual Date Picker */}
          <div className="relative flex items-center">
            <Calendar className="w-3.5 h-3.5 text-gray-400 dark:text-[#00e676]/70 absolute left-2.5 pointer-events-none" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateSelect(e.target.value)}
              title="Pick an individual date"
              className={`pl-8 pr-7 py-1.5 text-xs rounded-xl border transition-all cursor-pointer [color-scheme:light] dark:[color-scheme:dark] ${
                dateFilter === 'custom' && selectedDate
                  ? 'border-emerald-500 bg-emerald-50/60 dark:bg-[#0f2d1e] text-emerald-900 dark:text-[#00e676] font-semibold ring-2 ring-emerald-500/20'
                  : 'border-gray-200 dark:border-[#143225] bg-white dark:bg-[#071a12] text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-[#1a4231]'
              } focus:outline-none focus:ring-2 focus:ring-emerald-500/40 shadow-sm`}
            />
            {selectedDate && (
              <button
                type="button"
                onClick={handleClearDate}
                title="Clear selected date"
                className="absolute right-2 p-0.5 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#143225] transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4 mb-6">
        <Card className="p-3 sm:p-4 border-gray-200 dark:border-[#143225] dark:bg-[#091a13]">
          <div>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">Total Orders</p>
            <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mt-1">{stats.total}</p>
          </div>
        </Card>

        <Card className="p-3 sm:p-4 border-gray-200 dark:border-[#143225] dark:bg-[#091a13]">
          <div>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">Pending</p>
            <p className="text-xl sm:text-2xl font-bold text-yellow-600 dark:text-yellow-400 mt-1">{stats.pending}</p>
          </div>
        </Card>

        <Card className="p-3 sm:p-4 border-gray-200 dark:border-[#143225] dark:bg-[#091a13]">
          <div>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">Unpaid</p>
            <p className="text-xl sm:text-2xl font-bold text-red-600 dark:text-red-400 mt-1">{stats.unpaid}</p>
          </div>
        </Card>

        <Card className="p-3 sm:p-4 border-gray-200 dark:border-[#143225] dark:bg-[#091a13]">
          <div>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">Completed</p>
            <p className="text-xl sm:text-2xl font-bold text-green-600 dark:text-[#00e676] mt-1">{stats.completed}</p>
          </div>
        </Card>

        <Card className="col-span-2 sm:col-span-1 p-3 sm:p-4 border-gray-200 dark:border-[#143225] dark:bg-[#091a13]">
          <div>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">Revenue</p>
            <p className="text-xl sm:text-2xl font-bold text-green-600 dark:text-[#00e676] mt-1">
              Br {stats.totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </p>
          </div>
        </Card>
      </div>

      {/* Mobile Filter Dropdown (< 640px) */}
      <div className="sm:hidden mb-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 shrink-0 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" />
            Filter:
          </span>
          <div className="flex-1">
            <Select value={combinedFilter} onValueChange={handleCombinedFilterChange}>
              <SelectTrigger className="w-full h-10 text-xs font-semibold bg-white dark:bg-[#071a12] border-gray-200 dark:border-[#143225] text-gray-900 dark:text-gray-100 shadow-xs">
                <SelectValue placeholder="Filter orders..." />
              </SelectTrigger>
              <SelectContent className="bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225]">
                <SelectItem value="all" className="text-xs font-medium">
                  All Orders ({stats.total})
                </SelectItem>
                <SelectItem value="unpaid" className="text-xs font-medium text-red-600 dark:text-red-400">
                  Unpaid Orders ({stats.unpaid})
                </SelectItem>
                <SelectItem value="paid" className="text-xs font-medium text-emerald-600 dark:text-[#00e676]">
                  Paid Orders ({stats.paid})
                </SelectItem>
                {(isCashier || isManagerOrOwner) && (
                  <SelectItem value="awaiting_verification" className="text-xs font-medium text-amber-600 dark:text-amber-400">
                    Verify Online ({stats.awaitingVerification})
                  </SelectItem>
                )}
                {isCashier && (
                  <SelectItem value="bill_requested" className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    Bill Requested ({billRequests.filter((b: any) => b.status === 'PENDING').length})
                  </SelectItem>
                )}
                {!isCashier && (
                  <>
                    <SelectItem value="pending" className="text-xs font-medium text-yellow-600 dark:text-yellow-400">
                      Pending ({stats.pending})
                    </SelectItem>
                    <SelectItem value="ready" className="text-xs font-medium text-orange-600 dark:text-orange-400">
                      Ready ({stats.ready})
                    </SelectItem>
                  </>
                )}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Desktop / Tablet Filter Tabs (>= 640px) */}
      <div className="hidden sm:block mb-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          <Button
            variant={statusFilter === 'all' && paymentFilter === 'all' ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setStatusFilter('all');
              setPaymentFilter('all');
            }}
            className={`shrink-0 whitespace-nowrap ${
              statusFilter === 'all' && paymentFilter === 'all'
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white font-semibold'
                : 'bg-white dark:bg-[#0c2219] text-gray-900 dark:text-gray-300 border-gray-300 dark:border-[#143225] hover:bg-gray-50 dark:hover:bg-[#12281d]'
            }`}
          >
            All Orders ({stats.total})
          </Button>

          {isCashier && (
            <Button
              variant={statusFilter === 'bill_requested' ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setStatusFilter('bill_requested');
                setPaymentFilter('all');
              }}
              className={`shrink-0 whitespace-nowrap ${
                statusFilter === 'bill_requested'
                  ? 'bg-blue-600 hover:bg-blue-700 text-white font-semibold'
                  : 'bg-white dark:bg-[#0c2219] text-gray-900 dark:text-gray-300 border-gray-300 dark:border-[#143225] hover:bg-gray-50 dark:hover:bg-[#12281d]'
              }`}
            >
              <FileText className="w-4 h-4 mr-1.5" />
              Bill Requested ({billRequests.filter((b: any) => b.status === 'PENDING').length})
            </Button>
          )}

          {(isCashier || isManagerOrOwner) && stats.awaitingVerification > 0 && (
            <Button
              variant={statusFilter === 'awaiting_verification' ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setStatusFilter('awaiting_verification');
                setPaymentFilter('all');
              }}
              className={`shrink-0 whitespace-nowrap ${
                statusFilter === 'awaiting_verification'
                  ? 'bg-amber-600 hover:bg-amber-700 text-white font-semibold'
                  : 'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700/60 hover:bg-amber-100'
              }`}
            >
              <ShieldCheck className="w-4 h-4 mr-1.5" />
              Verify Online ({stats.awaitingVerification})
            </Button>
          )}

          {deliveryAlertsCount > 0 && (
            <Button
              variant={statusFilter === 'delivery_alerts' ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setStatusFilter('delivery_alerts');
                setPaymentFilter('all');
              }}
              className={`shrink-0 whitespace-nowrap ${
                statusFilter === 'delivery_alerts'
                  ? 'bg-rose-600 hover:bg-rose-700 text-white font-semibold'
                  : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-700/60 hover:bg-rose-100 animate-pulse'
              }`}
            >
              <AlertTriangle className="w-4 h-4 mr-1.5" />
              Delivery Alerts ({deliveryAlertsCount})
            </Button>
          )}

          {!isCashier && (
            <>
              <Button
                variant={statusFilter === 'pending' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setStatusFilter('pending');
                  setPaymentFilter('all');
                }}
                className={`shrink-0 whitespace-nowrap ${
                  statusFilter === 'pending'
                    ? 'bg-yellow-600 hover:bg-yellow-700 text-white'
                    : 'bg-white dark:bg-[#0c2219] text-gray-900 dark:text-gray-300 border-gray-300 dark:border-[#143225] hover:bg-gray-50 dark:hover:bg-[#12281d]'
                }`}
              >
                Pending ({stats.pending})
              </Button>
              <Button
                variant={statusFilter === 'ready' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setStatusFilter('ready');
                  setPaymentFilter('all');
                }}
                className={`shrink-0 whitespace-nowrap ${
                  statusFilter === 'ready'
                    ? 'bg-orange-600 hover:bg-orange-700 text-white'
                    : 'bg-white dark:bg-[#0c2219] text-gray-900 dark:text-gray-300 border-gray-300 dark:border-[#143225] hover:bg-gray-50 dark:hover:bg-[#12281d]'
                }`}
              >
                Ready ({stats.ready})
              </Button>
            </>
          )}

          <Button
            variant={paymentFilter === 'unpaid' ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setStatusFilter('all');
              setPaymentFilter('unpaid');
            }}
            className={`shrink-0 whitespace-nowrap ${
              paymentFilter === 'unpaid'
                ? 'bg-red-600 hover:bg-red-700 text-white font-semibold'
                : 'bg-white dark:bg-[#0c2219] text-gray-900 dark:text-gray-300 border-gray-300 dark:border-[#143225] hover:bg-gray-50 dark:hover:bg-[#12281d]'
            }`}
          >
            <CreditCard className="w-4 h-4 mr-1.5" />
            Unpaid Orders ({stats.unpaid})
          </Button>
          <Button
            variant={paymentFilter === 'paid' ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setStatusFilter('all');
              setPaymentFilter('paid');
            }}
            className={`shrink-0 whitespace-nowrap ${
              paymentFilter === 'paid'
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white font-semibold'
                : 'bg-white dark:bg-[#0c2219] text-gray-900 dark:text-gray-300 border-gray-300 dark:border-[#143225] hover:bg-gray-50 dark:hover:bg-[#12281d]'
            }`}
          >
            <CheckCircle className="w-4 h-4 mr-1.5 text-emerald-400" />
            Paid Orders ({stats.paid})
          </Button>
        </div>
      </div>

      {/* Urgent Delivery Alert Banner (Customer Issue or Late >35m in Transit) */}
      {deliveryAlertsCount > 0 && statusFilter !== 'delivery_alerts' && (
        <div className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 text-rose-900 dark:text-rose-200 text-xs sm:text-sm font-semibold">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              {deliveryAlertsCount} delivery order{deliveryAlertsCount > 1 ? 's require' : ' requires'} urgent check (customer reported non-delivery or rider overdue over 35m).
            </span>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setStatusFilter('delivery_alerts');
              setPaymentFilter('all');
            }}
            className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
          >
            Inspect Now
          </Button>
        </div>
      )}

      {/* Search Bar */}
      <div className="mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <Input
            placeholder="Search order id, customer, table..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 h-11 bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225] dark:text-white dark:placeholder-gray-500"
          />
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white dark:bg-[#091a13] rounded-xl border border-gray-200 dark:border-[#143225] overflow-hidden shadow-xs w-full">
        {/* Table Header: 4 columns only - Action, Order, Table, Total */}
        <div className="grid grid-cols-[135px_50px_65px_1fr] sm:grid-cols-[170px_70px_90px_1fr] gap-2 sm:gap-4 px-3 sm:px-4 py-3 bg-gray-50/90 dark:bg-[#07150f] border-b border-gray-200 dark:border-[#143225] text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider items-center">
          <div>Action</div>
          <div>Order</div>
          <div>Table</div>
          <div className="text-right">Total</div>
        </div>

        {/* Table Body */}
        <div className="divide-y divide-gray-200 dark:divide-[#143225]">
              {sortedOrders.length === 0 ? (
                <div className="text-center py-12">
                  <div className="text-gray-400 dark:text-gray-500 mb-2">No orders found</div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {searchTerm
                      ? 'Try adjusting your search'
                      : 'Orders will appear here once created'}
                  </p>
                </div>
              ) : (
                sortedOrders.map((order: Order, index: number) => (
                  <div
                    key={order.id}
                    onClick={() => handleViewDetails(order)}
                    className="grid grid-cols-[135px_50px_65px_1fr] sm:grid-cols-[170px_70px_90px_1fr] gap-2 sm:gap-4 px-3 sm:px-4 py-3 hover:bg-gray-50/80 dark:hover:bg-[#0c2f21]/30 transition-colors items-center text-sm cursor-pointer"
                    title="Tap to view full order details"
                  >
                    {/* 1. Actions (Far Left) */}
                    <div className="flex items-center gap-1 flex-wrap" onClick={(e) => e.stopPropagation()}>
                      {(() => {
                        const billRequest = getBillRequestForOrder(order.id);
                        const isUnpaid = order.paymentStatus === 'UNPAID';
                        const isAwaitingHandover =
                          order.status === OrderStatus.READY ||
                          order.status === OrderStatus.HANDED_OVER;

                        // Cashier Role Actions
                        if (isCashier) {
                          return (
                            <div className="flex items-center gap-1 flex-wrap">
                              {order.status === OrderStatus.AWAITING_VERIFICATION ? (
                                <Button
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleViewDetails(order);
                                  }}
                                  className="bg-amber-600 hover:bg-amber-700 text-white text-xs h-7 px-2.5 gap-1 font-semibold shadow-xs"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  Verify Proof
                                </Button>
                              ) : (
                                <>
                                  {isAwaitingHandover && order.type !== 'DINE_IN' && (
                                    <Button
                                      size="sm"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleStatusChange(order.id, OrderStatus.COMPLETED);
                                      }}
                                      disabled={updateStatusMutation.isPending}
                                      className="bg-green-600 hover:bg-green-700 text-white text-xs h-7 px-2 font-medium"
                                    >
                                      <CheckCircle className="w-3.5 h-3.5 mr-1" />
                                      {getHandoverButtonLabel(order, true)}
                                    </Button>
                                  )}
                                  {isUnpaid ? (
                                    <Button
                                      size="sm"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenPrintSlip(order, 'BILL');
                                      }}
                                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-7 px-2.5 gap-1 font-semibold shadow-xs"
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                      Print Bill
                                    </Button>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenPrintSlip(order, 'RECEIPT');
                                      }}
                                      className="border-gray-300 dark:border-[#143225] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#0c2219] text-xs h-7 px-2.5 gap-1 font-semibold"
                                    >
                                      <Receipt className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00e676]" />
                                      Receipt
                                    </Button>
                                  )}
                                </>
                              )}
                            </div>
                          );
                        }

                        // Waiter & Manager Role Actions
                        const canRequestBill =
                          (isWaiter || isManagerOrOwner) &&
                          ['SERVED', 'COMPLETED'].includes(order.status) &&
                          isUnpaid &&
                          !billRequest;

                        const billReady = billRequest?.status === 'COMPLETED' && isUnpaid;
                        const billInProgress = billRequest && billRequest.status !== 'COMPLETED';

                        return (
                          <div className="flex items-center gap-1 flex-wrap">
                            {order.status === OrderStatus.AWAITING_VERIFICATION && isManagerOrOwner && (
                              <Button
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleViewDetails(order);
                                }}
                                className="bg-amber-600 hover:bg-amber-700 text-white text-xs h-7 px-2 font-semibold shadow-xs"
                              >
                                <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                                Verify
                              </Button>
                            )}

                            {/* Confirm delivered to customer / served to table (after kitchen READY or HANDED_OVER) */}
                            {isAwaitingHandover && (isWaiter || isManagerOrOwner) && (
                              <Button
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const nextStatus = getHandoverNextStatus(order);
                                  if (nextStatus === OrderStatus.SERVED) {
                                    markAsServedMutation.mutate(order.id);
                                  } else {
                                    handleStatusChange(order.id, nextStatus);
                                  }
                                }}
                                disabled={
                                  markAsServedMutation.isPending || updateStatusMutation.isPending
                                }
                                className="bg-green-600 hover:bg-green-700 text-white text-xs h-7 px-2 font-medium"
                              >
                                <CheckCircle className="w-3.5 h-3.5 mr-1" />
                                {getHandoverButtonLabel(order, true)}
                              </Button>
                            )}

                            {/* Show bill status badge */}
                            {billInProgress && (
                              <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 border-blue-300 dark:border-blue-800 font-normal text-xs py-0.5 px-2">
                                {billRequest.status === 'PENDING' && 'Bill Req.'}
                                {billRequest.status === 'PROCESSING' && 'In Progress'}
                              </Badge>
                            )}

                            {/* Request Bill button - ONLY for Waiters/Managers */}
                            {canRequestBill && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRequestBill(order);
                                }}
                                className="border-blue-300 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950/40 text-xs h-7 px-2 font-medium"
                              >
                                <FileText className="w-3.5 h-3.5 mr-1" />
                                Request Bill
                              </Button>
                            )}

                            {/* Collect Payment button for Waiter/Manager */}
                            {(billReady || (isUnpaid && !billRequest && !canRequestBill)) && (
                              <Button
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleProcessPayment(order);
                                }}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-7 px-2 font-medium shadow-xs"
                              >
                                <CreditCard className="w-3.5 h-3.5 mr-1" />
                                Collect
                              </Button>
                            )}

                            {/* Paid Badge if already paid */}
                            {order.paymentStatus === 'PAID' && (
                              <span className="text-xs font-medium text-emerald-600 dark:text-[#00e676] flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/40">
                                Paid
                              </span>
                            )}

                            {/* Cancel / Void button - pre-kitchen for Waiter, any unpaid active order for Manager/Owner */}
                            {order.status !== OrderStatus.CANCELLED &&
                              order.status !== OrderStatus.COMPLETED &&
                              order.paymentStatus !== 'PAID' &&
                              (isManagerOrOwner ||
                                (isWaiter &&
                                  (order.status === OrderStatus.PENDING ||
                                    order.status === OrderStatus.CONFIRMED))) && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCancelOrder(order.id);
                                  }}
                                  className="p-1 hover:bg-red-50 dark:hover:bg-red-950/40 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded transition-colors cursor-pointer"
                                  title="Cancel / Void Order"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                          </div>
                        );
                      })()}
                    </div>

                    {/* 2. Sequential Order Number */}
                    <div className="font-semibold text-gray-900 dark:text-white">
                      #{(page - 1) * limit + index + 1}
                    </div>

                    {/* 3. Table / Guest Channel & Delivery Accountability */}
                    <div className="text-gray-800 dark:text-gray-200 font-medium min-w-0">
                      <div className="truncate">
                        {order.table
                          ? `T-${order.table.number}`
                          : order.customerName || order.type.replace('_', ' ')}
                      </div>
                      {order.type === 'DELIVERY' && (
                        <div className="flex items-center gap-1 flex-wrap mt-0.5">
                          {order.deliveryDriverName && (
                            <span className="text-[10px] text-gray-500 dark:text-gray-400 truncate max-w-[130px]">
                              Rider: {order.deliveryDriverName}
                            </span>
                          )}
                          {hasOpenDeliveryIssue(order) && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 border border-rose-300">
                              Issue
                            </span>
                          )}
                          {!hasOpenDeliveryIssue(order) && isDeliveryOverdue(order) && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-300">
                              Late {getTransitMinutes(order)}m
                            </span>
                          )}
                          {order.customerConfirmedAt && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">
                              Customer Confirmed
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* 4. Total */}
                    <div className="text-right font-bold text-gray-900 dark:text-[#00e676]">
                      Br {order.total.toFixed(2)}
                    </div>
                  </div>
            ))
          )}
        </div>
      </div>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-6">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="dark:border-[#143225] dark:text-gray-300 dark:hover:bg-[#0c2219]"
          >
            Previous
          </Button>
          <span className="text-sm text-gray-600 dark:text-gray-400">
            Page {page} of {pagination.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            disabled={page === pagination.totalPages}
            className="dark:border-[#143225] dark:text-gray-300 dark:hover:bg-[#0c2219]"
          >
            Next
          </Button>
        </div>
      )}

      {/* Order Details Modal */}
      <OrderDetailsModal
        open={isDetailsModalOpen}
        order={selectedOrder}
        billRequest={selectedOrder ? getBillRequestForOrder(selectedOrder.id) : null}
        isCashier={isCashier}
        isWaiter={isWaiter}
        isManagerOrOwner={isManagerOrOwner}
        isUpdatingStatus={updateStatusMutation.isPending}
        isVerifyingPayment={verifyPaymentMutation.isPending}
        isResolvingIssue={resolveIssueMutation.isPending}
        onOpenChange={setIsDetailsModalOpen}
        onStatusChange={handleStatusChange}
        onCancelOrder={handleCancelOrder}
        onRequestBill={handleRequestBill}
        onProcessPayment={handleProcessPayment}
        onOpenPrintSlip={handleOpenPrintSlip}
        onVerifyPayment={(payload) => verifyPaymentMutation.mutate(payload)}
        onResolveIssue={(payload) => resolveIssueMutation.mutate(payload)}
        onOpenRefundModal={setRefundModalOrder}
      />

      {/* Printable Bill / Receipt Slip Modal */}
      <ThermalReceiptModal
        orderToPrint={orderToPrint}
        branchName={user?.branch?.name}
        onClose={() => setOrderToPrint(null)}
      />

      {/* Payment Dialog */}
      <PaymentDialog
        open={isPaymentModalOpen}
        onOpenChange={setIsPaymentModalOpen}
        order={selectedOrder}
      />

      {/* Refund Payment Dialog */}
      <RefundPaymentModal
        order={refundModalOrder}
        isSubmitting={refundPaymentMutation.isPending}
        onClose={() => setRefundModalOrder(null)}
        onConfirm={(payload) => refundPaymentMutation.mutate(payload)}
      />
    </div>
  );
}
