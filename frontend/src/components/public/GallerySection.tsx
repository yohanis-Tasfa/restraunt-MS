import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { X, ChevronLeft, ChevronRight, Expand } from "lucide-react";
import { menuApi, type MenuItem } from "../../api/menu";
import heroEthiopianHall from "../../assets/hero-ethiopian-hall.jpg";
import restaurantInterior from "../../assets/reartaunt image.png";

interface GalleryPhoto {
  id: string;
  src: string;
  title: string;
  subtitle: string;
}

export default function GallerySection() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  // Reuses the already-cached menu query — no extra network request
  const { data: rawItems } = useQuery({
    queryKey: ["public-menu-items"],
    queryFn: () => menuApi.getMenuItems({ isAvailable: true }),
    staleTime: 60_000,
  });

  const photos = useMemo<GalleryPhoto[]>(() => {
    const curated: GalleryPhoto[] = [
      {
        id: "dining-hall",
        src: heroEthiopianHall,
        title: "Main Dining Hall",
        subtitle: "Atmosphere",
      },
    ];

    const items: MenuItem[] = Array.isArray(rawItems) ? rawItems : [];
    const seenCategories = new Set<string>();
    const dishPhotos: GalleryPhoto[] = [];

    // First pass: pick one dish photo per category for visual variety
    for (const item of items) {
      if (dishPhotos.length >= 4) break;
      if (!item.image) continue;
      const catKey = item.category?.id || item.category?.name || item.id;
      if (seenCategories.has(catKey)) continue;
      seenCategories.add(catKey);
      dishPhotos.push({
        id: item.id,
        src: item.image,
        title: item.name,
        subtitle: item.category?.name || "From Our Kitchen",
      });
    }

    // Second pass: top up from remaining menu images if fewer than 4 categories had photos
    if (dishPhotos.length < 4) {
      const usedIds = new Set(dishPhotos.map((p) => p.id));
      for (const item of items) {
        if (dishPhotos.length >= 4) break;
        if (!item.image || usedIds.has(item.id)) continue;
        usedIds.add(item.id);
        dishPhotos.push({
          id: item.id,
          src: item.image,
          title: item.name,
          subtitle: item.category?.name || "From Our Kitchen",
        });
      }
    }

    // Top up with the real restaurant interior photo if fewer than 4 dish photos are available
    if (dishPhotos.length < 4) {
      dishPhotos.push({
        id: "interior",
        src: restaurantInterior,
        title: "Warm Interior",
        subtitle: "Dining Experience",
      });
    }

    return [...curated, ...dishPhotos.slice(0, 4)];
  }, [rawItems]);

  const activePhoto = activeIndex !== null ? photos[activeIndex] : null;

  useEffect(() => {
    if (activeIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveIndex(null);
      } else if (e.key === "ArrowRight") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev + 1) % photos.length,
        );
      } else if (e.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + photos.length) % photos.length,
        );
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIndex, photos.length]);

  const showPrev = () => {
    setActiveIndex((prev) =>
      prev === null ? null : (prev - 1 + photos.length) % photos.length,
    );
  };

  const showNext = () => {
    setActiveIndex((prev) =>
      prev === null ? null : (prev + 1) % photos.length,
    );
  };

  return (
    <section
      id="gallery"
      aria-labelledby="gallery-heading"
      className="py-16 sm:py-20 scroll-mt-20 relative overflow-hidden bg-base-200/50 dark:bg-[#0d111a] text-base-content border-t border-base-300 dark:border-[#283044]"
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
            A Taste of Our{" "}
            <span className="text-amber-700 dark:text-[#eab308]">Atmosphere</span>
          </h2>
          <p className="text-sm sm:text-base text-base-content/70 leading-relaxed">
            Step inside our dining hall and take a look at dishes prepared fresh
            from our kitchen every day.
          </p>
        </div>

        {/* Balanced Bento Grid */}
        <div
          className={
            photos.length === 2
              ? "grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5"
              : photos.length === 3
                ? "grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5"
                : photos.length === 4
                  ? "grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
                  : "grid grid-cols-2 lg:grid-cols-4 lg:grid-rows-2 gap-3 sm:gap-4"
          }
        >
          {photos.map((photo, index) => {
            const isFeatured = index === 0 && photos.length >= 5;
            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`View ${photo.title}`}
                className={`group relative overflow-hidden rounded-2xl border border-base-300 dark:border-[#283044] bg-base-200 dark:bg-[#141b2b] text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#eab308] ${
                  isFeatured
                    ? "col-span-2 lg:row-span-2 aspect-[16/10] lg:aspect-auto lg:min-h-[420px]"
                    : photos.length === 2
                      ? "aspect-[16/10]"
                      : "aspect-[4/3]"
                }`}
              >
                <img
                  src={photo.src}
                  alt={photo.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-80 group-hover:opacity-95 transition-opacity" />

                <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/50 backdrop-blur-sm border border-white/20 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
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
      </div>

      {/* Lightbox Modal */}
      {activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
          onClick={() => setActiveIndex(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
        >
          <button
            type="button"
            onClick={() => setActiveIndex(null)}
            aria-label="Close gallery viewer"
            className="absolute top-4 right-4 sm:top-6 sm:right-6 w-10 h-10 rounded-full bg-white/10 hover:bg-[#eab308] text-white hover:text-[#1a1203] border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {photos.length > 1 && (
            <>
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
            </>
          )}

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
    </section>
  );
}
