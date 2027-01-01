import { useState } from 'react';
import {
  MoreVertical,
  Edit,
  Trash2,
  Copy,
  Eye,
  EyeOff,
  ChevronUp,
  ChevronDown,
  Utensils,
  Layers,
} from 'lucide-react';
import type { MenuItem } from '../../api/menu';

interface MenuItemCardProps {
  item: MenuItem;
  isSelected: boolean;
  isBulkMode: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onManageOptions: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onToggleAvailability: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
}

export default function MenuItemCard({
  item,
  isSelected,
  isBulkMode,
  onSelect,
  onEdit,
  onManageOptions,
  onDelete,
  onDuplicate,
  onToggleAvailability,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
}: MenuItemCardProps) {
  const [showMenu, setShowMenu] = useState(false);

  return (
    <div
      className={`bg-white dark:bg-surface rounded-lg overflow-hidden border-2 hover:shadow-lg transition-all group ${
        isSelected ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-200 dark:border-line'
      }`}
    >
      {/* Image */}
      <div className="relative aspect-[4/3] bg-gradient-to-br from-orange-100 to-orange-50 dark:from-black/40 dark:to-black/80 overflow-hidden">
        {item.image ? (
          <img
            src={item.image}
            alt={item.name}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-300 dark:text-gray-600">
            <Utensils className="w-12 h-12" />
          </div>
        )}

        {/* Selection Checkbox (Bulk Mode) */}
        {isBulkMode && (
          <div className="absolute top-2 left-2">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={onSelect}
              className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500 cursor-pointer"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}

        {/* Actions */}
        {!isBulkMode && (
          <>
            <div className="absolute bottom-2 right-2 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              {canMoveUp && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveUp?.();
                  }}
                  className="p-1.5 bg-white dark:bg-surface-raised rounded-lg shadow-lg hover:bg-gray-50 dark:hover:bg-surface-hover cursor-pointer"
                  title="Move up"
                >
                  <ChevronUp className="w-4 h-4 text-gray-600 dark:text-gray-300" />
                </button>
              )}
              {canMoveDown && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveDown?.();
                  }}
                  className="p-1.5 bg-white dark:bg-surface-raised rounded-lg shadow-lg hover:bg-gray-50 dark:hover:bg-surface-hover cursor-pointer"
                  title="Move down"
                >
                  <ChevronDown className="w-4 h-4 text-gray-600 dark:text-gray-300" />
                </button>
              )}
            </div>

            <div className="absolute top-2 right-2">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="p-2 bg-white dark:bg-surface-raised rounded-lg shadow-lg hover:bg-gray-50 dark:hover:bg-surface-hover cursor-pointer"
              >
                <MoreVertical className="w-4 h-4 text-gray-600 dark:text-gray-300" />
              </button>

              {showMenu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
                  <div className="absolute top-full right-0 mt-1 w-48 bg-white dark:bg-surface-raised rounded-lg shadow-xl border border-gray-200 dark:border-line py-1 z-20">
                    <button
                      onClick={() => {
                        onEdit();
                        setShowMenu(false);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-surface-hover flex items-center gap-2 cursor-pointer"
                    >
                      <Edit className="w-4 h-4" />
                      Edit dish
                    </button>
                    <button
                      onClick={() => {
                        onManageOptions();
                        setShowMenu(false);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-surface-hover flex items-center gap-2 cursor-pointer"
                    >
                      <Layers className="w-4 h-4" />
                      Variants & Addons
                    </button>
                    <button
                      onClick={() => {
                        onToggleAvailability();
                        setShowMenu(false);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-surface-hover flex items-center gap-2 cursor-pointer"
                    >
                      {item.isAvailable ? (
                        <>
                          <EyeOff className="w-4 h-4" />
                          Mark unavailable
                        </>
                      ) : (
                        <>
                          <Eye className="w-4 h-4" />
                          Mark available
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => {
                        onDuplicate();
                        setShowMenu(false);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-surface-hover flex items-center gap-2 cursor-pointer"
                    >
                      <Copy className="w-4 h-4" />
                      Duplicate
                    </button>
                    <hr className="my-1 border-gray-100 dark:border-line" />
                    <button
                      onClick={() => {
                        onDelete();
                        setShowMenu(false);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </button>
                  </div>
                </>
              )}
            </div>
          </>
        )}

        {!item.isAvailable && !isBulkMode && (
          <div className="absolute top-2 left-2">
            <span className="px-2 py-1 bg-red-500 text-white text-xs font-medium rounded">
              Unavailable
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 bg-white dark:bg-surface">
        <h3 className="font-semibold text-gray-900 dark:text-white text-base mb-1 flex items-center gap-1.5">
          {item.name}
          {item.isVegetarian && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 font-medium">
              Veg
            </span>
          )}
          {item.isSpicy && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400 font-medium">
              Spicy
            </span>
          )}
        </h3>

        {item.description && (
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-3 line-clamp-2">
            {item.description}
          </p>
        )}

        <div className="mb-3 flex items-center justify-between gap-2 flex-wrap">
          {item.category && (
            <span className="inline-block px-2 py-1 text-xs bg-gray-100 dark:bg-surface-raised text-gray-700 dark:text-gray-300 rounded border border-transparent dark:border-line">
              {item.category.name}
            </span>
          )}
          <button
            type="button"
            onClick={onManageOptions}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded bg-amber-50 dark:bg-surface-hover text-amber-700 dark:text-brand hover:bg-amber-100 dark:hover:bg-line transition-colors cursor-pointer"
          >
            <Layers className="w-3 h-3" />
            {(item.variants?.length || 0) + (item.addons?.length || 0) > 0
              ? `${item.variants?.length || 0}V / ${item.addons?.length || 0}A`
              : 'Options'}
          </button>
        </div>

        <div className="text-lg font-extrabold text-amber-600 dark:text-brand">
          Br {item.price.toFixed(2)}
        </div>
      </div>
    </div>
  );
}
