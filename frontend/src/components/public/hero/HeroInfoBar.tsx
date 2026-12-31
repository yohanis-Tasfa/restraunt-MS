import { ArrowDown, Clock, MapPin } from 'lucide-react';
import { usePublicRestaurantConfig } from '../../../hooks/usePublicRestaurantConfig';

interface HeroInfoBarProps {
  onScrollToMenu?: () => void;
}

/**
 * Slim bottom restaurant info strip along the lower hero edge displaying live hours,
 * open/closed status, location, and quick scroll action.
 */
export function HeroInfoBar({ onScrollToMenu }: HeroInfoBarProps) {
  const { hoursRange, fullLocation, isOpen } = usePublicRestaurantConfig();

  return (
    <div className="relative z-20 w-full bg-[#140c05]/95 border-t border-[#eab308]/20 backdrop-blur-md">
      <div className="w-full max-w-[95%] xl:max-w-[1650px] 2xl:max-w-[1750px] mx-auto px-4 sm:px-8 lg:px-12 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-white/85">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <span className="inline-flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isOpen ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
              }`}
              aria-hidden="true"
            />
            <span className={`font-semibold ${isOpen ? 'text-emerald-300' : 'text-rose-300'}`}>
              {isOpen ? 'Open Now' : 'Closed'}
            </span>
          </span>
          <span className="hidden sm:inline text-white/25">|</span>
          <span className="inline-flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-[#eab308] shrink-0" />
            <span>Daily: {hoursRange}</span>
          </span>
          <span className="hidden sm:inline text-white/25">|</span>
          <span className="inline-flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-[#eab308] shrink-0" />
            <span>{fullLocation}</span>
          </span>
          <span className="hidden md:inline text-white/25">|</span>
          <span className="hidden md:inline text-white/75">
            Dine-In &middot; Takeaway &middot; Delivery
          </span>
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
