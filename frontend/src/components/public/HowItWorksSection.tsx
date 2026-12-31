import { useState } from "react";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import {
  UtensilsCrossed,
  ShoppingBag,
  Bike,
  QrCode,
  ShoppingCart,
  ConciergeBell,
  Smile,
  ArrowRight,
  Menu,
  MapPin,
  Clock,
  type LucideIcon,
} from "lucide-react";
import { usePublicRestaurantConfig } from "../../hooks/usePublicRestaurantConfig";

type OrderModeId = "dine-in" | "takeaway" | "delivery";

interface StepItem {
  number: string;
  title: string;
  description: string;
  icon: LucideIcon;
}

interface OrderModeConfig {
  id: OrderModeId;
  label: string;
  tabIcon: LucideIcon;
  heroDish: string;
  heroDishAlt: string;
  sideDish: string;
  sideDishAlt: string;
  ctaLabel: string;
  steps: StepItem[];
}

const ORDER_MODES: OrderModeConfig[] = [
  {
    id: "dine-in",
    label: "Dine-in",
    tabIcon: UtensilsCrossed,
    heroDish: "/images/menu/special-burger.jpg",
    heroDishAlt: "Special Burger",
    sideDish: "/images/menu/french-fries.jpg",
    sideDishAlt: "Crispy Golden Fries",
    ctaLabel: "Add to Cart",
    steps: [
      {
        number: "01",
        title: "Scan & Browse",
        description:
          "Scan the table QR code or enter your table PIN, then browse our delicious menu.",
        icon: QrCode,
      },
      {
        number: "02",
        title: "Add to Your Cart",
        description:
          "Choose your favorite meals, portions, and add-ons and add them to your cart.",
        icon: ShoppingCart,
      },
      {
        number: "03",
        title: "Place Your Order",
        description:
          "Confirm your order and send it straight to our kitchen to prepare.",
        icon: ConciergeBell,
      },
      {
        number: "04",
        title: "Enjoy Your Meal",
        description:
          "Relax at your table and enjoy your freshly prepared food.",
        icon: Smile,
      },
    ],
  },
  {
    id: "takeaway",
    label: "Takeaway",
    tabIcon: ShoppingBag,
    heroDish: "/images/menu/shekla-tibs.jpg",
    heroDishAlt: "Shekla Tibs",
    sideDish: "/images/menu/special-burger.jpg",
    sideDishAlt: "Special Burger",
    ctaLabel: "Order Pickup",
    steps: [
      {
        number: "01",
        title: "Browse the Menu",
        description:
          "Explore traditional dishes, grills, burgers, and drinks with live availability.",
        icon: UtensilsCrossed,
      },
      {
        number: "02",
        title: "Add to Your Cart",
        description:
          "Customize your dishes and add special kitchen notes before checkout.",
        icon: ShoppingCart,
      },
      {
        number: "03",
        title: "Send Your Order",
        description:
          "Choose takeaway, confirm your pickup details, and let our kitchen start cooking.",
        icon: ConciergeBell,
      },
      {
        number: "04",
        title: "Pick Up Fresh",
        description:
          "Follow your order status online and grab it hot and freshly packed at the counter.",
        icon: Clock,
      },
    ],
  },
  {
    id: "delivery",
    label: "Delivery",
    tabIcon: Bike,
    heroDish: "/images/menu/chicken-pizza.jpg",
    heroDishAlt: "Chicken Pizza",
    sideDish: "/images/menu/club-sandwich.jpg",
    sideDishAlt: "Club Sandwich",
    ctaLabel: "Order Delivery",
    steps: [
      {
        number: "01",
        title: "Explore & Choose",
        description:
          "Browse our full menu and discover your favorites made fresh daily.",
        icon: UtensilsCrossed,
      },
      {
        number: "02",
        title: "Build Your Cart",
        description:
          "Select quantities, variants, and add-ons for everyone at home or the office.",
        icon: ShoppingCart,
      },
      {
        number: "03",
        title: "Confirm Delivery",
        description:
          "Enter your delivery location and confirm so our kitchen prepares it right away.",
        icon: MapPin,
      },
      {
        number: "04",
        title: "Track & Enjoy",
        description:
          "Follow your order live until it arrives hot right at your doorstep.",
        icon: Smile,
      },
    ],
  },
];

const MINI_THUMBS = [
  { src: "/images/menu/special-burger.jpg", alt: "Special Burger" },
  { src: "/images/menu/chicken-pizza.jpg", alt: "Chicken Pizza" },
  { src: "/images/menu/shekla-tibs.jpg", alt: "Shekla Tibs" },
  { src: "/images/menu/ethiopian-buna.jpg", alt: "Ethiopian Coffee" },
];

interface HowItWorksSectionProps {
  onStartOrdering?: () => void;
}

export default function HowItWorksSection({
  onStartOrdering,
}: HowItWorksSectionProps) {
  const [activeMode, setActiveMode] = useState<OrderModeId>("dine-in");
  const { name } = usePublicRestaurantConfig();

  const currentMode =
    ORDER_MODES.find((mode) => mode.id === activeMode) ?? ORDER_MODES[0];

  const nameParts = name.split(/\s+/);
  const brandPrimary = (nameParts[0] || "Yoni").toUpperCase();
  const brandSecondary = (
    nameParts.slice(1).join(" ") || "Restaurant"
  ).toUpperCase();

  const handleStartOrdering = () => {
    if (onStartOrdering) {
      onStartOrdering();
      return;
    }
    const menuEl = document.getElementById("menu");
    menuEl?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        id="how-it-works"
        aria-label="How it works"
        className="relative py-8 sm:py-10 pb-12 sm:pb-16 overflow-hidden bg-base-100 text-base-content dark:bg-[#0d111a] border-t border-base-300 dark:border-[#283044]"
      >
        {/* Lightweight Ambient Radial Glows (no GPU blur filter cost) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{
            backgroundImage:
              "radial-gradient(circle at 8% 55%, rgba(234,179,8,0.12), transparent 34%), radial-gradient(circle at 92% 35%, rgba(234,179,8,0.09), transparent 32%)",
          }}
        />

        <div className="relative z-10 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8">
          {/* Compact Header */}
          <div className="flex flex-col items-center gap-3 sm:gap-4 mb-5 sm:mb-6">
            <div className="flex items-center justify-center gap-3 sm:gap-4">
              <span
                aria-hidden="true"
                className="h-px w-10 sm:w-16 bg-gradient-to-r from-transparent to-[#eab308]/75"
              />
              <h2 className="inline-flex items-center px-4 py-1 rounded-full border border-[#eab308]/55 bg-[#eab308]/10 font-bold text-[11px] uppercase tracking-[0.22em] text-amber-700 dark:text-[#facc15]">
                How It Works
              </h2>
              <span
                aria-hidden="true"
                className="h-px w-10 sm:w-16 bg-gradient-to-l from-transparent to-[#eab308]/75"
              />
            </div>

            {/* Mode Switcher Tabs (Dine-in / Takeaway / Delivery) */}
            <div
              role="tablist"
              aria-label="Ordering mode"
              className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap"
            >
              {ORDER_MODES.map((mode) => {
                const Icon = mode.tabIcon;
                const isActive = mode.id === activeMode;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveMode(mode.id)}
                    className={`inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-bold border transition-all duration-200 cursor-pointer ${
                      isActive
                        ? "bg-gradient-to-r from-[#facc15] via-[#eab308] to-[#f59e0b] text-[#1a1203] border-[#eab308] shadow-[0_4px_18px_rgba(234,179,8,0.38)]"
                        : "bg-base-200/80 dark:bg-[#141b2b] text-base-content/85 border-base-300 dark:border-[#283044] hover:border-[#eab308]/60"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 ${
                        isActive
                          ? "text-[#1a1203]"
                          : "text-amber-700 dark:text-[#eab308]"
                      }`}
                    />
                    <span>{mode.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Showcase Panel */}
          <div className="relative rounded-3xl border border-[#eab308]/35 dark:border-[#eab308]/40 bg-base-200/50 dark:bg-[#0b0f18]/90 shadow-xl dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)] overflow-hidden">
            {/* Soft Corner Gold Glow behind the Phone (radial-gradient, no blur filter) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 12% 88%, rgba(234,179,8,0.22), transparent 38%)",
              }}
            />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-6 p-5 sm:p-8 lg:p-10">
              {/* Left: Tilted Phone Preview + Floating Dish Accent */}
              <div className="lg:col-span-5 flex items-center justify-center pt-4 pb-2 lg:py-4">
                <div className="relative flex items-end justify-center w-full max-w-[380px] sm:max-w-[420px] min-h-[300px] sm:min-h-[340px]">
                  {/* Radiant golden ring behind floating dish */}
                  <div
                    aria-hidden="true"
                    className="absolute right-3 sm:right-6 bottom-6 w-40 h-40 sm:w-48 sm:h-48 rounded-full border border-[#eab308]/35 bg-gradient-to-tr from-[#eab308]/25 via-[#eab308]/10 to-transparent blur-[2px] pointer-events-none"
                  />

                  {/* Subtle decorative gold rays near phone */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 60 60"
                    className="absolute -top-2 left-3 sm:left-6 w-10 h-10 sm:w-12 sm:h-12 text-[#eab308] pointer-events-none"
                    fill="none"
                  >
                    <path
                      d="M12 42 L2 32 M22 24 L14 10 M38 18 L36 4"
                      stroke="currentColor"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                  </svg>

                  {/* Tilted Realistic Phone Frame */}
                  <motion.div
                    initial={{ opacity: 0, y: 24, rotate: -7 }}
                    whileInView={{ opacity: 1, y: 0, rotate: -6 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                    className="relative z-20 mr-16 sm:mr-24 w-[195px] sm:w-[220px] rounded-[30px] p-2 bg-gradient-to-b from-slate-600 via-slate-900 to-slate-800 border border-white/25 shadow-[0_24px_48px_rgba(0,0,0,0.65)]"
                  >
                    <div className="rounded-[24px] bg-[#0b0f18] overflow-hidden border border-white/10">
                      {/* Phone Notch */}
                      <div className="flex justify-center pt-2 pb-1 bg-[#0b0f18]">
                        <span className="w-14 h-1.5 rounded-full bg-white/15" />
                      </div>

                      {/* Mini App Header */}
                      <div className="px-3 py-1.5 flex items-center justify-between text-white">
                        <div className="flex items-baseline gap-1 min-w-0">
                          <span className="font-serif font-bold text-xs tracking-wide truncate">
                            {brandPrimary}
                          </span>
                          <span className="text-[7px] font-bold tracking-[0.12em] text-[#eab308] truncate">
                            {brandSecondary}
                          </span>
                        </div>
                        <Menu className="w-3.5 h-3.5 text-white/80 flex-shrink-0" />
                      </div>

                      {/* Dynamic Featured Dish inside Phone */}
                      <div className="px-2.5 pb-2">
                        <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden border border-white/10 bg-[#141b2b]">
                          <AnimatePresence mode="wait">
                            <motion.img
                              key={currentMode.heroDish}
                              src={currentMode.heroDish}
                              alt={currentMode.heroDishAlt}
                              initial={{ opacity: 0, scale: 1.06 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.96 }}
                              transition={{ duration: 0.35 }}
                              className="w-full h-full object-cover"
                            />
                          </AnimatePresence>
                        </div>
                      </div>

                      {/* Mini Menu Thumbnails */}
                      <div className="px-2.5 pb-2.5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-serif font-bold text-white">
                            Our Menu
                          </span>
                          <span className="text-[8px] font-semibold text-[#eab308]">
                            {currentMode.label}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          {MINI_THUMBS.map((thumb) => (
                            <div
                              key={thumb.src}
                              className="aspect-[4/3] rounded-lg overflow-hidden border border-white/10 bg-[#141b2b]"
                            >
                              <img
                                src={thumb.src}
                                alt={thumb.alt}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ))}
                        </div>

                        {/* Mini Gold CTA inside Phone */}
                        <button
                          type="button"
                          onClick={handleStartOrdering}
                          className="w-full mt-1 py-1.5 rounded-full bg-[#eab308] hover:bg-[#facc15] text-[#1a1203] text-[10px] font-extrabold inline-flex items-center justify-center gap-1 shadow-sm cursor-pointer transition-colors"
                        >
                          <ShoppingCart className="w-2.5 h-2.5" />
                          <span>{currentMode.ctaLabel}</span>
                        </button>
                      </div>
                    </div>
                  </motion.div>

                  {/* Floating Real Dish Showcase Circle overlapping Right Side of Phone */}
                  <div className="absolute right-1 sm:right-3 bottom-3 z-30 flex flex-col items-end gap-2">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={currentMode.sideDish}
                        initial={{ opacity: 0, scale: 0.88, y: 12 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: -8 }}
                        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                        className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-full p-1 bg-gradient-to-br from-[#facc15] via-[#eab308] to-[#b45309] shadow-[0_16px_38px_rgba(0,0,0,0.65)]"
                      >
                        <img
                          src={currentMode.sideDish}
                          alt={currentMode.sideDishAlt}
                          loading="lazy"
                          className="w-full h-full rounded-full object-cover border-2 border-[#0d111a]"
                        />
                      </motion.div>
                    </AnimatePresence>
                    <span className="px-3 py-1 rounded-full bg-[#0d111a]/95 border border-[#eab308]/50 text-[#facc15] text-[10px] font-bold shadow-lg">
                      Freshly Made
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Vertical Connected 4-Step Timeline */}
              <div className="lg:col-span-7">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentMode.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="relative space-y-3 sm:space-y-3.5"
                  >
                    {/* Gold Vertical Connector Line */}
                    <span
                      aria-hidden="true"
                      className="absolute left-[19px] sm:left-[21px] top-8 bottom-8 w-[2px] bg-gradient-to-b from-[#eab308]/35 via-[#eab308] to-[#eab308]/35"
                    />

                    {currentMode.steps.map((step, index) => {
                      const Icon = step.icon;
                      return (
                        <motion.div
                          key={step.number}
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{
                            duration: 0.4,
                            delay: index * 0.065,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="relative flex items-center gap-3 sm:gap-4"
                        >
                          {/* Numbered Node */}
                          <div className="relative z-10 flex-shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-base-100 dark:bg-[#0d111a] border-2 border-[#eab308] text-amber-700 dark:text-[#facc15] font-extrabold text-xs sm:text-sm flex items-center justify-center shadow-[0_0_14px_rgba(234,179,8,0.28)]">
                            {step.number}
                          </div>

                          {/* Step Card */}
                          <div className="flex-1 min-w-0 rounded-2xl p-3.5 sm:p-4 bg-base-100 dark:bg-[#141b2b]/95 border border-base-300 dark:border-[#283044] hover:border-[#eab308]/55 transition-colors duration-200 flex items-center gap-3.5 sm:gap-4 shadow-sm">
                            <div className="flex-shrink-0 w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-amber-500/10 dark:bg-[#0d111a] border border-amber-500/30 dark:border-[#eab308]/35 flex items-center justify-center text-amber-700 dark:text-[#facc15]">
                              <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h3 className="text-sm sm:text-base md:text-lg font-bold text-base-content leading-snug">
                                {step.title}
                              </h3>
                              <p className="text-xs sm:text-sm text-base-content/70 leading-relaxed mt-0.5">
                                {step.description}
                              </p>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Primary Bottom CTA */}
          <div className="mt-5 sm:mt-6 flex justify-center">
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleStartOrdering}
              className="group inline-flex items-center gap-2.5 px-8 sm:px-10 py-3.5 rounded-full bg-gradient-to-r from-[#facc15] via-[#eab308] to-[#f59e0b] text-[#1a1203] font-extrabold text-sm sm:text-base shadow-[0_8px_30px_rgba(234,179,8,0.42)] hover:shadow-[0_10px_38px_rgba(234,179,8,0.6)] transition-shadow cursor-pointer"
            >
              <span>Start Ordering</span>
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-1 transition-transform" />
            </motion.button>
          </div>
        </div>

        {/* Subtle Flowing Gold Bottom Wave Accent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 sm:h-20 overflow-hidden opacity-75 dark:opacity-90"
        >
          <svg
            viewBox="0 0 1440 120"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <defs>
              <linearGradient
                id="howItWorksWaveLeft"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="#eab308" stopOpacity="0.85" />
                <stop offset="28%" stopColor="#b45309" stopOpacity="0.45" />
                <stop offset="50%" stopColor="#eab308" stopOpacity="0" />
                <stop offset="72%" stopColor="#b45309" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#eab308" stopOpacity="0.85" />
              </linearGradient>
            </defs>
            <path
              d="M0,20 C240,120 480,120 720,115 C960,120 1200,120 1440,20 L1440,120 L0,120 Z"
              fill="url(#howItWorksWaveLeft)"
            />
            <path
              d="M0,48 C260,124 480,124 720,118 C960,124 1180,124 1440,48"
              fill="none"
              stroke="#facc15"
              strokeOpacity="0.45"
              strokeWidth="2"
            />
          </svg>
        </div>
      </section>
    </MotionConfig>
  );
}
