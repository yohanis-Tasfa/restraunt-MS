import {
  Flame,
  UtensilsCrossed,
  Coffee,
  ArrowRight,
  MapPin,
  Clock,
} from "lucide-react";
import restaurantImage from "../../assets/reartaunt image.png";
import { usePublicRestaurantConfig } from "../../hooks/usePublicRestaurantConfig";
import GoldWaveDivider from "./GoldWaveDivider";

const KITCHEN_PILLARS = [
  {
    title: "Ethiopian Classics",
    detail: "Tibs, kitfo, shiro, doro wat & fasting platters",
    icon: Flame,
  },
  {
    title: "Burgers & Pizza",
    detail: "Special burgers, hot pizzas, wraps & fries",
    icon: UtensilsCrossed,
  },
  {
    title: "Breakfast & Drinks",
    detail: "Chechebsa, foul, fresh juices & hot buna",
    icon: Coffee,
  },
] as const;

const DISH_STACK = [
  { src: "/images/menu/shekla-tibs.jpg", alt: "Shekla Tibs" },
  { src: "/images/menu/special-burger.jpg", alt: "Special Burger" },
  { src: "/images/menu/chicken-pizza.jpg", alt: "Chicken Pizza" },
] as const;

export default function AboutUsSection() {
  const { name, city, hoursRange, isOpen } = usePublicRestaurantConfig();

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="py-12 sm:py-16 pb-16 sm:pb-20 scroll-mt-20 relative overflow-hidden bg-base-100 text-base-content dark:bg-[#0d111a]"
    >
      {/* Lightweight Ambient Radial Glow (no GPU blur filter cost) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(circle at 12% 28%, rgba(234,179,8,0.08), transparent 36%), radial-gradient(circle at 88% 76%, rgba(234,179,8,0.06), transparent 34%)",
        }}
      />

      <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Compact Header */}
        <div className="flex items-center justify-center gap-3 sm:gap-4 mb-7 sm:mb-9">
          <span
            aria-hidden="true"
            className="h-px w-10 sm:w-16 bg-gradient-to-r from-transparent to-[#eab308]/75"
          />
          <h2
            id="about-heading"
            className="inline-flex items-center px-4 py-1 rounded-full border border-[#eab308]/55 bg-[#eab308]/10 font-bold text-[11px] uppercase tracking-[0.22em] text-amber-700 dark:text-[#facc15]"
          >
            About Us
          </h2>
          <span
            aria-hidden="true"
            className="h-px w-10 sm:w-16 bg-gradient-to-l from-transparent to-[#eab308]/75"
          />
        </div>

        {/* Main Asymmetric 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left: Restaurant Photo with Live Hours & Dish Stack */}
          <div className="lg:col-span-6 relative pb-4 sm:pb-0">
            <div className="relative aspect-[4/3] rounded-3xl overflow-hidden shadow-xl border border-base-300 dark:border-[#283044] bg-base-200 dark:bg-[#141b2b]">
              <img
                src={restaurantImage}
                alt={`${name} dining room`}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent pointer-events-none" />

              {/* Live Hours Pill (bottom-left inside frame) */}
              <div className="absolute top-3 left-3 sm:top-4 sm:left-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/75 border border-white/15 text-white text-[11px] sm:text-xs font-semibold">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isOpen ? "bg-emerald-400" : "bg-rose-400"
                  }`}
                />
                <Clock className="w-3.5 h-3.5 text-[#facc15]" />
                <span>{hoursRange}</span>
              </div>
            </div>

            {/* Overlapping Kitchen Variety Card (no fake stats, mobile-safe) */}
            <div className="absolute bottom-0 right-3 sm:-bottom-5 sm:-right-3 bg-base-100 dark:bg-[#141b2b] border border-amber-500/40 dark:border-[#eab308]/45 rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-xl flex items-center gap-3">
              <div className="flex items-center -space-x-2.5">
                {DISH_STACK.map((dish) => (
                  <img
                    key={dish.src}
                    src={dish.src}
                    alt={dish.alt}
                    loading="lazy"
                    decoding="async"
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border-2 border-base-100 dark:border-[#141b2b]"
                  />
                ))}
              </div>
              <div className="leading-tight">
                <p className="text-xs sm:text-sm font-bold text-base-content">
                  One Kitchen, Every Craving
                </p>
                <p className="text-[10px] sm:text-[11px] font-medium text-amber-700 dark:text-[#eab308]">
                  Freshly cooked to order
                </p>
              </div>
            </div>
          </div>

          {/* Right: Story, 3 Kitchen Pillars & Actions */}
          <div className="lg:col-span-6 space-y-6 lg:pl-4">
            <div className="space-y-3.5">
              <h3 className="text-2xl sm:text-3xl font-serif font-bold text-base-content leading-snug">
                Made for Families, Friends &amp; Every Appetite
              </h3>
              <p className="text-sm sm:text-base text-base-content/75 leading-relaxed">
                At{" "}
                <span className="font-semibold text-base-content">{name}</span>,
                you never have to choose between traditional comfort food and
                modern favorites. Gather around sizzling shekla tibs, rich
                shiro, doro wat, and fasting platters — or grab juicy burgers,
                hot cheesy pizzas, wraps, sandwiches, and golden fries.
              </p>
              <p className="text-sm sm:text-base text-base-content/75 leading-relaxed">
                From hearty breakfasts like chechebsa and foul to refreshing
                juices and freshly brewed Ethiopian coffee, everything is made
                fresh with quality ingredients for dine-in, takeaway, and
                delivery.
              </p>
            </div>

            {/* 3 Kitchen Pillars (3-across compact row on mobile) */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {KITCHEN_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="rounded-xl sm:rounded-2xl p-2.5 sm:p-4 bg-base-200/75 dark:bg-[#141b2b] border border-base-300 dark:border-[#283044] hover:border-[#eab308]/50 transition-colors"
                  >
                    <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-amber-500/10 dark:bg-[#eab308]/10 border border-amber-500/25 dark:border-[#eab308]/35 flex items-center justify-center text-amber-700 dark:text-[#eab308] mb-1.5 sm:mb-2.5">
                      <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                    <h4 className="text-[11px] sm:text-sm font-bold text-base-content leading-tight mb-0.5 sm:mb-1">
                      {pillar.title}
                    </h4>
                    <p className="text-[10px] sm:text-xs text-base-content/65 leading-snug sm:leading-relaxed line-clamp-3">
                      {pillar.detail}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Quick Links */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#menu"
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold text-sm transition-colors shadow-sm"
              >
                <span>Explore the Menu</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#contact"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-base-200/80 dark:bg-[#141b2b] hover:border-[#eab308]/60 text-base-content border border-base-300 dark:border-[#283044] font-semibold text-sm transition-colors"
              >
                <MapPin className="w-4 h-4 text-amber-700 dark:text-[#eab308]" />
                <span>Visit Us in {city}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      <GoldWaveDivider />
    </section>
  );
}
