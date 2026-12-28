import { ArrowRight, UtensilsCrossed, Calendar } from "lucide-react";
import bannerNoPlate from "../../assets/banner1-no-plate.png";
import heroJuicesGold from "../../assets/hero-juices-gold.jpg";

// Previous plate-anchored burger video setup (commented out for quick comparison / switchback):
// import bannerCleanPlate from "../../assets/banner1-clean-plate.png";
// import BurgerVideoOnPlate from "./BurgerVideoOnPlate";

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
      className="relative min-h-[92vh] lg:min-h-screen flex items-center overflow-hidden bg-base-100 dark:bg-[#0a0907] pt-16 pb-10 lg:pt-20 lg:pb-12"
    >
      {/* ================= PLATE-FREE RESTAURANT BACKDROP ================= */}
      <div className="absolute inset-0 z-0 overflow-hidden bg-[#0a0907]">
        <img
          src={bannerNoPlate}
          alt="Yoni Restaurant Gourmet Dining Atmosphere"
          className="w-full h-full object-cover object-center select-none"
        />

        {/*
        Previous plate-locked burger video setup (burger video.mp4) — uncomment to switch back:
        <div
          className="hidden lg:block relative shrink-0"
          style={{
            width: "max(100%, calc(100vh * 1671 / 941))",
            height: "max(100%, calc(100vw * 941 / 1671))",
          }}
        >
          <img
            src={bannerCleanPlate}
            alt="Yoni Restaurant Gourmet Dining Atmosphere"
            className="w-full h-full object-fill select-none"
          />
          <div
            className="absolute -translate-x-1/2 pointer-events-none"
            style={{
              left: "71.0%",
              bottom: "8.2%",
              width: "25%",
              aspectRatio: "9 / 16",
            }}
          >
            <BurgerVideoOnPlate className="w-full h-full" />
          </div>
        </div>
        */}

        {/* Directional left & right darkening so left copy and right showcase blend seamlessly into the restaurant backdrop */}
        <div className="absolute inset-0 bg-black/25 pointer-events-none" />
        <div className="absolute inset-y-0 left-0 w-full md:w-3/5 lg:w-1/2 bg-gradient-to-r from-black/85 via-black/50 to-transparent pointer-events-none" />
        <div className="hidden lg:block absolute inset-y-0 right-0 w-3/5 bg-gradient-to-l from-[#0a0907]/85 via-[#0a0907]/45 to-transparent pointer-events-none" />

        {/* Soft top gradient for navbar contrast */}
        <div className="absolute top-0 inset-x-0 h-24 bg-gradient-to-b from-black/55 to-transparent pointer-events-none" />

        {/* Soft bottom edge feathering cleanly into the menu section */}
        <div className="absolute bottom-0 inset-x-0 h-20 bg-gradient-to-t from-[#faf7f0] dark:from-[#0a0907] to-transparent pointer-events-none" />

        {/* Ambient subtle golden glows */}
        <div className="absolute top-1/4 right-1/4 w-80 h-80 bg-amber-500/12 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-10 left-10 w-72 h-72 bg-[#eab308]/15 rounded-full blur-[120px] pointer-events-none" />
      </div>

      {/* ================= HERO CONTENT ================= */}
      <div className="relative z-10 w-full max-w-[95%] xl:max-w-[1650px] 2xl:max-w-[1750px] mx-auto px-4 sm:px-8 lg:px-12 my-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-10">
          {/* Left Column: Hero Copy & Actions */}
          <div className="lg:col-span-6 text-left space-y-6">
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
              <button
                onClick={onViewMenu}
                className="group px-8 py-4 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold text-sm sm:text-base rounded-full shadow-[0_4px_25px_rgba(234,179,8,0.45)] hover:shadow-[0_6px_35px_rgba(234,179,8,0.65)] hover:scale-105 active:scale-95 transition-all duration-200 flex items-center gap-2.5 cursor-pointer"
              >
                <UtensilsCrossed className="w-5 h-5 text-[#1a1203]" />
                <span>Explore Our Menu</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>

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

          {/* Right Column: Top Animated Dishes Video + Bottom Artisan Juices Showcase */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <div className="relative w-full max-w-[560px] xl:max-w-[600px] flex flex-col items-center">
              {/* Unified obsidian & subtle gold atmospheric pool behind the full vertical showcase */}
              <div
                className="absolute -inset-x-10 -inset-y-8 rounded-full pointer-events-none"
                style={{
                  background:
                    "radial-gradient(ellipse at center, rgba(10,9,7,0.92) 28%, rgba(10,9,7,0.6) 62%, transparent 86%)",
                }}
                aria-hidden="true"
              />
              <div
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full bg-[#eab308]/12 blur-[95px] pointer-events-none"
                aria-hidden="true"
              />

              {/* Top Tier: Borderless Feathered Signature Dishes Video */}
              <div
                className="relative z-10 w-full max-w-[490px] xl:max-w-[535px] aspect-video select-none pointer-events-none"
                style={{
                  WebkitMaskImage:
                    "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.45) 5%, black 11%, black 89%, rgba(0,0,0,0.45) 95%, transparent 100%), linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 4%, black 8%, black 91%, rgba(0,0,0,0.45) 96%, transparent 100%)",
                  WebkitMaskComposite: "source-in",
                  maskImage:
                    "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.45) 5%, black 11%, black 89%, rgba(0,0,0,0.45) 95%, transparent 100%), linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 4%, black 8%, black 91%, rgba(0,0,0,0.45) 96%, transparent 100%)",
                  maskComposite: "intersect",
                }}
              >
                <video
                  src="/videos/gemini_generated_video.mp4"
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="auto"
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Subtle Golden Hairline Divider Linking Top Video & Bottom Juices */}
              <div
                className="relative z-20 -mt-1.5 mb-0.5 w-36 sm:w-48 h-px bg-gradient-to-r from-transparent via-[#eab308]/55 to-transparent pointer-events-none"
                aria-hidden="true"
              />

              {/* Bottom Tier: Borderless Feathered Artisan Juices Splash Photography */}
              <div
                className="relative z-0 -mt-5 sm:-mt-7 w-full max-w-[540px] xl:max-w-[585px] aspect-[3/2] select-none pointer-events-none"
                style={{
                  WebkitMaskImage:
                    "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.45) 8%, black 16%, black 84%, rgba(0,0,0,0.45) 92%, transparent 100%), linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 7%, black 14%, black 88%, rgba(0,0,0,0.5) 95%, transparent 100%)",
                  WebkitMaskComposite: "source-in",
                  maskImage:
                    "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.45) 8%, black 16%, black 84%, rgba(0,0,0,0.45) 92%, transparent 100%), linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 7%, black 14%, black 88%, rgba(0,0,0,0.5) 95%, transparent 100%)",
                  maskComposite: "intersect",
                }}
              >
                <img
                  src={heroJuicesGold}
                  alt="Fresh Seasonal Fruit Juices & Smoothies at Yoni Restaurant"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/*
          Previous mobile burger-on-plate stage (commented out):
          <div className="lg:hidden flex items-center justify-center pt-2">
            <div className="relative w-[220px] sm:w-[270px] aspect-[9/16]">
              <BurgerVideoOnPlate className="w-full h-full" />
            </div>
          </div>
          */}
        </div>
      </div>
    </section>
  );
}
