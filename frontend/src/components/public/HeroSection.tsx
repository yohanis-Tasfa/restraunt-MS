import { ArrowDown, ArrowRight, Calendar, Clock, MapPin } from "lucide-react";
import heroEthiopianHall from "../../assets/hero-ethiopian-hall.jpg";
import heroFoodPlate from "../../assets/hero-food-plate.png";

interface HeroSectionProps {
  onViewMenu?: () => void;
  onBookTable?: () => void;
}

export default function HeroSection({
  onViewMenu,
  onBookTable,
}: HeroSectionProps) {
  return (
    <section
      id="home"
      className="relative min-h-[92vh] lg:min-h-screen flex flex-col justify-between overflow-hidden bg-[#0e0804] text-white pt-14 sm:pt-16"
    >
      {/* ================= LAYERED HERO BACKDROP & GOLDEN ARC ================= */}
      <div className="absolute inset-0 z-0 overflow-hidden bg-[#0e0804]">
        {/* Authentic Ethiopian dining room + lit wooden foreground table */}
        <img
          src={heroEthiopianHall}
          alt="Yoni Restaurant Dining Hall"
          className="w-full h-full object-cover object-bottom select-none"
        />

        {/* Subtle left directional vignette for crisp copy legibility */}
        <div className="absolute inset-y-0 left-0 w-full lg:w-[64%] bg-gradient-to-r from-[#0c0602]/85 via-[#0c0602]/45 to-transparent pointer-events-none" />

        {/* Soft top gradient behind fixed navigation bar */}
        <div className="absolute top-0 inset-x-0 h-24 bg-gradient-to-b from-black/60 to-transparent pointer-events-none" />

        {/* Sweeping curved dark right backdrop + golden arc separating room & juices (desktop) */}
        <svg
          className="hidden lg:block absolute inset-0 w-full h-full pointer-events-none select-none"
          viewBox="0 0 1440 820"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="heroRightDarkGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#140b03" stopOpacity="0.96" />
              <stop offset="72%" stopColor="#0d0702" stopOpacity="0.94" />
              <stop offset="86%" stopColor="#0d0702" stopOpacity="0.55" />
              <stop offset="93%" stopColor="#0d0702" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="heroGoldArcGrad" x1="0.2" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.95" />
              <stop offset="35%" stopColor="#fde68a" stopOpacity="1" />
              <stop offset="70%" stopColor="#eab308" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#b45309" stopOpacity="0" />
            </linearGradient>
            <filter id="heroArcGlow" x="-15%" y="-10%" width="130%" height="120%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Dark espresso curved wedge ending cleanly above the wooden tabletop */}
          <path
            d="M 1038 0 Q 828 310 788 730 L 1440 730 L 1440 0 Z"
            fill="url(#heroRightDarkGrad)"
          />

          {/* Tapered golden curved ribbon dividing the dining hall and right showcase */}
          <path
            d="M 1044 0 Q 834 310 792 718 L 784 718 Q 820 310 1024 0 Z"
            fill="url(#heroGoldArcGrad)"
            filter="url(#heroArcGlow)"
          />
        </svg>

        {/* Subtle warm ambient gold glow behind the right showcase */}
        <div className="hidden lg:block absolute right-12 top-1/4 w-96 h-96 bg-[#eab308]/10 rounded-full blur-[120px] pointer-events-none" />
      </div>

      {/* ================= HERO MAIN CONTENT STAGE ================= */}
      <div className="relative z-10 flex-1 flex items-stretch w-full max-w-[95%] xl:max-w-[1650px] 2xl:max-w-[1750px] mx-auto px-4 sm:px-8 lg:px-12 pt-6 pb-3 lg:pt-8 lg:pb-3">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 items-center lg:items-end gap-6 lg:gap-4">
          {/* Left Column: Brand Pill, Editorial Headline, Copy & Pill CTAs */}
          <div className="lg:col-span-6 lg:self-center text-left space-y-5 lg:pb-12">
            {/* Rounded Pill Subtitle Badge */}
            <div className="inline-flex items-center px-4 py-1.5 rounded-full border border-[#eab308]/55 bg-black/40 backdrop-blur-sm shadow-lg">
              <span className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] text-[#facc15]">
                Yoni Restaurant &bull; Ethiopian &amp; Grill
              </span>
            </div>

            {/* Bold Editorial Serif Headline */}
            <h1 className="text-4xl sm:text-5xl md:text-6xl xl:text-[64px] font-serif font-bold tracking-tight leading-[1.06] drop-shadow-[0_6px_24px_rgba(0,0,0,0.92)]">
              <span className="block text-white">Good Food.</span>
              <span className="block text-[#eab308] drop-shadow-[0_0_32px_rgba(234,179,8,0.35)]">
                Great Mood.
              </span>
            </h1>

            {/* Subtitle Description */}
            <p className="text-sm sm:text-base md:text-[17px] text-white/90 leading-relaxed max-w-xl font-medium drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)]">
              Enjoy slow-simmered traditional dishes, flame-grilled burgers, and
              vibrant tropical juices served with warm Ethiopian hospitality.
            </p>

            {/* Pill Action Buttons */}
            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <button
                type="button"
                onClick={onViewMenu}
                className="group px-7 py-3.5 bg-[#eab308] hover:bg-[#facc15] text-[#1a1203] font-bold text-sm sm:text-base rounded-full shadow-[0_6px_26px_rgba(234,179,8,0.45)] hover:shadow-[0_8px_34px_rgba(234,179,8,0.65)] hover:scale-[1.03] active:scale-95 transition-all duration-200 flex items-center gap-2 cursor-pointer"
              >
                <span>Explore Menu</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                type="button"
                onClick={onBookTable}
                className="px-7 py-3.5 bg-black/55 hover:bg-black/75 text-white font-semibold text-sm sm:text-base border border-[#eab308]/45 hover:border-[#eab308] rounded-full backdrop-blur-md transition-all duration-200 flex items-center gap-2 cursor-pointer shadow-xl"
              >
                <Calendar className="w-4 h-4 text-[#eab308]" />
                <span>Reserve a Table</span>
              </button>
            </div>
          </div>

          {/* Right Column: Burger Plate, 5 Splashing Juices & Fries Resting on Table */}
          <div className="lg:col-span-6 lg:self-end flex flex-col items-center lg:items-end justify-end relative">
            <div className="relative w-full max-w-[520px] sm:max-w-[600px] lg:max-w-[680px] xl:max-w-[740px]">
              {/* Soft grounded tabletop contact shadow under both ceramic plates */}
              <div
                className="absolute bottom-1 left-[8%] right-[6%] h-6 rounded-full bg-black/80 blur-lg pointer-events-none"
                aria-hidden="true"
              />
              <img
                src={heroFoodPlate}
                alt="Gourmet Double Burger, Fresh Fruit Juices & Golden Fries"
                className="relative z-10 w-full h-auto object-contain select-none pointer-events-none drop-shadow-[0_14px_24px_rgba(0,0,0,0.85)]"
              />
            </div>

            {/* Subtle Slider Pagination Dots */}
            <div className="flex items-center gap-2.5 mt-2 lg:mt-2.5 lg:mr-28">
              <span className="w-3 h-3 rounded-full bg-[#eab308] shadow-[0_0_10px_#eab308]" />
              <span className="w-3 h-3 rounded-full border border-[#eab308]/75 bg-transparent" />
              <span className="w-3 h-3 rounded-full border border-[#eab308]/75 bg-transparent" />
            </div>
          </div>
        </div>
      </div>

      {/* ================= HERO BOTTOM INFO BAR ================= */}
      <div className="relative z-20 w-full bg-[#140c05]/95 border-t border-[#eab308]/20 backdrop-blur-md">
        <div className="w-full max-w-[95%] xl:max-w-[1650px] 2xl:max-w-[1750px] mx-auto px-4 sm:px-8 lg:px-12 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-white/85">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <span className="inline-flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-[#eab308] shrink-0" />
              <span>Today: 11:00 AM &ndash; 11:30 PM</span>
            </span>
            <span className="hidden sm:inline text-white/25">|</span>
            <span className="inline-flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#eab308] shrink-0" />
              <span>Bole Road, Near Edna Mall, Addis Ababa</span>
            </span>
            <span className="hidden md:inline text-white/25">|</span>
            <span className="hidden md:inline text-white/75">
              Dine-In &middot; Takeaway &middot; Delivery
            </span>
          </div>

          <button
            type="button"
            onClick={onViewMenu}
            className="inline-flex items-center gap-1.5 font-bold uppercase tracking-[0.18em] text-[11px] text-[#eab308] hover:text-[#fde68a] transition-colors cursor-pointer ml-auto"
          >
            <span>Scroll</span>
            <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
          </button>
        </div>
      </div>
    </section>
  );
}
