import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { useAuthStore } from "../store/authStore";
import { useDemoModeStore } from "../store/demoModeStore";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Button } from "../components/ui/button";
import {
  CashHandoverModal,
  CashierPreBillModal,
  CashierReceiptModal,
} from "../components/dashboard/CashierModals";
import { CashierQueuesSection } from "../components/dashboard/CashierQueuesSection";
import {
  DollarSign,
  CreditCard,
  TrendingUp,
  FileText,
  Printer,
  Receipt,
  Smartphone,
  Banknote,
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
  const liveBillRequests = useMemo(() => {
    const rawList = liveBillRequestsRes?.data || [];
    return rawList.map((br: any) => {
      const requestedAt = br.requestedAt
        ? new Date(br.requestedAt)
        : new Date();
      const minsAgo = Math.max(
        0,
        Math.round((Date.now() - requestedAt.getTime()) / 60000),
      );
      const waiter = br.requestedBy
        ? `${br.requestedBy.firstName || ""} ${br.requestedBy.lastName || ""}`.trim()
        : "Waiter";
      return {
        id: br.id,
        orderId: br.orderId,
        tableNumber: br.table?.number || br.order?.table?.number || "Counter",
        waiterName: waiter || "Waiter",
        total: Number(br.order?.total || 0),
        waitTime: minsAgo < 1 ? "Just now" : `${minsAgo}m ago`,
        guestCount: br.table?.capacity || 2,
        items: (br.order?.items || []).map((it: any) => ({
          name: it.menuItem?.name || "Dish",
          quantity: Number(it.quantity || 1),
          price: Number(it.price || 0),
        })),
      };
    });
  }, [liveBillRequestsRes]);

  const livePayments = useMemo(() => {
    const raw = (livePaymentsRes as any)?.data || [];
    return Array.isArray(raw)
      ? raw.filter((p: any) => p.status === "completed")
      : [];
  }, [livePaymentsRes]);

  const livePaidOrders = useMemo(() => {
    return livePaidOrdersRes?.data || [];
  }, [livePaidOrdersRes]);

  const livePaymentBreakdown = useMemo(() => {
    let telebirrAmt = 0;
    let telebirrCnt = 0;
    let cashAmt = 0;
    let cashCnt = 0;
    let cbeAmt = 0;
    let cbeCnt = 0;
    let otherDigitalAmt = 0;

    if (livePayments.length > 0) {
      livePayments.forEach((p: any) => {
        const m = String(p.method || "").toUpperCase();
        const amt = Number(p.amount || 0);
        if (m === "CASH") {
          cashAmt += amt;
          cashCnt += 1;
        } else if (m === "TELEBIRR") {
          telebirrAmt += amt;
          telebirrCnt += 1;
        } else if (m.includes("CBE") || m === "BANK_TRANSFER") {
          cbeAmt += amt;
          cbeCnt += 1;
        } else {
          otherDigitalAmt += amt;
        }
      });
    } else {
      livePaidOrders.forEach((o: any) => {
        const m = String(o.paymentMethod || "CASH").toUpperCase();
        const amt = Number(o.total || 0);
        if (m === "CASH") {
          cashAmt += amt;
          cashCnt += 1;
        } else if (m === "TELEBIRR") {
          telebirrAmt += amt;
          telebirrCnt += 1;
        } else if (m.includes("CBE") || m === "BANK_TRANSFER") {
          cbeAmt += amt;
          cbeCnt += 1;
        } else {
          otherDigitalAmt += amt;
        }
      });
    }

    const totalDigital = telebirrAmt + cbeAmt + otherDigitalAmt;
    const totalSales = cashAmt + totalDigital;
    const totalTransactions =
      livePayments.length > 0 ? livePayments.length : livePaidOrders.length;

    return {
      telebirr: {
        amount: telebirrAmt,
        count: telebirrCnt,
        percentage:
          totalSales > 0
            ? Number(((telebirrAmt / totalSales) * 100).toFixed(1))
            : 0,
      },
      cash: {
        amount: cashAmt,
        count: cashCnt,
        percentage:
          totalSales > 0
            ? Number(((cashAmt / totalSales) * 100).toFixed(1))
            : 0,
      },
      cbe: {
        amount: cbeAmt + otherDigitalAmt,
        count: cbeCnt,
        percentage:
          totalSales > 0
            ? Number(
                (((cbeAmt + otherDigitalAmt) / totalSales) * 100).toFixed(1),
              )
            : 0,
      },
      totalDigital,
      totalSales,
      totalTransactions,
      avgTicket: totalTransactions > 0 ? totalSales / totalTransactions : 0,
      salesChange: totalSales > 0 ? 100 : 0,
    };
  }, [livePayments, livePaidOrders]);

  const liveWaiterHandovers = useMemo(() => {
    const byWaiter: Record<
      string,
      {
        id: string;
        waiterName: string;
        tables: Set<string>;
        cashOrdersCount: number;
        totalCashCollected: number;
      }
    > = {};

    livePaidOrders
      .filter(
        (o: any) => String(o.paymentMethod || "").toUpperCase() === "CASH",
      )
      .forEach((o: any) => {
        const wId = o.createdBy?.id || o.createdById || "walkin";
        const wName = o.createdBy
          ? `${o.createdBy.firstName || ""} ${o.createdBy.lastName || ""}`.trim()
          : "POS Cashier";
        if (!byWaiter[wId]) {
          byWaiter[wId] = {
            id: `wh-${wId}`,
            waiterName: wName || "Waiter",
            tables: new Set<string>(),
            cashOrdersCount: 0,
            totalCashCollected: 0,
          };
        }
        if (o.table?.number) byWaiter[wId].tables.add(String(o.table.number));
        byWaiter[wId].cashOrdersCount += 1;
        byWaiter[wId].totalCashCollected += Number(o.total || 0);
      });

    return Object.values(byWaiter).map((entry) => ({
      id: entry.id,
      waiterName: entry.waiterName,
      tablesServed:
        entry.tables.size > 0
          ? `Tables ${Array.from(entry.tables).join(", ")}`
          : "Counter / Takeaway",
      cashOrdersCount: entry.cashOrdersCount,
      totalCashCollected: entry.totalCashCollected,
      status: acceptedHandoverIds[entry.id] ? "RECEIVED" : "PENDING",
      receivedAt: acceptedHandoverIds[entry.id],
    }));
  }, [livePaidOrders, acceptedHandoverIds]);

  const liveRecentTransactions = useMemo(() => {
    return livePaidOrders.slice(0, 15).map((o: any) => {
      const dt = o.createdAt ? new Date(o.createdAt) : new Date();
      return {
        id: o.orderNumber || o.id,
        orderNumber: o.orderNumber,
        tableNumber: o.table?.number ? `Table ${o.table.number}` : o.type,
        customerName:
          o.customerName ||
          (o.customer
            ? `${o.customer.firstName || ""} ${o.customer.lastName || ""}`.trim()
            : "Walk-in Guest"),
        waiterName: o.createdBy
          ? `${o.createdBy.firstName || ""} ${o.createdBy.lastName || ""}`.trim()
          : "Staff",
        amount: Number(o.total || 0),
        method: o.paymentMethod || "CASH",
        refCode:
          o.payments?.[0]?.transactionRef ||
          o.payments?.[0]?.reference ||
          o.orderNumber,
        time: format(dt, "hh:mm a"),
        date: format(dt, "MMM d, yyyy"),
        items: (o.items || []).map((it: any) => ({
          name: it.menuItem?.name || "Dish",
          qty: Number(it.quantity || 1),
          price: Number(it.price || 0),
        })),
      };
    });
  }, [livePaidOrders]);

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

  // Helper for Payment Method Badges
  const renderPaymentBadge = (method: string, refCode?: string) => {
    switch (method.toUpperCase()) {
      case "TELEBIRR":
        return (
          <div className="flex flex-col items-start gap-0.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200">
              <Smartphone className="w-3 h-3 text-[#00A3E0]" />
              Telebirr
            </span>
            {refCode && (
              <span className="text-[10px] text-gray-400 font-mono">
                {refCode}
              </span>
            )}
          </div>
        );
      case "CBE_BIRR":
      case "CBE BIRR":
        return (
          <div className="flex flex-col items-start gap-0.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-purple-50 text-purple-800 border border-purple-200">
              <Smartphone className="w-3 h-3 text-purple-600" />
              CBE Birr
            </span>
            {refCode && (
              <span className="text-[10px] text-gray-400 font-mono">
                {refCode}
              </span>
            )}
          </div>
        );
      case "CASH":
        return (
          <div className="flex flex-col items-start gap-0.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <Banknote className="w-3 h-3 text-emerald-600" />
              Cash Handover
            </span>
            <span className="text-[10px] text-emerald-600 font-medium">
              In Till
            </span>
          </div>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-gray-100 text-gray-800 border border-gray-200">
            <CreditCard className="w-3 h-3 text-gray-600" />
            {method}
          </span>
        );
    }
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

      {/* ========================================================================= */}
      {/* 4. Recent Completed Receipts Table (Clean Column Layout) */}
      {/* ========================================================================= */}
      <Card className="border-gray-200 shadow-xs overflow-hidden">
        <CardHeader className="bg-gray-50/70 border-b border-gray-100 py-3.5 px-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold text-gray-900 flex items-center gap-2">
                <Receipt className="w-4.5 h-4.5 text-amber-600" />
                Completed Receipts &amp; Settled Tickets
              </CardTitle>
              <p className="text-xs text-gray-500 mt-0.5">
                Official printed receipts and settled floor tickets
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/admin/orders")}
              className="text-xs text-blue-600 hover:text-blue-700 h-8 self-start sm:self-auto"
            >
              All Orders Page &rarr;
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-left">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-5 py-3.5 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    Receipt #
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    Table / Customer
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    Payment Method
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    Time
                  </th>
                  <th className="px-5 py-3.5 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    Amount Paid
                  </th>
                  <th className="px-5 py-3.5 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {recentTransactions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-8 text-center text-xs text-gray-500"
                    >
                      No completed receipts recorded today yet.
                    </td>
                  </tr>
                ) : (
                  recentTransactions.map((tx: any) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-gray-50/80 transition-colors"
                    >
                      {/* Receipt ID */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="font-mono text-xs font-bold text-gray-900">
                          {tx.id}
                        </span>
                      </td>

                      {/* Table & Customer */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-gray-900">
                            {tx.tableNumber}
                          </span>
                          <span className="text-xs text-gray-500">
                            {tx.customerName} • Waiter: {tx.waiterName}
                          </span>
                        </div>
                      </td>

                      {/* Payment Method Badge */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {renderPaymentBadge(tx.method, tx.refCode)}
                      </td>

                      {/* Time */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-sm text-gray-600">
                        <div className="font-medium text-gray-900">
                          {tx.time}
                        </div>
                        <div className="text-[11px] text-gray-400">
                          {tx.date}
                        </div>
                      </td>

                      {/* Amount */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <span className="text-sm font-extrabold text-gray-900">
                          Br{" "}
                          {tx.amount.toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedReceipt(tx)}
                          className="h-8 px-2.5 text-xs font-semibold border-gray-300 hover:bg-gray-100 gap-1 text-gray-700"
                        >
                          <Receipt className="w-3.5 h-3.5 text-gray-500" />
                          Receipt
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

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
