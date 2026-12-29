import { useState, useEffect } from "react";
import { X, Plus, Minus, ShoppingCart, Utensils, Check } from "lucide-react";

interface MenuVariant {
  id: string;
  name: string;
  price: number;
  isAvailable?: boolean;
  isActive?: boolean;
}

interface MenuAddon {
  id: string;
  name: string;
  price: number;
  isAvailable?: boolean;
  isActive?: boolean;
}

interface MenuItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  image?: string;
  category?: {
    name: string;
  };
  variants?: MenuVariant[];
  addons?: MenuAddon[];
}

interface MenuItemModalProps {
  item: MenuItem;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (
    item: MenuItem,
    quantity: number,
    selectedVariant?: MenuVariant,
    selectedAddons?: MenuAddon[],
    notes?: string,
  ) => void;
}

export default function MenuItemModal({
  item,
  isOpen,
  onClose,
  onAddToCart,
}: MenuItemModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState<
    MenuVariant | undefined
  >();
  const [selectedAddons, setSelectedAddons] = useState<MenuAddon[]>([]);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (isOpen) {
      // Reset state when modal opens
      setQuantity(1);
      setSelectedVariant(undefined);
      setSelectedAddons([]);
      setNotes("");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const incrementQuantity = () => setQuantity(quantity + 1);
  const decrementQuantity = () => {
    if (quantity > 1) setQuantity(quantity - 1);
  };

  const toggleAddon = (addon: MenuAddon) => {
    if (selectedAddons.find((a) => a.id === addon.id)) {
      setSelectedAddons(selectedAddons.filter((a) => a.id !== addon.id));
    } else {
      setSelectedAddons([...selectedAddons, addon]);
    }
  };

  const calculateTotal = () => {
    let total = Number(
      selectedVariant
        ? selectedVariant.price
        : (item.price ?? item.variants?.[0]?.price ?? 0),
    );
    selectedAddons.forEach((addon) => {
      total += Number(addon.price ?? 0);
    });
    return total * quantity;
  };

  const handleAddToCart = () => {
    onAddToCart(item, quantity, selectedVariant, selectedAddons, notes);
    onClose();
  };

  const formatPrice = (price?: number | string | null) =>
    `${Number(price ?? 0).toFixed(2)} ETB`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 dark:bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#0d111a] rounded-2xl shadow-2xl border border-gray-200 dark:border-[#283044]">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 z-10 p-2 bg-black/60 hover:bg-black/80 rounded-full transition-colors cursor-pointer"
        >
          <X className="w-5 h-5 text-white" />
        </button>

        {/* Image */}
        <div className="relative h-44 sm:h-56 md:h-64 overflow-hidden rounded-t-2xl">
          {item.image ? (
            <img
              src={item.image}
              alt={item.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-green-600/20 to-yellow-600/20 flex items-center justify-center text-white/40">
              <Utensils className="w-16 h-16 sm:w-20 sm:h-20" />
            </div>
          )}
          {item.category && (
            <div className="absolute top-3 left-3 px-2.5 py-1 bg-black/70 backdrop-blur-sm rounded-full border border-white/20">
              <span className="text-xs font-semibold text-white">
                {item.category.name}
              </span>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 space-y-4">
          {/* Title and Price */}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-1.5">
              {item.name}
            </h2>
            <p className="text-gray-600 dark:text-gray-400 text-xs sm:text-sm mb-2 leading-relaxed">
              {item.description ||
                "Delicious Ethiopian dish prepared with authentic spices and fresh ingredients."}
            </p>
            <p className="text-xl sm:text-2xl font-bold text-amber-700 dark:text-[#eab308]">
              {formatPrice(item.price)}
            </p>
          </div>

          {/* Variants */}
          {item.variants && item.variants.length > 0 && (
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white mb-2">
                Size Options
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {item.variants.map((variant) => {
                  const available =
                    variant.isAvailable !== false && variant.isActive !== false;
                  return (
                    <button
                      key={variant.id}
                      onClick={() => setSelectedVariant(variant)}
                      disabled={!available}
                      className={`p-2.5 sm:p-3 rounded-lg border-2 transition-all cursor-pointer ${
                        selectedVariant?.id === variant.id
                          ? "bg-[#eab308] border-[#eab308] text-[#1a1203]"
                          : "bg-gray-50 border-gray-200 text-gray-700 hover:border-amber-500 dark:bg-[#141b2b] dark:border-[#283044] dark:text-gray-300 dark:hover:border-[#eab308]"
                      } ${!available ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                      <div className="font-semibold text-xs sm:text-sm">
                        {variant.name}
                      </div>
                      <div
                        className={`text-xs sm:text-sm ${selectedVariant?.id === variant.id ? "text-[#1a1203]/80 font-bold" : "text-amber-700 dark:text-[#eab308]"}`}
                      >
                        {formatPrice(variant.price)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add-ons */}
          {item.addons && item.addons.length > 0 && (
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white mb-2">
                Add-ons
              </h3>
              <div className="space-y-1.5 sm:space-y-2">
                {item.addons.map((addon) => {
                  const available =
                    addon.isAvailable !== false && addon.isActive !== false;
                  return (
                    <button
                      key={addon.id}
                      onClick={() => toggleAddon(addon)}
                      disabled={!available}
                      className={`w-full p-2.5 sm:p-3 rounded-lg border-2 transition-all flex items-center justify-between cursor-pointer ${
                        selectedAddons.find((a) => a.id === addon.id)
                          ? "bg-amber-50 border-amber-500 text-gray-900 dark:bg-[#eab308]/15 dark:border-[#eab308] dark:text-white"
                          : "bg-gray-50 border-gray-200 text-gray-700 hover:border-amber-500 dark:bg-[#141b2b] dark:border-[#283044] dark:text-gray-300 dark:hover:border-[#eab308]"
                      } ${!available ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-4 h-4 sm:w-5 sm:h-5 rounded border-2 flex items-center justify-center ${
                            selectedAddons.find((a) => a.id === addon.id)
                              ? "bg-[#eab308] border-[#eab308]"
                              : "border-gray-300 dark:border-gray-600"
                          }`}
                        >
                          {selectedAddons.find((a) => a.id === addon.id) && (
                            <Check className="w-3 h-3 text-[#1a1203]" />
                          )}
                        </div>
                        <span className="font-medium text-xs sm:text-sm">
                          {addon.name}
                        </span>
                      </div>
                      <span className="text-amber-700 dark:text-[#eab308] text-xs sm:text-sm font-semibold">
                        +{formatPrice(addon.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Special Notes */}
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white mb-1.5">
              Special Instructions
            </h3>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any special requests? (e.g., no onions, extra spicy)"
              className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 text-xs sm:text-sm placeholder-gray-400 focus:outline-none focus:border-amber-500 dark:bg-[#141b2b] dark:border-[#283044] dark:text-white dark:placeholder-gray-500 dark:focus:border-[#eab308] resize-none"
              rows={2}
            />
          </div>

          {/* Quantity and Add to Cart */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-4 pt-1">
            {/* Quantity Selector */}
            <div className="flex items-center justify-between sm:justify-center gap-2 bg-gray-100 dark:bg-[#141b2b] rounded-xl border border-gray-200 dark:border-[#283044] p-1 sm:p-1.5">
              <button
                onClick={decrementQuantity}
                className="p-2 hover:bg-gray-200 dark:hover:bg-[#1e273b] rounded-lg transition-colors cursor-pointer"
              >
                <Minus className="w-4 h-4 text-gray-700 dark:text-white" />
              </button>
              <span className="px-4 text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                {quantity}
              </span>
              <button
                onClick={incrementQuantity}
                className="p-2 hover:bg-gray-200 dark:hover:bg-[#1e273b] rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 text-gray-700 dark:text-white" />
              </button>
            </div>

            {/* Add to Cart Button */}
            <button
              onClick={handleAddToCart}
              className="flex-1 py-3 px-4 bg-gradient-to-r from-[#eab308] to-[#ca8a04] text-[#1a1203] font-bold text-sm sm:text-base rounded-xl hover:shadow-xl hover:shadow-[#eab308]/30 transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer active:scale-98"
            >
              <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>Add to Cart · {formatPrice(calculateTotal())}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
