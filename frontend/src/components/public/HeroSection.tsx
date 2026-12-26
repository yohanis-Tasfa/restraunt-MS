import { ArrowRight, UtensilsCrossed, Calendar } from "lucide-react";
import banner1 from "../../assets/banner1.png";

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
      className="relative min-h-[92vh] lg:min-h-screen flex items-center overflow-hidden bg-base-100 dark:bg-[#0a0907] pt-24 pb-16"
    >
      {/* ================= BACKGROUND BANNER IMAGE (VIBRANT & UNBLOCKED) ================= */}
      <div className="absolute inset-0 z-0">
        <img
          src={banner1}
          alt="Yoni Restaurant Sizzling Steak & Fine Dining"
          className="w-full h-full object-cover object-center select-none"
        />

        {/* Directional left gradient overlay: Keeps text on the left readable while leaving the steak, lamps & right side 100% bright and clear */}
        <div className="absolute inset-y-0 left-0 w-full md:w-3/5 lg:w-1/2 bg-gradient-to-r from-black/75 via-black/35 to-transparent pointer-events-none" />

        {/* Soft top gradient for navbar contrast */}
        <div className="absolute top-0 inset-x-0 h-24 bg-gradient-to-b from-black/50 to-transparent pointer-events-none" />

        {/* Soft bottom edge feathering cleanly into the menu section */}
        <div className="absolute bottom-0 inset-x-0 h-20 bg-gradient-to-t from-[#faf7f0] dark:from-[#0a0907] to-transparent pointer-events-none" />

        {/* Ambient subtle golden glows matching warm dining lamps */}
        <div className="absolute top-1/4 right-1/4 w-80 h-80 bg-amber-500/12 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-10 left-10 w-72 h-72 bg-[#eab308]/15 rounded-full blur-[120px] pointer-events-none" />
      </div>

      {/* ================= HERO CONTENT ================= */}
      <div className="relative z-10 w-full max-w-[95%] xl:max-w-[1650px] 2xl:max-w-[1750px] mx-auto px-4 sm:px-8 lg:px-12 my-auto">
        <div className="max-w-2xl text-left space-y-6">
          {/* Top Subtitle with decorative divider bars */}
          <div className="inline-flex items-center gap-3">
            <span className="w-8 sm:w-12 h-px bg-[#eab308] shadow-[0_0_8px_#eab308]" />
            <span className="text-xs sm:text-sm font-bold uppercase tracking-[0.25em] text-[#eab308] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              Welcome to Yoni Restaurant
            </span>
            <span className="w-8 sm:w-12 h-px bg-[#eab308] shadow-[0_0_8px_#eab308]" />
          </div>

          {/* Main Hero Headline */}
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-serif font-black tracking-tight leading-[1.1] drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)]">
            <span className="block text-white">Good Food.</span>
            <span className="block text-[#eab308] drop-shadow-[0_0_35px_rgba(234,179,8,0.45)]">
              Great Mood.
            </span>
          </h1>

          {/* Description */}
          <p className="text-sm sm:text-base text-white/90 leading-relaxed max-w-lg font-medium drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
            Enjoy delicious Ethiopian and international dishes prepared with
            fresh ingredients and love.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-wrap items-center gap-4 pt-2">
            {/* Explore Menu button: Solid vibrant gold pill */}
            <button
              onClick={onViewMenu}
              className="group px-8 py-4 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold text-sm sm:text-base rounded-full shadow-[0_4px_25px_rgba(234,179,8,0.45)] hover:shadow-[0_6px_35px_rgba(234,179,8,0.65)] hover:scale-105 active:scale-95 transition-all duration-200 flex items-center gap-2.5 cursor-pointer"
            >
              <UtensilsCrossed className="w-5 h-5 text-[#1a1203]" />
              <span>Explore Our Menu</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>

            {/* Book a Table button: Glass outline pill */}
            <button
              onClick={onBookTable}
              className="px-8 py-4 bg-black/50 hover:bg-white/15 text-white font-semibold text-sm sm:text-base border border-white/40 hover:border-white/80 rounded-full backdrop-blur-md transition-all duration-200 flex items-center gap-2 cursor-pointer shadow-xl"
            >
              <Calendar className="w-4 h-4 text-[#eab308]" />
              <span>Book a Table</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Slider Pagination Dots */}
          <div className="flex items-center gap-2.5 pt-4">
            <span className="w-8 h-2.5 rounded-full bg-[#eab308] shadow-[0_0_12px_#eab308]" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/40 shadow-sm" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/40 shadow-sm" />
          </div>
        </div>
      </div>
    </section>
  );
}
