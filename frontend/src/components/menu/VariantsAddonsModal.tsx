import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Layers, Plus, Eye, EyeOff, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { menuApi, type MenuAddon, type MenuItem, type MenuVariant } from '../../api/menu';

interface VariantsAddonsModalProps {
  item: MenuItem;
  onClose: () => void;
}

export default function VariantsAddonsModal({ item, onClose }: VariantsAddonsModalProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'variants' | 'addons'>('variants');
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');

  const { data: variants = [], isLoading: loadingVariants } = useQuery({
    queryKey: ['menuVariants', item.id],
    queryFn: () => menuApi.getVariants(item.id),
  });

  const { data: addons = [], isLoading: loadingAddons } = useQuery({
    queryKey: ['menuAddons', item.id],
    queryFn: () => menuApi.getAddons(item.id),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['menuVariants', item.id] });
    queryClient.invalidateQueries({ queryKey: ['menuAddons', item.id] });
    queryClient.invalidateQueries({ queryKey: ['menuItems'] });
  };

  const createVariantMutation = useMutation({
    mutationFn: (data: { name: string; price: number; menuItemId: string }) =>
      menuApi.createVariant(data),
    onSuccess: () => {
      invalidateAll();
      setNewName('');
      setNewPrice('');
      toast.success('Variant added');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to add variant');
    },
  });

  const toggleVariantMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      menuApi.updateVariant(id, { isActive }),
    onSuccess: () => {
      invalidateAll();
      toast.success('Variant updated');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to update variant');
    },
  });

  const deleteVariantMutation = useMutation({
    mutationFn: (id: string) => menuApi.deleteVariant(id),
    onSuccess: () => {
      invalidateAll();
      toast.success('Variant deleted');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to delete variant');
    },
  });

  const createAddonMutation = useMutation({
    mutationFn: (data: { name: string; price: number; menuItemId: string }) =>
      menuApi.createAddon(data),
    onSuccess: () => {
      invalidateAll();
      setNewName('');
      setNewPrice('');
      toast.success('Addon added');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to add addon');
    },
  });

  const toggleAddonMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      menuApi.updateAddon(id, { isActive }),
    onSuccess: () => {
      invalidateAll();
      toast.success('Addon updated');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to update addon');
    },
  });

  const deleteAddonMutation = useMutation({
    mutationFn: (id: string) => menuApi.deleteAddon(id),
    onSuccess: () => {
      invalidateAll();
      toast.success('Addon deleted');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to delete addon');
    },
  });

  const handleAddOption = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = parseFloat(newPrice);
    if (!newName.trim() || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      toast.error('Please enter a valid name and price');
      return;
    }

    if (activeTab === 'variants') {
      createVariantMutation.mutate({
        name: newName.trim(),
        price: parsedPrice,
        menuItemId: item.id,
      });
    } else {
      createAddonMutation.mutate({
        name: newName.trim(),
        price: parsedPrice,
        menuItemId: item.id,
      });
    }
  };

  const list: Array<MenuVariant | MenuAddon> = activeTab === 'variants' ? variants : addons;
  const isLoading = activeTab === 'variants' ? loadingVariants : loadingAddons;
  const isSubmitting = createVariantMutation.isPending || createAddonMutation.isPending;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-[#143225]">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-emerald-600 dark:text-[#00e676]" />
              Variants & Addons
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {item.name} • Base price: Br {item.price.toFixed(2)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex gap-2 bg-gray-100 dark:bg-[#071a12] p-1 rounded-lg border border-gray-200 dark:border-[#143225]">
            <button
              type="button"
              onClick={() => setActiveTab('variants')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === 'variants'
                  ? 'bg-white dark:bg-[#123627] text-emerald-700 dark:text-[#00e676] shadow-xs'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              Sizes / Variants ({variants.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('addons')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === 'addons'
                  ? 'bg-white dark:bg-[#123627] text-emerald-700 dark:text-[#00e676] shadow-xs'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              Extras / Addons ({addons.length})
            </button>
          </div>

          <form onSubmit={handleAddOption} className="grid grid-cols-12 gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={activeTab === 'variants' ? 'e.g., Large, Regular' : 'e.g., Extra Cheese'}
              className="col-span-6 px-3 py-2 text-sm border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#071a12] text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-emerald-500"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              placeholder={activeTab === 'variants' ? 'Full price' : 'Add price'}
              className="col-span-3 px-3 py-2 text-sm border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#071a12] text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={isSubmitting}
              className="col-span-3 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </form>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {isLoading ? (
              <div className="text-center py-6 text-xs text-gray-500 dark:text-gray-400">
                Loading {activeTab}...
              </div>
            ) : list.length === 0 ? (
              <div className="text-center py-8 text-xs text-gray-500 dark:text-gray-400 border border-dashed border-gray-200 dark:border-[#143225] rounded-lg">
                No {activeTab} configured yet. Add one above.
              </div>
            ) : (
              list.map((option) => {
                const isActive = option.isActive ?? option.isAvailable ?? true;
                return (
                  <div
                    key={option.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-[#071a12] border border-gray-200 dark:border-[#143225]"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-gray-900 dark:text-white">
                          {option.name}
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                            isActive
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-[#00e676]'
                              : 'bg-gray-200 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                          }`}
                        >
                          {isActive ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-emerald-600 dark:text-[#00e676] mt-0.5">
                        {activeTab === 'variants'
                          ? `Br ${Number(option.price).toFixed(2)}`
                          : `+Br ${Number(option.price).toFixed(2)}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (activeTab === 'variants') {
                            toggleVariantMutation.mutate({ id: option.id, isActive: !isActive });
                          } else {
                            toggleAddonMutation.mutate({ id: option.id, isActive: !isActive });
                          }
                        }}
                        className="p-1.5 rounded-md border border-gray-200 dark:border-[#143225] text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#12281d] cursor-pointer"
                        title={isActive ? 'Disable' : 'Enable'}
                      >
                        {isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (activeTab === 'variants') {
                            deleteVariantMutation.mutate(option.id);
                          } else {
                            deleteAddonMutation.mutate(option.id);
                          }
                        }}
                        className="p-1.5 rounded-md border border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
