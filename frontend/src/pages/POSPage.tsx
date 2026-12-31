import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { menuApi, type MenuCategory } from "../api/menu";
import { ordersApi } from "../api/orders";
import { useAuthStore } from "../store/authStore";
import { useCartStore } from "../store/cartStore";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../components/ui/tabs";
import { Dialog, DialogContent } from "../components/ui/dialog";
import { LogOut, ShoppingCart, User, Bell } from "lucide-react";
import MenuSection from "../components/pos/MenuSection";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import CartSection from "../components/pos/CartSection";
import CheckoutDialog from "../components/pos/CheckoutDialog";
import ActiveCallsPanel from "../components/pos/ActiveCallsPanel";
import { useActiveCalls } from "../hooks/useWaiterCalls";
import toast from "react-hot-toast";

// Active Calls Indicator Component
function ActiveCallsIndicator() {
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const { calls } = useActiveCalls(false);

  if (calls.length === 0) {
    return null;
  }

  return (
    <>
      <Button
        onClick={() => setIsPanelOpen(true)}
        className="relative bg-amber-600 hover:bg-amber-700 text-white"
        size="sm"
      >
        <Bell className="w-4 h-4 mr-2" />
        Active Calls
        <Badge className="ml-2 bg-white text-green-700 hover:bg-white">
          {calls.length}
        </Badge>
      </Button>

      <ActiveCallsPanel open={isPanelOpen} onOpenChange={setIsPanelOpen} />
    </>
  );
}

export default function POSPage() {
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const { items, getItemCount, addItem, clearCart, getTotal, setRates } =
    useCartStore();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [checkoutPrefillData, setCheckoutPrefillData] = useState<
    | {
        tableNumber?: string;
        orderType?: any;
        callId?: string;
      }
    | undefined
  >(undefined);

  // Sync live tax, VAT, and dine-in service charge rates from restaurant settings
  useEffect(() => {
    ordersApi
      .getPublicConfig()
      .then((cfg) => {
        if (cfg) {
          setRates({
            taxRate: Number(cfg.taxRate ?? 2),
            vatRate: Number(cfg.vatRate ?? 15),
            serviceCharge: Number(cfg.serviceCharge ?? 10),
          });
        }
      })
      .catch(() => {
        // Fallback rates are already set in store defaults (2% tax, 15% VAT, 10% service)
      });
  }, [setRates]);

  // Load customer cart when navigating from waiter calls
  useEffect(() => {
    const state = location.state as any;
    if (state?.customerCart && state.customerCart.items.length > 0) {
      // Clear existing cart
      clearCart();

      // Set prefill data for checkout including callId
      const prefill = {
        tableNumber: state.tableNumber,
        orderType: state.orderType || "DINE_IN",
        callId: state.callId, // Pass the callId so we can complete the call
      };
      setCheckoutPrefillData(prefill);

      // Load customer's cart items with proper variant & addon structure
      state.customerCart.items.forEach((item: any) => {
        const rawAddons = Array.isArray(item.addons) ? item.addons : [];
        const normalizedAddons = rawAddons.map((addon: any, aIdx: number) => {
          const isObj = typeof addon === "object" && addon !== null;
          const addonId = isObj
            ? addon.id || item.addonIds?.[aIdx] || `addon-${aIdx}`
            : item.addonIds?.[aIdx] || `addon-${aIdx}`;
          const addonName = isObj ? addon.name : String(addon);
          const addonPrice = Number(isObj ? addon.price || 0 : 0);
          return {
            addonId,
            addon: {
              id: addonId,
              name: addonName,
              price: addonPrice,
              isAvailable: true,
            },
            quantity: 1,
            price: addonPrice,
          };
        });

        const addonsSum = normalizedAddons.reduce(
          (sum: number, a: any) =>
            sum + Number(a.price || 0) * Number(a.quantity || 1),
          0,
        );
        const rawUnitPrice = Number(item.price || 0);
        const effectiveVariantPrice =
          item.variant?.price != null
            ? Number(item.variant.price)
            : addonsSum > 0 && rawUnitPrice >= addonsSum
              ? rawUnitPrice - addonsSum
              : rawUnitPrice;

        const variantId = item.variantId || item.variant?.id;
        const variantName = item.variantName || item.variant?.name;

        addItem({
          menuItemId: item.menuItemId || item.id || `item-${Date.now()}`,
          menuItem: {
            id: item.menuItemId || item.id || `item-${Date.now()}`,
            name: item.name,
            price: effectiveVariantPrice,
            image: item.image,
            categoryId: item.category?.id || item.categoryId || "",
            isAvailable: true,
          },
          unitPrice: effectiveVariantPrice,
          quantity: Number(item.quantity || 1),
          addons: normalizedAddons,
          variantId,
          variant: variantName
            ? {
                id: variantId || `variant-${Date.now()}`,
                name: variantName,
                price: effectiveVariantPrice,
                isAvailable: true,
              }
            : undefined,
          specialInstructions: item.notes || item.specialInstructions,
        });
      });

      toast.success(
        `Loaded ${state.customerCart.items.length} items from Table ${state.tableNumber}`,
      );

      // Auto-open checkout modal so waiter can immediately submit order
      if (state.autoOpenCheckout) {
        setIsCheckoutOpen(true);
      }

      // Clear navigation state so it doesn't reload on refresh
      window.history.replaceState({}, document.title);
    } else if (state?.tableNumber) {
      setCheckoutPrefillData({
        tableNumber: state.tableNumber,
        orderType: "DINE_IN",
      });
      toast.success(`Table ${state.tableNumber} selected for POS order`);
      window.history.replaceState({}, document.title);
    }
  }, [location.state, clearCart, addItem]);

  // Fetch menu categories
  const { data: categories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: ["menu-categories", user?.restaurant?.id],
    queryFn: () => menuApi.getCategories(user?.restaurant?.id),
    enabled: !!user?.restaurant?.id,
  });

  // Fetch menu items
  const { data: menuItems = [], isLoading: itemsLoading } = useQuery({
    queryKey: [
      "menu-items",
      user?.restaurant?.id,
      user?.branch?.id,
      selectedCategory,
    ],
    queryFn: () =>
      menuApi.getMenuItems({
        restaurantId: user?.restaurant?.id,
        branchId: user?.branch?.id,
        categoryId: selectedCategory === "all" ? undefined : selectedCategory,
        isAvailable: true,
      }),
    enabled: !!user?.restaurant?.id,
  });

  const handleLogout = () => {
    logout();
  };

  const handleCheckout = () => {
    if (items.length > 0) {
      setIsCheckoutOpen(true);
    }
  };

  const handleCheckoutClose = (wasSuccessful: boolean) => {
    setIsCheckoutOpen(false);
    // Clear prefill data after successful checkout to prevent reuse
    if (wasSuccessful) {
      setCheckoutPrefillData(undefined);
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50 dark:bg-[#0d111a] text-gray-900 dark:text-gray-100">
      {/* Header */}
      <header className="bg-white dark:bg-[#0d111a] border-b border-gray-200 dark:border-[#283044] px-3 sm:px-4 py-2.5 sm:py-3 shadow-sm shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div>
              <h1 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white leading-tight">
                POS System
              </h1>
              <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400">
                {user?.restaurant?.name || "Yoni Restaurant"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Mobile / Tablet Cart Trigger Button */}
            <Button
              onClick={() => setIsMobileCartOpen(true)}
              variant="outline"
              size="sm"
              className="lg:hidden relative border-gray-200 dark:border-[#283044] dark:bg-[#141b2b] text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#1e273b] h-8 sm:h-9 px-2.5"
            >
              <ShoppingCart className="w-4 h-4 text-amber-700 dark:text-[#eab308]" />
              <span className="ml-1 text-xs font-semibold">Cart</span>
              {getItemCount() > 0 && (
                <Badge className="ml-1.5 bg-[#eab308] text-[#1a1203] font-black h-4 px-1.5 text-[10px]">
                  {getItemCount()}
                </Badge>
              )}
            </Button>

            {/* Active Calls Indicator */}
            <ActiveCallsIndicator />

            <ThemeToggle size="sm" />

            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-gray-50 dark:bg-[#141b2b] border border-transparent dark:border-[#283044] rounded-lg">
              <User className="w-4 h-4 text-amber-700 dark:text-[#eab308]" />
              <span className="text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-200 max-w-[120px] truncate">
                {user?.firstName} {user?.lastName}
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="dark:border-[#283044] dark:text-gray-200 dark:hover:bg-[#1e273b] cursor-pointer h-8 sm:h-9 px-2.5 sm:px-3 text-xs sm:text-sm"
            >
              <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-1.5" />
              <span className="hidden xs:inline">Logout</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content - Two Column Layout */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left Side - Menu */}
        <div className="flex-1 flex flex-col overflow-hidden bg-gray-50 dark:bg-[#0d111a]">
          {/* Category Tabs */}
          <div className="bg-white dark:bg-[#0d111a] border-b border-gray-200 dark:border-[#283044] px-2.5 sm:px-4 py-2 sm:py-3 shrink-0">
            <Tabs value={selectedCategory} onValueChange={setSelectedCategory}>
              <TabsList className="w-full justify-start overflow-x-auto no-scrollbar bg-gray-100 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] p-1 flex-nowrap">
                <TabsTrigger
                  value="all"
                  className="whitespace-nowrap text-xs sm:text-sm px-2.5 sm:px-3 py-1 dark:data-[state=active]:bg-[#1e273b] dark:data-[state=active]:text-[#eab308] dark:text-gray-300"
                >
                  All Items
                </TabsTrigger>
                {categories.map((category: MenuCategory) => (
                  <TabsTrigger
                    key={category.id}
                    value={category.id}
                    className="whitespace-nowrap text-xs sm:text-sm px-2.5 sm:px-3 py-1 dark:data-[state=active]:bg-[#1e273b] dark:data-[state=active]:text-[#eab308] dark:text-gray-300"
                  >
                    {category.name}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          {/* Menu Items Grid */}
          <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 bg-gray-50 dark:bg-[#0d111a] pb-24 lg:pb-4">
            <MenuSection
              items={menuItems}
              isLoading={itemsLoading || categoriesLoading}
            />
          </div>
        </div>

        {/* Right Side - Cart (Desktop) */}
        <div className="hidden lg:flex w-80 xl:w-96 bg-white dark:bg-[#0d111a] border-l border-gray-200 dark:border-[#283044] flex-col shadow-lg shrink-0">
          <CartSection onCheckout={handleCheckout} />
        </div>

        {/* Mobile / Tablet Floating Order Bar */}
        {items.length > 0 && (
          <div className="fixed bottom-3 inset-x-3 z-30 lg:hidden animate-in fade-in slide-in-from-bottom duration-200">
            <button
              type="button"
              onClick={() => setIsMobileCartOpen(true)}
              className="w-full bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-black py-3 px-4 rounded-xl shadow-[0_8px_25px_rgba(234,179,8,0.45)] flex items-center justify-between transition-transform active:scale-98 cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#1a1203] text-[#eab308] flex items-center justify-center text-xs font-black">
                  {getItemCount()}
                </span>
                <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wide">
                  Review Order
                </span>
              </div>
              <div className="flex items-center gap-1.5 font-black text-sm">
                <span>{getTotal().toFixed(2)} ብር</span>
                <ShoppingCart className="w-4 h-4 ml-1" />
              </div>
            </button>
          </div>
        )}
      </div>

      {/* Mobile Cart Dialog */}
      <Dialog open={isMobileCartOpen} onOpenChange={setIsMobileCartOpen}>
        <DialogContent className="sm:max-w-md max-h-[85vh] h-[80vh] p-0 overflow-hidden flex flex-col bg-white dark:bg-[#0d111a] border-gray-200 dark:border-[#283044]">
          <div className="flex-1 overflow-hidden">
            <CartSection
              onCheckout={() => {
                setIsMobileCartOpen(false);
                handleCheckout();
              }}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Checkout Dialog */}
      <CheckoutDialog
        open={isCheckoutOpen}
        onOpenChange={(open) => {
          if (!open) handleCheckoutClose(false);
        }}
        prefillData={checkoutPrefillData}
        onSuccess={() => {
          setCheckoutPrefillData(undefined); // Clear prefill data after successful order
        }}
      />
    </div>
  );
}
