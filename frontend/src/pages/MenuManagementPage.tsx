import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { menuApi } from "../api/menu";
import inventoryApi from "../api/inventory";
import { useDemoModeStore } from "../store/demoModeStore";
import MenuItemCard from "../components/menu/MenuItemCard";
import MenuItemModal from "../components/menu/MenuItemModal";
import VariantsAddonsModal from "../components/menu/VariantsAddonsModal";
import { MenuStatsAndToolbar } from "../components/menu/MenuStatsAndToolbar";
import {
  getSampleCategories,
  parseMenuImportContent,
} from "../components/menu/menuSampleCategories";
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
    queryKey: ["menu-low-stock-count"],
    queryFn: () =>
      inventoryApi.getAll({
        lowStock: true,
        limit: 100,
      }),
    enabled: !!user && !isDemoMode,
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
    const sampleCategories = getSampleCategories(user.restaurant.id);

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
        const items = parseMenuImportContent(content, fileExtension);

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

      <MenuStatsAndToolbar
        totalItems={items.length}
        categories={categories}
        categoryCounts={categoryCounts}
        activeItems={activeItems}
        lowStockInventoryCount={lowStockInventoryCount}
        outOfStockItems={outOfStockItems}
        isDemoMode={isDemoMode}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        isBulkMode={isBulkMode}
        onEnterBulkMode={() => setIsBulkMode(true)}
        onExitBulkMode={() => {
          setIsBulkMode(false);
          setSelectedItems(new Set());
        }}
        selectedCount={selectedItems.size}
        allFilteredSelected={
          selectedItems.size === filteredItems.length && filteredItems.length > 0
        }
        onToggleSelectAll={toggleSelectAll}
        onBulkAvailability={handleBulkAvailability}
        onBulkCategoryChange={handleBulkCategoryChange}
        onBulkDelete={handleBulkDelete}
        isImporting={isImporting}
        onImport={handleImport}
        onNewItem={() => setIsCreateModalOpen(true)}
      />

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
