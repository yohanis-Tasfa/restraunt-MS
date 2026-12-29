import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Upload } from "lucide-react";
import { menuApi } from "../api/menu";
import inventoryApi from "../api/inventory";
import { useDemoModeStore } from "../store/demoModeStore";
import MenuItemCard from "../components/menu/MenuItemCard";
import MenuItemModal from "../components/menu/MenuItemModal";
import VariantsAddonsModal from "../components/menu/VariantsAddonsModal";
import type {
  MenuItem,
  CreateMenuItemInput,
  UpdateMenuItemInput,
} from "../api/menu";
import { useAuthStore } from "../store/authStore";
import toast from "react-hot-toast";

export default function MenuManagementPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [managingOptionsItem, setManagingOptionsItem] =
    useState<MenuItem | null>(null);
  const [isCreatingCategories, setIsCreatingCategories] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [isBulkMode, setIsBulkMode] = useState(false);
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const { isDemoMode } = useDemoModeStore();

  const { data: inventoryData } = useQuery({
    queryKey: ["menu-low-stock-count", user?.branch?.id],
    queryFn: () =>
      inventoryApi.getAll({
        branchId: user?.branch?.id,
        lowStock: true,
        limit: 100,
      }),
    enabled: !!user?.branch?.id && !isDemoMode,
  });

  const lowStockInventoryCount = isDemoMode
    ? 2
    : (inventoryData?.items?.length ?? 0);

  const {
    data: categories = [],
    isLoading: isLoadingCategories,
    isError: isCategoriesError,
    refetch: refetchCategories,
  } = useQuery({
    queryKey: ["categories", user?.restaurant?.id],
    queryFn: () => menuApi.getCategories(user?.restaurant?.id),
    staleTime: 60_000,
    retry: 3,
  });

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["menuItems", user?.restaurant?.id],
    queryFn: () =>
      menuApi.getMenuItems({
        restaurantId: user?.restaurant?.id,
        limit: 500,
      }),
    staleTime: 60_000,
    retry: 3,
  });

  const createMutation = useMutation({
    mutationFn: (data: CreateMenuItemInput) => {
      console.log("Creating menu item with data:", data);
      return menuApi.createMenuItem(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menuItems"] });
      toast.success("Menu item created successfully");
      setIsCreateModalOpen(false);
    },
    onError: (error: any) => {
      console.error("Failed to create menu item:", error);
      toast.error(
        error.response?.data?.message || "Failed to create menu item",
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateMenuItemInput }) =>
      menuApi.updateMenuItem(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menuItems"] });
      toast.success("Menu item updated successfully");
      setEditingItem(null);
    },
    onError: (error: any) => {
      toast.error(
        error?.response?.data?.message || "Failed to update menu item",
      );
    },
  });

  const toggleAvailabilityMutation = useMutation({
    mutationFn: ({ id, isAvailable }: { id: string; isAvailable: boolean }) =>
      menuApi.toggleMenuItemAvailability(id, isAvailable),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menuItems"] });
      toast.success("Availability updated");
    },
    onError: () => {
      toast.error("Failed to update availability");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => menuApi.deleteMenuItem(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menuItems"] });
      toast.success("Menu item deleted successfully");
    },
    onError: (error: any) => {
      const message =
        error.response?.data?.message || "Failed to delete menu item";
      if (message.includes("order history")) {
        toast.error(
          "Cannot delete item with order history. Mark as unavailable instead.",
        );
      } else {
        toast.error(message);
      }
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: (item: MenuItem) => {
      const { id, category, variants, addons, ...duplicateData } = item;
      return menuApi.createMenuItem({
        ...duplicateData,
        name: `${item.name} (Copy)`,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menuItems"] });
      toast.success("Menu item duplicated successfully");
    },
    onError: () => {
      toast.error("Failed to duplicate menu item");
    },
  });

  // Create sample categories
  const createSampleCategories = async () => {
    if (!user?.restaurant.id) {
      toast.error("Restaurant ID not found");
      return;
    }

    setIsCreatingCategories(true);
    const sampleCategories = [
      {
        name: "Traditional Meat (Tibs & Kitfo)",
        description:
          "Authentic Ethiopian meat dishes prepared with niter kibbeh and spices",
        sortOrder: 1,
        restaurantId: user.restaurant.id,
        isActive: true,
      },
      {
        name: "Fasting & Veggie (Tsom)",
        description:
          "Traditional Ethiopian vegan and fasting-friendly stews, shiro, and beyaynetu",
        sortOrder: 2,
        restaurantId: user.restaurant.id,
        isActive: true,
      },
      {
        name: "Burgers",
        description: "Single, double, special, chicken, and fasting burgers",
        sortOrder: 3,
        restaurantId: user.restaurant.id,
        isActive: true,
      },
      {
        name: "Pizza",
        description: "Special, beef, chicken, tuna, and vegetable pizzas",
        sortOrder: 4,
        restaurantId: user.restaurant.id,
        isActive: true,
      },
      {
        name: "Sandwiches, Shawarma & Wraps",
        description: "Shawarma, burritos, sandwiches, sambusas, and chips",
        sortOrder: 5,
        restaurantId: user.restaurant.id,
        isActive: true,
      },
      {
        name: "Breakfast",
        description:
          "Chechebsa, special foul, enkulal firfir, and morning favorites",
        sortOrder: 6,
        restaurantId: user.restaurant.id,
        isActive: true,
      },
      {
        name: "Hot Drinks",
        description:
          "Buna, macchiato, latte, spiced tea, ginger tea, and hot chocolate",
        sortOrder: 7,
        restaurantId: user.restaurant.id,
        isActive: true,
      },
      {
        name: "Soft Drinks & Cold Drinks",
        description:
          "Coca-Cola, Sprite, Fanta, Mirinda, Ambo, water, and fresh juices",
        sortOrder: 8,
        restaurantId: user.restaurant.id,
        isActive: true,
      },
    ];

    try {
      for (const category of sampleCategories) {
        await menuApi.createCategory(category);
      }
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      toast.success("Sample categories created!");
    } catch (error) {
      toast.error("Failed to create categories");
      console.error(error);
    } finally {
      setIsCreatingCategories(false);
    }
  };

  // Handle CSV/JSON import
  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileExtension = file.name.split(".").pop()?.toLowerCase();

    if (fileExtension !== "csv" && fileExtension !== "json") {
      toast.error("Please upload a CSV or JSON file");
      return;
    }

    setIsImporting(true);
    const reader = new FileReader();

    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string;
        let items: any[] = [];

        if (fileExtension === "json") {
          // Parse JSON
          const parsed = JSON.parse(content);
          items = Array.isArray(parsed) ? parsed : [parsed];
        } else {
          // Parse CSV
          const lines = content.split("\n").filter((line) => line.trim());
          const headers = lines[0].split(",").map((h) => h.trim());

          items = lines.slice(1).map((line) => {
            const values = line.split(",").map((v) => v.trim());
            const item: any = {};
            headers.forEach((header, index) => {
              item[header] = values[index];
            });
            return item;
          });
        }

        // Validate and import items
        let successCount = 0;
        let errorCount = 0;

        for (const item of items) {
          try {
            // Find category by name if categoryId not provided
            let categoryId = item.categoryId;
            if (!categoryId && item.category) {
              const category = categories.find(
                (c) => c.name.toLowerCase() === item.category.toLowerCase(),
              );
              categoryId = category?.id;
            }

            if (!categoryId) {
              console.warn("Skipping item without category:", item.name);
              errorCount++;
              continue;
            }

            await menuApi.createMenuItem({
              name: item.name || item.Name,
              description: item.description || item.Description || "",
              price: parseFloat(item.price || item.Price || 0),
              categoryId: categoryId,
              preparationTime: parseInt(
                item.preparationTime || item.PrepTime || 0,
              ),
              isAvailable: item.isAvailable !== "false",
              image: item.image || item.Image || "",
              isVegetarian: item.isVegetarian === "true",
              isSpicy: item.isSpicy === "true",
            });
            successCount++;
          } catch (error) {
            console.error("Error importing item:", item, error);
            errorCount++;
          }
        }

        queryClient.invalidateQueries({ queryKey: ["menuItems"] });

        if (successCount > 0) {
          toast.success(
            `Successfully imported ${successCount} items${errorCount > 0 ? `, ${errorCount} failed` : ""}`,
          );
        } else {
          toast.error("Failed to import items");
        }
      } catch (error) {
        console.error("Import error:", error);
        toast.error("Failed to parse file. Check the format.");
      } finally {
        setIsImporting(false);
        // Reset file input
        e.target.value = "";
      }
    };

    reader.onerror = () => {
      toast.error("Failed to read file");
      setIsImporting(false);
    };

    reader.readAsText(file);
  };

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      counts.set(item.categoryId, (counts.get(item.categoryId) || 0) + 1);
    }
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCategory =
        selectedCategory === "all" || item.categoryId === selectedCategory;
      const matchesSearch =
        query === "" ||
        item.name.toLowerCase().includes(query) ||
        Boolean(
          item.description && item.description.toLowerCase().includes(query),
        );
      return matchesCategory && matchesSearch;
    });
  }, [items, searchQuery, selectedCategory]);

  const activeItems = useMemo(
    () => items.filter((item) => item.isAvailable).length,
    [items],
  );
  const outOfStockItems = items.length - activeItems;

  const handleDelete = (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete "${name}"?`)) {
      deleteMutation.mutate(id);
    }
  };

  const handleDuplicate = (item: MenuItem) => {
    duplicateMutation.mutate(item);
  };

  // Bulk actions
  const toggleSelectItem = (id: string) => {
    const newSelected = new Set(selectedItems);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedItems(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedItems.size === filteredItems.length) {
      setSelectedItems(new Set());
    } else {
      setSelectedItems(new Set(filteredItems.map((item) => item.id)));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedItems.size === 0) {
      toast.error("No items selected");
      return;
    }
    if (!window.confirm(`Delete ${selectedItems.size} selected items?`)) {
      return;
    }

    try {
      const results = await Promise.allSettled(
        Array.from(selectedItems).map((id) => deleteMutation.mutateAsync(id)),
      );

      const successful = results.filter((r) => r.status === "fulfilled").length;
      const failed = results.filter((r) => r.status === "rejected").length;

      queryClient.invalidateQueries({ queryKey: ["menuItems"] });

      if (successful > 0 && failed === 0) {
        toast.success(`${successful} items deleted`);
      } else if (successful > 0 && failed > 0) {
        toast.error(
          `${successful} deleted, ${failed} failed. Items with order history cannot be deleted - mark as unavailable instead.`,
        );
      } else {
        toast.error(
          "Failed to delete items. Items with order history cannot be deleted - mark as unavailable instead.",
        );
      }

      setSelectedItems(new Set());
      setIsBulkMode(false);
    } catch (error) {
      console.error("Bulk delete error:", error);
      toast.error("Failed to delete items");
    }
  };

  const handleBulkAvailability = async (isAvailable: boolean) => {
    if (selectedItems.size === 0) {
      toast.error("No items selected");
      return;
    }

    try {
      await Promise.all(
        Array.from(selectedItems).map((id) =>
          toggleAvailabilityMutation.mutateAsync({ id, isAvailable }),
        ),
      );
      queryClient.invalidateQueries({ queryKey: ["menuItems"] });
      toast.success(`${selectedItems.size} items updated`);
      setSelectedItems(new Set());
      setIsBulkMode(false);
    } catch (error) {
      console.error("Bulk availability error:", error);
      toast.error("Failed to update some items");
    }
  };

  const handleBulkCategoryChange = async (categoryId: string) => {
    if (selectedItems.size === 0) {
      toast.error("No items selected");
      return;
    }

    try {
      await Promise.all(
        Array.from(selectedItems).map((id) =>
          updateMutation.mutateAsync({ id, data: { categoryId } }),
        ),
      );
      queryClient.invalidateQueries({ queryKey: ["menuItems"] });
      toast.success(`${selectedItems.size} items moved`);
      setSelectedItems(new Set());
      setIsBulkMode(false);
    } catch (error) {
      console.error("Bulk category change error:", error);
      toast.error("Failed to move some items");
    }
  };

  const handleMoveItem = async (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;

    if (targetIndex < 0 || targetIndex >= filteredItems.length) return;

    const currentItem = filteredItems[index];
    const targetItem = filteredItems[targetIndex];

    // Check if items have duplicate or missing displayOrder
    const hasDuplicates = filteredItems.some((item, idx) => {
      const otherItems = filteredItems.slice(0, idx);
      return otherItems.some(
        (other) => other.displayOrder === item.displayOrder,
      );
    });

    if (
      hasDuplicates ||
      !currentItem.displayOrder ||
      !targetItem.displayOrder
    ) {
      console.log("Fixing displayOrder for all items (sequentially)...");
      try {
        // Re-assign displayOrder sequentially to avoid race conditions
        for (let i = 0; i < filteredItems.length; i++) {
          await menuApi.updateMenuItem(filteredItems[i].id, {
            displayOrder: i + 1,
          });
        }
        await queryClient.refetchQueries({
          queryKey: ["menuItems", user?.restaurant?.id],
        });
        toast.success("Order fixed. Please try again.");
        return;
      } catch (error) {
        console.error("Failed to fix order:", error);
        toast.error("Failed to fix order");
        return;
      }
    }

    // Now swap - use actual displayOrder values
    const currentOrder = currentItem.displayOrder;
    const targetOrder = targetItem.displayOrder;

    console.log("Swapping:", {
      current: {
        id: currentItem.id,
        name: currentItem.name,
        oldOrder: currentOrder,
        newOrder: targetOrder,
      },
      target: {
        id: targetItem.id,
        name: targetItem.name,
        oldOrder: targetOrder,
        newOrder: currentOrder,
      },
    });

    try {
      // Swap the display orders
      await Promise.all([
        menuApi.updateMenuItem(currentItem.id, { displayOrder: targetOrder }),
        menuApi.updateMenuItem(targetItem.id, { displayOrder: currentOrder }),
      ]);

      // Force refetch to see changes
      await queryClient.refetchQueries({
        queryKey: ["menuItems", user?.restaurant?.id],
      });

      toast.success("Position swapped");
    } catch (error) {
      console.error("Failed to reorder:", error);
      toast.error("Failed to reorder");
    }
  };

  return (
    <div className="p-6 bg-gray-50 dark:bg-[#0d111a] text-gray-900 dark:text-gray-100 min-h-screen">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Menu
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">
          Manage categories, dishes, pricing and availability.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white dark:bg-[#0d111a] rounded-lg p-4 border border-gray-200 dark:border-[#283044]">
          <div className="text-2xl font-bold text-gray-900 dark:text-white">
            {items.length}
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
                All Categories ({items.length})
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
                onClick={() => {
                  setIsBulkMode(false);
                  setSelectedItems(new Set());
                }}
                className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-[#141b2b] border border-gray-300 dark:border-[#283044] rounded-lg hover:bg-gray-50 dark:hover:bg-[#1e273b] font-medium cursor-pointer"
              >
                Cancel
              </button>
            ) : (
              <button
                onClick={() => setIsBulkMode(true)}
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
                onChange={handleImport}
                disabled={isImporting}
              />
            </label>
            <button
              onClick={() => setIsCreateModalOpen(true)}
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
                checked={
                  selectedItems.size === filteredItems.length &&
                  filteredItems.length > 0
                }
                onChange={toggleSelectAll}
                className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-gray-700">
                {selectedItems.size} selected
              </span>
            </div>

            {selectedItems.size > 0 && (
              <>
                <div className="h-6 w-px bg-gray-300" />
                <button
                  onClick={() => handleBulkAvailability(true)}
                  className="px-3 py-1.5 text-sm bg-amber-600 text-white rounded-lg hover:bg-amber-700"
                >
                  Mark Available
                </button>
                <button
                  onClick={() => handleBulkAvailability(false)}
                  className="px-3 py-1.5 text-sm bg-gray-500 text-white rounded-lg hover:bg-gray-600"
                >
                  Mark Unavailable
                </button>

                <select
                  onChange={(e) => {
                    if (e.target.value) {
                      handleBulkCategoryChange(e.target.value);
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
                  onClick={handleBulkDelete}
                  className="px-3 py-1.5 text-sm bg-red-500 text-white rounded-lg hover:bg-red-600"
                >
                  Delete Selected
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Menu Items Grid */}
      {isLoading || isLoadingCategories ? (
        <div className="text-center py-12 text-gray-600 dark:text-gray-400">
          Loading menu items...
        </div>
      ) : isCategoriesError ? (
        <div className="text-center py-12 bg-white dark:bg-[#0d111a] rounded-lg border border-gray-200 dark:border-[#283044]">
          <p className="text-gray-700 dark:text-gray-300 mb-3">
            Failed to load menu categories.
          </p>
          <button
            onClick={() => refetchCategories()}
            className="px-5 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : categories.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-[#0d111a] rounded-lg border border-gray-200 dark:border-[#283044]">
          <p className="text-gray-600 dark:text-gray-300 mb-4">
            No categories found
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            Create categories first to organize your menu items
          </p>
          <button
            onClick={createSampleCategories}
            disabled={isCreatingCategories}
            className="px-6 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
          >
            {isCreatingCategories ? "Creating..." : "Create Sample Categories"}
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-[#0d111a] rounded-lg border border-gray-200 dark:border-[#283044]">
          <p className="text-gray-600 dark:text-gray-300">
            No menu items found
          </p>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="mt-4 text-amber-600 hover:text-amber-700 font-medium cursor-pointer"
          >
            Create your first menu item
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-4">
          {filteredItems.map((item, index) => (
            <MenuItemCard
              key={item.id}
              item={item}
              isSelected={selectedItems.has(item.id)}
              isBulkMode={isBulkMode}
              onSelect={() => toggleSelectItem(item.id)}
              onEdit={() => setEditingItem(item)}
              onManageOptions={() => setManagingOptionsItem(item)}
              onDelete={() => handleDelete(item.id, item.name)}
              onDuplicate={() => handleDuplicate(item)}
              onToggleAvailability={() =>
                toggleAvailabilityMutation.mutate({
                  id: item.id,
                  isAvailable: !item.isAvailable,
                })
              }
              onMoveUp={() => handleMoveItem(index, "up")}
              onMoveDown={() => handleMoveItem(index, "down")}
              canMoveUp={index > 0}
              canMoveDown={index < filteredItems.length - 1}
            />
          ))}
        </div>
      )}

      {/* Create Modal */}
      {isCreateModalOpen && (
        <MenuItemModal
          categories={categories}
          onClose={() => setIsCreateModalOpen(false)}
          onSave={(data) => createMutation.mutate(data)}
          isSaving={createMutation.isPending}
        />
      )}

      {/* Edit Modal */}
      {editingItem && (
        <MenuItemModal
          item={editingItem}
          categories={categories}
          onClose={() => setEditingItem(null)}
          onSave={(data) => updateMutation.mutate({ id: editingItem.id, data })}
          isSaving={updateMutation.isPending}
        />
      )}

      {/* Variants & Addons Modal */}
      {managingOptionsItem && (
        <VariantsAddonsModal
          item={managingOptionsItem}
          onClose={() => setManagingOptionsItem(null)}
        />
      )}
    </div>
  );
}
