import { motion, useReducedMotion } from "framer-motion";
import { Plus, Leaf, Flame, Utensils } from "lucide-react";

export interface MenuVariant {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
}

export interface MenuAddon {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
}

export interface MenuCardItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  image?: string;
  category?: {
    id: string;
    name: string;
  };
  isAvailable: boolean;
  isVegetarian?: boolean;
  isSpicy?: boolean;
  variants?: MenuVariant[];
  addons?: MenuAddon[];
}

interface MenuCard3DProps {
  item: MenuCardItem;
  index: number;
  revealState: "hidden" | "visible";
  replayDelay?: boolean;
  formatPrice: (price?: number | string | null) => string;
  onOpen: (item: MenuCardItem) => void;
}

interface CardCustom {
  index: number;
  replayDelay: boolean;
}

const CARD_VARIANTS = {
  hidden: ({ index }: CardCustom) => ({
    opacity: 0,
    y: 36,
    rotateX: 16,
    rotateY: index % 2 === 0 ? -7 : 7,
    scale: 0.93,
  }),
  visible: ({ index, replayDelay }: CardCustom) => ({
    opacity: 1,
    y: 0,
    rotateX: 0,
    rotateY: 0,
    scale: 1,
    transition: {
      duration: 0.55,
      delay: replayDelay ? Math.min(index, 7) * 0.07 : 0,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  }),
};

export default function MenuCard3D({
  item,
  index,
  revealState,
  replayDelay = true,
  formatPrice,
  onOpen,
}: MenuCard3DProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      custom={{ index, replayDelay }}
      variants={shouldReduceMotion ? undefined : CARD_VARIANTS}
      initial={shouldReduceMotion ? undefined : "hidden"}
      animate={shouldReduceMotion ? undefined : revealState}
      style={{ perspective: 1100 }}
      className="h-full"
    >
      <motion.article
        onClick={() => onOpen(item)}
        whileHover={shouldReduceMotion ? undefined : { y: -3 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="group relative h-full rounded-2xl overflow-hidden bg-base-100 dark:bg-[#141b2b] border border-base-300 dark:border-[#283044] hover:border-base-content/20 dark:hover:border-white/25 transition-all duration-200 shadow-sm hover:shadow-lg dark:shadow-none flex flex-col cursor-pointer"
      >
        {/* Image Wrapper */}
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-base-300/40 dark:bg-[#0d111a]">
          {item.image ? (
            <img
              src={item.image}
              alt={item.name}
              loading="lazy"
              decoding="async"
              draggable={false}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 pointer-events-none select-none"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#eab308]/15 to-base-300/60 dark:to-[#1e273b] flex items-center justify-center text-base-content/35">
              <Utensils className="w-9 h-9" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-60 pointer-events-none" />

          {/* Category Badge */}
          {item.category && (
            <span className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 z-10 px-2 py-0.5 bg-black/75 backdrop-blur-sm rounded-full border border-white/15 text-[9px] sm:text-[10px] font-semibold text-white shadow-md pointer-events-none">
              {item.category.name}
            </span>
          )}

          {/* Dietary Badges */}
          {(item.isVegetarian || item.isSpicy) && (
            <div className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 z-10 flex flex-col items-end gap-1 pointer-events-none">
              {item.isVegetarian && (
                <span className="px-1.5 sm:px-2 py-0.5 bg-emerald-600/90 text-white rounded-full font-bold text-[9px] sm:text-[10px] inline-flex items-center gap-0.5 sm:gap-1 shadow-md backdrop-blur-sm">
                  <Leaf className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                  <span className="hidden sm:inline">Fasting</span>
                </span>
              )}
              {item.isSpicy && (
                <span className="px-1.5 sm:px-2 py-0.5 bg-red-600/90 text-white rounded-full font-bold text-[9px] sm:text-[10px] inline-flex items-center gap-0.5 sm:gap-1 shadow-md backdrop-blur-sm">
                  <Flame className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                  <span className="hidden sm:inline">Spicy</span>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Card Body */}
        <div className="p-3 sm:p-4 flex flex-col flex-1 gap-1.5">
          <h3
            className="text-sm sm:text-base font-bold text-base-content line-clamp-1"
            title={item.name}
          >
            {item.name}
          </h3>

          {item.description && (
            <p
              className="text-[11px] sm:text-xs text-base-content/65 line-clamp-1 leading-relaxed"
              title={item.description}
            >
              {item.description}
            </p>
          )}

          {/* Price & Add Button */}
          <div className="mt-auto pt-2 flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm md:text-base font-extrabold text-amber-700 dark:text-[#eab308] whitespace-nowrap">
              {formatPrice(item.price)}
            </span>
            <motion.button
              type="button"
              whileTap={shouldReduceMotion ? undefined : { scale: 0.92 }}
              onClick={(e) => {
                e.stopPropagation();
                onOpen(item);
              }}
              aria-label={`Add ${item.name} to order`}
              className="inline-flex items-center justify-center gap-1 px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold text-xs rounded-xl transition-colors cursor-pointer shadow-sm flex-shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </motion.button>
          </div>
        </div>
      </motion.article>
    </motion.div>
  );
}
