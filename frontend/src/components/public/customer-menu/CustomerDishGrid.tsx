import { Loader2, Plus, Utensils } from "lucide-react";
import type { MenuItem } from "../../../api/menu";

interface CustomerDishGridProps {
  isLoadingMenu: boolean;
  filteredItems: MenuItem[];
  onSelectItem: (item: MenuItem) => void;
}

export function CustomerDishGrid({
  isLoadingMenu,
  filteredItems,
  onSelectItem,
}: CustomerDishGridProps) {
  if (isLoadingMenu) {
    return (
      <div className="text-center py-16 text-gray-500 dark:text-white/60 space-y-3">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-amber-700 dark:text-[#eab308]" />
        <p className="text-sm">Loading delicious food...</p>
      </div>
    );
  }

  if (filteredItems.length === 0) {
    return (
      <div className="text-center py-16 bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] rounded-3xl p-8 max-w-md mx-auto">
        <Utensils className="w-10 h-10 mb-2 mx-auto text-amber-700/60 dark:text-[#eab308]/60" />
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
          No dishes found
        </h3>
        <p className="text-xs text-gray-500 dark:text-white/60">
          Try searching for another dish or choose a different category.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4 md:gap-5">
      {filteredItems.map((item: MenuItem) => (
        <div
          key={item.id}
          onClick={() => onSelectItem(item)}
          className="group bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] hover:border-amber-500/70 dark:hover:border-[#eab308]/70 rounded-xl sm:rounded-2xl overflow-hidden shadow-sm sm:shadow-md dark:shadow-lg transition-all duration-200 hover:-translate-y-1 cursor-pointer flex flex-col active:scale-[0.98]"
        >
          <div className="relative aspect-[4/3] sm:h-36 md:h-40 overflow-hidden bg-gray-100 dark:bg-black/40">
            {item.image ? (
              <img
                src={item.image}
                alt={item.name}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-gray-400 dark:text-white/40">
                <Utensils className="w-8 h-8 sm:w-10 sm:h-10" />
              </div>
            )}
            {item.category && (
              <span className="absolute top-2 left-2 px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-black/75 backdrop-blur-md text-white border border-white/20">
                {item.category.name}
              </span>
            )}
          </div>

          <div className="p-2.5 sm:p-3 md:p-3.5 flex-1 flex flex-col justify-between space-y-1.5 sm:space-y-2.5">
            <div>
              <h3
                className="font-bold text-xs sm:text-sm md:text-base text-gray-900 dark:text-white group-hover:text-amber-700 dark:group-hover:text-[#eab308] transition-colors line-clamp-1"
                title={item.name}
              >
                {item.name}
              </h3>
              {item.description && (
                <p className="text-[11px] sm:text-xs text-gray-500 dark:text-white/60 line-clamp-1 mt-0.5 hidden xs:block">
                  {item.description}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-1 gap-1">
              <span className="text-xs sm:text-sm md:text-base font-extrabold text-amber-700 dark:text-[#eab308] truncate">
                {Number(item.price ?? item.variants?.[0]?.price ?? 0).toFixed(2)} ETB
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectItem(item);
                }}
                className="px-2 xs:px-3 py-1 sm:py-1.5 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold text-xs rounded-lg sm:rounded-xl transition-all shadow-xs flex items-center justify-center gap-1 cursor-pointer active:scale-95 flex-shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden xs:inline">Add</span>
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
