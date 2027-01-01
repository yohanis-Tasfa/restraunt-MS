import { Plus, Search, Upload } from "lucide-react";
import type { MenuCategory } from "../../api/menu";

interface MenuStatsAndToolbarProps {
  totalItems: number;
  categories: MenuCategory[];
  categoryCounts: Map<string, number>;
  activeItems: number;
  lowStockInventoryCount: number;
  outOfStockItems: number;
  isDemoMode: boolean;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  selectedCategory: string;
  setSelectedCategory: (value: string) => void;
  isBulkMode: boolean;
  onEnterBulkMode: () => void;
  onExitBulkMode: () => void;
  selectedCount: number;
  allFilteredSelected: boolean;
  onToggleSelectAll: () => void;
  onBulkAvailability: (isAvailable: boolean) => void;
  onBulkCategoryChange: (categoryId: string) => void;
  onBulkDelete: () => void;
  isImporting: boolean;
  onImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onNewItem: () => void;
}

export function MenuStatsAndToolbar({
  totalItems,
  categories,
  categoryCounts,
  activeItems,
  lowStockInventoryCount,
  outOfStockItems,
  isDemoMode,
  searchQuery,
  setSearchQuery,
  selectedCategory,
  setSelectedCategory,
  isBulkMode,
  onEnterBulkMode,
  onExitBulkMode,
  selectedCount,
  allFilteredSelected,
  onToggleSelectAll,
  onBulkAvailability,
  onBulkCategoryChange,
  onBulkDelete,
  isImporting,
  onImport,
  onNewItem,
}: MenuStatsAndToolbarProps) {
  return (
    <>
      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white dark:bg-[#0d111a] rounded-lg p-4 border border-gray-200 dark:border-[#283044]">
          <div className="text-2xl font-bold text-gray-900 dark:text-white">
            {totalItems}
          </div>
          <div className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            {categories.length} categories
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Total items
          </div>
        </div>
        <div className="bg-white dark:bg-[#0d111a] rounded-lg p-4 border border-gray-200 dark:border-[#283044]">
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {activeItems}
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Active
          </div>
        </div>
        <div className="bg-white dark:bg-[#0d111a] rounded-lg p-4 border border-gray-200 dark:border-[#283044]">
          <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
            {lowStockInventoryCount}
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Low stock ingredients
          </div>
          <div className="text-xs text-gray-400 dark:text-gray-500 mt-1">
            {isDemoMode ? "Sample inventory alert" : "From live inventory"}
          </div>
        </div>
        <div className="bg-white dark:bg-[#0d111a] rounded-lg p-4 border border-gray-200 dark:border-[#283044]">
          <div className="text-2xl font-bold text-red-600 dark:text-red-400">
            {outOfStockItems}
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Unavailable
          </div>
        </div>
      </div>

      {/* Search and Category Filters */}
      <div className="bg-white dark:bg-[#0d111a] rounded-lg border border-gray-200 dark:border-[#283044] p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
            <input
              type="text"
              placeholder="Search dish..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg text-sm focus:ring-2 focus:ring-amber-500 focus:border-transparent placeholder-gray-400 dark:placeholder-gray-500"
            />
          </div>

          {/* Category Filter Dropdown */}
          <div className="relative w-full md:w-64">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] rounded-lg text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:border-transparent appearance-none bg-white dark:bg-[#141b2b] pr-8"
            >
              <option
                value="all"
                className="text-gray-900 dark:text-white bg-white dark:bg-[#0d111a]"
              >
                All Categories ({totalItems})
              </option>
              {categories.map((cat) => (
                <option
                  key={cat.id}
                  value={cat.id}
                  className="text-gray-900 dark:text-white bg-white dark:bg-[#0d111a]"
                >
                  {cat.name} ({categoryCounts.get(cat.id) || 0})
                </option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
              <svg
                className="w-4 h-4 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            {isBulkMode ? (
              <button
                onClick={onExitBulkMode}
                className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-[#141b2b] border border-gray-300 dark:border-[#283044] rounded-lg hover:bg-gray-50 dark:hover:bg-[#1e273b] font-medium cursor-pointer"
              >
                Cancel
              </button>
            ) : (
              <button
                onClick={onEnterBulkMode}
                className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-[#141b2b] border border-gray-300 dark:border-[#283044] rounded-lg hover:bg-gray-50 dark:hover:bg-[#1e273b] font-medium cursor-pointer"
              >
                Select
              </button>
            )}
            <label
              className={`flex items-center gap-2 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-[#141b2b] border border-gray-300 dark:border-[#283044] rounded-lg hover:bg-gray-50 dark:hover:bg-[#1e273b] cursor-pointer font-medium ${isImporting ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              <Upload className="w-4 h-4" />
              <span className="hidden sm:inline">
                {isImporting ? "Importing..." : "Import"}
              </span>
              <input
                type="file"
                className="hidden"
                accept=".csv,.json"
                onChange={onImport}
                disabled={isImporting}
              />
            </label>
            <button
              onClick={onNewItem}
              className="flex items-center gap-2 px-4 py-2 text-sm bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg whitespace-nowrap cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" />
              New Item
            </button>
          </div>
        </div>
      </div>

      {/* Bulk Actions Toolbar */}
      {isBulkMode && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={allFilteredSelected}
                onChange={onToggleSelectAll}
                className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-gray-700">
                {selectedCount} selected
              </span>
            </div>

            {selectedCount > 0 && (
              <>
                <div className="h-6 w-px bg-gray-300" />
                <button
                  onClick={() => onBulkAvailability(true)}
                  className="px-3 py-1.5 text-sm bg-amber-600 text-white rounded-lg hover:bg-amber-700"
                >
                  Mark Available
                </button>
                <button
                  onClick={() => onBulkAvailability(false)}
                  className="px-3 py-1.5 text-sm bg-gray-500 text-white rounded-lg hover:bg-gray-600"
                >
                  Mark Unavailable
                </button>

                <select
                  onChange={(e) => {
                    if (e.target.value) {
                      onBulkCategoryChange(e.target.value);
                    }
                  }}
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg bg-white"
                  defaultValue=""
                >
                  <option value="">Move to Category...</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>

                <button
                  onClick={onBulkDelete}
                  className="px-3 py-1.5 text-sm bg-red-500 text-white rounded-lg hover:bg-red-600"
                >
                  Delete Selected
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
