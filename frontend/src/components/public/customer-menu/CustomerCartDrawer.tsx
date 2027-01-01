import { Bell, Loader2, Minus, Plus, ShoppingCart, Trash2, X } from "lucide-react";
import type { MenuItem } from "../../../api/menu";
import { Button } from "../../ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../ui/dialog";

export interface CustomerCartItem {
  id: string;
  menuItem: MenuItem;
  quantity: number;
  variant?: { id?: string; name: string; price: number };
  addons?: Array<{ id?: string; name: string; price: number }>;
  notes?: string;
  subtotal: number;
}

interface CustomerCartDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tableNumber: string;
  cart: CustomerCartItem[];
  cartTotal: number;
  isCallingOrder: boolean;
  orderReadyCooldown: number;
  onUpdateQuantity: (cartItemId: string, delta: number) => void;
  onRemoveFromCart: (cartItemId: string) => void;
  onSubmitOrder: () => void;
}

export function CustomerCartDrawer({
  open,
  onOpenChange,
  tableNumber,
  cart,
  cartTotal,
  isCallingOrder,
  orderReadyCooldown,
  onUpdateQuantity,
  onRemoveFromCart,
  onSubmitOrder,
}: CustomerCartDrawerProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[85vh] p-0 bg-white text-gray-900 border border-gray-200 dark:bg-[#0d111a] dark:text-white dark:border-[#283044] overflow-hidden flex flex-col">
        <DialogHeader className="p-4 border-b border-gray-200 dark:border-[#283044]">
          <DialogTitle className="flex items-center justify-between text-lg font-bold text-gray-900 dark:text-white">
            <span className="flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-amber-700 dark:text-[#eab308]" />
              Your Cart • Table {tableNumber}
            </span>
            <button
              onClick={() => onOpenChange(false)}
              className="p-1 text-gray-500 hover:text-gray-900 dark:text-white/60 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="text-center py-12 text-gray-500 dark:text-white/60 space-y-2">
              <ShoppingCart className="w-12 h-12 mx-auto text-gray-300 dark:text-white/20" />
              <p className="text-sm font-medium">Your cart is empty</p>
              <p className="text-xs text-gray-400 dark:text-white/40">
                Select dishes from the menu to get started
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {cart.map((ci) => (
                <div
                  key={ci.id}
                  className="p-3 rounded-xl bg-gray-50 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white truncate">
                      {ci.menuItem.name}
                    </p>
                    {ci.variant && (
                      <p className="text-[11px] text-amber-700 dark:text-[#eab308]">
                        Size/Type: {ci.variant.name}
                      </p>
                    )}
                    {ci.addons && ci.addons.length > 0 && (
                      <p className="text-[10px] text-gray-500 dark:text-white/60 truncate">
                        Addons: {ci.addons.map((a) => a.name).join(", ")}
                      </p>
                    )}
                    {ci.notes && (
                      <p className="text-[10px] text-amber-600 dark:text-amber-300 italic">
                        Note: {ci.notes}
                      </p>
                    )}
                    <p className="text-xs font-extrabold text-amber-700 dark:text-[#eab308] mt-0.5">
                      {Number(ci.subtotal ?? 0).toFixed(2)} ETB
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => onUpdateQuantity(ci.id, -1)}
                      className="w-7 h-7 rounded-lg bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] flex items-center justify-center text-gray-700 dark:text-white cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs font-bold w-4 text-center">{ci.quantity}</span>
                    <button
                      onClick={() => onUpdateQuantity(ci.id, 1)}
                      className="w-7 h-7 rounded-lg bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] flex items-center justify-center text-gray-700 dark:text-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onRemoveFromCart(ci.id)}
                      className="p-1 text-red-500 dark:text-red-400 hover:text-red-600 dark:hover:text-red-300 ml-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-4 border-t border-gray-200 dark:border-[#283044] bg-gray-50 dark:bg-[#121622] space-y-3">
            <div className="flex justify-between items-center text-sm font-bold">
              <span className="text-gray-600 dark:text-white/80">Total Amount</span>
              <span className="text-xl font-extrabold text-amber-700 dark:text-[#eab308]">
                {Number(cartTotal || 0).toFixed(2)} ETB
              </span>
            </div>

            <Button
              onClick={onSubmitOrder}
              disabled={isCallingOrder || orderReadyCooldown > 0}
              className="w-full bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold py-3.5 rounded-xl shadow-[0_0_20px_rgba(234,179,8,0.4)] text-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isCallingOrder ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Calling Waiter...
                </>
              ) : (
                <>
                  <Bell className="w-4 h-4 mr-2" />
                  {orderReadyCooldown > 0
                    ? `Waiter Notified • Call again in ${orderReadyCooldown}s`
                    : "Call Waiter to Place Order"}
                </>
              )}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
