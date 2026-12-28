import { ArrowDown, Clock, MapPin } from 'lucide-react';

interface HeroInfoBarProps {
  onScrollToMenu?: () => void;
}

const RESTAURANT_META = {
  hours: 'Today: 11:00 AM \u2013 11:30 PM',
  location: 'Bole Road, Near Edna Mall, Addis Ababa',
  services: 'Dine-In \u00B7 Takeaway \u00B7 Delivery',
} as const;

/**
 * Slim bottom restaurant info strip along the lower hero edge with quick scroll action.
 */
export function HeroInfoBar({ onScrollToMenu }: HeroInfoBarProps) {
  return (
    <div className="relative z-20 w-full bg-[#140c05]/95 border-t border-[#eab308]/20 backdrop-blur-md">
      <div className="w-full max-w-[95%] xl:max-w-[1650px] 2xl:max-w-[1750px] mx-auto px-4 sm:px-8 lg:px-12 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-white/85">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <span className="inline-flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-[#eab308] shrink-0" />
            <span>{RESTAURANT_META.hours}</span>
          </span>
          <span className="hidden sm:inline text-white/25">|</span>
          <span className="inline-flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-[#eab308] shrink-0" />
            <span>{RESTAURANT_META.location}</span>
          </span>
          <span className="hidden md:inline text-white/25">|</span>
          <span className="hidden md:inline text-white/75">{RESTAURANT_META.services}</span>
        </div>

        <button
          type="button"
          onClick={onScrollToMenu}
          className="inline-flex items-center gap-1.5 font-bold uppercase tracking-[0.18em] text-[11px] text-[#eab308] hover:text-[#fde68a] transition-colors cursor-pointer ml-auto"
        >
          <span>Scroll</span>
          <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
        </button>
      </div>
    </div>
  );
}
