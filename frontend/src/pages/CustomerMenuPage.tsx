import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  customerSessionApi,
  waiterCallApi,
  ACTIVE_TABLE_STORAGE_KEY,
  type CustomerSession,
} from "../api/customer-session";
import { menuApi, type MenuItem, type MenuCategory } from "../api/menu";
import { useCustomerCartStore } from "../store/customerCartStore";
import {
  ShoppingCart,
  Loader2,
  AlertCircle,
  Bell,
  Search,
  ArrowRight,
  Home,
} from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "../components/ui/button";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import MenuItemModal from "../components/public/MenuItemModal";
import LiveOrderStatusTracker, {
  type ActiveOrderData,
} from "../components/public/LiveOrderStatusTracker";
import BillRequestDialog from "../components/public/BillRequestDialog";
import {
  CustomerCartDrawer,
  type CustomerCartItem,
} from "../components/public/customer-menu/CustomerCartDrawer";
import { CallWaiterDialog } from "../components/public/customer-menu/CallWaiterDialog";
import { CustomerDishGrid } from "../components/public/customer-menu/CustomerDishGrid";
import { useWaiterCallCooldown } from "../hooks/useWaiterCallCooldown";

export default function CustomerMenuPage() {
  const { qrCode } = useParams<{ qrCode: string }>();
  const [session, setSession] = useState<CustomerSession | null>(null);
  const [cart, setCart] = useState<CustomerCartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCallWaiterOpen, setIsCallWaiterOpen] = useState(false);
  const [isCallingOrder, setIsCallingOrder] = useState(false);
  const [isCallingAssistance, setIsCallingAssistance] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Modal customization state
  const [selectedItemForModal, setSelectedItemForModal] =
    useState<MenuItem | null>(null);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);

  // Active Order & Bill Dialog state
  const [activeOrder, setActiveOrder] = useState<ActiveOrderData | null>(null);
  const [isBillDialogOpen, setIsBillDialogOpen] = useState(false);

  // Customer cart store
  const setCustomerCart = useCustomerCartStore(
    (state) => state.setCustomerCart,
  );
  const { getRemainingSeconds, startCooldown, handleCallError } =
    useWaiterCallCooldown(session?.id || qrCode || "guest");
  const orderReadyCooldown = getRemainingSeconds("ORDER_READY");
  const assistanceCooldown = getRemainingSeconds("ASSISTANCE");

  // Validate QR code and immediately get or auto-create an active table session
  const {
    isLoading: isLoadingSession,
    error: sessionError,
    data: sessionData,
    refetch: refetchSession,
  } = useQuery<CustomerSession>({
    queryKey: ["customer-session", qrCode],
    queryFn: async (): Promise<CustomerSession> => {
      if (!qrCode) {
        throw new Error("Invalid QR code");
      }

      try {
        return await customerSessionApi.getSessionByQRCode(qrCode);
      } catch (error: any) {
        if (
          error.response?.status === 404 ||
          error.message?.includes("not found")
        ) {
          return await customerSessionApi.createSession({
            qrCodeData: qrCode,
            guestCount: 1,
          });
        }
        throw error;
      }
    },
    retry: 1,
    refetchOnWindowFocus: false,
    refetchOnMount: true,
  });

  // Sync resolved session into state and local storage
  useEffect(() => {
    if (sessionData) {
      setSession(sessionData);
      if (qrCode) {
        localStorage.setItem(
          ACTIVE_TABLE_STORAGE_KEY,
          JSON.stringify({
            qrCode,
            tableNumber: sessionData.table.number,
            sessionId: sessionData.id,
          }),
        );
      }
    }
  }, [sessionData, qrCode]);

  useEffect(() => {
    if (sessionError) {
      localStorage.removeItem(ACTIVE_TABLE_STORAGE_KEY);
    }
  }, [sessionError]);

  // Fetch menu categories & items in parallel with session lookup for instant load
  const { data: categoriesData } = useQuery({
    queryKey: ["menu-categories"],
    queryFn: () => menuApi.getCategories(),
    enabled: !!qrCode,
  });

  const { data: menuItemsData, isLoading: isLoadingMenu } = useQuery({
    queryKey: ["menu-items"],
    queryFn: () => menuApi.getMenuItems({ isAvailable: true }),
    enabled: !!qrCode,
  });

  const categories = Array.isArray(categoriesData) ? categoriesData : [];
  const menuItems = Array.isArray(menuItemsData) ? menuItemsData : [];

  // Poll for active order for this table
  const fetchActiveOrder = async () => {
    if (!session?.table?.id) return;
    try {
      const data = await customerSessionApi.getActiveOrderByTable(
        session.table.id,
      );
      setActiveOrder(
        data && typeof data === "object" && "id" in data ? data : null,
      );
    } catch (err) {
      console.error("Failed to poll active order:", err);
    }
  };

  useEffect(() => {
    if (!session?.table?.id) return;

    fetchActiveOrder();
    const interval = setInterval(fetchActiveOrder, 8000);
    return () => clearInterval(interval);
  }, [session?.table?.id]);

  // Filter menu items by category and search
  const filteredItems = menuItems.filter((item: MenuItem) => {
    const matchesCategory =
      selectedCategory === "all" || item.categoryId === selectedCategory;
    const matchesSearch =
      searchQuery === "" ||
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Cart operations
  const handleOpenItemModal = (item: MenuItem) => {
    setSelectedItemForModal(item);
    setIsItemModalOpen(true);
  };

  const handleAddToCartWithCustomization = (
    item: MenuItem,
    quantity: number,
    selectedVariant?: any,
    selectedAddons?: any[],
    notes?: string,
  ) => {
    let itemPrice = selectedVariant ? selectedVariant.price : item.price;
    if (selectedAddons && selectedAddons.length > 0) {
      itemPrice += selectedAddons.reduce((sum, a) => sum + a.price, 0);
    }
    const subtotal = itemPrice * quantity;

    const newCartItem: CustomerCartItem = {
      id: `${item.id}-${Date.now()}`,
      menuItem: item,
      quantity,
      variant: selectedVariant
        ? {
            id: selectedVariant.id,
            name: selectedVariant.name,
            price: selectedVariant.price,
          }
        : undefined,
      addons: selectedAddons?.map((a) => ({
        id: a.id,
        name: a.name,
        price: a.price,
      })),
      notes,
      subtotal,
    };

    setCart([...cart, newCartItem]);
    toast.success(`Added ${quantity}× ${item.name} to cart`);
  };

  const updateQuantity = (cartItemId: string, delta: number) => {
    setCart(
      cart
        .map((ci) => {
          if (ci.id === cartItemId) {
            const newQuantity = ci.quantity + delta;
            if (newQuantity <= 0) return null;
            const singlePrice = ci.subtotal / ci.quantity;
            return {
              ...ci,
              quantity: newQuantity,
              subtotal: singlePrice * newQuantity,
            };
          }
          return ci;
        })
        .filter((ci) => ci !== null) as CustomerCartItem[],
    );
  };

  const removeFromCart = (cartItemId: string) => {
    setCart(cart.filter((ci) => ci.id !== cartItemId));
    toast.success("Removed item from cart");
  };

  const clearCart = () => {
    setCart([]);
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Submit cart order to waiter
  const handleCallWaiterWithCart = async () => {
    if (!session || isCallingOrder || orderReadyCooldown > 0) return;
    if (cart.length === 0) {
      toast.error("Your cart is empty");
      return;
    }

    setIsCallingOrder(true);
    try {
      const itemsPayload = cart.map((ci) => ({
        menuItemId: ci.menuItem.id,
        name: ci.menuItem.name,
        price: ci.subtotal / ci.quantity,
        quantity: ci.quantity,
        subtotal: ci.subtotal,
        image: ci.menuItem.image,
        variantId: ci.variant?.id,
        variantName: ci.variant?.name,
        variant: ci.variant?.name,
        addonIds: ci.addons?.map((a) => a.id).filter(Boolean),
        addons: ci.addons?.map((a) =>
          a.id ? { id: a.id, name: a.name, price: a.price } : a.name,
        ),
        addonNames: ci.addons?.map((a) => a.name),
        notes: ci.notes,
      }));

      const cartData = {
        sessionId: session.id,
        tableId: session.table.id,
        tableNumber: session.table.number,
        existingOrderId:
          activeOrder && activeOrder.paymentStatus !== "PAID"
            ? activeOrder.id
            : undefined,
        existingOrderNumber:
          activeOrder && activeOrder.paymentStatus !== "PAID"
            ? activeOrder.orderNumber
            : undefined,
        items: itemsPayload,
        total: cartTotal,
        totalItems: cartItemCount,
        orderType: "DINE_IN",
        guestCount: session.guestCount,
      };

      // Set in store for instant POS fallback
      setCustomerCart(session.id, cartData);

      // Create waiter call with full rich payload
      await waiterCallApi.createCall({
        sessionId: session.id,
        requestType: "ORDER_READY",
        selectedItems: cartData,
      });

      startCooldown("ORDER_READY", 60);
      setIsCartOpen(false);
      setCart([]);
      toast.success(
        `Waiter has been called! They are coming to Table ${session.table.number} to confirm your order and send it to the kitchen.`,
        { duration: 6000 },
      );
    } catch (err: any) {
      handleCallError(
        err,
        "ORDER_READY",
        "Failed to notify waiter. Please try again.",
      );
    } finally {
      setIsCallingOrder(false);
    }
  };

  // Loading state
  if (isLoadingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base-100 text-base-content dark:bg-[#0d111a] dark:text-white">
        <div className="text-center space-y-3">
          <Loader2 className="w-12 h-12 animate-spin text-amber-700 dark:text-[#eab308] mx-auto" />
          <p className="text-sm font-medium text-gray-600 dark:text-white/80">
            Connecting to Table...
          </p>
        </div>
      </div>
    );
  }

  // Error state
  if (sessionError && !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base-100 text-base-content dark:bg-[#0d111a] dark:text-white p-4">
        <div className="p-8 max-w-md w-full text-center bg-white dark:bg-[#0d111a] border border-red-200 dark:border-red-500/40 rounded-3xl shadow-2xl space-y-4">
          <AlertCircle className="w-16 h-16 text-red-500 dark:text-red-400 mx-auto" />
          <h2 className="text-2xl font-bold font-serif text-gray-900 dark:text-white">
            Unable to Load Table
          </h2>
          <p className="text-sm text-gray-600 dark:text-white/70">
            {(sessionError as any)?.response?.data?.message ||
              sessionError.message ||
              "Please make sure you have scanned a valid table QR code."}
          </p>
          <div className="pt-2 flex flex-col gap-2">
            <Button
              onClick={() => refetchSession()}
              className="bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold rounded-xl"
            >
              Retry
            </Button>
            <Link
              to="/"
              className="text-xs text-amber-700 dark:text-[#eab308] hover:underline pt-2"
            >
              Browse Public Menu Instead
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  return (
    <div className="min-h-screen bg-base-100 text-base-content dark:bg-[#0d111a] dark:text-white pb-24 selection:bg-[#eab308] selection:text-black">
      {/* Sticky Table Header */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0d111a]/95 backdrop-blur-sm border-b border-gray-200 dark:border-[#283044] shadow-sm dark:shadow-lg">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3.5 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              to="/"
              className="flex flex-col leading-none hover:opacity-85 transition-opacity flex-shrink-0"
              title="Back to Restaurant Landing Page"
            >
              <span className="font-serif italic font-black text-base sm:text-lg text-gray-900 dark:text-white">
                Yoni
              </span>
              <span className="text-[8px] sm:text-[9px] uppercase font-bold text-amber-700 dark:text-[#eab308] tracking-wider">
                Restaurant
              </span>
            </Link>
            <span className="h-5 sm:h-6 w-px bg-gray-300 dark:bg-white/20 flex-shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-xs sm:text-base font-extrabold text-amber-700 dark:text-[#eab308] truncate">
                  {/^t\d/i.test(session.table.number.trim())
                    ? session.table.number.trim()
                    : `Table ${session.table.number}`}
                </span>
              </div>
              {session.table.assignedWaiter && (
                <p className="text-[10px] sm:text-[11px] text-gray-500 dark:text-white/60 truncate">
                  Waiter:{" "}
                  <span className="text-gray-900 dark:text-white font-medium">
                    {session.table.assignedWaiter.firstName}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <ThemeToggle
              size="sm"
              className="border border-gray-200 dark:border-[#283044]"
            />

            {/* Direct Button to Restaurant Landing Page */}
            <Link
              to="/"
              className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-[#141b2b] dark:hover:bg-[#1e273b] border border-gray-200 dark:border-[#283044] hover:border-amber-500/60 dark:hover:border-[#eab308]/60 text-gray-800 dark:text-white hover:text-amber-700 dark:hover:text-[#eab308] text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
              title="Visit Restaurant Landing Page, Story & About"
            >
              <Home className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-700 dark:text-[#eab308]" />
              <span className="hidden sm:inline">Restaurant Home</span>
            </Link>

            {/* Call Waiter General Button */}
            <button
              onClick={() => setIsCallWaiterOpen(true)}
              className="p-2 sm:p-2.5 rounded-xl bg-gray-100 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] hover:border-amber-500 dark:hover:border-[#eab308] text-amber-700 dark:text-[#eab308] transition-colors cursor-pointer"
              title="Call Waiter"
            >
              <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            {/* Cart Button */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="relative px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 shadow-[0_0_15px_rgba(234,179,8,0.3)] transition-all cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>
                {cartTotal > 0 ? `${Number(cartTotal || 0).toFixed(0)} ETB` : "Cart"}
              </span>
              {cartItemCount > 0 && (
                <span className="bg-[#1a1203] text-[#eab308] text-[10px] font-extrabold rounded-full w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center">
                  {cartItemCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="max-w-6xl mx-auto px-3 sm:px-4 pb-2.5 sm:pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search dishes, ingredients..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 sm:pl-10 pr-3.5 py-1.5 sm:py-2 bg-gray-50 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] focus:border-amber-500 dark:focus:border-[#eab308] text-gray-900 dark:text-white text-xs sm:text-sm rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500 dark:focus:ring-[#eab308]"
            />
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="max-w-6xl mx-auto px-3 sm:px-4 pb-2.5 sm:pb-3 overflow-x-auto no-scrollbar flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={() => setSelectedCategory("all")}
            className={`px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              selectedCategory === "all"
                ? "bg-[#eab308] text-[#1a1203] shadow-[0_0_12px_rgba(234,179,8,0.4)]"
                : "bg-gray-100 dark:bg-[#141b2b] text-gray-700 dark:text-white/80 border border-gray-200 dark:border-[#283044] hover:border-gray-400 dark:hover:border-white/30"
            }`}
          >
            All Dishes
          </button>
          {categories.map((cat: MenuCategory) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                selectedCategory === cat.id
                  ? "bg-[#eab308] text-[#1a1203] shadow-[0_0_12px_rgba(234,179,8,0.4)]"
                  : "bg-gray-100 dark:bg-[#141b2b] text-gray-700 dark:text-white/80 border border-gray-200 dark:border-[#283044] hover:border-gray-400 dark:hover:border-white/30"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </header>

      {/* Main Dishes Grid */}
      <main className="max-w-6xl mx-auto px-3 sm:px-4 py-4 sm:py-6">
        <CustomerDishGrid
          isLoadingMenu={isLoadingMenu}
          filteredItems={filteredItems}
          onSelectItem={handleOpenItemModal}
        />

        {/* Mobile Sticky Floating View Order Bar */}
        {cart.length > 0 && (
          <div className="fixed bottom-3 inset-x-3 z-40 sm:hidden animate-in fade-in slide-in-from-bottom duration-200">
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="w-full bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-black py-3 px-4 rounded-xl shadow-[0_8px_25px_rgba(234,179,8,0.45)] flex items-center justify-between transition-transform active:scale-98 cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#1a1203] text-[#eab308] flex items-center justify-center text-xs font-black">
                  {cartItemCount}
                </span>
                <span className="text-xs font-extrabold uppercase tracking-wide">
                  View Order
                </span>
              </div>
              <div className="flex items-center gap-1.5 font-black text-sm">
                <span>{Number(cartTotal || 0).toFixed(2)} ETB</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </button>
          </div>
        )}

        {/* Restaurant Heritage & Story Section link */}
        <div className="mt-14 p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-amber-50 via-white to-amber-100/60 dark:from-[#0d111a] dark:via-[#141b2b] dark:to-[#121622] border border-amber-200 dark:border-[#283044] text-center space-y-3 shadow-lg dark:shadow-2xl">
          <p className="text-[11px] uppercase tracking-widest font-extrabold text-amber-700 dark:text-[#eab308]">
            Authentic Ethiopian Fine Dining
          </p>
          <h3 className="text-xl sm:text-2xl font-serif font-black text-gray-900 dark:text-white italic">
            Experience the Heritage of Yoni Restaurant
          </h3>
          <p className="text-xs sm:text-sm text-gray-600 dark:text-white/70 max-w-xl mx-auto leading-relaxed">
            Discover our culinary story, chef philosophy, dining atmosphere, and
            operating hours.
          </p>
          <div className="pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-extrabold text-xs sm:text-sm transition-all shadow-[0_4px_20px_rgba(234,179,8,0.3)] hover:scale-105 active:scale-95 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Explore Restaurant Home & Story</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>

      {/* Item Customization Modal */}
      {selectedItemForModal && (
        <MenuItemModal
          item={selectedItemForModal}
          isOpen={isItemModalOpen}
          onClose={() => {
            setIsItemModalOpen(false);
            setSelectedItemForModal(null);
          }}
          onAddToCart={(item, qty, variant, addons, notes) =>
            handleAddToCartWithCustomization(item, qty, variant, addons, notes)
          }
        />
      )}

      {/* Cart Drawer */}
      <CustomerCartDrawer
        open={isCartOpen}
        onOpenChange={setIsCartOpen}
        tableNumber={session.table.number}
        cart={cart}
        cartTotal={cartTotal}
        isCallingOrder={isCallingOrder}
        orderReadyCooldown={orderReadyCooldown}
        onUpdateQuantity={updateQuantity}
        onRemoveFromCart={removeFromCart}
        onSubmitOrder={handleCallWaiterWithCart}
      />

      {/* Call Waiter Modal */}
      <CallWaiterDialog
        open={isCallWaiterOpen}
        onOpenChange={setIsCallWaiterOpen}
        tableNumber={session.table.number}
        isCallingAssistance={isCallingAssistance}
        assistanceCooldown={assistanceCooldown}
        onCallAssistance={async () => {
          if (isCallingAssistance || assistanceCooldown > 0) return;
          setIsCallingAssistance(true);
          try {
            await waiterCallApi.createCall({
              sessionId: session.id,
              requestType: "ASSISTANCE",
              selectedItems: {
                notes: "Customer requested waiter assistance",
              },
            });
            startCooldown("ASSISTANCE", 60);
            setIsCallWaiterOpen(false);
            toast.success("Waiter called! Someone will be with you shortly.");
          } catch (err: any) {
            handleCallError(err, "ASSISTANCE");
          } finally {
            setIsCallingAssistance(false);
          }
        }}
        onRequestBill={() => {
          setIsCallWaiterOpen(false);
          setIsBillDialogOpen(true);
        }}
      />

      {/* Live Order Status Tracker */}
      {activeOrder && session && (
        <LiveOrderStatusTracker
          order={activeOrder}
          sessionId={session.id}
          tableNumber={session.table.number}
          onRequestBill={() => setIsBillDialogOpen(true)}
          onOrderCancelled={() => setActiveOrder(null)}
          onRefreshOrder={fetchActiveOrder}
        />
      )}

      {/* Bill Request Dialog */}
      {activeOrder && (
        <BillRequestDialog
          open={isBillDialogOpen}
          onOpenChange={setIsBillDialogOpen}
          order={activeOrder}
          sessionId={session.id}
          tableNumber={session.table.number}
          tableId={session.table.id}
          waiterId={session.table.assignedWaiterId || ""}
        />
      )}
    </div>
  );
}
