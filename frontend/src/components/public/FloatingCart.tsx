import {
  ShoppingCart,
  X,
  Plus,
  Minus,
  ArrowRight,
  Utensils,
} from "lucide-react";
import { useState } from "react";

export interface CartItem {
  id: string;
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  image?: string;
  category?: { name: string };
  variant?: {
    id?: string;
    name: string;
    price: number;
  };
  addons?: Array<{
    id?: string;
    name: string;
    price: number;
  }>;
  notes?: string;
  subtotal: number;
}

export interface FloatingCartProps {
  items: CartItem[];
  onUpdateQuantity: (itemId: string, quantity: number) => void;
  onRemoveItem: (itemId: string) => void;
  onCallWaiter: () => void;
  tableNumber?: string;
  actionLabel?: string;
  helperText?: string;
}

export default function FloatingCart({
  items,
  onUpdateQuantity,
  onRemoveItem,
  onCallWaiter,
  tableNumber,
  actionLabel,
  helperText,
}: FloatingCartProps) {
  const [isOpen, setIsOpen] = useState(false);

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = items.reduce((sum, item) => sum + item.subtotal, 0);

  const formatPrice = (price?: number | string | null) =>
    `${Number(price ?? 0).toFixed(2)} ETB`;

  if (items.length === 0) return null;

  return (
    <>
      {/* Floating Cart Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 z-40 bg-gradient-to-r from-[#eab308] to-[#ca8a04] text-[#1a1203] font-extrabold p-3.5 sm:p-4 rounded-full shadow-2xl hover:shadow-[#eab308]/40 transition-all duration-300 hover:scale-105 flex items-center gap-3 cursor-pointer"
      >
        <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6" />
        {totalItems > 0 && (
          <div className="absolute -top-2 -right-2 bg-red-600 text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center">
            {totalItems}
          </div>
        )}
        <span className="font-bold text-sm">{formatPrice(totalPrice)}</span>
      </button>

      {/* Cart Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-end">
          <div
            onClick={() => setIsOpen(false)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />

          <div className="relative w-full md:w-96 h-full md:h-auto md:max-h-[90vh] bg-white dark:bg-[#060504] text-gray-900 dark:text-white border-l border-gray-200 dark:border-[#3d301c] md:rounded-tl-2xl md:rounded-bl-2xl shadow-2xl flex flex-col">
            <div className="p-4 border-b border-gray-200 dark:border-[#3d301c] flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                  Your Order
                </h2>
                {tableNumber ? (
                  <p className="text-xs text-amber-700 dark:text-[#eab308] font-semibold">
                    Table {tableNumber}
                  </p>
                ) : (
                  <p className="text-xs text-gray-500 dark:text-white/60">
                    Dine-In (Table PIN) or Pre-Paid Takeaway
                  </p>
                )}
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5 text-gray-700 dark:text-white" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="bg-gray-50 dark:bg-[#1c1812] rounded-xl p-3 border border-gray-200 dark:border-[#3d301c]"
                >
                  <div className="flex gap-3">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-16 h-16 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-lg bg-gray-100 dark:bg-[#060504] flex items-center justify-center">
                        <Utensils className="w-6 h-6 text-amber-600/60 dark:text-[#eab308]/60" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 dark:text-white text-sm truncate">
                        {item.name}
                      </h3>
                      {item.variant && (
                        <p className="text-xs text-amber-700 dark:text-[#eab308]">
                          {item.variant.name}
                        </p>
                      )}
                      {item.addons && item.addons.length > 0 && (
                        <p className="text-xs text-gray-500 dark:text-white/70 truncate">
                          + {item.addons.map((a) => a.name).join(", ")}
                        </p>
                      )}
                      {item.notes && (
                        <p className="text-xs text-amber-600 dark:text-amber-300 italic mt-0.5">
                          Note: {item.notes}
                        </p>
                      )}

                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center gap-1 bg-white dark:bg-[#060504] border border-gray-200 dark:border-[#3d301c] rounded-lg p-1">
                          <button
                            onClick={() =>
                              onUpdateQuantity(item.id, item.quantity - 1)
                            }
                            className="p-1 hover:bg-gray-100 dark:hover:bg-white/10 rounded cursor-pointer"
                          >
                            <Minus className="w-3 h-3 text-gray-700 dark:text-white" />
                          </button>
                          <span className="px-2 text-sm font-semibold text-gray-900 dark:text-white">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() =>
                              onUpdateQuantity(item.id, item.quantity + 1)
                            }
                            className="p-1 hover:bg-gray-100 dark:hover:bg-white/10 rounded cursor-pointer"
                          >
                            <Plus className="w-3 h-3 text-gray-700 dark:text-white" />
                          </button>
                        </div>
                        <span className="text-sm font-bold text-amber-700 dark:text-[#eab308]">
                          {formatPrice(item.subtotal)}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => onRemoveItem(item.id)}
                      className="text-red-500 dark:text-red-400 hover:text-red-600 dark:hover:text-red-300 transition-colors cursor-pointer self-start"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-gray-200 dark:border-[#3d301c] bg-gray-50 dark:bg-[#100d09] space-y-3">
              <div className="flex items-center justify-between text-base font-bold">
                <span className="text-gray-600 dark:text-white/80">
                  Items Subtotal
                </span>
                <span className="text-amber-700 dark:text-[#eab308] text-lg">
                  {formatPrice(totalPrice)}
                </span>
              </div>

              <button
                onClick={() => {
                  setIsOpen(false);
                  onCallWaiter();
                }}
                className="w-full py-3 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-extrabold rounded-xl shadow-[0_0_20px_rgba(234,179,8,0.3)] transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{actionLabel || "Proceed to Order"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-xs text-gray-500 dark:text-white/60 text-center">
                {helperText ||
                  "Choose Table Dine-In (with Table PIN) or Pre-Paid Pickup / Delivery"}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
