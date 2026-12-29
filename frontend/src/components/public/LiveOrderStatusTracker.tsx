import { useState } from "react";
import {
  CheckCircle,
  Clock,
  ChefHat,
  UtensilsCrossed,
  Receipt,
  Bell,
  ChevronUp,
  ChevronDown,
  Sparkles,
  Loader2,
  X,
  Ban,
  AlertCircle,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { waiterCallApi } from "../../api/customer-session";
import toast from "react-hot-toast";
import { useWaiterCallCooldown } from "../../hooks/useWaiterCallCooldown";

export interface ActiveOrderData {
  id: string;
  orderNumber: string;
  status:
    | "PENDING"
    | "CONFIRMED"
    | "PREPARING"
    | "READY"
    | "HANDED_OVER"
    | "SERVED"
    | "COMPLETED";
  paymentStatus: "UNPAID" | "PAID" | "REFUNDED";
  total: number;
  subtotal?: number;
  tax?: number;
  vat?: number;
  serviceCharge?: number;
  cancelRequest?: {
    id: string;
    status: "PENDING" | "ACKNOWLEDGED" | "COMPLETED" | "CANCELLED" | string;
    notes?: string;
    createdAt?: string;
    waiter?: {
      id: string;
      firstName: string;
      lastName: string;
    } | null;
  } | null;
  items?: Array<{
    id?: string;
    quantity: number;
    price: number;
    subtotal?: number;
    variantName?: string;
    addons?: Array<any>;
    notes?: string;
    menuItem?: {
      name: string;
      image?: string;
      price: number;
    };
  }>;
  table?: {
    id: string;
    number: string;
    assignedWaiter?: {
      id: string;
      firstName: string;
      lastName: string;
    };
  };
}

interface LiveOrderStatusTrackerProps {
  order: ActiveOrderData;
  sessionId?: string;
  tableNumber: string;
  onRequestBill: () => void;
  onCallAssistance?: () => void;
  onOrderCancelled?: () => void;
  onRefreshOrder?: () => void;
  onDismiss?: () => void;
}

const CANCEL_REASONS = [
  "Changed my mind",
  "Ordered wrong dish or quantity",
  "Kitchen wait is too long",
  "Allergy or dietary concern",
];

export default function LiveOrderStatusTracker({
  order,
  sessionId,
  tableNumber,
  onRequestBill,
  onRefreshOrder,
  onDismiss,
}: LiveOrderStatusTrackerProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isCallingAssistance, setIsCallingAssistance] = useState(false);
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [selectedReason, setSelectedReason] = useState(CANCEL_REASONS[0]);
  const [customReason, setCustomReason] = useState("");
  const [isSendingCancel, setIsSendingCancel] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  const isPreKitchen =
    order.status === "PENDING" || order.status === "CONFIRMED";
  const activeCancelRequest =
    order.cancelRequest &&
    (order.cancelRequest.status === "PENDING" ||
      order.cancelRequest.status === "ACKNOWLEDGED")
      ? order.cancelRequest
      : null;

  // Status progression mapping:
  // 0: Pending (Received / Queued)
  // 1: Cooking (Kitchen preparing)
  // 2: Ready / With Waiter (Ready at pass or picked up by waiter on way to table)
  // 3: Served (Confirmed delivered to table by waiter)
  // 4: Bill & Pay (Completed / paid)
  const getStepIndex = (status: string, paymentStatus: string) => {
    if (paymentStatus === "PAID") return 4;
    switch (status) {
      case "PENDING":
      case "CONFIRMED":
        return 0;
      case "PREPARING":
        return 1;
      case "READY":
      case "HANDED_OVER":
        return 2;
      case "SERVED":
        return 3;
      case "COMPLETED":
        return 4;
      default:
        return 0;
    }
  };

  const currentStep = getStepIndex(order.status, order.paymentStatus);

  const steps = [
    {
      label: "Pending",
      icon: Clock,
      desc: "Order received and queued for kitchen",
    },
    {
      label: "Cooking",
      icon: ChefHat,
      desc: "Chef is actively preparing your dishes",
    },
    {
      label: order.status === "HANDED_OVER" ? "With Waiter" : "Ready",
      icon: CheckCircle,
      desc:
        order.status === "HANDED_OVER"
          ? "Your waiter has picked up your dishes from the kitchen and is bringing them to your table"
          : "Dishes are ready at the kitchen pass for your waiter",
    },
    {
      label: "Served",
      icon: UtensilsCrossed,
      desc: "Food delivered to your table",
    },
    {
      label: "Bill & Pay",
      icon: Receipt,
      desc: "Ready for payment settlement",
    },
  ];

  const { getRemainingSeconds, startCooldown, handleCallError } = useWaiterCallCooldown(
    sessionId || String(tableNumber)
  );
  const assistanceCooldown = getRemainingSeconds("ASSISTANCE");
  const cancelCooldown = getRemainingSeconds("CANCEL_REQUEST");

  const handleCallWaiterAssistance = async () => {
    if (!sessionId) {
      toast.error(
        "Active table session missing. Please refresh or scan your table QR code.",
      );
      return;
    }
    if (assistanceCooldown > 0) return;
    setIsCallingAssistance(true);
    try {
      await waiterCallApi.createCall({
        sessionId,
        requestType: "ASSISTANCE",
        selectedItems: {
          tableNumber,
          orderId: order.id,
          orderNumber: order.orderNumber,
          notes: "Customer requested assistance at table",
        },
      });
      startCooldown("ASSISTANCE", 60);
      toast.success(
        `Waiter notified! Someone is coming to Table ${tableNumber}.`,
      );
    } catch (err: any) {
      handleCallError(
        err,
        "ASSISTANCE",
        `Failed to notify waiter for Table ${tableNumber}.`
      );
    } finally {
      setIsCallingAssistance(false);
    }
  };

  const handleSendCancelRequest = async () => {
    if (!sessionId) {
      toast.error("Active table session missing. Please ask a waiter nearby.");
      return;
    }
    const finalReason = customReason.trim() || selectedReason;
    setIsSendingCancel(true);
    try {
      await waiterCallApi.createCall({
        sessionId,
        requestType: "CANCEL_REQUEST",
        selectedItems: {
          tableNumber,
          orderId: order.id,
          orderNumber: order.orderNumber,
          orderStatus: order.status,
          reason: finalReason,
          notes: `Cancel request for #${order.orderNumber}: ${finalReason}`,
        },
      });
      startCooldown("CANCEL_REQUEST", 60);
      setShowCancelForm(false);
      setCustomReason("");
      toast.success(
        `Waiter notified for Table ${tableNumber} to check Order #${order.orderNumber} status before cancelling.`,
        { duration: 5000 },
      );
      onRefreshOrder?.();
    } catch (err: any) {
      handleCallError(err, "CANCEL_REQUEST", "Failed to send cancellation request.");
    } finally {
      setIsSendingCancel(false);
    }
  };

  const formatPrice = (price?: number | string | null) =>
    `${Number(price ?? 0).toFixed(2)} ETB`;

  if (!order?.id) {
    return null;
  }

  // Minimized Floating Pill
  if (isDismissed) {
    return (
      <div className="fixed bottom-4 right-4 z-40 animate-in fade-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={() => setIsDismissed(false)}
          className="px-4 py-2.5 rounded-full bg-white/95 hover:bg-gray-50 dark:bg-[#0d111a]/95 dark:hover:bg-[#141b2b] border border-amber-500/60 dark:border-[#eab308]/60 shadow-2xl text-gray-900 dark:text-white text-xs font-bold flex items-center gap-2 cursor-pointer transition-all"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 dark:bg-[#eab308] animate-pulse" />
          <span>
            Active Order #{String(order.orderNumber || "").slice(-4)} (
            {steps[currentStep]?.label || "Active"})
          </span>
          <ChevronUp className="w-3.5 h-3.5 text-amber-700 dark:text-[#eab308]" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 inset-x-3 sm:inset-x-auto sm:right-6 sm:w-[480px] z-40 transition-all duration-300">
      <div className="bg-white/95 dark:bg-[#0d111a]/95 backdrop-blur-xl border border-amber-500/45 dark:border-[#eab308]/45 rounded-2xl shadow-2xl shadow-black/20 dark:shadow-black/80 overflow-hidden text-gray-900 dark:text-white transition-all">
        {/* Header Bar */}
        <div
          onClick={() => setIsExpanded(!isExpanded)}
          className="p-3 sm:p-4 flex items-center justify-between cursor-pointer hover:bg-gray-50 dark:hover:bg-white/5 transition-colors select-none"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative flex-shrink-0">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-[#eab308]/20 border border-amber-300 dark:border-[#eab308]/60 flex items-center justify-center text-amber-700 dark:text-[#eab308]">
                {currentStep === 0 ? (
                  <Clock className="w-5 h-5 text-amber-500 dark:text-amber-400 animate-pulse" />
                ) : currentStep === 1 ? (
                  <ChefHat className="w-5 h-5 animate-pulse text-amber-700 dark:text-[#eab308]" />
                ) : currentStep === 2 ? (
                  <CheckCircle className="w-5 h-5 text-amber-700 dark:text-[#eab308]" />
                ) : currentStep === 3 ? (
                  <UtensilsCrossed className="w-5 h-5 text-amber-700 dark:text-[#eab308]" />
                ) : (
                  <Receipt className="w-5 h-5 text-amber-700 dark:text-[#eab308]" />
                )}
              </div>
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-amber-500 dark:bg-[#eab308] rounded-full ring-2 ring-white dark:ring-[#0d111a] animate-ping" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm sm:text-base text-gray-900 dark:text-white truncate">
                  Table {tableNumber}
                </span>
                <span
                  className={cn(
                    "text-[11px] px-2 py-0.5 rounded-full font-bold flex-shrink-0",
                    activeCancelRequest
                      ? "bg-red-500/20 text-red-600 dark:text-red-300 border border-red-400/50"
                      : isPreKitchen
                        ? "bg-amber-400 text-amber-950"
                        : "bg-[#eab308] text-[#1a1203]",
                  )}
                >
                  {activeCancelRequest
                    ? "Cancel Pending"
                    : steps[currentStep].label}
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-white/70 truncate">
                Order #{order.orderNumber} &bull;{" "}
                <span className="text-amber-700 dark:text-[#eab308] font-semibold">
                  {formatPrice(order.total)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRequestBill();
              }}
              className="px-3 py-1.5 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-extrabold text-xs rounded-xl shadow-sm hover:shadow-[0_0_12px_rgba(234,179,8,0.4)] transition-all flex items-center gap-1 cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Bill</span>
            </button>

            <button
              type="button"
              aria-label="Toggle order details"
              className="p-1.5 text-gray-500 hover:text-gray-900 dark:text-white/60 dark:hover:text-white rounded-lg transition-colors cursor-pointer"
            >
              {isExpanded ? (
                <ChevronDown className="w-5 h-5" />
              ) : (
                <ChevronUp className="w-5 h-5" />
              )}
            </button>

            {/* Minimize / Close Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsDismissed(true);
                onDismiss?.();
              }}
              aria-label="Minimize tracker"
              title="Minimize active order tracker"
              className="p-1.5 text-gray-400 hover:text-gray-900 hover:bg-gray-100 dark:text-white/40 dark:hover:text-white dark:hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 5-Step Status Stepper */}
        <div className="px-3 pb-3 pt-1 border-t border-gray-200 dark:border-[#283044]">
          <div className="grid grid-cols-5 gap-1 relative">
            {steps.map((st, idx) => {
              const isPast = idx < currentStep;
              const isCurrent = idx === currentStep;
              const Icon = st.icon;

              return (
                <div
                  key={idx}
                  className="flex flex-col items-center text-center"
                >
                  <div
                    className={cn(
                      "w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all mb-1",
                      isPast
                        ? "bg-[#eab308] text-[#1a1203] shadow-[0_0_8px_#eab308]"
                        : isCurrent
                          ? isPreKitchen
                            ? "bg-amber-400/20 border-2 border-amber-500 text-amber-600 dark:border-amber-400 dark:text-amber-400 ring-2 ring-amber-400/30 animate-pulse"
                            : "bg-amber-500/15 border-2 border-amber-600 text-amber-700 dark:bg-[#eab308]/20 dark:border-[#eab308] dark:text-[#eab308] ring-2 ring-amber-500/30 dark:ring-[#eab308]/30 animate-pulse"
                          : "bg-gray-100 text-gray-400 border border-gray-200 dark:bg-[#141b2b] dark:text-white/40 dark:border-[#283044]",
                    )}
                  >
                    <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  </div>
                  <span
                    className={cn(
                      "text-[9px] sm:text-[10px] font-bold tracking-tight leading-tight",
                      isCurrent
                        ? isPreKitchen
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-amber-700 dark:text-[#eab308]"
                        : isPast
                          ? "text-gray-900 dark:text-white"
                          : "text-gray-400 dark:text-white/40",
                    )}
                  >
                    {st.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Expanded Drawer Details */}
        {isExpanded && (
          <div className="p-4 border-t border-gray-200 dark:border-[#283044] bg-gray-50 dark:bg-[#121622] space-y-3.5 animate-in slide-in-from-bottom-2 duration-200">
            {/* Status Description Box */}
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#141b2b]/80 border border-gray-200 dark:border-[#283044] flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-amber-700 dark:text-[#eab308] flex-shrink-0" />
              <div className="text-xs text-gray-700 dark:text-white/90">
                <p className="font-semibold text-gray-900 dark:text-white">
                  {steps[currentStep].desc}
                </p>
                {order.table?.assignedWaiter && (
                  <p className="text-[11px] text-gray-500 dark:text-white/60 mt-0.5">
                    Assigned Server:{" "}
                    <span className="text-gray-900 dark:text-white font-medium">
                      {order.table.assignedWaiter.firstName}{" "}
                      {order.table.assignedWaiter.lastName}
                    </span>
                  </p>
                )}
              </div>
            </div>

            {/* Ordered Items List */}
            {order.items && order.items.length > 0 && (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                <p className="text-[11px] uppercase font-bold text-gray-500 dark:text-white/60 tracking-wider">
                  Ordered Dishes
                </p>
                {order.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-gray-200 dark:border-[#283044]/60 last:border-0"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="font-bold text-amber-700 dark:text-[#eab308] text-xs mt-0.5">
                        {item.quantity}x
                      </span>
                      <div className="min-w-0">
                        <span className="text-gray-900 dark:text-white font-medium block truncate">
                          {item.menuItem?.name || "Dish item"}
                          {item.variantName ? ` (${item.variantName})` : ""}
                        </span>
                        {Array.isArray(item.addons) &&
                          item.addons.length > 0 && (
                            <span className="text-[11px] text-gray-500 dark:text-white/60 block truncate">
                              +{" "}
                              {item.addons
                                .map((a: any) =>
                                  typeof a === "string" ? a : a.name,
                                )
                                .join(", ")}
                            </span>
                          )}
                      </div>
                    </div>
                    <span className="text-gray-900 dark:text-white/90 font-semibold flex-shrink-0">
                      {formatPrice(
                        item.subtotal ??
                          Number(item.price ?? item.menuItem?.price ?? 0) *
                            Number(item.quantity || 1),
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Active Cancel Request Status Banner */}
            {activeCancelRequest && (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-400/40 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-300 flex-shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-semibold text-amber-900 dark:text-amber-200">
                    {activeCancelRequest.status === "ACKNOWLEDGED"
                      ? `Waiter ${activeCancelRequest.waiter ? `${activeCancelRequest.waiter.firstName} ${activeCancelRequest.waiter.lastName}` : ""} is checking kitchen status`
                      : "Cancellation requested — waiting for waiter"}
                  </p>
                  <p className="text-[11px] text-amber-700 dark:text-amber-200/75 mt-0.5">
                    Your server will verify with the kitchen before confirming
                    cancellation.
                  </p>
                </div>
              </div>
            )}

            {/* Recently Reviewed Cancel Notice */}
            {!activeCancelRequest &&
              order.cancelRequest?.status === "COMPLETED" && (
                <div className="p-2.5 rounded-xl bg-white dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] text-[11px] text-gray-700 dark:text-white/80">
                  Waiter reviewed your cancellation request:{" "}
                  {order.cancelRequest.notes || "Order kept active."}
                </div>
              )}

            {/* Action Buttons & Waiter-Verified Cancellation Flow */}
            <div className="pt-2 border-t border-gray-200 dark:border-[#283044] space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCallWaiterAssistance}
                  disabled={isCallingAssistance || assistanceCooldown > 0}
                  className="flex-1 min-w-[110px] py-2.5 px-3 bg-white hover:bg-gray-100 dark:bg-[#141b2b] dark:hover:bg-[#1e273b] border border-gray-200 dark:border-[#283044] text-gray-800 dark:text-white rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isCallingAssistance ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Bell className="w-3.5 h-3.5 text-amber-700 dark:text-[#eab308]" />
                  )}
                  <span>
                    {assistanceCooldown > 0
                      ? `Waiter Notified (${assistanceCooldown}s)`
                      : "Call Waiter"}
                  </span>
                </button>

                {order.paymentStatus !== "PAID" &&
                  order.status !== "COMPLETED" &&
                  !activeCancelRequest && (
                    <button
                      type="button"
                      onClick={() => setShowCancelForm((prev) => !prev)}
                      className="py-2.5 px-3 bg-red-50 hover:bg-red-100 dark:bg-red-500/15 dark:hover:bg-red-500/25 border border-red-200 dark:border-red-500/40 text-red-600 dark:text-red-300 hover:text-red-700 dark:hover:text-white rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5 text-red-500 dark:text-red-400" />
                      <span>Cancel via Waiter</span>
                    </button>
                  )}

                <button
                  type="button"
                  onClick={onRequestBill}
                  className="flex-1 min-w-[120px] py-2.5 px-3 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold rounded-xl text-xs shadow-[0_0_15px_rgba(234,179,8,0.25)] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Request Bill & Pay</span>
                </button>
              </div>

              {showCancelForm && !activeCancelRequest && (
                <div className="p-3 rounded-xl bg-white dark:bg-[#0d111a] border border-red-200 dark:border-red-500/35 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-gray-900 dark:text-white">
                      Call Waiter to Cancel Order #{order.orderNumber}
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowCancelForm(false)}
                      className="text-gray-400 hover:text-gray-700 dark:text-white/50 dark:hover:text-white p-0.5 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-[11px] text-gray-600 dark:text-white/70 leading-relaxed">
                    {isPreKitchen
                      ? "Your order has not entered active cooking yet. Your waiter can cancel it right away."
                      : "Cooking is already underway in the kitchen. Your waiter will check with the chef and manager before cancelling."}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {CANCEL_REASONS.map((reason) => (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => {
                          setSelectedReason(reason);
                          setCustomReason("");
                        }}
                        className={cn(
                          "px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer",
                          selectedReason === reason && !customReason.trim()
                            ? "bg-red-50 border-red-400 text-red-700 dark:bg-red-500/25 dark:border-red-400 dark:text-white"
                            : "bg-gray-50 border-gray-200 text-gray-700 hover:text-gray-900 dark:bg-[#141b2b] dark:border-[#283044] dark:text-white/75 dark:hover:text-white",
                        )}
                      >
                        {reason}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    placeholder="Or type a specific note for your waiter..."
                    className="w-full px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-[#121622] border border-gray-200 dark:border-[#283044] text-xs text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/40 focus:outline-none focus:border-red-400"
                  />
                  <button
                    type="button"
                    onClick={handleSendCancelRequest}
                    disabled={isSendingCancel || cancelCooldown > 0}
                    className="w-full py-2 px-3 bg-red-600 hover:bg-red-500 text-white font-bold rounded-lg text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isSendingCancel ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Ban className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {cancelCooldown > 0
                        ? `Request Sent (${cancelCooldown}s)`
                        : "Send Cancel Request to Waiter"}
                    </span>
                  </button>
                </div>
              )}

              <p className="text-[11px] text-gray-500 dark:text-white/60 text-center flex items-center justify-center gap-1">
                {order.status === "READY" ? (
                  <>
                    <CheckCircle className="w-3 h-3 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                    <span>Order is ready for pickup by your server!</span>
                  </>
                ) : order.status === "PREPARING" ? (
                  <>
                    <ChefHat className="w-3 h-3 text-amber-700 dark:text-[#eab308] flex-shrink-0" />
                    <span>Kitchen is actively preparing your meal.</span>
                  </>
                ) : order.status === "SERVED" ? (
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                    Food delivered to your table. Enjoy your meal!
                  </span>
                ) : (
                  <>
                    <Clock className="w-3 h-3 text-amber-500 dark:text-amber-400 flex-shrink-0" />
                    <span>
                      Need changes? Ask your waiter anytime before cooking
                      begins.
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
