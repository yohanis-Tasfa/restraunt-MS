import { useState, useEffect, useCallback, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, Trash2, X, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  menuApi,
  type CreateMenuItemInput,
  type MenuCategory,
  type MenuItem,
} from '../../api/menu';
import { uploadApi } from '../../api/upload';
import { useAuthStore } from '../../store/authStore';

interface MenuItemModalProps {
  item?: MenuItem;
  categories: MenuCategory[];
  onClose: () => void;
  onSave: (data: CreateMenuItemInput) => void;
  isSaving?: boolean;
}

const SAMPLE_IMAGES = [
  'https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?w=500',
  'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=500',
  'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=500',
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500',
];

export default function MenuItemModal({ item, categories, onClose, onSave, isSaving = false }: MenuItemModalProps) {
  const [formData, setFormData] = useState({
    name: item?.name || '',
    description: item?.description || '',
    price: item?.price || 0,
    categoryId: item?.categoryId || categories[0]?.id || '',
    preparationTime: item?.preparationTime || 0,
    isAvailable: item?.isAvailable ?? true,
    image: item?.image || '',
    isVegetarian: item?.isVegetarian || false,
    isSpicy: item?.isSpicy || false,
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>(item?.image || '');
  const [uploadMethod, setUploadMethod] = useState<'url' | 'file'>('url');
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragCounterRef = useRef(0);
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDescription, setNewCategoryDescription] = useState('');
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const { user } = useAuthStore();

  const createCategoryMutation = useMutation({
    mutationFn: (data: {
      name: string;
      description: string;
      restaurantId: string;
      isActive: boolean;
    }) => menuApi.createCategory(data),
    onSuccess: (newCategory) => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast.success('Category created successfully');
      setFormData((prev) => ({ ...prev, categoryId: newCategory.id }));
      setNewCategoryName('');
      setNewCategoryDescription('');
      setShowCategoryForm(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create category');
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (id: string) => menuApi.deleteCategory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast.success('Category deleted successfully');
      setDeletingCategoryId(null);
      if (formData.categoryId === deletingCategoryId) {
        setFormData((prev) => ({ ...prev, categoryId: categories[0]?.id || '' }));
      }
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to delete category');
      setDeletingCategoryId(null);
    },
  });

  const handleCreateCategory = () => {
    if (!newCategoryName.trim()) {
      toast.error('Category name is required');
      return;
    }
    if (!user?.restaurant.id) {
      toast.error('Restaurant ID not found');
      return;
    }
    createCategoryMutation.mutate({
      name: newCategoryName.trim(),
      description: newCategoryDescription.trim(),
      restaurantId: user.restaurant.id,
      isActive: true,
    });
  };

  const handleDeleteCategory = (categoryId: string, categoryName: string) => {
    if (
      window.confirm(
        `Delete category "${categoryName}"? Items in this category will need to be reassigned.`
      )
    ) {
      setDeletingCategoryId(categoryId);
      deleteCategoryMutation.mutate(categoryId);
    }
  };

  const uploadImageFile = useCallback(
    async (file: File) => {
      if (isUploading) return;

      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image size should be less than 5MB');
        return;
      }

      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image file (PNG, JPG, GIF, WEBP)');
        return;
      }

      const previousPreview = imagePreview;
      const previousImage = formData.image;
      setUploadMethod('file');
      setImageFile(file);

      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);

      setIsUploading(true);
      try {
        const result = await uploadApi.uploadImage(file, 'rms/menu-items');
        if (result?.url) {
          setFormData((prev) => ({ ...prev, image: result.url }));
          setImagePreview(result.url);
          toast.success('Image uploaded successfully!');
        } else {
          toast.error('Failed to upload image');
          setImageFile(null);
          setImagePreview(previousPreview);
          setFormData((prev) => ({ ...prev, image: previousImage }));
        }
      } catch (error: any) {
        console.error('Upload error:', error);
        toast.error(error?.response?.data?.message || 'Failed to upload image');
        setImageFile(null);
        setImagePreview(previousPreview);
        setFormData((prev) => ({ ...prev, image: previousImage }));
      } finally {
        setIsUploading(false);
      }
    },
    [formData.image, imagePreview, isUploading]
  );

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadImageFile(file);
    e.target.value = '';
  };

  const applyDroppedOrPastedUrl = useCallback((rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return false;
    const isValidImageUrl =
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('/images/');
    if (!isValidImageUrl) return false;

    setUploadMethod('url');
    setImageFile(null);
    setFormData((prev) => ({ ...prev, image: trimmed }));
    setImagePreview(trimmed);
    toast.success('Image URL applied!');
    return true;
  }, []);

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDragging(false);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragging(false);

    if (isUploading) return;

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      await uploadImageFile(files[0]);
      return;
    }

    // Handle dragging an image directly from a browser tab (e.g. Pinterest)
    const uriList = e.dataTransfer.getData('text/uri-list');
    const htmlData = e.dataTransfer.getData('text/html');
    const plainText = e.dataTransfer.getData('text/plain');

    if (htmlData) {
      const srcMatch = htmlData.match(/src=["']([^"']+)["']/i);
      if (srcMatch?.[1] && applyDroppedOrPastedUrl(srcMatch[1])) return;
    }
    if (uriList && applyDroppedOrPastedUrl(uriList.split('\n')[0])) return;
    if (plainText && applyDroppedOrPastedUrl(plainText)) return;

    toast.error('Please drop an image file or valid image URL');
  };

  useEffect(() => {
    const handleGlobalPaste = async (e: ClipboardEvent) => {
      if (isUploading) return;
      const clipboardData = e.clipboardData;
      if (!clipboardData) return;

      // 1. Always accept pasted image files (Ctrl+V from screenshot, Pinterest "Copy image", etc.)
      const items = Array.from(clipboardData.items || []);
      const imageItem = items.find((item) => item.type.startsWith('image/'));
      if (imageItem) {
        const blob = imageItem.getAsFile();
        if (blob) {
          e.preventDefault();
          const ext = blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
          const namedFile =
            blob.name && blob.name !== 'image.png'
              ? blob
              : new File([blob], `pasted-dish-${Date.now()}.${ext}`, { type: blob.type });
          await uploadImageFile(namedFile);
          return;
        }
      }

      // 2. If not typing inside a text input/textarea, allow pasting a direct image URL
      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      if (tagName === 'input' || tagName === 'textarea' || target?.isContentEditable) {
        return;
      }

      const pastedText = clipboardData.getData('text/plain');
      if (pastedText && applyDroppedOrPastedUrl(pastedText)) {
        e.preventDefault();
      }
    };

    window.addEventListener('paste', handleGlobalPaste);
    return () => window.removeEventListener('paste', handleGlobalPaste);
  }, [applyDroppedOrPastedUrl, isUploading, uploadImageFile]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || isUploading) return;
    if (!formData.categoryId) {
      toast.error('Please select a category');
      return;
    }
    const trimmedImage = formData.image.trim();
    if (
      trimmedImage &&
      !trimmedImage.startsWith('http://') &&
      !trimmedImage.startsWith('https://') &&
      !trimmedImage.startsWith('/')
    ) {
      toast.error('Please enter a valid image URL (https://...) or local path (/images/...)');
      return;
    }
    onSave({ ...formData, image: trimmedImage });
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
        <h2 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">
          {item ? 'Edit Menu Item' : 'Add New Menu Item'}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Dish Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Doro Wat"
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Category *
              </label>

              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <button
                    type="button"
                    onClick={() => setShowCategoryDropdown(!showCategoryDropdown)}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-left flex items-center justify-between bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white cursor-pointer"
                  >
                    <span
                      className={
                        formData.categoryId
                          ? 'text-gray-900 dark:text-white'
                          : 'text-gray-400 dark:text-gray-500'
                      }
                    >
                      {formData.categoryId
                        ? categories.find((c) => c.id === formData.categoryId)?.name
                        : 'Select category'}
                    </span>
                    <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  {showCategoryDropdown && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setShowCategoryDropdown(false)}
                      />
                      <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-[#0d111a] border border-gray-300 dark:border-[#283044] rounded-lg shadow-xl z-20 max-h-64 overflow-y-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setFormData({ ...formData, categoryId: '' });
                            setShowCategoryDropdown(false);
                          }}
                          className="w-full px-3 py-2 text-left text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-[#141b2b] text-sm border-b border-gray-100 dark:border-[#283044] bg-white dark:bg-[#0d111a] cursor-pointer"
                        >
                          Select category
                        </button>

                        {categories.map((cat) => (
                          <div
                            key={cat.id}
                            className={`flex items-center justify-between px-3 py-2 hover:bg-gray-50 dark:hover:bg-[#1e273b] border-b border-gray-100 dark:border-[#283044] last:border-b-0 group bg-white dark:bg-[#0d111a] ${
                              formData.categoryId === cat.id ? 'bg-amber-50 dark:bg-[#1e273b]' : ''
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setFormData({ ...formData, categoryId: cat.id });
                                setShowCategoryDropdown(false);
                              }}
                              className="flex-1 text-left text-sm text-gray-900 dark:text-white cursor-pointer"
                            >
                              {cat.name}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteCategory(cat.id, cat.name);
                              }}
                              disabled={deletingCategoryId === cat.id}
                              className="ml-2 p-1 text-red-500 hover:text-red-700 hover:bg-red-100 dark:hover:bg-red-950/40 rounded transition-colors disabled:opacity-50 opacity-0 group-hover:opacity-100 cursor-pointer"
                              title="Delete category"
                            >
                              {deletingCategoryId === cat.id ? (
                                <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <Trash2 className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowCategoryForm(true)}
                  className="px-3 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 whitespace-nowrap text-sm font-semibold cursor-pointer"
                  title="Add new category"
                >
                  + New
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Describe the dish..."
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Price (Birr) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.price}
                onChange={(e) =>
                  setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Prep Time (minutes)
              </label>
              <input
                type="number"
                min="0"
                value={formData.preparationTime}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    preparationTime: parseInt(e.target.value, 10) || 0,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
              />
            </div>
          </div>

          <div
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`rounded-xl transition-colors ${
              isDragging
                ? 'p-3 -m-3 border-2 border-dashed border-amber-500 dark:border-[#eab308] bg-amber-50/70 dark:bg-[#1e273b]/60'
                : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Dish Image
              </label>
              <span className="text-[11px] text-gray-500 dark:text-gray-400">
                Drag &amp; drop or press Ctrl+V to paste
              </span>
            </div>

            <div className="flex gap-2 mb-3">
              <button
                type="button"
                onClick={() => setUploadMethod('url')}
                className={`flex-1 px-3 py-2 text-sm rounded-lg border transition-colors cursor-pointer ${
                  uploadMethod === 'url'
                    ? 'bg-amber-50 dark:bg-[#1e273b] border-amber-500 dark:border-[#eab308] text-amber-700 dark:text-[#eab308]'
                    : 'bg-gray-50 dark:bg-[#141b2b] border-gray-300 dark:border-[#283044] text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#141b2b]'
                }`}
              >
                URL
              </button>
              <button
                type="button"
                onClick={() => setUploadMethod('file')}
                className={`flex-1 px-3 py-2 text-sm rounded-lg border transition-colors cursor-pointer ${
                  uploadMethod === 'file'
                    ? 'bg-amber-50 dark:bg-[#1e273b] border-amber-500 dark:border-[#eab308] text-amber-700 dark:text-[#eab308]'
                    : 'bg-gray-50 dark:bg-[#141b2b] border-gray-300 dark:border-[#283044] text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#141b2b]'
                }`}
              >
                Upload File
              </button>
            </div>

            {uploadMethod === 'url' && (
              <>
                <input
                  type="text"
                  inputMode="url"
                  value={formData.image}
                  onChange={(e) => {
                    setFormData({ ...formData, image: e.target.value });
                    setImagePreview(e.target.value);
                  }}
                  placeholder="https://example.com/image.jpg or /images/menu/dish.jpg"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
                <div className="flex gap-2 mt-2 overflow-x-auto pb-2">
                  {SAMPLE_IMAGES.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setFormData({ ...formData, image: img });
                        setImagePreview(img);
                      }}
                      className="w-16 h-16 rounded-lg overflow-hidden border-2 border-gray-200 dark:border-[#283044] hover:border-amber-500 dark:hover:border-[#eab308] flex-shrink-0 transition-colors cursor-pointer"
                    >
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </>
            )}

            {uploadMethod === 'file' && (
              <div className="space-y-3">
                <div className="flex items-center justify-center w-full">
                  <label
                    className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer transition-colors ${
                      isDragging
                        ? 'border-amber-500 dark:border-[#eab308] bg-amber-50 dark:bg-[#1e273b]'
                        : 'border-gray-300 dark:border-[#283044] bg-gray-50 dark:bg-[#141b2b] hover:bg-gray-100 dark:hover:bg-[#1e273b]'
                    } ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <div className="flex flex-col items-center justify-center pt-5 pb-6 px-3 text-center">
                      {isUploading ? (
                        <>
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500 mb-2" />
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            Uploading to Cloudinary...
                          </p>
                        </>
                      ) : isDragging ? (
                        <>
                          <Upload className="w-8 h-8 mb-2 text-amber-500 dark:text-[#eab308]" />
                          <p className="text-sm font-semibold text-amber-700 dark:text-[#eab308]">
                            Drop image here to upload
                          </p>
                        </>
                      ) : (
                        <>
                          <Upload className="w-8 h-8 mb-2 text-gray-400 dark:text-gray-500" />
                          <p className="mb-1 text-sm text-gray-500 dark:text-gray-400">
                            <span className="font-semibold text-gray-700 dark:text-gray-300">
                              Click to upload
                            </span>
                            , drag &amp; drop, or paste (Ctrl+V)
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            PNG, JPG, JPEG, GIF, WEBP (MAX. 5MB)
                          </p>
                        </>
                      )}
                    </div>
                    <input
                      type="file"
                      className="hidden"
                      accept="image/png,image/jpeg,image/jpg,image/gif,image/webp"
                      onChange={handleImageFileChange}
                      disabled={isUploading}
                    />
                  </label>
                </div>
                {imageFile && (
                  <div className="text-sm text-gray-600 dark:text-gray-300 flex items-center gap-2">
                    <span className="font-medium text-gray-900 dark:text-white">Selected:</span>
                    <span>{imageFile.name}</span>
                    <span className="text-gray-400">({(imageFile.size / 1024).toFixed(1)} KB)</span>
                  </div>
                )}
              </div>
            )}

            {imagePreview && (
              <div className="mt-3">
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Preview:</p>
                <div className="relative w-full h-48 rounded-lg overflow-hidden border border-gray-200 dark:border-[#283044]">
                  <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      setImagePreview('');
                      setImageFile(null);
                      setFormData({ ...formData, image: '' });
                    }}
                    className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-4">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isAvailable"
                checked={formData.isAvailable}
                onChange={(e) => setFormData({ ...formData, isAvailable: e.target.checked })}
                className="w-4 h-4 text-amber-500 rounded focus:ring-amber-500"
              />
              <label htmlFor="isAvailable" className="text-sm text-gray-700 dark:text-gray-300">
                Available
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isVegetarian"
                checked={formData.isVegetarian}
                onChange={(e) => setFormData({ ...formData, isVegetarian: e.target.checked })}
                className="w-4 h-4 text-amber-500 rounded focus:ring-amber-500"
              />
              <label htmlFor="isVegetarian" className="text-sm text-gray-700 dark:text-gray-300">
                Vegetarian
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isSpicy"
                checked={formData.isSpicy}
                onChange={(e) => setFormData({ ...formData, isSpicy: e.target.checked })}
                className="w-4 h-4 text-amber-500 rounded focus:ring-amber-500"
              />
              <label htmlFor="isSpicy" className="text-sm text-gray-700 dark:text-gray-300">
                Spicy
              </label>
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="flex-1 px-4 py-2 border border-gray-300 dark:border-[#283044] text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-[#141b2b] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUploading || isSaving}
              className="flex-1 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Uploading Image...</span>
                </>
              ) : isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{item ? 'Updating...' : 'Creating...'}</span>
                </>
              ) : item ? (
                'Update Item'
              ) : (
                'Create Item'
              )}
            </button>
          </div>
        </form>

        {showCategoryForm && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] rounded-xl max-w-md w-full p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">Add New Category</h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowCategoryForm(false);
                    setNewCategoryName('');
                    setNewCategoryDescription('');
                  }}
                  className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="hot drinks"
                    className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                    autoFocus
                  />
                </div>
                <div>
                  <textarea
                    value={newCategoryDescription}
                    onChange={(e) => setNewCategoryDescription(e.target.value)}
                    placeholder="Description (optional)"
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleCreateCategory}
                  disabled={createCategoryMutation.isPending || !newCategoryName.trim()}
                  className="w-full px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed font-bold cursor-pointer"
                >
                  {createCategoryMutation.isPending ? 'Creating...' : 'Create Category'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
