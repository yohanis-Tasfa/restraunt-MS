import { useState } from "react";
import {
  Bell,
  ChevronDown,
  ChevronUp,
  Clock,
  X,
  ShoppingCart,
  Receipt,
  Ban,
} from "lucide-react";
import {
  useActiveCalls,
  useWaiterCallActions,
} from "../../hooks/useWaiterCalls";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { cn } from "../../lib/utils";
import { formatDistanceToNow } from "date-fns";
import { useNavigate } from "react-router-dom";
import PaymentCollectionDialog from "./PaymentCollectionDialog";

const renderRequestIcon = (type: string) => {
  switch (type) {
    case "ASSISTANCE":
      return <Bell className="w-5 h-5 text-red-600 dark:text-red-400" />;
    case "ORDER_READY":
      return (
        <ShoppingCart className="w-5 h-5 text-blue-600 dark:text-blue-400" />
      );
    case "BILL_REQUEST":
      return (
        <Receipt className="w-5 h-5 text-amber-600 dark:text-[#eab308]" />
      );
    case "CANCEL_REQUEST":
      return <Ban className="w-5 h-5 text-rose-600 dark:text-rose-400" />;
    default:
      return <Bell className="w-5 h-5 text-gray-600 dark:text-gray-400" />;
  }
};

const requestTypeLabels: Record<string, string> = {
  ASSISTANCE: "Assistance",
  ORDER_READY: "Ready to Order",
  BILL_REQUEST: "Bill Request",
  CANCEL_REQUEST: "Cancel Order Request",
  OTHER: "Other",
};

export default function FloatingCallPanel() {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isMinimized, setIsMinimized] = useState(false);
  const [selectedBillRequest, setSelectedBillRequest] = useState<any>(null);
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const { calls, isLoading, refetch } = useActiveCalls(false); // No sound notifications in POS
  const { acknowledge, complete } = useWaiterCallActions();
  const navigate = useNavigate();

  const pendingCalls = calls.filter((call) => call.status === "PENDING");
  const acknowledgedCalls = calls.filter(
    (call) => call.status === "ACKNOWLEDGED",
  );

  const handleProcessOrder = (call: any) => {
    const rawItems: any[] = Array.isArray(call.selectedItems)
      ? call.selectedItems
      : Array.isArray(call.selectedItems?.items)
        ? call.selectedItems.items
        : [];

    if (rawItems.length > 0) {
      const customerCart = {
        sessionId: call.sessionId,
        tableId: call.tableId,
        tableNumber: call.table?.number,
        existingOrderId:
          call.selectedItems?.existingOrderId || call.activeOrder?.id,
        items: rawItems.map((item: any, idx: number) => ({
          menuItemId:
            item.menuItemId || item.id || `item-pos-${idx}-${Date.now()}`,
          name: item.name || "Selected Dish",
          price: Number(item.price || 0),
          quantity: Number(item.quantity || 1),
          subtotal: Number(
            item.subtotal ||
              Number(item.price || 0) * Number(item.quantity || 1),
          ),
          image: item.image,
          variantId: item.variantId,
          variantName: item.variantName || item.variant,
          addonIds: item.addonIds,
          addons: item.addons,
          notes: item.notes,
        })),
        total: rawItems.reduce(
          (sum: number, it: any) =>
            sum + Number(it.price || 0) * Number(it.quantity || 1),
          0,
        ),
        orderType: call.selectedItems?.orderType || "DINE_IN",
      };

      // Navigate to POS with prefilled cart
      navigate("/admin/pos", {
        state: {
          tableId: call.tableId,
          tableNumber: call.table?.number,
          orderType: customerCart.orderType,
          callId: call.id,
          customerCart,
          autoOpenCheckout: true,
        },
      });
    }
  };

  const handleCollectPayment = (call: any) => {
    setSelectedBillRequest(call);
    setIsPaymentDialogOpen(true);
  };

  const handlePaymentComplete = () => {
    setIsPaymentDialogOpen(false);
    setSelectedBillRequest(null);
    refetch(); // Refresh calls list
  };

  if (calls.length === 0) {
    return null; // Hide panel when no active calls
  }

  if (isMinimized) {
    return (
      <div className="fixed bottom-4 left-64 z-50 ml-4">
        <Button
          onClick={() => setIsMinimized(false)}
          className="relative shadow-lg hover:shadow-xl transition-shadow bg-amber-600 hover:bg-amber-700 text-white"
          size="lg"
        >
          <Bell className="w-5 h-5 mr-2" />
          Active Calls
          {calls.length > 0 && (
            <Badge className="absolute -top-2 -right-2 bg-red-500 text-white px-2">
              {calls.length}
            </Badge>
          )}
        </Button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 left-64 w-96 bg-white rounded-lg shadow-2xl border border-gray-200 z-40 max-h-[600px] flex flex-col ml-4">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gradient-to-r from-amber-600 to-amber-700 text-white rounded-t-lg">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5" />
          <h3 className="font-semibold">Active Calls</h3>
          <Badge className="bg-white text-amber-700">{calls.length}</Badge>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-white hover:bg-amber-800"
          >
            {isExpanded ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsMinimized(true)}
            className="text-white hover:bg-amber-800"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Content */}
      {isExpanded && (
        <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[500px]">
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">
              Loading calls...
            </div>
          ) : (
            <>
              {/* Pending Calls */}
              {pendingCalls.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-gray-500 uppercase">
                    Pending ({pendingCalls.length})
                  </h4>
                  {pendingCalls.map((call) => (
                    <div
                      key={call.id}
                      className="bg-red-50 border-l-4 border-red-500 rounded-lg p-3 space-y-2 animate-pulse"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="p-1 rounded bg-red-100 flex items-center justify-center shrink-0">
                              {renderRequestIcon(call.requestType)}
                            </span>
                            <span className="font-semibold text-gray-900">
                              Table {call.table.number}
                            </span>
                          </div>
                          <p className="text-sm text-gray-700 mt-1">
                            {requestTypeLabels[call.requestType]}
                          </p>
                          {call.notes && (
                            <p className="text-xs text-gray-600 mt-1 italic">
                              "{call.notes}"
                            </p>
                          )}
                          <div className="flex items-center gap-1 mt-2 text-xs text-gray-500">
                            <Clock className="w-3 h-3" />
                            {formatDistanceToNow(new Date(call.createdAt), {
                              addSuffix: true,
                            })}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {call.requestType === "ORDER_READY" &&
                        ((Array.isArray(call.selectedItems) &&
                          call.selectedItems.length > 0) ||
                          (call.selectedItems?.items &&
                            call.selectedItems.items.length > 0)) ? (
                          // If call has cart data, show Process Order button
                          <Button
                            size="sm"
                            onClick={() => handleProcessOrder(call)}
                            className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
                          >
                            <ShoppingCart className="w-4 h-4 mr-1" />
                            Process Order (
                            {Array.isArray(call.selectedItems)
                              ? call.selectedItems.length
                              : call.selectedItems?.items?.length || 0}{" "}
                            items)
                          </Button>
                        ) : call.requestType === "CANCEL_REQUEST" ? (
                          <Button
                            size="sm"
                            onClick={() => navigate("/admin/waiter-calls")}
                            className="flex-1 bg-rose-600 hover:bg-rose-700 text-white"
                          >
                            <Ban className="w-4 h-4 mr-1" />
                            Review Cancel
                          </Button>
                        ) : call.requestType === "BILL_REQUEST" ? (
                          // If it's a bill request, show Collect Payment button
                          <>
                            <Button
                              size="sm"
                              onClick={() => acknowledge({ id: call.id })}
                              variant="outline"
                              className="flex-1"
                            >
                              I'm Going
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => handleCollectPayment(call)}
                              className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
                            >
                              <Receipt className="w-4 h-4 mr-1" />
                              Collect Payment
                            </Button>
                          </>
                        ) : (
                          // Otherwise show normal acknowledge/complete buttons
                          <>
                            <Button
                              size="sm"
                              onClick={() => acknowledge({ id: call.id })}
                              className="flex-1 bg-blue-600 hover:bg-blue-700"
                            >
                              Acknowledge
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => complete({ id: call.id })}
                              className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
                            >
                              Complete
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Acknowledged Calls */}
              {acknowledgedCalls.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-gray-500 uppercase">
                    In Progress ({acknowledgedCalls.length})
                  </h4>
                  {acknowledgedCalls.map((call) => (
                    <div
                      key={call.id}
                      className="bg-blue-50 border-l-4 border-blue-500 rounded-lg p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="p-1 rounded bg-red-100 flex items-center justify-center shrink-0">
                              {renderRequestIcon(call.requestType)}
                            </span>
                            <span className="font-semibold text-gray-900">
                              Table {call.table.number}
                            </span>
                          </div>
                          <p className="text-sm text-gray-700 mt-1">
                            {requestTypeLabels[call.requestType]}
                          </p>
                          {call.notes && (
                            <p className="text-xs text-gray-600 mt-1 italic">
                              "{call.notes}"
                            </p>
                          )}
                          <div className="flex items-center gap-1 mt-2 text-xs text-gray-500">
                            <Clock className="w-3 h-3" />
                            Acknowledged{" "}
                            {call.acknowledgedAt &&
                              formatDistanceToNow(
                                new Date(call.acknowledgedAt),
                                {
                                  addSuffix: true,
                                },
                              )}
                          </div>
                          {call.assignedWaiter && (
                            <p className="text-xs text-gray-600 mt-1">
                              Waiter: {call.assignedWaiter.firstName}{" "}
                              {call.assignedWaiter.lastName}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {call.requestType === "ORDER_READY" &&
                        ((Array.isArray(call.selectedItems) &&
                          call.selectedItems.length > 0) ||
                          (call.selectedItems?.items &&
                            call.selectedItems.items.length > 0)) ? (
                          // If call has cart data, show Process Order button
                          <Button
                            size="sm"
                            onClick={() => handleProcessOrder(call)}
                            className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
                          >
                            <ShoppingCart className="w-4 h-4 mr-1" />
                            Process Order (
                            {Array.isArray(call.selectedItems)
                              ? call.selectedItems.length
                              : call.selectedItems?.items?.length || 0}{" "}
                            items)
                          </Button>
                        ) : call.requestType === "CANCEL_REQUEST" ? (
                          <Button
                            size="sm"
                            onClick={() => navigate("/admin/waiter-calls")}
                            className="w-full bg-rose-600 hover:bg-rose-700 text-white"
                          >
                            <Ban className="w-4 h-4 mr-1" />
                            Review Cancel
                          </Button>
                        ) : call.requestType === "BILL_REQUEST" ? (
                          // If it's a bill request, show Collect Payment button
                          <Button
                            size="sm"
                            onClick={() => handleCollectPayment(call)}
                            className="w-full bg-amber-600 hover:bg-amber-700 text-white"
                          >
                            <Receipt className="w-4 h-4 mr-1" />
                            Collect Payment
                          </Button>
                        ) : (
                          // Otherwise show normal complete button
                          <Button
                            size="sm"
                            onClick={() => complete({ id: call.id })}
                            className="w-full bg-amber-600 hover:bg-amber-700 text-white"
                          >
                            Mark Complete
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Payment Collection Dialog */}
      {selectedBillRequest && (
        <PaymentCollectionDialog
          open={isPaymentDialogOpen}
          onOpenChange={setIsPaymentDialogOpen}
          billRequest={selectedBillRequest}
          onPaymentComplete={handlePaymentComplete}
        />
      )}
    </div>
  );
}
