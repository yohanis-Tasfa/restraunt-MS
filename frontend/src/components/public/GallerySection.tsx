import { useState, useEffect, useRef, useCallback } from "react";
import {
  motion,
  MotionConfig,
  AnimatePresence,
  useInView,
  useReducedMotion,
} from "framer-motion";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Home,
  Building2,
  Users,
  UtensilsCrossed,
  CupSoda,
  Sparkles,
  Images,
  X,
  type LucideIcon,
} from "lucide-react";
import galleryExterior from "../../assets/gallery-exterior.jpg";
import galleryDiningGuests from "../../assets/gallery-dining-guests.jpg";
import heroEthiopianHall from "../../assets/hero-ethiopian-hall.jpg";
import restaurantInterior from "../../assets/reartaunt image.png";
import GoldWaveDivider from "./GoldWaveDivider";

interface GalleryPhoto {
  id: string;
  src: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
}

const GALLERY_PHOTOS: GalleryPhoto[] = [
  {
    id: "delicious-food",
    src: "/images/menu/shekla-tibs.jpg",
    title: "Delicious Food",
    subtitle: "Signature Dishes",
    icon: UtensilsCrossed,
  },
  {
    id: "happy-guests",
    src: galleryDiningGuests,
    title: "Happy Guests",
    subtitle: "Community",
    icon: Users,
  },
  {
    id: "our-interior",
    src: heroEthiopianHall,
    title: "Our Interior",
    subtitle: "Main Dining Hall",
    icon: Home,
  },
  {
    id: "our-restaurant",
    src: galleryExterior,
    title: "Our Restaurant",
    subtitle: "Exterior & Entrance",
    icon: Building2,
  },
  {
    id: "refreshing-drinks",
    src: "/images/menu/iced-tea.jpg",
    title: "Refreshing Drinks",
    subtitle: "Freshly Served",
    icon: CupSoda,
  },
  {
    id: "warm-interior",
    src: restaurantInterior,
    title: "Warm Atmosphere",
    subtitle: "Inside the Space",
    icon: Sparkles,
  },
];

// Shortest circular distance from active index (keeps -2..+2 symmetric around center)
function getCircularOffset(index: number, active: number, total: number) {
  let diff = index - active;
  if (diff > total / 2) diff -= total;
  if (diff < -total / 2) diff += total;
  return diff;
}

interface CoverflowPose {
  x: string;
  scale: number;
  rotateY: number;
  opacity: number;
  zIndex: number;
}

function getPose(offset: number): CoverflowPose | null {
  if (offset === 0) {
    return { x: "0%", scale: 1, rotateY: 0, opacity: 1, zIndex: 30 };
  }
  if (offset === -1) {
    return { x: "-64%", scale: 0.82, rotateY: 26, opacity: 0.88, zIndex: 20 };
  }
  if (offset === 1) {
    return { x: "64%", scale: 0.82, rotateY: -26, opacity: 0.88, zIndex: 20 };
  }
  if (offset === -2) {
    return { x: "-114%", scale: 0.66, rotateY: 36, opacity: 0.6, zIndex: 10 };
  }
  if (offset === 2) {
    return { x: "114%", scale: 0.66, rotateY: -36, opacity: 0.6, zIndex: 10 };
  }
  return null;
}

export default function GallerySection() {
  const shouldReduceMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(2); // Start centered on "Our Interior"
  const [isGridOpen, setIsGridOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [hasFannedOut, setHasFannedOut] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const dragStartX = useRef<number | null>(null);
  const didDragRef = useRef(false);
  const wheelDeltaRef = useRef(0);
  const wheelLockRef = useRef(false);
  const wheelTimerRef = useRef<number | null>(null);

  const isStageInView = useInView(stageRef, { once: true, amount: 0.2 });

  const total = GALLERY_PHOTOS.length;

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % total);
  }, [total]);

  // Flip out of initial entrance stagger once the fan-out completes so swipes feel instant
  useEffect(() => {
    if (!isStageInView) return;
    if (shouldReduceMotion) {
      setHasFannedOut(true);
      return;
    }
    const timer = window.setTimeout(() => setHasFannedOut(true), 650);
    return () => window.clearTimeout(timer);
  }, [isStageInView, shouldReduceMotion]);

  // Touchpad two-finger horizontal swipe & horizontal mouse wheel support
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      // Only intercept horizontal gestures so normal vertical page scrolling stays untouched
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 4) {
        return;
      }

      e.preventDefault();

      if (wheelLockRef.current) return;

      wheelDeltaRef.current += e.deltaX;
      if (Math.abs(wheelDeltaRef.current) >= 36) {
        if (wheelDeltaRef.current > 0) {
          goNext();
        } else {
          goPrev();
        }
        wheelDeltaRef.current = 0;
        wheelLockRef.current = true;
        if (wheelTimerRef.current) window.clearTimeout(wheelTimerRef.current);
        wheelTimerRef.current = window.setTimeout(() => {
          wheelLockRef.current = false;
        }, 420);
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", handleWheel);
      if (wheelTimerRef.current) window.clearTimeout(wheelTimerRef.current);
    };
  }, [goNext, goPrev]);

  // Keyboard navigation for lightbox & View All modal
  useEffect(() => {
    if (lightboxIndex === null && !isGridOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (lightboxIndex !== null) {
          setLightboxIndex(null);
        } else {
          setIsGridOpen(false);
        }
      } else if (lightboxIndex !== null && e.key === "ArrowRight") {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % total));
      } else if (lightboxIndex !== null && e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + total) % total,
        );
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxIndex, isGridOpen, total]);

  const handlePointerDown = (e: React.PointerEvent) => {
    dragStartX.current = e.clientX;
    didDragRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragStartX.current === null) return;
    if (Math.abs(e.clientX - dragStartX.current) > 12) {
      didDragRef.current = true;
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragStartX.current === null) return;
    const delta = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (delta > 45) {
      goPrev();
    } else if (delta < -45) {
      goNext();
    }
    if (didDragRef.current) {
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 60);
    }
  };

  const handlePointerCancel = () => {
    dragStartX.current = null;
    didDragRef.current = false;
  };

  const lightboxPhoto =
    lightboxIndex !== null ? GALLERY_PHOTOS[lightboxIndex] : null;

  return (
    <MotionConfig reducedMotion="user">
      <section
        id="gallery"
        aria-labelledby="gallery-heading"
        className="relative py-14 sm:py-16 pb-20 sm:pb-24 scroll-mt-20 overflow-hidden bg-base-200/60 dark:bg-[#08070d] text-base-content"
      >
        {/* Lightweight Spotlight & Glossy Floor Radial Glows (zero blur-filter cost) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 60% 45% at 50% 62%, rgba(234,179,8,0.16), transparent 68%), radial-gradient(ellipse 50% 28% at 50% 10%, rgba(234,179,8,0.08), transparent 70%)",
          }}
        />
        {/* Subtle reflective floor horizon */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[36%] bg-gradient-to-t from-base-300/60 via-base-200/20 to-transparent dark:from-[#1b1520]/80 dark:via-[#120d17]/40 dark:to-transparent"
        />

        <div className="relative z-10 w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <motion.div
            initial={shouldReduceMotion ? undefined : { opacity: 0, y: 20 }}
            whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="text-center max-w-2xl mx-auto mb-8 sm:mb-10"
          >
            <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full border border-[#eab308]/55 bg-[#eab308]/10 mb-3.5">
              <Camera className="w-3.5 h-3.5 text-amber-700 dark:text-[#facc15]" />
              <span className="font-bold text-[11px] uppercase tracking-[0.2em] text-amber-700 dark:text-[#facc15]">
                Our Gallery
              </span>
            </div>

            <h2
              id="gallery-heading"
              className="text-3xl sm:text-4xl md:text-5xl font-serif font-bold tracking-tight text-base-content leading-tight"
            >
              Inside{" "}
              <span className="text-amber-700 dark:text-[#f5c469]">
                Our Space
              </span>
            </h2>
            <p className="mt-2 text-sm sm:text-base text-base-content/75 leading-relaxed">
              Explore our exterior, welcoming interior, and moments shared
              around the table.
            </p>

            {/* Curved gold accent swoosh */}
            <div className="flex justify-center mt-2.5">
              <svg
                aria-hidden="true"
                viewBox="0 0 180 12"
                className="w-36 sm:w-44 h-3 text-[#eab308]"
                fill="none"
              >
                <defs>
                  <linearGradient
                    id="gallerySwooshGrad"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="0%"
                  >
                    <stop offset="0%" stopColor="#eab308" stopOpacity="0" />
                    <stop offset="30%" stopColor="#eab308" stopOpacity="1" />
                    <stop offset="55%" stopColor="#fde68a" stopOpacity="1" />
                    <stop offset="100%" stopColor="#eab308" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M8 9 Q 88 1 172 8"
                  stroke="url(#gallerySwooshGrad)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </motion.div>

          {/* 3D Coverflow Stage (supports arrows, drag, and touchpad horizontal swipe) */}
          <div
            ref={stageRef}
            className="relative flex items-center justify-center select-none touch-pan-y cursor-grab active:cursor-grabbing"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
          >
            {/* Outer Left Arrow */}
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous gallery photo"
              className="absolute left-0 sm:left-2 lg:left-4 z-40 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-base-100/95 dark:bg-[#0d111a]/90 border border-[#eab308]/60 hover:bg-[#eab308] text-amber-700 dark:text-[#facc15] hover:text-[#1a1203] shadow-lg flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>

            {/* Outer Right Arrow */}
            <button
              type="button"
              onClick={goNext}
              aria-label="Next gallery photo"
              className="absolute right-0 sm:right-2 lg:right-4 z-40 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-base-100/95 dark:bg-[#0d111a]/90 border border-[#eab308]/60 hover:bg-[#eab308] text-amber-700 dark:text-[#facc15] hover:text-[#1a1203] shadow-lg flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>

            {/* Perspective Container */}
            <div
              className="relative w-full h-[270px] sm:h-[360px] md:h-[410px] lg:h-[440px] flex items-center justify-center overflow-visible"
              style={{ perspective: 1350 }}
            >
              {/* Glowing Stage Ring directly beneath active center card */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 w-[68%] sm:w-[46%] md:w-[40%] max-w-[560px] h-8 sm:h-10 rounded-[100%]"
                style={{
                  border: "2px solid rgba(250, 204, 21, 0.55)",
                  boxShadow:
                    "0 0 28px rgba(234, 179, 8, 0.45), inset 0 0 20px rgba(234, 179, 8, 0.25)",
                  background:
                    "radial-gradient(ellipse at center, rgba(250, 204, 21, 0.28), transparent 72%)",
                }}
              />

              {GALLERY_PHOTOS.map((photo, index) => {
                const offset = getCircularOffset(index, activeIndex, total);
                const pose = getPose(offset);
                if (!pose) return null;

                const Icon = photo.icon;
                const isCenter = offset === 0;
                const isFar = Math.abs(offset) === 2;

                return (
                  <motion.div
                    key={photo.id}
                    initial={false}
                    animate={
                      shouldReduceMotion
                        ? { opacity: isCenter ? 1 : 0 }
                        : !isStageInView
                          ? {
                              x: "0%",
                              y: 28,
                              scale: 0.78,
                              rotateY: 0,
                              opacity: 0,
                            }
                          : {
                              x: pose.x,
                              y: 0,
                              scale: pose.scale,
                              rotateY: pose.rotateY,
                              opacity: pose.opacity,
                            }
                    }
                    transition={{
                      type: "spring",
                      stiffness: 220,
                      damping: 26,
                      mass: 0.85,
                      delay: hasFannedOut ? 0 : Math.abs(offset) * 0.085,
                    }}
                    style={{ zIndex: pose.zIndex }}
                    className={`absolute w-[78%] sm:w-[52%] md:w-[44%] lg:w-[39%] max-w-[540px] aspect-[16/10] ${
                      isFar ? "hidden lg:block" : ""
                    }`}
                  >
                    <div
                      className={`group relative w-full h-full rounded-2xl sm:rounded-3xl overflow-hidden bg-[#0d111a] transition-shadow duration-300 ${
                        isCenter
                          ? "border-2 border-[#facc15] shadow-[0_0_34px_rgba(234,179,8,0.42),0_24px_48px_rgba(0,0,0,0.65)]"
                          : "border border-[#eab308]/40 dark:border-[#fde68a]/35 shadow-[0_18px_36px_rgba(0,0,0,0.5)] hover:border-[#eab308]/80"
                      }`}
                    >
                      <button
                        type="button"
                        aria-label={
                          isCenter
                            ? `Open ${photo.title} in full view`
                            : `Show ${photo.title}`
                        }
                        onClick={() => {
                          if (didDragRef.current) return;
                          if (isCenter) {
                            setLightboxIndex(index);
                          } else {
                            setActiveIndex(index);
                          }
                        }}
                        className="absolute inset-0 w-full h-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15]"
                      >
                        <img
                          src={photo.src}
                          alt={photo.title}
                          draggable={false}
                          decoding="async"
                          className={`w-full h-full object-cover select-none pointer-events-none transition-transform duration-500 ${
                            isCenter ? "group-hover:scale-105" : ""
                          }`}
                        />

                        {/* Bottom dark gradient for sharp label contrast */}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent pointer-events-none" />

                        {/* Bottom Label Overlay matching mockup */}
                        <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4 md:p-5 pr-14 flex items-center gap-2 sm:gap-3 min-w-0">
                          <span
                            className={`flex-shrink-0 rounded-full flex items-center justify-center shadow-md ${
                              isCenter
                                ? "w-8 h-8 sm:w-10 sm:h-10 bg-white text-[#1a1203]"
                                : "w-7 h-7 sm:w-8 sm:h-8 bg-white/90 text-[#1a1203]"
                            }`}
                          >
                            <Icon
                              className={
                                isCenter
                                  ? "w-4 h-4 sm:w-5 sm:h-5"
                                  : "w-3.5 h-3.5 sm:w-4 sm:h-4"
                              }
                            />
                          </span>
                          <span
                            className={`font-semibold text-white truncate drop-shadow ${
                              isCenter
                                ? "text-sm sm:text-lg md:text-xl"
                                : "text-xs sm:text-sm"
                            }`}
                          >
                            {photo.title}
                          </span>
                        </div>
                      </button>

                      {isCenter && (
                        <button
                          type="button"
                          onClick={goNext}
                          aria-label="Next gallery photo"
                          className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 md:bottom-5 md:right-5 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/70 border border-[#eab308]/75 text-white hover:bg-[#eab308] hover:text-[#1a1203] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Bottom "View All Photos" CTA flanked by gold lines */}
          <motion.div
            initial={shouldReduceMotion ? undefined : { opacity: 0, y: 16 }}
            whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.45, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="mt-7 sm:mt-9 flex items-center justify-center gap-3 sm:gap-6"
          >
            <span
              aria-hidden="true"
              className="hidden sm:block h-px w-24 md:w-40 bg-gradient-to-r from-transparent to-[#eab308]/65"
            />
            <button
              type="button"
              onClick={() => setIsGridOpen(true)}
              className="group inline-flex items-center gap-2.5 px-6 sm:px-7 py-2.5 sm:py-3 rounded-full bg-base-100 dark:bg-[#0d111a] border border-[#eab308]/75 hover:bg-[#eab308] text-base-content hover:text-[#1a1203] font-bold text-xs sm:text-sm shadow-[0_0_24px_rgba(234,179,8,0.22)] transition-colors cursor-pointer"
            >
              <Images className="w-4 h-4 text-amber-700 dark:text-[#facc15] group-hover:text-[#1a1203] transition-colors" />
              <span>View All Photos</span>
              <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
            <span
              aria-hidden="true"
              className="hidden sm:block h-px w-24 md:w-40 bg-gradient-to-l from-transparent to-[#eab308]/65"
            />
          </motion.div>
        </div>

        {/* View All Photos Modal Grid */}
        <AnimatePresence>
          {isGridOpen && (
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="All gallery photos"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setIsGridOpen(false)}
              className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 sm:p-8"
            >
              <motion.div
                initial={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.94, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.95, y: 12 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-5xl max-h-[88vh] overflow-y-auto rounded-3xl bg-base-100 dark:bg-[#0d111a] border border-[#eab308]/35 p-5 sm:p-7 shadow-2xl"
              >
                <div className="flex items-center justify-between gap-4 mb-5">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-700 dark:text-[#facc15]">
                      Our Gallery
                    </p>
                    <h3 className="text-xl sm:text-2xl font-serif font-bold text-base-content">
                      All Photos ({GALLERY_PHOTOS.length})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsGridOpen(false)}
                    aria-label="Close all photos"
                    className="w-9 h-9 rounded-full bg-base-200 dark:bg-[#141b2b] border border-base-300 dark:border-[#283044] hover:bg-[#eab308] hover:text-[#1a1203] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                  {GALLERY_PHOTOS.map((photo, index) => {
                    const Icon = photo.icon;
                    return (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => {
                          setActiveIndex(index);
                          setLightboxIndex(index);
                        }}
                        className="group relative aspect-[4/3] rounded-2xl overflow-hidden border border-base-300 dark:border-[#283044] hover:border-[#eab308]/75 text-left cursor-pointer"
                      >
                        <img
                          src={photo.src}
                          alt={photo.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-white text-[#1a1203] flex items-center justify-center flex-shrink-0">
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <span className="text-xs sm:text-sm font-semibold text-white truncate">
                            {photo.title}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Full-Screen Lightbox Viewer */}
        <AnimatePresence>
          {lightboxPhoto && (
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={lightboxPhoto.title}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setLightboxIndex(null)}
              className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4 sm:p-8"
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close gallery viewer"
                className="absolute top-4 right-4 sm:top-6 sm:right-6 w-10 h-10 rounded-full bg-white/10 hover:bg-[#eab308] text-white hover:text-[#1a1203] border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((prev) =>
                    prev === null ? null : (prev - 1 + total) % total,
                  );
                }}
                aria-label="Previous photo"
                className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/10 hover:bg-[#eab308] text-white hover:text-[#1a1203] border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((prev) =>
                    prev === null ? null : (prev + 1) % total,
                  );
                }}
                aria-label="Next photo"
                className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/10 hover:bg-[#eab308] text-white hover:text-[#1a1203] border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              <motion.div
                key={lightboxPhoto.id}
                initial={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="max-w-4xl w-full flex flex-col items-center gap-3"
              >
                <img
                  src={lightboxPhoto.src}
                  alt={lightboxPhoto.title}
                  className="max-h-[75vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl border border-[#eab308]/35"
                />
                <div className="text-center">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#facc15]">
                    {lightboxPhoto.subtitle}
                  </p>
                  <p className="text-lg sm:text-xl font-serif font-bold text-white mt-0.5">
                    {lightboxPhoto.title}
                  </p>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <GoldWaveDivider />
      </section>
    </MotionConfig>
  );
}
