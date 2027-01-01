import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { useAuthStore } from "../store/authStore";
import { useDemoModeStore } from "../store/demoModeStore";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import {
  CashHandoverModal,
  CashierPreBillModal,
  CashierReceiptModal,
} from "../components/dashboard/CashierModals";
import { CashierQueuesSection } from "../components/dashboard/CashierQueuesSection";
import { CashierRecentReceiptsTable } from "../components/dashboard/CashierRecentReceiptsTable";
import {
  computeLivePaymentBreakdown,
  computeLiveWaiterHandovers,
  mapLiveBillRequests,
  mapLiveRecentTransactions,
} from "../components/dashboard/cashierMetricsHelpers";
import {
  DollarSign,
  TrendingUp,
  FileText,
  Printer,
  Smartphone,
  Coins,
  ArrowDownToLine,
} from "lucide-react";
import { billRequestsApi, BillRequestStatus } from "../api/billRequests";
import { paymentsApi } from "../api/payments";
import { ordersApi } from "../api/orders";
import {
  CASHIER_DEMO_DRAWER_STATS,
  CASHIER_DEMO_PAYMENT_BREAKDOWN,
  CASHIER_DEMO_BILL_REQUESTS,
  CASHIER_DEMO_WAITER_HANDOVERS,
  CASHIER_DEMO_RECENT_TRANSACTIONS,
} from "../data/demo/cashierDemoData";
import { useBillRequestNotifications } from "../hooks/useBillRequestNotifications";
import { useSmartPollInterval } from "../hooks/useSmartPollInterval";
import toast from "react-hot-toast";

export default function CashierDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { isDemoMode } = useDemoModeStore();

  // Listen for real-time bill requests from waiters
  useBillRequestNotifications();
  const queuePollInterval = useSmartPollInterval(45_000, 12_000);
  const metricsPollInterval = useSmartPollInterval(60_000, 20_000);

  const todayBounds = useMemo(() => {
    const now = new Date();
    return {
      startDate: new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        0,
        0,
        0,
        0,
      ).toISOString(),
      endDate: new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        23,
        59,
        59,
        999,
      ).toISOString(),
    };
  }, []);

  // Query pending bill requests count
  const { data: pendingCountData } = useQuery({
    queryKey: ["bill-requests", "pending-count"],
    queryFn: () => billRequestsApi.getPendingCount(),
    enabled: !isDemoMode,
    refetchInterval: queuePollInterval,
    refetchIntervalInBackground: false,
  });

  // Query live pending bill requests
  const { data: liveBillRequestsRes, refetch: refetchBills } = useQuery({
    queryKey: ["cashier-bill-requests"],
    queryFn: () =>
      billRequestsApi.getAll({
        status: BillRequestStatus.PENDING,
        limit: 50,
      }),
    enabled: !isDemoMode,
    refetchInterval: queuePollInterval,
    refetchIntervalInBackground: false,
  });

  // Query today's payments and paid orders in Live mode
  const { data: livePaymentsRes } = useQuery({
    queryKey: ["cashier-today-payments", todayBounds.startDate],
    queryFn: () =>
      paymentsApi.getPayments({
        startDate: todayBounds.startDate,
        endDate: todayBounds.endDate,
        limit: 100,
      }),
    enabled: !isDemoMode,
    refetchInterval: metricsPollInterval,
    refetchIntervalInBackground: false,
  });

  const { data: livePaidOrdersRes } = useQuery({
    queryKey: ["cashier-today-paid-orders", todayBounds.startDate],
    queryFn: () =>
      ordersApi.getOrders({
        startDate: todayBounds.startDate,
        endDate: todayBounds.endDate,
        paymentStatus: "PAID",
        limit: 100,
      }),
    enabled: !isDemoMode && !!user,
    refetchInterval: metricsPollInterval,
    refetchIntervalInBackground: false,
  });

  // Active Tab for live queues: 'bill_requests' | 'waiter_handovers'
  const [activeQueueTab, setActiveQueueTab] = useState<
    "bill_requests" | "waiter_handovers"
  >("bill_requests");

  // Modal States
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);
  const [selectedBillForPrint, setSelectedBillForPrint] = useState<any | null>(
    null,
  );
  const [isCashDropModalOpen, setIsCashDropModalOpen] = useState(false);
  const [cashDropAmount, setCashDropAmount] = useState("500");
  const [cashDropNote, setCashDropNote] = useState(
    "Cash handover to manager / safe",
  );
  const [liveCashDrops, setLiveCashDrops] = useState(0);
  const [acceptedHandoverIds, setAcceptedHandoverIds] = useState<
    Record<string, string>
  >({});

  // ---------------------------------------------------------------------------
  // Demo Dataset vs Live Database Computation
  // ---------------------------------------------------------------------------
  const cashierName = user?.firstName
    ? `${user.firstName} ${user.lastName || ""}`.trim()
    : isDemoMode
      ? "Dawit Legesse"
      : "Cashier";

  // Demo Cash Drawer / Till Balance Data
  const [demoDrawerStats, setDemoDrawerStats] = useState(
    CASHIER_DEMO_DRAWER_STATS,
  );

  // Demo Payment Breakdown
  const demoPaymentBreakdown = CASHIER_DEMO_PAYMENT_BREAKDOWN;

  // Demo Pending Bill Requests Queue
  const demoBillRequests = CASHIER_DEMO_BILL_REQUESTS;

  // Demo Floor Waiters Cash Handover Tracker
  const [demoWaiterHandovers, setDemoWaiterHandovers] = useState(
    CASHIER_DEMO_WAITER_HANDOVERS,
  );

  // Demo Recent Completed Transactions
  const demoRecentTransactions = CASHIER_DEMO_RECENT_TRANSACTIONS;

  // Live computations (when !isDemoMode)
  const liveBillRequests = useMemo(
    () => mapLiveBillRequests(liveBillRequestsRes?.data || []),
    [liveBillRequestsRes],
  );

  const livePayments = useMemo(() => {
    const raw = (livePaymentsRes as any)?.data || [];
    return Array.isArray(raw)
      ? raw.filter((p: any) => p.status === "completed")
      : [];
  }, [livePaymentsRes]);

  const livePaidOrders = useMemo(() => {
    return livePaidOrdersRes?.data || [];
  }, [livePaidOrdersRes]);

  const livePaymentBreakdown = useMemo(
    () => computeLivePaymentBreakdown(livePayments, livePaidOrders),
    [livePayments, livePaidOrders],
  );

  const liveWaiterHandovers = useMemo(
    () => computeLiveWaiterHandovers(livePaidOrders, acceptedHandoverIds),
    [livePaidOrders, acceptedHandoverIds],
  );

  const liveRecentTransactions = useMemo(
    () => mapLiveRecentTransactions(livePaidOrders),
    [livePaidOrders],
  );

  // Resolved state depending on Live DB vs Demo Mode
  const billRequests = isDemoMode ? demoBillRequests : liveBillRequests;
  const waiterHandovers = isDemoMode
    ? demoWaiterHandovers
    : liveWaiterHandovers;
  const recentTransactions = isDemoMode
    ? demoRecentTransactions
    : liveRecentTransactions;
  const paymentBreakdown = isDemoMode
    ? demoPaymentBreakdown
    : livePaymentBreakdown;
  const drawerStats = isDemoMode
    ? demoDrawerStats
    : {
        startingFloat: 0,
        cashSales: livePaymentBreakdown.cash.amount,
        cashDrops: liveCashDrops,
        expectedInTill: Math.max(
          0,
          livePaymentBreakdown.cash.amount - liveCashDrops,
        ),
      };

  const pendingBillsCount = isDemoMode
    ? demoBillRequests.length
    : typeof pendingCountData === "number"
      ? pendingCountData
      : ((pendingCountData as any)?.count ?? liveBillRequests.length ?? 0);

  // Handler: Accept Waiter Cash Handover into Till
  const handleAcceptHandover = (handoverId: string) => {
    const item = waiterHandovers.find((w: any) => w.id === handoverId);
    if (!item) return;

    if (isDemoMode) {
      setDemoWaiterHandovers((prev) =>
        prev.map((w) =>
          w.id === handoverId
            ? {
                ...w,
                status: "RECEIVED",
                receivedAt: format(new Date(), "hh:mm a"),
              }
            : w,
        ),
      );
    } else {
      setAcceptedHandoverIds((prev) => ({
        ...prev,
        [handoverId]: format(new Date(), "hh:mm a"),
      }));
    }

    toast.success(
      `Accepted Br ${item.totalCashCollected.toFixed(2)} cash from Waiter ${item.waiterName}! Till balance updated.`,
    );
  };

  // Handler: Print Bill & Complete Request
  const handlePrintBill = async (bill: any) => {
    window.print();
    if (!isDemoMode && bill?.id) {
      try {
        await billRequestsApi.process(bill.id, "Bill printed at cashier desk");
        refetchBills();
      } catch {
        // Non-blocking if already processed
      }
    }
    toast.success(
      `Bill printed for Table ${bill.tableNumber}! Handing over to Waiter ${bill.waiterName}`,
    );
    setSelectedBillForPrint(null);
  };

  // Handler: Cash Drop to Manager Safe
  const handleRecordCashDrop = () => {
    const amountNum = parseFloat(cashDropAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      toast.error("Please enter a valid cash drop amount");
      return;
    }
    if (isDemoMode) {
      setDemoDrawerStats((prev) => ({
        ...prev,
        cashDrops: prev.cashDrops + amountNum,
        expectedInTill: prev.expectedInTill - amountNum,
      }));
    } else {
      setLiveCashDrops((prev) => prev + amountNum);
    }
    toast.success(
      `Br ${amountNum.toFixed(2)} cash handover to manager / safe recorded successfully.`,
    );
    setIsCashDropModalOpen(false);
  };

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* ========================================================================= */}
      {/* 1. Cashier Header Banner */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">
            Cashier Dashboard
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Real-time bill requests, payment verification, and floor cash
            management
          </p>
        </div>

        {/* Primary Cashier Actions Header */}
        <div className="flex items-center gap-2.5 self-start md:self-auto flex-wrap">
          <Button
            onClick={() => navigate("/admin/bill-requests")}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs h-9 px-4 gap-1.5 shadow-xs relative"
          >
            <Printer className="w-4 h-4" />
            <span>Bill Requests Queue</span>
            {pendingBillsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-red-600 text-white min-w-[18px] text-center ml-1">
                {pendingBillsCount}
              </span>
            )}
          </Button>

          <Button
            variant="outline"
            onClick={() => setIsCashDropModalOpen(true)}
            className="font-semibold text-xs h-9 px-3.5 gap-1.5 border-gray-300 hover:bg-gray-50 text-gray-700"
          >
            <ArrowDownToLine className="w-4 h-4 text-gray-600" />
            Handover Cash to Manager
          </Button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. Top 4 Live Financial & Operational Metric Cards (2x2 on mobile)       */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {/* Card 1: Today's Revenue */}
        <Card className="border-gray-200 dark:border-[#283044] shadow-xs">
          <CardContent className="p-3 sm:p-5">
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/60 dark:border-amber-800/60 flex items-center justify-center shrink-0">
                <DollarSign className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600 dark:text-[#eab308]" />
              </div>
              <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0.5 rounded text-[10px] sm:text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                <TrendingUp className="w-3 h-3 sm:w-3.5 sm:h-3.5" />+
                {paymentBreakdown.salesChange}%
              </span>
            </div>
            <div className="space-y-0.5">
              <p className="text-[10px] sm:text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider truncate">
                Today's Revenue
              </p>
              <h3 className="text-base sm:text-2xl font-extrabold text-gray-900 dark:text-white truncate">
                Br{" "}
                {paymentBreakdown.totalSales.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </h3>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Cash Collected */}
        <Card className="border-gray-200 dark:border-[#283044] shadow-xs">
          <CardContent className="p-3 sm:p-5">
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-green-50 dark:bg-green-950/60 border border-green-200/60 dark:border-green-800/60 flex items-center justify-center shrink-0">
                <Coins className="w-4 h-4 sm:w-5 sm:h-5 text-green-700 dark:text-emerald-400" />
              </div>
              <span className="px-1.5 sm:px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-bold bg-green-100 dark:bg-green-950/70 text-green-800 dark:text-emerald-400">
                Cash
              </span>
            </div>
            <div className="space-y-0.5">
              <p className="text-[10px] sm:text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider truncate">
                Cash Collected
              </p>
              <h3 className="text-base sm:text-2xl font-extrabold text-gray-900 dark:text-white truncate">
                Br{" "}
                {drawerStats.expectedInTill.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </h3>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Digital Non-Cash Transfers */}
        <Card className="border-gray-200 dark:border-[#283044] shadow-xs">
          <CardContent className="p-3 sm:p-5">
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/60 dark:border-blue-800/60 flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4 sm:w-5 sm:h-5 text-[#00A3E0]" />
              </div>
              <span className="px-1.5 sm:px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-bold bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-900 truncate">
                Digital
              </span>
            </div>
            <div className="space-y-0.5">
              <p className="text-[10px] sm:text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider truncate">
                Digital Transfers
              </p>
              <h3 className="text-base sm:text-2xl font-extrabold text-gray-900 dark:text-white truncate">
                Br{" "}
                {paymentBreakdown.totalDigital.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </h3>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Action Queue (Pending Bills) */}
        <Card className="border-gray-200 dark:border-[#283044] shadow-xs">
          <CardContent className="p-3 sm:p-5">
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/60 dark:border-amber-800/60 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600 dark:text-amber-400" />
              </div>
              {pendingBillsCount > 0 ? (
                <span className="px-1.5 sm:px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-bold bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300 animate-pulse">
                  Print Needed
                </span>
              ) : (
                <span className="px-1.5 sm:px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-bold bg-gray-100 dark:bg-[#1e273b] text-gray-600 dark:text-gray-300">
                  All Clear
                </span>
              )}
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Pending Bill Requests
              </p>
              <h3 className="text-2xl font-extrabold text-gray-900 dark:text-white">
                {pendingBillsCount}{" "}
                <span className="text-sm font-semibold text-gray-500 dark:text-gray-400">
                  requests
                </span>
              </h3>
            </div>
          </CardContent>
        </Card>
      </div>

      <CashierQueuesSection
        activeQueueTab={activeQueueTab}
        setActiveQueueTab={setActiveQueueTab}
        billRequests={billRequests}
        waiterHandovers={waiterHandovers}
        paymentBreakdown={paymentBreakdown}
        onSelectBillForPrint={setSelectedBillForPrint}
        onAcceptHandover={handleAcceptHandover}
      />

      {/* 4. Recent Completed Receipts Table */}
      <CashierRecentReceiptsTable
        transactions={recentTransactions}
        onViewAllOrders={() => navigate("/admin/orders")}
        onSelectReceipt={setSelectedReceipt}
      />

      <CashierReceiptModal
        receipt={selectedReceipt}
        cashierName={cashierName}
        onClose={() => setSelectedReceipt(null)}
      />

      <CashierPreBillModal
        bill={selectedBillForPrint}
        onClose={() => setSelectedBillForPrint(null)}
        onPrintBill={handlePrintBill}
      />

      <CashHandoverModal
        open={isCashDropModalOpen}
        onOpenChange={setIsCashDropModalOpen}
        cashDropAmount={cashDropAmount}
        setCashDropAmount={setCashDropAmount}
        cashDropNote={cashDropNote}
        setCashDropNote={setCashDropNote}
        expectedInTill={drawerStats.expectedInTill}
        onConfirm={handleRecordCashDrop}
      />
    </div>
  );
}
