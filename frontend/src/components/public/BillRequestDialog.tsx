import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../ui/dialog";
import { Button } from "../ui/button";
import {
  Receipt,
  CheckCircle,
  Loader2,
  Banknote,
  Smartphone,
  CreditCard,
  ChevronRight,
} from "lucide-react";
import toast from "react-hot-toast";
import { waiterCallApi } from "../../api/customer-session";
import { useWaiterCallCooldown } from "../../hooks/useWaiterCallCooldown";

interface BillRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: {
    id: string;
    orderNumber: string;
    items?: Array<{
      name?: string;
      quantity?: number;
      price?: number;
      subtotal?: number;
      menuItem?: {
        name?: string;
        price?: number;
      };
    }>;
    subtotal?: number;
    tax?: number;
    total: number;
  };
  sessionId?: string;
  tableNumber: string;
  tableId?: string;
  waiterId?: string;
}

type PaymentMethodType = "CASH" | "TELEBIRR" | "CBE_BIRR" | "CARD";

export default function BillRequestDialog({
  open,
  onOpenChange,
  order,
  sessionId,
  tableNumber,
  tableId,
  waiterId,
}: BillRequestDialogProps) {
  const [selectedMethod, setSelectedMethod] =
    useState<PaymentMethodType>("CASH");
  const [isSuccess, setIsSuccess] = useState(false);
  const { getRemainingSeconds, startCooldown, handleCallError } = useWaiterCallCooldown(
    sessionId || String(tableNumber)
  );
  const billCooldownRemaining = getRemainingSeconds("BILL_REQUEST");

  // Request bill mutation using authenticated-free apiClient waiter call
  const requestBillMutation = useMutation({
    mutationFn: async () => {
      if (!sessionId) {
        throw new Error(
          "Active table session not found. Please scan your table QR code again.",
        );
      }

      const methodNames: Record<PaymentMethodType, string> = {
        CASH: "Cash",
        TELEBIRR: "Telebirr",
        CBE_BIRR: "CBE Birr",
        CARD: "Card / POS",
      };

      return await waiterCallApi.createCall({
        sessionId,
        requestType: "BILL_REQUEST",
        selectedItems: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          total: order.total,
          paymentMethod: selectedMethod,
          notes: `Customer requested bill via ${methodNames[selectedMethod]} at Table ${tableNumber}`,
        },
      });
    },
    onSuccess: () => {
      startCooldown("BILL_REQUEST", 60);
      setIsSuccess(true);
      toast.success("Bill requested! Staff has been notified.");
    },
    onError: (error: any) => {
      handleCallError(
        error,
        "BILL_REQUEST",
        "Failed to request bill. Please call your waiter."
      );
    },
  });

  const handleRequestBill = () => {
    requestBillMutation.mutate();
  };

  const handleClose = () => {
    setIsSuccess(false);
    onOpenChange(false);
  };

  const formatPrice = (price?: number) =>
    `${Number(price || 0).toFixed(2)} ETB`;

  const paymentOptions: Array<{
    id: PaymentMethodType;
    label: string;
    icon: any;
    desc: string;
  }> = [
    {
      id: "CASH",
      label: "Cash",
      icon: Banknote,
      desc: "Pay cash to your waiter",
    },
    {
      id: "TELEBIRR",
      label: "Telebirr",
      icon: Smartphone,
      desc: "Mobile wallet payment",
    },
    {
      id: "CBE_BIRR",
      label: "CBE Birr",
      icon: Smartphone,
      desc: "Commercial Bank of Ethiopia",
    },
    {
      id: "CARD",
      label: "Card / POS",
      icon: CreditCard,
      desc: "Debit / Credit card terminal",
    },
  ];

  // Success View
  if (isSuccess) {
    return (
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-md bg-white text-gray-900 border border-gray-200 dark:bg-[#060504] dark:text-white dark:border-[#3d301c]">
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-full bg-amber-50 border border-amber-200 text-amber-700 dark:bg-[#eab308]/20 dark:border-[#eab308]/50 flex items-center justify-center mx-auto dark:text-[#eab308] dark:shadow-[0_0_20px_rgba(234,179,8,0.4)]">
              <CheckCircle className="w-9 h-9" />
            </div>
            <div>
              <h2 className="text-2xl font-bold font-serif text-gray-900 dark:text-white">
                Bill Requested!
              </h2>
              <p className="text-sm text-gray-600 dark:text-white/80 mt-1 max-w-xs mx-auto">
                Your waiter and cashier have been notified. They will bring your
                bill to{" "}
                <span className="text-amber-700 dark:text-[#eab308] font-bold">
                  Table {tableNumber}
                </span>{" "}
                shortly.
              </p>
            </div>

            <div className="bg-gray-50 border border-gray-200 dark:bg-[#1c1812] dark:border-[#3d301c] rounded-2xl p-4 max-w-xs mx-auto">
              <p className="text-xs uppercase tracking-wider text-gray-500 dark:text-white/60 mb-0.5">
                Total to Pay
              </p>
              <p className="text-3xl font-extrabold text-amber-700 dark:text-[#eab308] dark:drop-shadow-[0_0_12px_rgba(234,179,8,0.4)]">
                {formatPrice(order.total)}
              </p>
              <p className="text-xs text-gray-600 dark:text-white/70 mt-1">
                Method:{" "}
                <span className="text-gray-900 dark:text-white font-semibold">
                  {paymentOptions.find((p) => p.id === selectedMethod)?.label}
                </span>
              </p>
            </div>

            <Button
              className="w-full bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold rounded-xl py-3 shadow-[0_0_15px_rgba(234,179,8,0.3)] cursor-pointer"
              onClick={handleClose}
            >
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Bill View
  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg bg-white text-gray-900 border border-gray-200 dark:bg-[#060504] dark:text-white dark:border-[#3d301c]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-bold text-gray-900 dark:text-white">
            <Receipt className="w-5 h-5 text-amber-700 dark:text-[#eab308]" />
            <span>Bill & Payment • Table {tableNumber}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-gray-500 dark:text-white/70">
            Order #{order.orderNumber}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          {/* Order Items Summary */}
          {order.items && order.items.length > 0 && (
            <div className="border border-gray-200 bg-gray-50 dark:border-[#3d301c] dark:bg-[#1c1812]/70 rounded-xl p-3.5 max-h-48 overflow-y-auto space-y-2">
              <h3 className="text-xs uppercase font-bold text-gray-500 dark:text-white/70 tracking-wider">
                Order Summary ({order.items.length} items)
              </h3>
              <div className="divide-y divide-gray-200 dark:divide-[#3d301c]/50">
                {order.items.map((item, index) => {
                  const name = item.name || item.menuItem?.name || "Dish";
                  const qty = item.quantity || 1;
                  const price =
                    item.subtotal ||
                    (item.price || item.menuItem?.price || 0) * qty;
                  return (
                    <div
                      key={index}
                      className="flex justify-between items-center py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900 dark:text-white">
                          {name}
                        </span>
                        <span className="text-gray-500 dark:text-white/60">
                          ×{qty}
                        </span>
                      </div>
                      <span className="font-bold text-amber-700 dark:text-[#eab308]">
                        {formatPrice(price)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Payment Method Selector */}
          <div>
            <label className="text-xs uppercase tracking-wider font-bold text-gray-700 dark:text-white/80 block mb-2">
              Select Preferred Payment Method
            </label>
            <div className="grid grid-cols-2 gap-2">
              {paymentOptions.map((opt) => {
                const Icon = opt.icon;
                const isSelected = selectedMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedMethod(opt.id)}
                    className={`p-3 rounded-xl border text-left transition-all duration-200 cursor-pointer flex items-center gap-2.5 ${
                      isSelected
                        ? "bg-amber-50 border-amber-500 text-gray-900 dark:bg-[#eab308]/15 dark:border-[#eab308] dark:text-white shadow-[0_0_12px_rgba(234,179,8,0.2)]"
                        : "bg-gray-50 border-gray-200 text-gray-700 hover:border-gray-300 dark:bg-[#1c1812] dark:border-[#3d301c] dark:text-white/80 dark:hover:border-white/30"
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        isSelected
                          ? "bg-[#eab308] text-[#1a1203]"
                          : "bg-gray-200/70 text-gray-700 dark:bg-black/30 dark:text-white/80"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold leading-none">
                        {opt.label}
                      </p>
                      <p className="text-[10px] text-gray-500 dark:text-white/60 truncate mt-0.5">
                        {opt.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bill Breakdown */}
          <div className="bg-gray-50 border border-gray-200 dark:bg-[#1c1812] dark:border-[#3d301c] rounded-xl p-3.5 space-y-1.5">
            <div className="flex justify-between text-xs text-gray-600 dark:text-white/70">
              <span>Subtotal</span>
              <span className="font-medium text-gray-900 dark:text-white">
                {formatPrice(order.subtotal || order.total)}
              </span>
            </div>
            {order.tax !== undefined && order.tax > 0 && (
              <div className="flex justify-between text-xs text-gray-600 dark:text-white/70">
                <span>Tax & VAT</span>
                <span className="font-medium text-gray-900 dark:text-white">
                  {formatPrice(order.tax)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold border-t border-gray-200 dark:border-[#3d301c] pt-2 mt-1">
              <span className="text-gray-900 dark:text-white">
                Total Amount
              </span>
              <span className="text-amber-700 dark:text-[#eab308] dark:drop-shadow-[0_0_10px_rgba(234,179,8,0.35)]">
                {formatPrice(order.total)}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2.5 pt-1">
            <Button
              variant="outline"
              className="flex-1 border-gray-300 bg-transparent hover:bg-gray-100 text-gray-700 dark:border-[#3d301c] dark:hover:bg-white/10 dark:text-white rounded-xl py-2.5 text-xs font-semibold cursor-pointer"
              onClick={handleClose}
            >
              Cancel
            </Button>
            <Button
              className="flex-1 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold rounded-xl py-2.5 text-xs shadow-[0_0_15px_rgba(234,179,8,0.3)] cursor-pointer disabled:opacity-60"
              onClick={handleRequestBill}
              disabled={requestBillMutation.isPending || billCooldownRemaining > 0}
            >
              {requestBillMutation.isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  <span>Requesting...</span>
                </>
              ) : billCooldownRemaining > 0 ? (
                <>
                  <Receipt className="w-3.5 h-3.5 mr-1.5" />
                  <span>Bill Requested ({billCooldownRemaining}s)</span>
                </>
              ) : (
                <>
                  <Receipt className="w-3.5 h-3.5 mr-1.5" />
                  <span>Confirm Bill Request</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
