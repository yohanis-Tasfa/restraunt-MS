import { useState, useEffect } from "react";
import { X, ChevronLeft, ChevronRight, Expand, PartyPopper, ArrowRight } from "lucide-react";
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
  layoutClass: string;
}

const GALLERY_PHOTOS: GalleryPhoto[] = [
  {
    id: "exterior",
    src: galleryExterior,
    title: "Restaurant Exterior",
    subtitle: "Our Venue",
    layoutClass: "col-span-2 lg:row-span-2 aspect-[16/10] lg:aspect-auto lg:min-h-[440px]",
  },
  {
    id: "dining-guests",
    src: galleryDiningGuests,
    title: "Guests & Dining Moments",
    subtitle: "Community",
    layoutClass: "col-span-2 aspect-[16/9] lg:aspect-[2/1]",
  },
  {
    id: "dining-hall",
    src: heroEthiopianHall,
    title: "Main Dining Hall",
    subtitle: "Atmosphere",
    layoutClass: "aspect-[4/3]",
  },
  {
    id: "interior",
    src: restaurantInterior,
    title: "Warm Interior",
    subtitle: "Inside the Space",
    layoutClass: "aspect-[4/3]",
  },
];

export default function GallerySection() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const activePhoto = activeIndex !== null ? GALLERY_PHOTOS[activeIndex] : null;

  useEffect(() => {
    if (activeIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveIndex(null);
      } else if (e.key === "ArrowRight") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev + 1) % GALLERY_PHOTOS.length,
        );
      } else if (e.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + GALLERY_PHOTOS.length) % GALLERY_PHOTOS.length,
        );
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIndex]);

  const showPrev = () => {
    setActiveIndex((prev) =>
      prev === null
        ? null
        : (prev - 1 + GALLERY_PHOTOS.length) % GALLERY_PHOTOS.length,
    );
  };

  const showNext = () => {
    setActiveIndex((prev) =>
      prev === null ? null : (prev + 1) % GALLERY_PHOTOS.length,
    );
  };

  return (
    <section
      id="gallery"
      aria-labelledby="gallery-heading"
      className="py-16 sm:py-20 pb-20 sm:pb-24 scroll-mt-20 relative overflow-hidden bg-base-200/50 dark:bg-[#0d111a] text-base-content"
    >
      <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
          <div className="inline-flex items-center px-3.5 py-1 border border-[#eab308]/35 bg-[#eab308]/10 rounded-full mb-3">
            <span className="font-bold text-[11px] uppercase tracking-[0.2em] text-amber-700 dark:text-[#eab308]">
              Gallery
            </span>
          </div>
          <h2
            id="gallery-heading"
            className="text-3xl md:text-5xl font-serif font-bold tracking-tight text-base-content mb-3"
          >
            Inside Our{" "}
            <span className="text-amber-700 dark:text-[#eab308]">Space</span>
          </h2>
          <p className="text-sm sm:text-base text-base-content/70 leading-relaxed">
            Explore our exterior, welcoming interior, and moments shared around
            the table.
          </p>
        </div>

        {/* Balanced 4-Photo Venue Bento Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 lg:grid-rows-2 gap-3 sm:gap-4">
          {GALLERY_PHOTOS.map((photo, index) => {
            const isFeatured = index === 0;
            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`View ${photo.title}`}
                className={`group relative overflow-hidden rounded-2xl border border-base-300 dark:border-[#283044] bg-base-200 dark:bg-[#141b2b] text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#eab308] ${photo.layoutClass}`}
              >
                <img
                  src={photo.src}
                  alt={photo.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-80 group-hover:opacity-95 transition-opacity" />

                <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 border border-white/20 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Expand className="w-3.5 h-3.5" />
                </div>

                <div className="absolute bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4">
                  <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.16em] text-[#facc15]">
                    {photo.subtitle}
                  </p>
                  <p
                    className={`font-serif font-bold text-white leading-tight mt-0.5 line-clamp-1 ${
                      isFeatured ? "text-lg sm:text-2xl" : "text-sm sm:text-base"
                    }`}
                  >
                    {photo.title}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Private Events & Celebrations Callout */}
        <div className="mt-5 sm:mt-6 rounded-2xl p-4 sm:p-5 bg-base-100 dark:bg-[#141b2b] border border-base-300 dark:border-[#283044] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-amber-500/10 dark:bg-[#eab308]/10 border border-amber-500/25 dark:border-[#eab308]/35 flex items-center justify-center text-amber-700 dark:text-[#eab308]">
              <PartyPopper className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-base-content">
                Birthdays, Group Dinners &amp; Private Events
              </h3>
              <p className="text-xs sm:text-sm text-base-content/70">
                Celebrating something special? Contact our team to plan your
                table setup and dining experience.
              </p>
            </div>
          </div>
          <a
            href="#contact"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold text-xs sm:text-sm transition-colors flex-shrink-0 shadow-sm"
          >
            <span>Plan an Event</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Lightbox Modal */}
      {activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
          onClick={() => setActiveIndex(null)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 sm:p-8"
        >
          <button
            type="button"
            onClick={() => setActiveIndex(null)}
            aria-label="Close gallery viewer"
            className="absolute top-4 right-4 sm:top-6 sm:right-6 w-10 h-10 rounded-full bg-white/10 hover:bg-[#eab308] text-white hover:text-[#1a1203] border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              showPrev();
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
              showNext();
            }}
            aria-label="Next photo"
            className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/10 hover:bg-[#eab308] text-white hover:text-[#1a1203] border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full flex flex-col items-center gap-3"
          >
            <img
              src={activePhoto.src}
              alt={activePhoto.title}
              className="max-h-[75vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl border border-white/15"
            />
            <div className="text-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#eab308]">
                {activePhoto.subtitle}
              </p>
              <p className="text-lg sm:text-xl font-serif font-bold text-white mt-0.5">
                {activePhoto.title}
              </p>
            </div>
          </div>
        </div>
      )}
      <GoldWaveDivider />
    </section>
  );
}
