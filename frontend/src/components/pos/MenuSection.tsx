import { useState } from "react";
import type { MenuItem } from "../../api/menu";
import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { useCartStore } from "../../store/cartStore";
import { Plus, Clock } from "lucide-react";
import MenuItemModal from "../public/MenuItemModal";
import toast from "react-hot-toast";

interface MenuSectionProps {
  items: MenuItem[];
  isLoading: boolean;
}

export default function MenuSection({ items, isLoading }: MenuSectionProps) {
  const { addItem } = useCartStore();
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);

  const handleAddToCart = (item: MenuItem) => {
    if (!item.isAvailable) {
      toast.error(`${item.name} is currently unavailable`);
      return;
    }

    const hasOptions =
      (Array.isArray(item.variants) && item.variants.length > 0) ||
      (Array.isArray(item.addons) && item.addons.length > 0);

    if (hasOptions) {
      setCustomizingItem(item);
      return;
    }

    addItem({
      menuItemId: item.id,
      menuItem: item as any,
      quantity: 1,
      unitPrice: item.price,
      addons: [],
    });

    toast.success(`Added ${item.name} to cart`);
  };

  const handleAddCustomized = (
    item: any,
    quantity: number,
    selectedVariant?: any,
    selectedAddons?: any[],
    notes?: string,
  ) => {
    addItem({
      menuItemId: item.id,
      menuItem: item,
      quantity,
      unitPrice: selectedVariant
        ? Number(selectedVariant.price)
        : Number(item.price),
      variantId: selectedVariant?.id,
      variant: selectedVariant
        ? {
            id: selectedVariant.id,
            name: selectedVariant.name,
            price: Number(selectedVariant.price),
            isAvailable: true,
          }
        : undefined,
      addons: (selectedAddons || []).map((addon: any) => ({
        addonId: addon.id,
        addon: {
          id: addon.id,
          name: addon.name,
          price: Number(addon.price),
          isAvailable: true,
        },
        quantity: 1,
        price: Number(addon.price),
      })),
      specialInstructions: notes || undefined,
    });
    toast.success(`Added ${quantity}x ${item.name} to cart`);
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {[...Array(8)].map((_, i) => (
          <Card key={i} className="p-4 animate-pulse">
            <div className="aspect-square bg-gray-200 rounded-lg mb-3" />
            <div className="h-4 bg-gray-200 rounded mb-2" />
            <div className="h-3 bg-gray-200 rounded w-2/3" />
          </Card>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-[#1c1812] flex items-center justify-center mx-auto mb-4">
            <Plus className="w-8 h-8 text-gray-400 dark:text-gray-500" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
            No items available
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            No menu items found in this category
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
      {items.map((item) => (
        <Card
          key={item.id}
          className="group hover:shadow-lg dark:hover:shadow-[0_8px_20px_rgba(234,179,8,0.15)] border-gray-200 dark:border-[#332a1b] dark:bg-[#14110d] transition-all overflow-hidden flex flex-col rounded-xl sm:rounded-2xl"
        >
          {/* Item Image */}
          <div className="aspect-[4/3] bg-gradient-to-br from-gray-100 to-gray-200 dark:from-black/40 dark:to-black/80 relative overflow-hidden">
            {item.image ? (
              <img
                src={item.image}
                alt={item.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-gray-400 dark:text-gray-500">
                <Plus className="w-8 h-8 sm:w-12 sm:h-12" />
              </div>
            )}

            {!item.isAvailable && (
              <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                <Badge variant="destructive" className="text-xs">
                  Unavailable
                </Badge>
              </div>
            )}
          </div>

          {/* Item Details */}
          <div className="p-2.5 sm:p-3.5 flex flex-col flex-1 bg-white dark:bg-[#14110d]">
            <h3
              className="font-bold text-xs sm:text-sm md:text-base text-gray-900 dark:text-white mb-1 line-clamp-1"
              title={item.name}
            >
              {item.name}
            </h3>

            {item.description && (
              <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 mb-2 line-clamp-1 sm:line-clamp-2 leading-relaxed">
                {item.description}
              </p>
            )}

            <div className="flex items-center justify-between mb-2 sm:mb-3 mt-auto pt-1">
              <span className="text-xs sm:text-base font-extrabold text-amber-600 dark:text-[#eab308]">
                {item.price.toFixed(2)} ብር
              </span>

              {item.preparationTime && (
                <div className="flex items-center gap-1 text-[10px] sm:text-xs text-gray-500 dark:text-gray-400">
                  <Clock className="w-3 h-3 text-gray-400 dark:text-gray-500" />
                  <span>{item.preparationTime}m</span>
                </div>
              )}
            </div>

            <Button
              size="sm"
              className="w-full h-7 sm:h-8 text-xs bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold shadow-xs cursor-pointer active:scale-95"
              onClick={() => handleAddToCart(item)}
              disabled={!item.isAvailable}
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              <span className="hidden xs:inline">
                {(item.variants?.length || 0) + (item.addons?.length || 0) > 0
                  ? "Select Options"
                  : "Add to Cart"}
              </span>
              <span className="xs:hidden">Add</span>
            </Button>
          </div>
        </Card>
      ))}

      {customizingItem && (
        <MenuItemModal
          item={customizingItem as any}
          isOpen={!!customizingItem}
          onClose={() => setCustomizingItem(null)}
          onAddToCart={handleAddCustomized}
        />
      )}
    </div>
  );
}
