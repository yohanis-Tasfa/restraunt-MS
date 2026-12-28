import { useId } from 'react';
import heroEthiopianHall from '../../../assets/hero-ethiopian-hall.jpg';

/**
 * Full-bleed Ethiopian dining room + wooden tabletop background, readability vignettes,
 * and desktop sweeping dark-espresso / golden-arc vector curve.
 */
export function HeroBackdrop() {
  const uid = useId().replace(/:/g, '');
  const darkGradId = `heroRightDarkGrad-${uid}`;
  const goldGradId = `heroGoldArcGrad-${uid}`;
  const glowFilterId = `heroArcGlow-${uid}`;

  return (
    <div className="absolute inset-0 z-0 overflow-hidden bg-[#0e0804]">
      <img
        src={heroEthiopianHall}
        alt="Yoni Restaurant Dining Hall"
        className="w-full h-full object-cover object-bottom select-none"
      />

      {/* Left directional vignette for crisp copy legibility */}
      <div className="absolute inset-y-0 left-0 w-full lg:w-[64%] bg-gradient-to-r from-[#0c0602]/85 via-[#0c0602]/45 to-transparent pointer-events-none" />

      {/* Top gradient behind fixed navbar */}
      <div className="absolute top-0 inset-x-0 h-24 bg-gradient-to-b from-black/60 to-transparent pointer-events-none" />

      {/* Sweeping curved dark right backdrop + golden arc separating room & showcase */}
      <svg
        className="hidden lg:block absolute inset-0 w-full h-full pointer-events-none select-none"
        viewBox="0 0 1440 820"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={darkGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#140b03" stopOpacity="0.96" />
            <stop offset="72%" stopColor="#0d0702" stopOpacity="0.94" />
            <stop offset="86%" stopColor="#0d0702" stopOpacity="0.55" />
            <stop offset="93%" stopColor="#0d0702" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={goldGradId} x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.95" />
            <stop offset="35%" stopColor="#fde68a" stopOpacity="1" />
            <stop offset="70%" stopColor="#eab308" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#b45309" stopOpacity="0" />
          </linearGradient>
          <filter id={glowFilterId} x="-15%" y="-10%" width="130%" height="120%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <path
          d="M 1038 0 Q 828 310 788 730 L 1440 730 L 1440 0 Z"
          fill={`url(#${darkGradId})`}
        />
        <path
          d="M 1044 0 Q 834 310 792 718 L 784 718 Q 820 310 1024 0 Z"
          fill={`url(#${goldGradId})`}
          filter={`url(#${glowFilterId})`}
        />
      </svg>

      {/* Subtle warm ambient gold glow behind the right showcase */}
      <div className="hidden lg:block absolute right-12 top-1/4 w-96 h-96 bg-[#eab308]/10 rounded-full blur-[120px] pointer-events-none" />
    </div>
  );
}
