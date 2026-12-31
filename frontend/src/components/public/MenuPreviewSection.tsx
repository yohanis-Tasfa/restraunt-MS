import { useState, useEffect, useRef, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Leaf,
  Flame,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  Filter,
  ChevronDown,
  Utensils,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { menuApi } from "../../api/menu";
import { Link } from "react-router-dom";
import MenuItemModal from "./MenuItemModal";
import FloatingCart, { type CartItem } from "./FloatingCart";
import LandingOrderModal from "./LandingOrderModal";
import toast from "react-hot-toast";

// Simple UUID generator
const generateId = () => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

interface MenuVariant {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
}

interface MenuAddon {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
}

interface MenuItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  image?: string;
  category?: {
    id: string;
    name: string;
  };
  isAvailable: boolean;
  isVegetarian?: boolean;
  isSpicy?: boolean;
  variants?: MenuVariant[];
  addons?: MenuAddon[];
}

const ITEMS_PER_PAGE = 8;
const LANDING_CART_STORAGE_KEY = "rms_landing_cart";

function loadStoredCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(LANDING_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function MenuPreviewSection() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  // Slide & scroll states
  const [currentSlide, setCurrentSlide] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const isDragging = useRef(false);
  const hasDragged = useRef(false);
  const startX = useRef(0);
  const scrollLeftStart = useRef(0);

  // Cart & Order Checkout state (persisted in localStorage)
  const [cart, setCart] = useState<CartItem[]>(loadStoredCart);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);

  useEffect(() => {
    try {
      if (cart.length === 0) {
        localStorage.removeItem(LANDING_CART_STORAGE_KEY);
      } else {
        localStorage.setItem(LANDING_CART_STORAGE_KEY, JSON.stringify(cart));
      }
    } catch {
      // Ignore storage quota or privacy-mode errors
    }
  }, [cart]);

  const {
    data: rawItems,
    isLoading,
    isError: isMenuError,
    refetch: refetchMenuItems,
  } = useQuery({
    queryKey: ["public-menu-items"],
    queryFn: () => menuApi.getMenuItems({ isAvailable: true }),
    retry: 4,
    retryDelay: (attemptIndex) => Math.min(1500 * 2 ** attemptIndex, 8000),
    staleTime: 60_000,
  });

  const { data: rawCategories } = useQuery({
    queryKey: ["public-menu-categories"],
    queryFn: () => menuApi.getCategories(),
    retry: 4,
    retryDelay: (attemptIndex) => Math.min(1500 * 2 ** attemptIndex, 8000),
    staleTime: 60_000,
  });

  const allItems: MenuItem[] = useMemo(
    () => (Array.isArray(rawItems) ? rawItems : []),
    [rawItems],
  );
  const categories = useMemo(
    () => (Array.isArray(rawCategories) ? rawCategories : []),
    [rawCategories],
  );

  // Filter items synchronously during render to avoid transient empty-list flashes
  const filteredItems = useMemo(() => {
    let filtered = allItems;

    if (selectedCategory !== "all") {
      filtered = filtered.filter(
        (item) => item.category?.id === selectedCategory,
      );
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (item) =>
          item.name.toLowerCase().includes(query) ||
          item.description?.toLowerCase().includes(query) ||
          item.category?.name.toLowerCase().includes(query),
      );
    }

    return filtered;
  }, [allItems, selectedCategory, searchQuery]);

  // Split filteredItems into slides of 8 items (2 rows x 4 columns = 2x4 per slide)
  const slides: MenuItem[][] = [];
  for (let i = 0; i < filteredItems.length; i += ITEMS_PER_PAGE) {
    slides.push(filteredItems.slice(i, i + ITEMS_PER_PAGE));
  }
  const totalSlides = Math.max(1, slides.length);

  // Horizontal scroll buttons
  const scroll = (direction: "left" | "right") => {
    if (scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const scrollAmount = container.clientWidth;
      container.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  // Jump to specific slide
  const goToSlide = (slideIndex: number) => {
    setCurrentSlide(slideIndex);
    if (scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      container.scrollTo({
        left: slideIndex * container.clientWidth,
        behavior: "smooth",
      });
    }
  };

  // Track scroll position to update arrow states & active dot indicator (ooo)
  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
    setCanScrollLeft(scrollLeft > 20);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 20);

    if (clientWidth > 0 && totalSlides > 1) {
      const newSlide = Math.min(
        totalSlides - 1,
        Math.max(0, Math.round(scrollLeft / clientWidth)),
      );
      if (newSlide !== currentSlide) {
        setCurrentSlide(newSlide);
      }
    }
  };

  // Mouse drag to scroll
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!scrollContainerRef.current) return;
    isDragging.current = true;
    hasDragged.current = false;
    startX.current = e.pageX - scrollContainerRef.current.offsetLeft;
    scrollLeftStart.current = scrollContainerRef.current.scrollLeft;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current || !scrollContainerRef.current) return;
    const x = e.pageX - scrollContainerRef.current.offsetLeft;
    const walk = (x - startX.current) * 1.3;
    if (Math.abs(walk) > 6) {
      hasDragged.current = true;
    }
    scrollContainerRef.current.scrollLeft = scrollLeftStart.current - walk;
  };

  const handleMouseUpOrLeave = () => {
    isDragging.current = false;
  };

  // Reset scroll when category or search changes
  useEffect(() => {
    setCurrentSlide(0);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollLeft = 0;
      setCanScrollLeft(false);
      setCanScrollRight(filteredItems.length > ITEMS_PER_PAGE);
    }
  }, [filteredItems, selectedCategory]);

  const handleAddToOrder = (item: MenuItem) => {
    if (hasDragged.current) return;
    // Open modal for item customization
    setSelectedItem(item);
    setIsModalOpen(true);
  };

  const handleAddToCart = (
    item: MenuItem,
    quantity: number,
    selectedVariant?: MenuVariant,
    selectedAddons?: MenuAddon[],
    notes?: string,
  ) => {
    const basePrice = selectedVariant ? selectedVariant.price : item.price;
    const addonsPrice =
      selectedAddons?.reduce((sum, addon) => sum + addon.price, 0) || 0;
    const itemPrice = basePrice + addonsPrice;
    const subtotal = itemPrice * quantity;

    const cartItem: CartItem = {
      id: generateId(),
      menuItemId: item.id,
      name: item.name,
      price: itemPrice,
      quantity,
      image: item.image,
      category: item.category,
      variant: selectedVariant
        ? {
            id: selectedVariant.id,
            name: selectedVariant.name,
            price: selectedVariant.price,
          }
        : undefined,
      addons: selectedAddons?.map((addon) => ({
        id: addon.id,
        name: addon.name,
        price: addon.price,
      })),
      notes,
      subtotal,
    };

    setCart([...cart, cartItem]);
    toast.success(`Added ${quantity}x ${item.name} to cart`);
  };

  const handleUpdateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      handleRemoveItem(itemId);
      return;
    }

    setCart(
      cart.map((item) =>
        item.id === itemId
          ? { ...item, quantity, subtotal: item.price * quantity }
          : item,
      ),
    );
  };

  const handleRemoveItem = (itemId: string) => {
    setCart(cart.filter((item) => item.id !== itemId));
  };

  const handleProceedToOrder = () => {
    if (cart.length === 0) {
      toast.error("Your cart is empty. Please add dishes first.");
      return;
    }
    setIsOrderModalOpen(true);
  };

  const formatPrice = (price?: number | string | null) => {
    return `${Number(price ?? 0).toFixed(2)} ETB`;
  };

  return (
    <section
      id="menu"
      className="py-12 sm:py-16 scroll-mt-20 relative overflow-hidden bg-base-200 text-base-content border-t border-base-300 dark:border-[#283044]"
    >
      {/* Decorative Background Elements */}
      <div className="absolute inset-0 opacity-5 pointer-events-none">
        <div className="absolute top-40 right-20 w-96 h-96 bg-amber-500 rounded-full blur-3xl" />
        <div className="absolute bottom-40 left-20 w-72 h-72 bg-yellow-500 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center mb-6 max-w-2xl mx-auto space-y-1.5">
          {/* Main Title: Our Menu */}
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-serif italic font-black tracking-tight drop-shadow-sm dark:drop-shadow-2xl">
            <span className="text-base-content">Our </span>
            <span className="text-amber-700 dark:text-[#eab308] drop-shadow-[0_0_30px_rgba(234,179,8,0.35)]">
              Menu
            </span>
          </h2>

          {/* Subtitle */}
          <p className="text-sm sm:text-base font-serif italic text-base-content/75 tracking-wide">
            Delicious food, made with love
          </p>

          {/* Elegant Gold Curved Accent Line */}
          <div className="flex justify-center pt-0.5">
            <svg
              className="w-48 sm:w-60 h-3 text-[#eab308] overflow-visible"
              viewBox="0 0 200 12"
              fill="none"
            >
              <defs>
                <linearGradient
                  id="menuWaveGrad"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="0%"
                >
                  <stop offset="0%" stopColor="#eab308" stopOpacity="0" />
                  <stop offset="25%" stopColor="#eab308" stopOpacity="1" />
                  <stop offset="50%" stopColor="#fde68a" stopOpacity="1" />
                  <stop offset="75%" stopColor="#eab308" stopOpacity="1" />
                  <stop offset="100%" stopColor="#eab308" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M 10 2 Q 100 11 190 2"
                stroke="url(#menuWaveGrad)"
                strokeWidth="2.5"
                strokeLinecap="round"
                className="filter drop-shadow-[0_0_8px_rgba(234,179,8,0.8)]"
              />
            </svg>
          </div>
        </div>

        {/* Search and Category Filter Dropdown (Side-by-Side) */}
        <div className="mb-6 space-y-3">
          <div className="max-w-2xl mx-auto flex flex-col sm:flex-row items-center gap-3">
            {/* Search Bar */}
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search by dish name, ingredients..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 bg-base-100 border border-base-300 dark:border-[#283044] focus:border-[#eab308] text-base-content placeholder-gray-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#eab308]/25 transition shadow-sm text-sm"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1 text-gray-400 hover:text-base-content rounded-full transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Category Filter Dropdown */}
            <div className="relative w-full sm:w-56 flex-shrink-0">
              <Filter className="absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4 h-4 text-amber-700 dark:text-[#eab308] pointer-events-none" />
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                aria-label="Filter dishes by category"
                className="w-full appearance-none pl-10 pr-9 py-2.5 bg-base-100 border border-base-300 dark:border-[#283044] focus:border-[#eab308] text-base-content font-medium rounded-xl focus:outline-none focus:ring-2 focus:ring-[#eab308]/25 transition shadow-sm text-sm cursor-pointer"
              >
                <option value="all">All Categories</option>
                {(Array.isArray(categories) ? categories : []).map(
                  (category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ),
                )}
              </select>
              <ChevronDown className="absolute right-3.5 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>
          </div>

          <div className="flex items-center justify-center gap-3 text-xs text-base-content/70 flex-wrap">
            <span>
              Seated inside? Use your table QR or 4-digit Table PIN at checkout.
            </span>
            <Link
              to="/track"
              className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-[#eab308] hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Track Pre-Paid Online Order
            </Link>
          </div>
        </div>

        {/* Dish Items Content - Restored 8-Item Horizontal Slider */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 auto-rows-max items-start content-start gap-4 sm:gap-5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div
                key={i}
                className="rounded-2xl p-3.5 bg-base-100 border border-base-300 dark:border-[#283044] animate-pulse space-y-2.5"
              >
                <div className="w-full h-36 sm:h-40 rounded-xl bg-base-200" />
                <div className="h-5 rounded w-3/4 bg-base-200" />
                <div className="h-4 rounded w-1/2 bg-base-200" />
                <div className="h-9 rounded-xl w-full bg-base-200" />
              </div>
            ))}
          </div>
        ) : isMenuError && allItems.length === 0 ? (
          <div className="text-center py-10 space-y-3">
            <Utensils className="w-12 h-12 mx-auto text-amber-600/60 dark:text-[#eab308]/60" />
            <p className="text-base font-medium text-base-content/80">
              Unable to load menu items right now.
            </p>
            <p className="text-xs text-base-content/55 max-w-md mx-auto">
              The server or database connection may still be waking up. Please try again.
            </p>
            <button
              type="button"
              onClick={() => refetchMenuItems()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold text-xs shadow-sm transition-all cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Loading Menu</span>
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-10">
            <Utensils className="w-12 h-12 mb-3 mx-auto text-base-content/40" />
            <p className="text-base text-base-content/70">
              No menu items available at the moment.
            </p>
            <p className="text-xs mt-1.5 text-base-content/50">
              Please check back later or contact us for assistance.
            </p>
          </div>
        ) : (
          <div className="relative group/carousel px-1">
            {/* Left Floating Arrow Button */}
            {totalSlides > 1 && (
              <button
                type="button"
                onClick={() => scroll("left")}
                disabled={!canScrollLeft}
                aria-label="Previous slide"
                className="absolute -left-2 sm:-left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-base-100/95 dark:bg-[#0d111a]/95 border border-base-300 dark:border-white/15 text-base-content hover:text-[#1a1203] hover:bg-[#eab308] hover:border-[#eab308] shadow-lg backdrop-blur-md transition-all duration-200 flex items-center justify-center cursor-pointer disabled:opacity-0 disabled:pointer-events-none hover:scale-105 active:scale-95"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            {/* Right Floating Arrow Button */}
            {totalSlides > 1 && (
              <button
                type="button"
                onClick={() => scroll("right")}
                disabled={!canScrollRight}
                aria-label="Next slide"
                className="absolute -right-2 sm:-right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-base-100/95 dark:bg-[#0d111a]/95 border border-base-300 dark:border-white/15 text-base-content hover:text-[#1a1203] hover:bg-[#eab308] hover:border-[#eab308] shadow-lg backdrop-blur-md transition-all duration-200 flex items-center justify-center cursor-pointer disabled:opacity-0 disabled:pointer-events-none hover:scale-105 active:scale-95"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}

            {/* Horizontally scrollable container for 2x4 slides (8 items per slide) */}
            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUpOrLeave}
              onMouseLeave={handleMouseUpOrLeave}
              className="flex items-start gap-6 overflow-x-auto scroll-smooth snap-x snap-mandatory py-2 px-1 no-scrollbar cursor-grab active:cursor-grabbing select-none"
            >
              {slides.map((slideItems, slideIdx) => (
                <div
                  key={slideIdx}
                  className="w-full flex-shrink-0 snap-start grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 auto-rows-max content-start items-start gap-2.5 sm:gap-4 md:gap-5"
                >
                  {slideItems.map((item) => (
                    <div
                      key={item.id}
                      className="group relative rounded-xl sm:rounded-2xl overflow-hidden bg-base-100 border border-base-300 dark:border-[#283044] hover:border-[#eab308]/70 transition-all duration-200 hover:-translate-y-1 shadow-sm hover:shadow-lg dark:shadow-none hover:dark:shadow-[0_12px_24px_-4px_rgba(234,179,8,0.25)] flex flex-col h-auto"
                    >
                      {/* Image */}
                      <div className="relative h-28 xs:h-32 sm:h-40 md:h-44 overflow-hidden">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            loading="lazy"
                            decoding="async"
                            draggable={false}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 pointer-events-none select-none"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#eab308]/20 to-gray-200 dark:to-black/60 flex items-center justify-center text-gray-400 dark:text-gray-600">
                            <Utensils className="w-8 h-8 sm:w-10 sm:h-10" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 dark:from-[#0d111a] via-transparent to-transparent opacity-60 pointer-events-none" />

                        {/* Category Badge */}
                        {item.category && (
                          <div className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 px-2 py-0.5 bg-black/75 backdrop-blur-md rounded-full border border-white/20">
                            <span className="text-[9px] sm:text-[11px] font-semibold text-white">
                              {item.category.name}
                            </span>
                          </div>
                        )}
                        {/* Dietary Badges (only when set on menu item) */}
                        {(item.isVegetarian || item.isSpicy) && (
                          <div className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 flex flex-col items-end gap-1">
                            {item.isVegetarian && (
                              <div className="px-1.5 sm:px-2 py-0.5 bg-emerald-600/90 text-white rounded-full font-bold text-[9px] sm:text-[10px] flex items-center gap-0.5 sm:gap-1 shadow-md backdrop-blur-sm">
                                <Leaf className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                <span className="hidden xs:inline">Fasting</span>
                              </div>
                            )}
                            {item.isSpicy && (
                              <div className="px-1.5 sm:px-2 py-0.5 bg-red-600/90 text-white rounded-full font-bold text-[9px] sm:text-[10px] flex items-center gap-0.5 sm:gap-1 shadow-md backdrop-blur-sm">
                                <Flame className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                <span className="hidden xs:inline">Spicy</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Content: Title, Description, Price & Add to Order */}
                      <div className="p-2 sm:p-3.5 space-y-1.5 sm:space-y-2">
                        {/* Title & optional short description */}
                        <div className="space-y-0.5">
                          <h3
                            className="text-xs sm:text-base md:text-lg font-bold text-base-content group-hover:text-amber-700 dark:group-hover:text-[#eab308] transition-colors duration-200 line-clamp-1"
                            title={item.name}
                          >
                            {item.name}
                          </h3>
                          {item.description ? (
                            <p
                              className="text-[11px] sm:text-xs text-base-content/65 line-clamp-1"
                              title={item.description}
                            >
                              {item.description}
                            </p>
                          ) : null}
                        </div>

                        {/* Price */}
                        <div className="flex items-center justify-between">
                          <span className="text-xs sm:text-base md:text-lg font-extrabold text-amber-700 dark:text-[#eab308] leading-none">
                            {formatPrice(item.price)}
                          </span>
                        </div>

                        {/* Order Button */}
                        <button
                          onClick={() => handleAddToOrder(item)}
                          className="w-full py-1.5 sm:py-2.5 px-2 sm:px-3 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold text-xs sm:text-sm rounded-lg sm:rounded-xl transition-all duration-200 flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer shadow-sm hover:shadow-[0_0_16px_rgba(234,179,8,0.4)] active:scale-[0.98]"
                        >
                          <span className="hidden xs:inline">Add to Order</span>
                          <span className="xs:hidden">Add</span>
                          <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {/* Bottom Dots Indicator (ooo) */}
            {totalSlides > 1 && (
              <div className="mt-6 sm:mt-7 flex items-center justify-center gap-2">
                {slides.map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => goToSlide(index)}
                    aria-label={`Go to slide ${index + 1}`}
                    className={`transition-all duration-300 cursor-pointer ${
                      currentSlide === index
                        ? "w-7 h-2 rounded-full bg-[#eab308] shadow-[0_0_10px_#eab308]"
                        : "w-2 h-2 rounded-full bg-base-300 dark:bg-white/25 hover:bg-[#eab308]/60"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Menu Item Modal */}
      {selectedItem && (
        <MenuItemModal
          item={selectedItem}
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedItem(null);
          }}
          onAddToCart={handleAddToCart}
        />
      )}

      {/* Landing Checkout Router (Seated Table PIN OR Pre-Paid Pickup / Delivery) */}
      <LandingOrderModal
        open={isOrderModalOpen}
        onClose={() => setIsOrderModalOpen(false)}
        cart={cart}
        onOrderComplete={() => {
          setCart([]);
          try {
            localStorage.removeItem(LANDING_CART_STORAGE_KEY);
          } catch {
            // Ignore storage errors
          }
        }}
      />

      {/* Floating Cart */}
      <FloatingCart
        items={cart}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onCallWaiter={handleProceedToOrder}
      />
    </section>
  );
}
