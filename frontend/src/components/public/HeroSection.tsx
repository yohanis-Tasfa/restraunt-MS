import { ArrowRight, Calendar } from 'lucide-react';
import heroFoodPlate from '../../assets/hero-food-plate.png';
import { HeroBackdrop } from './hero/HeroBackdrop';
import { HeroInfoBar } from './hero/HeroInfoBar';

interface HeroSectionProps {
  onViewMenu?: () => void;
  onBookTable?: () => void;
}

const HERO_COPY = {
  eyebrow: 'Yoni Restaurant \u2022 Ethiopian & Grill',
  headlineTop: 'Good Food.',
  headlineAccent: 'Great Mood.',
  description:
    'Enjoy slow-simmered traditional dishes, flame-grilled burgers, and vibrant tropical juices served with warm Ethiopian hospitality.',
  primaryCta: 'Explore Menu',
  secondaryCta: 'Reserve a Table',
  plateAlt: 'Gourmet Double Burger, Fresh Fruit Juices & Golden Fries',
} as const;

export default function HeroSection({ onViewMenu, onBookTable }: HeroSectionProps) {
  return (
    <section
      id="home"
      className="relative min-h-[92vh] lg:min-h-screen flex flex-col justify-between overflow-hidden bg-[#0e0804] text-white pt-14 sm:pt-16"
    >
      <HeroBackdrop />

      <div className="relative z-10 flex-1 flex items-stretch w-full max-w-[95%] xl:max-w-[1650px] 2xl:max-w-[1750px] mx-auto px-4 sm:px-8 lg:px-12 pt-6 pb-3 lg:pt-8 lg:pb-3">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 items-center lg:items-end gap-6 lg:gap-4">
          {/* Left Column: Editorial Headline, Copy & Actions */}
          <div className="lg:col-span-6 lg:self-center text-left space-y-5 lg:pb-12">
            <div className="inline-flex items-center px-4 py-1.5 rounded-full border border-[#eab308]/55 bg-black/40 backdrop-blur-sm shadow-lg">
              <span className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] text-[#facc15]">
                {HERO_COPY.eyebrow}
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl xl:text-[64px] font-serif font-bold tracking-tight leading-[1.06] drop-shadow-[0_6px_24px_rgba(0,0,0,0.92)]">
              <span className="block text-white">{HERO_COPY.headlineTop}</span>
              <span className="block text-[#eab308] drop-shadow-[0_0_32px_rgba(234,179,8,0.35)]">
                {HERO_COPY.headlineAccent}
              </span>
            </h1>

            <p className="text-sm sm:text-base md:text-[17px] text-white/90 leading-relaxed max-w-xl font-medium drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)]">
              {HERO_COPY.description}
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <button
                type="button"
                onClick={onViewMenu}
                className="group px-7 py-3.5 bg-[#eab308] hover:bg-[#facc15] text-[#1a1203] font-bold text-sm sm:text-base rounded-full shadow-[0_6px_26px_rgba(234,179,8,0.45)] hover:shadow-[0_8px_34px_rgba(234,179,8,0.65)] hover:scale-[1.03] active:scale-95 transition-all duration-200 flex items-center gap-2 cursor-pointer"
              >
                <span>{HERO_COPY.primaryCta}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                type="button"
                onClick={onBookTable}
                className="px-7 py-3.5 bg-black/55 hover:bg-black/75 text-white font-semibold text-sm sm:text-base border border-[#eab308]/45 hover:border-[#eab308] rounded-full backdrop-blur-md transition-all duration-200 flex items-center gap-2 cursor-pointer shadow-xl"
              >
                <Calendar className="w-4 h-4 text-[#eab308]" />
                <span>{HERO_COPY.secondaryCta}</span>
              </button>
            </div>
          </div>

          {/* Right Column: Burger Plate, Splashing Juices & Fries Resting on Tabletop */}
          <div className="lg:col-span-6 lg:self-end flex flex-col items-center lg:items-end justify-end relative">
            <div className="relative w-full max-w-[520px] sm:max-w-[600px] lg:max-w-[680px] xl:max-w-[740px]">
              <div
                className="absolute bottom-1 left-[8%] right-[6%] h-6 rounded-full bg-black/80 blur-lg pointer-events-none"
                aria-hidden="true"
              />
              <img
                src={heroFoodPlate}
                alt={HERO_COPY.plateAlt}
                className="relative z-10 w-full h-auto object-contain select-none pointer-events-none drop-shadow-[0_14px_24px_rgba(0,0,0,0.85)]"
              />
            </div>

            <div className="flex items-center gap-2.5 mt-2 lg:mt-2.5 lg:mr-28" aria-hidden="true">
              <span className="w-3 h-3 rounded-full bg-[#eab308] shadow-[0_0_10px_#eab308]" />
              <span className="w-3 h-3 rounded-full border border-[#eab308]/75 bg-transparent" />
              <span className="w-3 h-3 rounded-full border border-[#eab308]/75 bg-transparent" />
            </div>
          </div>
        </div>
      </div>

      <HeroInfoBar onScrollToMenu={onViewMenu} />
    </section>
  );
}
