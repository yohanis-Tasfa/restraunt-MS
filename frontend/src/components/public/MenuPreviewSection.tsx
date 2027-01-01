import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { MotionConfig, motion, useInView } from "framer-motion";
import {
  Leaf,
  Flame,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  Utensils,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { menuApi } from "../../api/menu";
import MenuItemModal from "./MenuItemModal";
import FloatingCart, { type CartItem } from "./FloatingCart";
import LandingOrderModal from "./LandingOrderModal";
import MenuCard3D, {
  type MenuCardItem,
  type MenuVariant,
  type MenuAddon,
} from "./MenuCard3D";
import toast from "react-hot-toast";
import GoldWaveDivider from "./GoldWaveDivider";

const generateId = () => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

const formatPrice = (price?: number | string | null) => {
  return `${Number(price ?? 0).toFixed(2)} ETB`;
};

function getShortCategoryLabel(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*/g, "").trim() || name;
}

const ITEMS_PER_SLIDE = 8; // 2 rows x 4 columns on desktop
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
  const [dietaryFilter, setDietaryFilter] = useState<"all" | "fasting" | "spicy">("all");

  // Slider state
  const [currentSlide, setCurrentSlide] = useState(0);
  const [visitedSlides, setVisitedSlides] = useState<number[]>([0]);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const hasDragged = useRef(false);
  const startX = useRef(0);
  const scrollLeftStart = useRef(0);

  // Trigger the initial 3D cascade once the menu section enters the viewport
  const isMenuInView = useInView(sectionRef, { once: true, amount: 0.08 });

  // Cart & Order Checkout state (persisted in localStorage)
  const [cart, setCart] = useState<CartItem[]>(loadStoredCart);
  const [selectedItem, setSelectedItem] = useState<MenuCardItem | null>(null);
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

  const allItems: MenuCardItem[] = useMemo(
    () => (Array.isArray(rawItems) ? rawItems : []),
    [rawItems],
  );
  const categories = useMemo(
    () => (Array.isArray(rawCategories) ? rawCategories : []),
    [rawCategories],
  );

  // Count available dishes per category for dropdown labels
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allItems) {
      const id = item.category?.id;
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  }, [allItems]);

  const dropdownCategories = useMemo(() => {
    const nonEmpty = categories.filter((cat) => (categoryCounts.get(cat.id) ?? 0) > 0);
    return nonEmpty.length > 0 ? nonEmpty : categories;
  }, [categories, categoryCounts]);

  const hasFastingItems = useMemo(
    () => allItems.some((item) => Boolean(item.isVegetarian)),
    [allItems],
  );
  const hasSpicyItems = useMemo(
    () => allItems.some((item) => Boolean(item.isSpicy)),
    [allItems],
  );

  const filteredItems = useMemo(() => {
    let filtered = allItems;

    if (selectedCategory !== "all") {
      filtered = filtered.filter(
        (item) => item.category?.id === selectedCategory,
      );
    }

    if (dietaryFilter === "fasting") {
      filtered = filtered.filter((item) => Boolean(item.isVegetarian));
    } else if (dietaryFilter === "spicy") {
      filtered = filtered.filter((item) => Boolean(item.isSpicy));
    }

    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      filtered = filtered.filter(
        (item) =>
          item.name.toLowerCase().includes(query) ||
          item.description?.toLowerCase().includes(query) ||
          item.category?.name.toLowerCase().includes(query),
      );
    }

    return filtered;
  }, [allItems, selectedCategory, dietaryFilter, searchQuery]);

  // Split filtered items into slides of 8 (2 rows x 4 columns)
  const slides = useMemo(() => {
    const result: MenuCardItem[][] = [];
    for (let i = 0; i < filteredItems.length; i += ITEMS_PER_SLIDE) {
      result.push(filteredItems.slice(i, i + ITEMS_PER_SLIDE));
    }
    return result;
  }, [filteredItems]);

  const totalSlides = Math.max(1, slides.length);
  const remainingAfterCurrent = Math.max(
    0,
    filteredItems.length - (currentSlide + 1) * ITEMS_PER_SLIDE,
  );
  const hasActiveFilters =
    selectedCategory !== "all" ||
    dietaryFilter !== "all" ||
    searchQuery.trim().length > 0;
  const filterKey = `${selectedCategory}|${dietaryFilter}|${searchQuery.trim()}`;

  // Sync arrow states whenever slides change
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      setCanScrollLeft(false);
      setCanScrollRight(totalSlides > 1);
      return;
    }
    const { scrollLeft, scrollWidth, clientWidth } = container;
    setCanScrollLeft(scrollLeft > 20);
    setCanScrollRight(
      totalSlides > 1 && scrollLeft < Math.max(0, scrollWidth - clientWidth - 20),
    );
  }, [totalSlides]);

  // Mark active slide as visited so its 3D stagger runs once smoothly
  useEffect(() => {
    setVisitedSlides((prev) =>
      prev.includes(currentSlide) ? prev : [...prev, currentSlide],
    );
  }, [currentSlide]);

  // Reset to first slide & replay 3D stagger when filters/search change
  useEffect(() => {
    setCurrentSlide(0);
    setVisitedSlides([0]);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollLeft = 0;
    }
    setCanScrollLeft(false);
    setCanScrollRight(totalSlides > 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory, dietaryFilter, searchQuery]);

  const scrollToMenuTop = () => {
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const goToSlide = (slideIndex: number, scrollTop = false) => {
    const clamped = Math.min(totalSlides - 1, Math.max(0, slideIndex));
    setCurrentSlide(clamped);
    if (scrollTop) {
      scrollToMenuTop();
    }
    if (scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      container.scrollTo({
        left: clamped * container.clientWidth,
        behavior: "smooth",
      });
    }
  };

  const handleArrowScroll = (direction: "left" | "right") => {
    const target = direction === "left" ? currentSlide - 1 : currentSlide + 1;
    goToSlide(target, false);
  };

  const handleViewMoreSlide = () => {
    if (currentSlide < totalSlides - 1) {
      goToSlide(currentSlide + 1, true);
    } else {
      goToSlide(0, true);
    }
  };

  const scrollRafRef = useRef(0);
  const currentSlideRef = useRef(0);

  useEffect(() => {
    currentSlideRef.current = currentSlide;
  }, [currentSlide]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  const handleScroll = useCallback(() => {
    if (scrollRafRef.current) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = 0;
      const container = scrollContainerRef.current;
      if (!container) return;
      const { scrollLeft, scrollWidth, clientWidth } = container;
      const nextLeft = scrollLeft > 20;
      const nextRight = scrollLeft < scrollWidth - clientWidth - 20;
      setCanScrollLeft((prev) => (prev === nextLeft ? prev : nextLeft));
      setCanScrollRight((prev) => (prev === nextRight ? prev : nextRight));

      if (clientWidth > 0 && totalSlides > 1) {
        const newSlide = Math.min(
          totalSlides - 1,
          Math.max(0, Math.round(scrollLeft / clientWidth)),
        );
        if (newSlide !== currentSlideRef.current) {
          setCurrentSlide(newSlide);
        }
      }
    });
  }, [totalSlides]);

  // Mouse drag-to-scroll handlers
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
    if (hasDragged.current) {
      window.setTimeout(() => {
        hasDragged.current = false;
      }, 50);
    }
  };

  const resetFilters = () => {
    setSelectedCategory("all");
    setDietaryFilter("all");
    setSearchQuery("");
  };

  const handleOpenItem = useCallback((item: MenuCardItem) => {
    if (hasDragged.current) return;
    setSelectedItem(item);
    setIsModalOpen(true);
  }, []);

  const handleAddToCart = (
    item: MenuCardItem,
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

    setCart((prev) => [...prev, cartItem]);
    toast.success(`Added ${quantity}x ${item.name} to cart`);
  };

  const handleUpdateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      handleRemoveItem(itemId);
      return;
    }

    setCart((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? { ...item, quantity, subtotal: item.price * quantity }
          : item,
      ),
    );
  };

  const handleRemoveItem = (itemId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handleProceedToOrder = () => {
    if (cart.length === 0) {
      toast.error("Your cart is empty. Please add dishes first.");
      return;
    }
    setIsOrderModalOpen(true);
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        ref={sectionRef}
        id="menu"
        className="py-10 sm:py-14 pb-16 sm:pb-20 scroll-mt-20 relative overflow-hidden bg-base-200 text-base-content"
      >
        {/* Lightweight Ambient Radial Glow (no GPU blur filter cost) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle at 85% 22%, rgba(234,179,8,0.06), transparent 36%), radial-gradient(circle at 12% 78%, rgba(234,179,8,0.05), transparent 34%)",
          }}
        />

        <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          {/* Compact Section Pill */}
          <div className="flex items-center justify-center gap-3 sm:gap-4 mb-5 sm:mb-6">
            <span
              aria-hidden="true"
              className="h-px w-10 sm:w-16 bg-gradient-to-r from-transparent to-[#eab308]/75"
            />
            <h2 className="inline-flex items-center px-4 py-1 rounded-full border border-[#eab308]/55 bg-[#eab308]/10 font-bold text-[11px] uppercase tracking-[0.22em] text-amber-700 dark:text-[#facc15]">
              Menu &amp; Ordering
            </h2>
            <span
              aria-hidden="true"
              className="h-px w-10 sm:w-16 bg-gradient-to-l from-transparent to-[#eab308]/75"
            />
          </div>

          {/* Controls: Compact Search + Dietary Chips, then Horizontal Category Pills */}
          <div className="mb-5 space-y-3.5">
            {/* Search + Fasting/Spicy */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <div className="relative w-full sm:w-56 md:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-base-content/45" />
                <input
                  type="text"
                  placeholder="Search dishes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Search menu items"
                  className="w-full pl-9 pr-8 py-2 bg-base-100 dark:bg-[#141b2b] border border-base-300 dark:border-[#283044] focus:border-[#eab308] text-base-content placeholder:text-base-content/45 rounded-full focus:outline-none focus:ring-2 focus:ring-[#eab308]/25 transition shadow-sm text-sm"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-base-content/50 hover:text-base-content rounded-full cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {(hasFastingItems || hasSpicyItems) && (
                <div className="flex items-center justify-center gap-2 flex-shrink-0">
                  {hasFastingItems && (
                    <button
                      type="button"
                      onClick={() =>
                        setDietaryFilter((prev) =>
                          prev === "fasting" ? "all" : "fasting",
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition cursor-pointer ${
                        dietaryFilter === "fasting"
                          ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                          : "bg-base-100 dark:bg-[#141b2b] border-base-300 dark:border-[#283044] text-base-content/80 hover:border-emerald-500/60"
                      }`}
                    >
                      <Leaf className="w-3.5 h-3.5" />
                      <span>Fasting</span>
                    </button>
                  )}
                  {hasSpicyItems && (
                    <button
                      type="button"
                      onClick={() =>
                        setDietaryFilter((prev) =>
                          prev === "spicy" ? "all" : "spicy",
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition cursor-pointer ${
                        dietaryFilter === "spicy"
                          ? "bg-red-600 text-white border-red-600 shadow-sm"
                          : "bg-base-100 dark:bg-[#141b2b] border-base-300 dark:border-[#283044] text-base-content/80 hover:border-red-500/60"
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5" />
                      <span>Spicy</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Compact Horizontal Category Pills (text-only, single row on desktop) */}
            {dropdownCategories.length > 0 && (
              <div
                role="tablist"
                aria-label="Menu categories"
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 md:flex-wrap md:justify-center snap-x"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === "all"}
                  onClick={() => setSelectedCategory("all")}
                  className={`flex-shrink-0 snap-start px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold border transition-all duration-200 cursor-pointer whitespace-nowrap ${
                    selectedCategory === "all"
                      ? "bg-gradient-to-r from-[#facc15] via-[#eab308] to-[#f59e0b] text-[#1a1203] border-[#eab308] font-bold shadow-[0_2px_10px_rgba(234,179,8,0.28)]"
                      : "bg-base-100 dark:bg-[#141b2b] border-base-300 dark:border-[#283044] text-base-content/85 hover:border-[#eab308]/60 hover:text-base-content"
                  }`}
                >
                  All
                  <span className="ml-1 text-[10px] opacity-65">
                    {allItems.length}
                  </span>
                </button>

                {dropdownCategories.map((category) => {
                  const isActive = selectedCategory === category.id;
                  const count = categoryCounts.get(category.id) ?? 0;
                  const label = getShortCategoryLabel(category.name);
                  return (
                    <button
                      key={category.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      title={category.name}
                      onClick={() => setSelectedCategory(category.id)}
                      className={`flex-shrink-0 snap-start px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold border transition-all duration-200 cursor-pointer whitespace-nowrap ${
                        isActive
                          ? "bg-gradient-to-r from-[#facc15] via-[#eab308] to-[#f59e0b] text-[#1a1203] border-[#eab308] font-bold shadow-[0_2px_10px_rgba(234,179,8,0.28)]"
                          : "bg-base-100 dark:bg-[#141b2b] border-base-300 dark:border-[#283044] text-base-content/85 hover:border-[#eab308]/60 hover:text-base-content"
                      }`}
                    >
                      {label}
                      <span className="ml-1 text-[10px] opacity-65">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dish Slider Content (8 items per slide: 2 rows x 4 columns) */}
          {isLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl overflow-hidden bg-base-100 dark:bg-[#141b2b] border border-base-300 dark:border-[#283044] animate-pulse"
                >
                  <div className="aspect-[4/3] w-full bg-base-300/60 dark:bg-[#1e273b]" />
                  <div className="p-3 sm:p-4 space-y-2.5">
                    <div className="h-4 rounded bg-base-300/70 dark:bg-[#1e273b] w-3/4" />
                    <div className="h-3 rounded bg-base-300/50 dark:bg-[#1e273b] w-full" />
                    <div className="flex items-center justify-between pt-2">
                      <div className="h-4 rounded bg-base-300/70 dark:bg-[#1e273b] w-20" />
                      <div className="h-8 rounded-lg bg-base-300/70 dark:bg-[#1e273b] w-16" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : isMenuError && allItems.length === 0 ? (
            <div className="text-center py-12 space-y-3">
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
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold text-xs shadow-sm transition-all cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Loading Menu</span>
              </button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <Utensils className="w-12 h-12 mx-auto text-base-content/35" />
              <p className="text-base font-medium text-base-content/75">
                {hasActiveFilters
                  ? "No dishes match your current filters."
                  : "No menu items available at the moment."}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-base-100 dark:bg-[#141b2b] border border-[#eab308]/50 text-amber-700 dark:text-[#eab308] hover:bg-[#eab308] hover:text-[#1a1203] text-xs font-bold transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Reset Filters</span>
                </button>
              )}
            </div>
          ) : (
            <div className="relative px-1">
              {/* Left Floating Arrow */}
              {totalSlides > 1 && (
                <button
                  type="button"
                  onClick={() => handleArrowScroll("left")}
                  disabled={!canScrollLeft}
                  aria-label="Previous slide"
                  className="absolute -left-2 sm:-left-4 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-base-100/95 dark:bg-[#141b2b]/95 border border-base-300 dark:border-[#283044] text-base-content hover:text-[#1a1203] hover:bg-[#eab308] hover:border-[#eab308] shadow-lg transition-all duration-200 flex items-center justify-center cursor-pointer disabled:opacity-0 disabled:pointer-events-none hover:scale-105 active:scale-95"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              {/* Right Floating Arrow */}
              {totalSlides > 1 && (
                <button
                  type="button"
                  onClick={() => handleArrowScroll("right")}
                  disabled={!canScrollRight}
                  aria-label="Next slide"
                  className="absolute -right-2 sm:-right-4 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-base-100/95 dark:bg-[#141b2b]/95 border border-base-300 dark:border-[#283044] text-base-content hover:text-[#1a1203] hover:bg-[#eab308] hover:border-[#eab308] shadow-lg transition-all duration-200 flex items-center justify-center cursor-pointer disabled:opacity-0 disabled:pointer-events-none hover:scale-105 active:scale-95"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}

              {/* Horizontal Snap Slider with 3D Staggered Cards */}
              <div
                ref={scrollContainerRef}
                onScroll={handleScroll}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUpOrLeave}
                onMouseLeave={handleMouseUpOrLeave}
                className="flex items-start overflow-x-auto scroll-smooth snap-x snap-mandatory py-4 no-scrollbar cursor-grab active:cursor-grabbing select-none"
              >
                {slides.map((slideItems, slideIdx) => {
                  const isSlideVisible =
                    isMenuInView &&
                    (currentSlide === slideIdx || visitedSlides.includes(slideIdx));
                  return (
                    <div
                      key={`${filterKey}-slide-${slideIdx}`}
                      style={{ perspective: 1100 }}
                      className="w-full flex-shrink-0 snap-start px-1 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 auto-rows-max content-start gap-3 sm:gap-4 md:gap-5"
                    >
                      {slideItems.map((item, itemIdx) => (
                        <MenuCard3D
                          key={`${filterKey}-${item.id}`}
                          item={item}
                          index={itemIdx}
                          revealState={isSlideVisible ? "visible" : "hidden"}
                          replayDelay={currentSlide === slideIdx}
                          formatPrice={formatPrice}
                          onOpen={handleOpenItem}
                        />
                      ))}
                    </div>
                  );
                })}
              </div>

              {/* Bottom Dots + View More Slide Button */}
              {totalSlides > 1 && (
                <div className="mt-4 sm:mt-6 flex flex-col items-center gap-4">
                  <div className="flex items-center justify-center gap-2">
                    {slides.map((_, index) => (
                      <button
                        key={index}
                        type="button"
                        onClick={() => goToSlide(index, false)}
                        aria-label={`Go to slide ${index + 1}`}
                        className={`transition-all duration-300 cursor-pointer ${
                          currentSlide === index
                            ? "w-7 h-2 rounded-full bg-[#eab308] shadow-[0_0_10px_rgba(234,179,8,0.65)]"
                            : "w-2 h-2 rounded-full bg-base-300 dark:bg-white/25 hover:bg-[#eab308]/60"
                        }`}
                      />
                    ))}
                  </div>

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={handleViewMoreSlide}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-base-100 dark:bg-[#141b2b] hover:bg-[#eab308] text-base-content hover:text-[#1a1203] border border-base-300 dark:border-[#283044] hover:border-[#eab308] font-bold text-sm transition-colors cursor-pointer shadow-sm"
                  >
                    {currentSlide < totalSlides - 1 ? (
                      <>
                        <span>
                          View More Dishes ({remainingAfterCurrent} more)
                        </span>
                        <ChevronRight className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-4 h-4" />
                        <span>Back to First Slide</span>
                      </>
                    )}
                  </motion.button>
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

        {/* Landing Checkout Router */}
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

        <GoldWaveDivider />
      </section>
    </MotionConfig>
  );
}
