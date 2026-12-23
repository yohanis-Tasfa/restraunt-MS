import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../components/ui/dialog';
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
  Ban,
  MapPin,
  Navigation,
  Copy,
  AlertTriangle,
  UserCheck,
  Truck,
  RotateCcw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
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
  const [refundPaymentId, setRefundPaymentId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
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
  const dateParams = useMemo(() => {
    if (dateFilter === 'all') {
      return { startDate: undefined, endDate: undefined };
    }

    const now = new Date();

    if (dateFilter === 'today') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      return {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      };
    }

    if (dateFilter === 'week') {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      return {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      };
    }

    if (dateFilter === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      return {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      };
    }

    if (dateFilter === 'custom' && selectedDate) {
      const parts = selectedDate.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10);
        const d = parseInt(parts[2], 10);
        if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
          const start = new Date(y, m - 1, d, 0, 0, 0, 0);
          const end = new Date(y, m - 1, d, 23, 59, 59, 999);
          return {
            startDate: start.toISOString(),
            endDate: end.toISOString(),
          };
        }
      }
    }

    return { startDate: undefined, endDate: undefined };
  }, [dateFilter, selectedDate]);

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
      setRefundPaymentId('');
      setRefundAmount('');
      setRefundReason('');
      setIsDetailsModalOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to refund payment');
    },
  });

  const openRefundModal = (order: Order) => {
    const activePayment =
      order.payments?.find((p: any) => p.status !== 'refunded') || order.payments?.[0];
    setRefundModalOrder(order);
    setRefundPaymentId(activePayment?.id || '');
    setRefundAmount(activePayment ? String(activePayment.amount) : String(order.total));
    setRefundReason('');
  };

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

  const getHandoverNextStatus = (order: Order) =>
    order.type === 'DELIVERY' || order.type === 'TAKEAWAY' || order.type === 'ONLINE'
      ? OrderStatus.COMPLETED
      : OrderStatus.SERVED;

  const getHandoverButtonLabel = (order: Order, compact = false) => {
    if (order.type === 'DELIVERY') {
      return compact ? 'Delivered' : 'Mark Delivered to Customer';
    }
    if (order.type === 'TAKEAWAY' || order.type === 'ONLINE') {
      return compact ? 'Picked Up' : 'Mark Picked Up';
    }
    return compact ? 'Served' : 'Mark Served to Table';
  };

  const formatStatusDisplay = (order: Order) => {
    if (order.status === OrderStatus.HANDED_OVER) {
      if (order.type === 'DELIVERY') return 'OUT FOR DELIVERY';
      if (order.type === 'TAKEAWAY' || order.type === 'ONLINE') return 'AT COUNTER';
      return 'WITH WAITER';
    }
    return order.status;
  };

  const hasOpenDeliveryIssue = (order: Order) =>
    Boolean(order.deliveryIssue && !order.deliveryIssueResolved);

  const getTransitMinutes = (order: Order) => {
    if (!order.handedOverAt) return 0;
    return Math.max(0, Math.floor((Date.now() - new Date(order.handedOverAt).getTime()) / 60000));
  };

  const isDeliveryOverdue = (order: Order) =>
    order.type === 'DELIVERY' &&
    order.status === OrderStatus.HANDED_OVER &&
    getTransitMinutes(order) >= 35;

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

  const getStatusColor = (status: OrderStatus) => {
    switch (status) {
      case OrderStatus.AWAITING_VERIFICATION:
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case OrderStatus.PENDING:
        return 'bg-yellow-100 text-yellow-700';
      case OrderStatus.CONFIRMED:
        return 'bg-blue-100 text-blue-700';
      case OrderStatus.PREPARING:
        return 'bg-purple-100 text-purple-700';
      case OrderStatus.READY:
        return 'bg-green-100 text-green-700';
      case OrderStatus.HANDED_OVER:
        return 'bg-cyan-100 text-cyan-800 border-cyan-300';
      case OrderStatus.SERVED:
        return 'bg-teal-100 text-teal-700';
      case OrderStatus.COMPLETED:
        return 'bg-green-100 text-green-700';
      case OrderStatus.CANCELLED:
        return 'bg-red-100 text-red-700';
      case OrderStatus.REFUNDED:
        return 'bg-rose-100 text-rose-800 border-rose-300';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getPaymentStatusColor = (status: string) => {
    switch (status) {
      case 'PAID':
        return 'bg-green-100 text-green-700';
      case 'UNPAID':
        return 'bg-red-100 text-red-700';
      case 'PARTIAL':
        return 'bg-yellow-100 text-yellow-700';
      case 'REFUNDED':
        return 'bg-rose-100 text-rose-800';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / 60000);

    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    return `${Math.floor(diffInMinutes / 1440)}d ago`;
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
      <Dialog open={isDetailsModalOpen} onOpenChange={setIsDetailsModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] text-gray-900 dark:text-gray-100 p-4 sm:p-6 rounded-2xl shadow-2xl">
          <DialogHeader>
            <DialogTitle>Order Details</DialogTitle>
            <DialogDescription>
              #{selectedOrder?.orderNumber} •{' '}
              {selectedOrder && format(new Date(selectedOrder.createdAt), 'MMM dd, yyyy HH:mm')}
            </DialogDescription>
          </DialogHeader>

          {selectedOrder && (
            <div className="space-y-6">
              {/* Order Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Order Type</p>
                  <p className="font-medium text-gray-900 dark:text-white">{selectedOrder.type.replace('_', ' ')}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Status</p>
                  <Badge className={getStatusColor(selectedOrder.status)}>
                    {formatStatusDisplay(selectedOrder)}
                  </Badge>
                </div>
                {selectedOrder.table && (
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Table</p>
                    <p className="font-medium text-gray-900 dark:text-white">Table {selectedOrder.table.number}</p>
                  </div>
                )}
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Payment Status</p>
                  <Badge className={getPaymentStatusColor(selectedOrder.paymentStatus)}>
                    {selectedOrder.paymentStatus}
                  </Badge>
                </div>
                {selectedOrder.createdBy && (
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Waiter</p>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {selectedOrder.createdBy.firstName} {selectedOrder.createdBy.lastName}
                    </p>
                  </div>
                )}
                {(selectedOrder.customer || selectedOrder.customerName) && (
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Customer</p>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {selectedOrder.customer
                        ? `${selectedOrder.customer.firstName} ${selectedOrder.customer.lastName}`
                        : selectedOrder.customerName}
                      {selectedOrder.customerPhone ? ` (${selectedOrder.customerPhone})` : ''}
                    </p>
                  </div>
                )}
                {(selectedOrder.deliveryAddress ||
                  selectedOrder.deliveryMapUrl ||
                  (selectedOrder.deliveryLatitude != null &&
                    selectedOrder.deliveryLongitude != null)) && (() => {
                  const hasCoords =
                    selectedOrder.deliveryLatitude != null &&
                    selectedOrder.deliveryLongitude != null;
                  const navUrl =
                    selectedOrder.deliveryMapUrl ||
                    (hasCoords
                      ? `https://www.google.com/maps/dir/?api=1&destination=${selectedOrder.deliveryLatitude},${selectedOrder.deliveryLongitude}`
                      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          selectedOrder.deliveryAddress || ''
                        )}`);

                  return (
                    <div className="col-span-2 p-3 rounded-xl bg-emerald-50/70 dark:bg-[#071a12] border border-emerald-200 dark:border-[#143225] space-y-2.5">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="space-y-0.5">
                          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800 dark:text-[#00e676] flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5" />
                            Delivery Destination
                          </p>
                          {selectedOrder.deliveryAddress && (
                            <p className="font-medium text-sm text-gray-900 dark:text-white">
                              {selectedOrder.deliveryAddress}
                            </p>
                          )}
                          {hasCoords && (
                            <p className="text-[11px] font-mono text-gray-500 dark:text-gray-400">
                              GPS Pin: {selectedOrder.deliveryLatitude!.toFixed(6)},{' '}
                              {selectedOrder.deliveryLongitude!.toFixed(6)}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={navUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00e676] hover:bg-[#00c853] text-[#032314] font-bold text-xs transition-colors"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            {hasCoords || selectedOrder.deliveryMapUrl
                              ? 'Navigate in Google Maps'
                              : 'Open in Maps'}
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(navUrl);
                              toast.success('Delivery map link copied for rider');
                            }}
                            title="Copy map link to send to delivery driver"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-[#145d3e] bg-white dark:bg-[#091a13] text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-[#0c2219] cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            Copy Link
                          </button>
                        </div>
                      </div>

                      {/* Driver & Customer Confirmation Status Strip */}
                      <div className="pt-2 border-t border-emerald-200/80 dark:border-[#143225] flex items-center justify-between gap-2 flex-wrap text-xs">
                        <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300">
                          <Truck className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00e676]" />
                          <span>
                            Rider:{' '}
                            <strong className="text-gray-900 dark:text-white">
                              {selectedOrder.deliveryDriverName || 'Not assigned yet'}
                            </strong>
                          </span>
                          {selectedOrder.handedOverAt && (
                            <span
                              className={`ml-1 font-medium ${
                                isDeliveryOverdue(selectedOrder)
                                  ? 'text-rose-600 font-bold'
                                  : 'text-gray-500 dark:text-gray-400'
                              }`}
                            >
                              (Out {getTransitMinutes(selectedOrder)}m ago)
                            </span>
                          )}
                        </div>

                        {selectedOrder.customerConfirmedAt ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-[#00e676] font-bold text-[11px]">
                            <UserCheck className="w-3.5 h-3.5" />
                            Customer Confirmed Receipt
                          </span>
                        ) : selectedOrder.status === OrderStatus.COMPLETED ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-semibold text-[11px]">
                            Staff Marked Delivered (Awaiting Customer Confirm)
                          </span>
                        ) : selectedOrder.status === OrderStatus.HANDED_OVER ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-100 dark:bg-cyan-950/50 text-cyan-800 dark:text-cyan-300 font-semibold text-[11px]">
                            In Transit with Rider
                          </span>
                        ) : null}
                      </div>
                    </div>
                  );
                })()}

                {/* Customer Reported Delivery Issue Card */}
                {selectedOrder.deliveryIssue && (
                  <div
                    className={`col-span-2 p-3.5 rounded-xl border space-y-2 ${
                      selectedOrder.deliveryIssueResolved
                        ? 'bg-gray-50 dark:bg-[#071a12] border-gray-200 dark:border-[#143225]'
                        : 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="space-y-0.5">
                        <p
                          className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                            selectedOrder.deliveryIssueResolved
                              ? 'text-emerald-700 dark:text-[#00e676]'
                              : 'text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          <AlertTriangle className="w-4 h-4" />
                          {selectedOrder.deliveryIssueResolved
                            ? 'Customer Delivery Issue (Resolved)'
                            : 'URGENT: Customer Reported Delivery Issue'}
                        </p>
                        <p className="text-sm font-medium text-gray-900 dark:text-white">
                          {selectedOrder.deliveryIssue}
                        </p>
                        {selectedOrder.deliveryIssueAt && (
                          <p className="text-[11px] text-gray-500 dark:text-gray-400">
                            Reported at {format(new Date(selectedOrder.deliveryIssueAt), 'MMM dd, HH:mm')}
                          </p>
                        )}
                      </div>

                      {!selectedOrder.deliveryIssueResolved && (isCashier || isManagerOrOwner) && (
                        <Button
                          size="sm"
                          onClick={() => {
                            const note =
                              window.prompt('Resolution note (e.g., Called driver & customer confirmed):') ??
                              undefined;
                            resolveIssueMutation.mutate({ orderId: selectedOrder.id, note });
                          }}
                          disabled={resolveIssueMutation.isPending}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Resolve Issue
                        </Button>
                      )}
                    </div>
                  </div>
                )}
                {selectedOrder.pickupTime && (
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Pickup Time</p>
                    <p className="font-medium text-gray-900 dark:text-white">{selectedOrder.pickupTime}</p>
                  </div>
                )}
                {selectedOrder.trackingToken && (
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Tracking Code</p>
                    <p className="font-mono font-bold text-emerald-700 dark:text-[#00e676]">
                      {selectedOrder.trackingToken}
                    </p>
                  </div>
                )}
              </div>

              {/* Online Pre-Paid Proof Review Panel */}
              {selectedOrder.status === OrderStatus.AWAITING_VERIFICATION && (isCashier || isManagerOrOwner) && (() => {
                const latestPayment = selectedOrder.payments?.[0];
                const proofUrl = latestPayment?.proofImageUrl || latestPayment?.receiptUrl;
                const txnRef = latestPayment?.transactionRef || latestPayment?.transactionId;
                return (
                  <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/25 border border-amber-300 dark:border-amber-700/60 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" />
                          Online Pre-Payment Verification Required
                        </h4>
                        <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                          Verify payment receipt before releasing this order to the kitchen.
                        </p>
                      </div>
                      <Badge className="bg-amber-200 text-amber-950 font-bold">
                        {selectedOrder.paymentMethod || latestPayment?.method || 'PREPAID'}
                      </Badge>
                    </div>

                    {txnRef && (
                      <p className="text-xs text-gray-800 dark:text-gray-200">
                        <span className="font-semibold">Transaction Ref:</span>{' '}
                        <span className="font-mono">{txnRef}</span>
                      </p>
                    )}

                    {proofUrl && (
                      <div className="rounded-lg overflow-hidden border border-amber-200 dark:border-amber-800 bg-white dark:bg-[#071a12]">
                        <img
                          src={proofUrl}
                          alt="Customer payment proof"
                          className="max-h-60 w-full object-contain"
                        />
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() =>
                          verifyPaymentMutation.mutate({
                            orderId: selectedOrder.id,
                            approved: true,
                          })
                        }
                        disabled={verifyPaymentMutation.isPending}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                      >
                        <CheckCircle className="w-4 h-4 mr-1.5" />
                        Verify & Send to Kitchen
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          const reason = window.prompt('Reason for rejecting proof?') || 'Payment proof could not be verified';
                          verifyPaymentMutation.mutate({
                            orderId: selectedOrder.id,
                            approved: false,
                            reason,
                          });
                        }}
                        disabled={verifyPaymentMutation.isPending}
                        className="cursor-pointer"
                      >
                        <Ban className="w-4 h-4 mr-1.5" />
                        Reject
                      </Button>
                    </div>
                  </div>
                );
              })()}

              {/* Items */}
              <div>
                <h3 className="font-semibold mb-3 text-gray-900 dark:text-white">Order Items</h3>
                <div className="space-y-2">
                  {(selectedOrder.items || []).map((item: any) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-3 bg-gray-50 dark:bg-[#071a12] border border-gray-100 dark:border-[#143225] rounded-lg"
                    >
                      <div className="flex-1">
                        <p className="font-medium text-gray-900 dark:text-white">
                          {item.menuItem?.name || 'Unknown Item'}
                          {item.variantName ? ` (${item.variantName})` : ''}
                        </p>
                        {Array.isArray(item.addons) && item.addons.length > 0 && (
                          <p className="text-xs text-emerald-700 dark:text-[#00e676]">
                            + {item.addons.map((a: any) => (typeof a === 'string' ? a : a.name)).join(', ')}
                          </p>
                        )}
                        <p className="text-sm text-gray-600 dark:text-gray-400">Qty: {item.quantity}</p>
                        {item.notes && (
                          <p className="text-sm text-gray-500 dark:text-gray-400 italic">Note: {item.notes}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-gray-900 dark:text-white">Br {(item.subtotal || 0).toFixed(2)}</p>
                        <p className="text-sm text-gray-600 dark:text-gray-400">@ Br {(item.price || 0).toFixed(2)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totals */}
              <div className="border-t border-gray-200 dark:border-[#143225] pt-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Subtotal</span>
                  <span className="font-medium text-gray-900 dark:text-white">Br {selectedOrder.subtotal.toFixed(2)}</span>
                </div>
                {selectedOrder.tax > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">Tax</span>
                    <span className="font-medium text-gray-900 dark:text-white">Br {selectedOrder.tax.toFixed(2)}</span>
                  </div>
                )}
                {selectedOrder.vat > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">VAT (15%)</span>
                    <span className="font-medium text-gray-900 dark:text-white">Br {selectedOrder.vat.toFixed(2)}</span>
                  </div>
                )}
                {selectedOrder.serviceCharge > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">Service Charge</span>
                    <span className="font-medium text-gray-900 dark:text-white">Br {selectedOrder.serviceCharge.toFixed(2)}</span>
                  </div>
                )}
                {(selectedOrder.deliveryFee ?? 0) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">Delivery Fee</span>
                    <span className="font-medium text-gray-900 dark:text-white">Br {Number(selectedOrder.deliveryFee).toFixed(2)}</span>
                  </div>
                )}
                {selectedOrder.discount > 0 && (
                  <div className="flex justify-between text-sm text-red-600 dark:text-red-400">
                    <span>Discount</span>
                    <span className="font-medium">-Br {selectedOrder.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold pt-2 border-t border-gray-200 dark:border-[#143225]">
                  <span className="text-gray-900 dark:text-white">Total</span>
                  <span className="font-extrabold text-emerald-800 dark:text-[#00e676]">
                    Br {selectedOrder.total.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Notes */}
              {(selectedOrder.notes || selectedOrder.specialInstructions) && (
                <div>
                  <h3 className="font-semibold mb-2 text-gray-900 dark:text-white">Notes</h3>
                  {selectedOrder.notes && (
                    <p className="text-sm text-gray-600 dark:text-gray-400">{selectedOrder.notes}</p>
                  )}
                  {selectedOrder.specialInstructions && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 italic">
                      Special: {selectedOrder.specialInstructions}
                    </p>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2 pt-4 border-t border-gray-200 dark:border-[#143225] flex-wrap">
                {(() => {
                  const billRequest = getBillRequestForOrder(selectedOrder.id);
                  const isUnpaid = selectedOrder.paymentStatus === 'UNPAID';

                  // Cashier Role: Mark Delivery/Takeaway Delivered + Print Bill / Receipt
                  if (isCashier) {
                    const canConfirmOffPremise =
                      selectedOrder.type !== 'DINE_IN' &&
                      (selectedOrder.status === OrderStatus.READY ||
                        selectedOrder.status === OrderStatus.HANDED_OVER);
                    return (
                      <div className="flex gap-2 w-full flex-wrap">
                        {canConfirmOffPremise && (
                          <Button
                            onClick={() =>
                              handleStatusChange(selectedOrder.id, OrderStatus.COMPLETED)
                            }
                            disabled={updateStatusMutation.isPending}
                            className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold gap-1.5"
                          >
                            <CheckCircle className="w-4 h-4" />
                            {getHandoverButtonLabel(selectedOrder)}
                          </Button>
                        )}
                        {isUnpaid ? (
                          <Button
                            onClick={() => {
                              setIsDetailsModalOpen(false);
                              handleOpenPrintSlip(selectedOrder, 'BILL');
                            }}
                            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold gap-1.5"
                          >
                            <Printer className="w-4 h-4" />
                            Print Customer Bill
                          </Button>
                        ) : (
                          <Button
                            onClick={() => {
                              setIsDetailsModalOpen(false);
                              handleOpenPrintSlip(selectedOrder, 'RECEIPT');
                            }}
                            className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1.5"
                          >
                            <Receipt className="w-4 h-4" />
                            Print Payment Receipt
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          onClick={() => setIsDetailsModalOpen(false)}
                          className="px-4"
                        >
                          Close
                        </Button>
                      </div>
                    );
                  }

                  // Waiter & Manager Role Actions
                  const canRequestBill =
                    (isWaiter || isManagerOrOwner) &&
                    ['SERVED', 'COMPLETED'].includes(selectedOrder.status) &&
                    isUnpaid &&
                    !billRequest;

                  const billReady = billRequest?.status === 'COMPLETED' && isUnpaid;
                  const billInProgress = billRequest && billRequest.status !== 'COMPLETED';

                  return (
                    <>
                      {/* Show bill status message */}
                      {billInProgress && (
                        <div className="w-full mb-2 p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded-lg">
                          <p className="text-sm text-blue-800 dark:text-blue-300 font-medium">
                            {billRequest.status === 'PENDING' && 'Bill request sent to cashier'}
                            {billRequest.status === 'PROCESSING' && 'Cashier is processing bill request'}
                          </p>
                        </div>
                      )}

                      {billReady && (
                        <div className="w-full mb-2 p-3 bg-green-50 dark:bg-emerald-950/30 border border-green-200 dark:border-[#143225] rounded-lg">
                          <p className="text-sm text-green-800 dark:text-[#00e676] font-medium">
                            Bill is ready! You can now collect payment from customer
                          </p>
                        </div>
                      )}

                      {/* Request Bill button - ONLY for Waiters/Managers */}
                      {canRequestBill && (
                        <Button
                          onClick={() => {
                            setIsDetailsModalOpen(false);
                            handleRequestBill(selectedOrder);
                          }}
                          variant="outline"
                          className="flex-1 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                        >
                          <FileText className="w-4 h-4 mr-2" />
                          Request Bill
                        </Button>
                      )}

                      {/* Collect Payment Button when bill is ready */}
                      {billReady && (
                        <Button
                          onClick={() => {
                            setIsDetailsModalOpen(false);
                            handleProcessPayment(selectedOrder);
                          }}
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                        >
                          <CreditCard className="w-4 h-4 mr-2" />
                          Collect Payment
                        </Button>
                      )}

                      {/* Manager/Owner fallback payment button */}
                      {isManagerOrOwner && isUnpaid && !billRequest && !canRequestBill && (
                        <Button
                          onClick={() => {
                            setIsDetailsModalOpen(false);
                            handleProcessPayment(selectedOrder);
                          }}
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                        >
                          <CreditCard className="w-4 h-4 mr-2" />
                          Collect Payment
                        </Button>
                      )}
                    </>
                  );
                })()}

                {!isCashier &&
                  (selectedOrder.status === OrderStatus.READY ||
                    selectedOrder.status === OrderStatus.HANDED_OVER) && (
                    <Button
                      onClick={() =>
                        handleStatusChange(
                          selectedOrder.id,
                          getHandoverNextStatus(selectedOrder)
                        )
                      }
                      disabled={updateStatusMutation.isPending}
                      className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold"
                    >
                      <CheckCircle className="w-4 h-4 mr-2" />
                      {getHandoverButtonLabel(selectedOrder)}
                    </Button>
                  )}

                {!isCashier &&
                  selectedOrder.status !== OrderStatus.CANCELLED &&
                  selectedOrder.status !== OrderStatus.COMPLETED &&
                  selectedOrder.paymentStatus !== 'PAID' && (
                    <>
                      {selectedOrder.status === OrderStatus.PENDING && (
                        <Button
                          onClick={() =>
                            handleStatusChange(selectedOrder.id, OrderStatus.CONFIRMED)
                          }
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                        >
                          Confirm Order
                        </Button>
                      )}
                      {selectedOrder.status === OrderStatus.CONFIRMED && (
                        <Button
                          onClick={() =>
                            handleStatusChange(selectedOrder.id, OrderStatus.PREPARING)
                          }
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                        >
                          Start Preparing
                        </Button>
                      )}
                      {selectedOrder.status === OrderStatus.PREPARING && (
                        <Button
                          onClick={() => handleStatusChange(selectedOrder.id, OrderStatus.READY)}
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                        >
                          Mark as Ready
                        </Button>
                      )}
                      {selectedOrder.status === OrderStatus.SERVED && (
                        <Button
                          onClick={() =>
                            handleStatusChange(selectedOrder.id, OrderStatus.COMPLETED)
                          }
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                        >
                          Complete Order
                        </Button>
                      )}
                      {(selectedOrder.status !== OrderStatus.CANCELLED &&
                        selectedOrder.status !== OrderStatus.COMPLETED &&
                        selectedOrder.paymentStatus !== 'PAID' &&
                        (isManagerOrOwner ||
                          (isWaiter &&
                            (selectedOrder.status === OrderStatus.PENDING ||
                              selectedOrder.status === OrderStatus.CONFIRMED)))) && (
                        <Button
                          variant="destructive"
                          onClick={() => handleCancelOrder(selectedOrder.id)}
                          className="bg-red-600 hover:bg-red-700 text-white"
                        >
                          <X className="w-4 h-4 mr-2" />
                          Cancel Order
                        </Button>
                      )}
                    </>
                  )}

                {isManagerOrOwner &&
                  selectedOrder.paymentStatus === 'PAID' &&
                  selectedOrder.status !== ('REFUNDED' as any) && (
                    <Button
                      variant="outline"
                      onClick={() => openRefundModal(selectedOrder)}
                      className="border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <RotateCcw className="w-4 h-4 mr-2" />
                      Refund Payment
                    </Button>
                  )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Printable Bill / Receipt Slip Modal */}
      <Dialog open={!!orderToPrint} onOpenChange={(open) => !open && setOrderToPrint(null)}>
        <DialogContent className="max-w-md p-6 bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225] rounded-2xl shadow-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
              <Printer className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              {orderToPrint?.type === 'BILL' ? 'Print Official Customer Bill' : 'Print Settled Payment Receipt'}
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-500 dark:text-gray-400">
              Thermal receipt slip preview for Table {orderToPrint?.order.table?.number || 'Takeaway'}
            </DialogDescription>
          </DialogHeader>

          {orderToPrint && (
            <div className="print-slip bg-gray-50 dark:bg-[#071a12] border border-gray-200 dark:border-[#143225] rounded-xl p-4 font-mono text-xs space-y-2.5">
              <div className="text-center pb-2 border-b border-gray-300 dark:border-[#143225]">
                <h4 className="font-extrabold text-sm uppercase text-gray-900 dark:text-white">
                  {user?.branch?.name || 'Habesha Restaurant'}
                </h4>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">Bole, Addis Ababa, Ethiopia</p>
                <p className="text-[11px] font-bold text-gray-800 dark:text-gray-200 mt-1">
                  {orderToPrint.type === 'BILL' ? '*** CUSTOMER BILL ***' : '*** OFFICIAL PAYMENT RECEIPT ***'}
                </p>
              </div>

              <div className="text-[11px] space-y-0.5 text-gray-600 dark:text-gray-400">
                <div className="flex justify-between">
                  <span>Order: #{orderToPrint.order.orderNumber}</span>
                  <span className="font-bold text-gray-900 dark:text-white">
                    {orderToPrint.order.table
                      ? `Table ${orderToPrint.order.table.number}`
                      : orderToPrint.order.type.replace('_', ' ')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>
                    {orderToPrint.order.createdBy
                      ? `Waiter: ${orderToPrint.order.createdBy.firstName}`
                      : `Guest: ${orderToPrint.order.customerName || 'Online'}`}
                  </span>
                  <span>{format(new Date(orderToPrint.order.createdAt), 'MMM dd, HH:mm')}</span>
                </div>
                {orderToPrint.order.customerPhone && (
                  <div>Phone: {orderToPrint.order.customerPhone}</div>
                )}
                {orderToPrint.order.deliveryAddress && (
                  <div>Deliver To: {orderToPrint.order.deliveryAddress}</div>
                )}
                {orderToPrint.order.deliveryLatitude != null &&
                  orderToPrint.order.deliveryLongitude != null && (
                    <div>
                      Map GPS: {orderToPrint.order.deliveryLatitude.toFixed(6)},{' '}
                      {orderToPrint.order.deliveryLongitude.toFixed(6)}
                    </div>
                  )}
                {orderToPrint.type === 'RECEIPT' && (
                  <div className="flex justify-between text-emerald-700 dark:text-[#00e676] font-semibold">
                    <span>Payment: {orderToPrint.order.paymentMethod || 'SETTLED'}</span>
                    <span>Status: PAID</span>
                  </div>
                )}
              </div>

              <div className="border-t border-b border-dashed border-gray-300 dark:border-[#143225] py-2 space-y-1.5">
                {(orderToPrint.order.items || []).map((item: any, idx: number) => (
                  <div key={idx} className="flex justify-between text-gray-900 dark:text-gray-200">
                    <span className="truncate pr-2">
                      {item.quantity}x {item.menuItem?.name || 'Item'}
                    </span>
                    <span className="font-semibold shrink-0">
                      Br {(item.subtotal || item.price * item.quantity || 0).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-[11px] text-gray-600 dark:text-gray-400">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>Br {orderToPrint.order.subtotal?.toFixed(2) || orderToPrint.order.total.toFixed(2)}</span>
                </div>
                {orderToPrint.order.tax > 0 && (
                  <div className="flex justify-between">
                    <span>Tax:</span>
                    <span>Br {orderToPrint.order.tax.toFixed(2)}</span>
                  </div>
                )}
                {orderToPrint.order.vat > 0 && (
                  <div className="flex justify-between">
                    <span>VAT (15%):</span>
                    <span>Br {orderToPrint.order.vat.toFixed(2)}</span>
                  </div>
                )}
                {orderToPrint.order.serviceCharge > 0 && (
                  <div className="flex justify-between">
                    <span>Service Charge:</span>
                    <span>Br {orderToPrint.order.serviceCharge.toFixed(2)}</span>
                  </div>
                )}
                {(orderToPrint.order.deliveryFee ?? 0) > 0 && (
                  <div className="flex justify-between">
                    <span>Delivery Fee:</span>
                    <span>Br {Number(orderToPrint.order.deliveryFee).toFixed(2)}</span>
                  </div>
                )}
                {orderToPrint.order.discount > 0 && (
                  <div className="flex justify-between text-rose-600 dark:text-rose-400">
                    <span>Discount:</span>
                    <span>-Br {orderToPrint.order.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-extrabold text-gray-900 dark:text-white pt-1 border-t border-gray-300 dark:border-[#143225]">
                  <span>TOTAL DUE:</span>
                  <span className="text-emerald-700 dark:text-[#00e676]">Br {orderToPrint.order.total.toFixed(2)}</span>
                </div>
              </div>

              <div className="text-center pt-2 text-[10px] text-gray-400">
                <p>Thank you for dining with us!</p>
                <p>Ameseginalehu</p>
              </div>
            </div>
          )}

          <DialogFooter className="no-print flex flex-col sm:flex-row gap-2 mt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setOrderToPrint(null)}
              className="flex-1 text-xs dark:border-[#143225] dark:text-gray-300 dark:hover:bg-[#0c2219]"
            >
              Close
            </Button>
            <Button
              size="sm"
              onClick={() => {
                window.print();
                toast.success(
                  orderToPrint?.type === 'BILL' ? 'Bill sent to printer!' : 'Receipt sent to printer!'
                );
              }}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5 font-semibold"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Thermal Slip
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      <PaymentDialog
        open={isPaymentModalOpen}
        onOpenChange={setIsPaymentModalOpen}
        order={selectedOrder}
      />

      {/* Refund Payment Dialog */}
      <Dialog
        open={!!refundModalOrder}
        onOpenChange={(open) => {
          if (!open) setRefundModalOrder(null);
        }}
      >
        <DialogContent className="sm:max-w-md bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-gray-900 dark:text-white">
              <RotateCcw className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              Refund Order #{refundModalOrder?.orderNumber}
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-500 dark:text-gray-400">
              Refund recorded payment and mark order as REFUNDED.
            </DialogDescription>
          </DialogHeader>

          {refundModalOrder && (
            <div className="space-y-4 py-2">
              {!refundModalOrder.payments || refundModalOrder.payments.length === 0 ? (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-800 dark:text-amber-300">
                  No payment transaction record is attached to this order. Only orders settled with a recorded payment entry can be refunded through this form.
                </div>
              ) : (
                <>
                  {refundModalOrder.payments.length > 1 && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        Payment Transaction
                      </label>
                      <Select
                        value={refundPaymentId}
                        onValueChange={(val) => {
                          setRefundPaymentId(val);
                          const p = refundModalOrder.payments?.find((x: any) => x.id === val);
                          if (p) setRefundAmount(String(p.amount));
                        }}
                      >
                        <SelectTrigger className="dark:bg-[#071a12] dark:border-[#143225]">
                          <SelectValue placeholder="Select payment" />
                        </SelectTrigger>
                        <SelectContent>
                          {refundModalOrder.payments
                            .filter((p: any) => p.status !== 'refunded')
                            .map((p: any) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.method} • Br {Number(p.amount).toFixed(2)}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Refund Amount (ብር)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(e.target.value)}
                      className="dark:bg-[#071a12] dark:border-[#143225]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Refund Reason *
                    </label>
                    <Input
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                      placeholder="e.g., Duplicate charge, wrong item, cancelled after pay"
                      className="dark:bg-[#071a12] dark:border-[#143225]"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRefundModalOrder(null)}>
              Cancel
            </Button>
            {refundModalOrder?.payments && refundModalOrder.payments.length > 0 && (
              <Button
                variant="destructive"
                disabled={
                  refundPaymentMutation.isPending ||
                  !refundPaymentId ||
                  !refundReason.trim() ||
                  !(parseFloat(refundAmount) > 0)
                }
                onClick={() =>
                  refundPaymentMutation.mutate({
                    paymentId: refundPaymentId,
                    reason: refundReason.trim(),
                    amount: parseFloat(refundAmount) || undefined,
                  })
                }
                className="bg-rose-600 hover:bg-rose-700 text-white"
              >
                {refundPaymentMutation.isPending ? 'Refunding...' : 'Confirm Refund'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
