import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { History, ArrowDownLeft, ArrowUpRight, Trash2, SlidersHorizontal, X } from 'lucide-react';
import inventoryApi from '../../api/inventory';
import type { AddMovementInput, CreateInventoryInput, InventoryItem, UpdateInventoryInput } from '../../api/inventory';

export const DEFAULT_INVENTORY_CATEGORIES = [
  'Grains',
  'Meat',
  'Dairy',
  'Produce',
  'Spices',
  'Oils',
  'Bakery',
  'Beverages',
  'Packaging & Takeaway',
  'Cleaning & Hygiene',
  'Gas & Fuel',
  'Disposables & Napkins',
  'Equipment & Fixtures',
];

interface ItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: InventoryItem | null;
  onSubmit: (data: Omit<CreateInventoryInput, 'restaurantId'> | UpdateInventoryInput) => void;
  categories: string[];
}

export function ItemModal({ isOpen, onClose, item, onSubmit, categories }: ItemModalProps) {
  const [formData, setFormData] = useState({
    name: item?.name || '',
    description: item?.description || '',
    sku: item?.sku || '',
    category: item?.category || '',
    unit: item?.unit || 'kg',
    quantity: item?.quantity || 0,
    minQuantity: item?.minQuantity || 0,
    maxQuantity: item?.maxQuantity || undefined,
    cost: item?.cost || 0,
    expiryDate: item?.expiryDate ? item.expiryDate.split('T')[0] : '',
    batchNumber: item?.batchNumber || '',
  });

  const isEditing = Boolean(item);
  const categoryOptions = Array.from(
    new Set([...DEFAULT_INVENTORY_CATEGORIES, ...categories.filter(Boolean)])
  ).sort();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const baseData = {
      name: formData.name,
      description: formData.description || undefined,
      sku: formData.sku || undefined,
      category: formData.category || undefined,
      unit: formData.unit,
      minQuantity: formData.minQuantity,
      maxQuantity: formData.maxQuantity || undefined,
      cost: formData.cost,
      expiryDate: formData.expiryDate || undefined,
      batchNumber: formData.batchNumber || undefined,
    };

    if (isEditing) {
      // Omit quantity when editing so stock changes always go through Record Movement (audit log)
      onSubmit(baseData);
    } else {
      onSubmit({ ...baseData, quantity: formData.quantity });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#0d111a] rounded-2xl shadow-xl border border-gray-200 dark:border-[#283044] max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200 dark:border-[#283044]">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            {item ? 'Edit Item' : 'Add New Item'}
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                Item Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                SKU
              </label>
              <input
                type="text"
                value={formData.sku}
                onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                Category
              </label>
              <input
                type="text"
                list="categories"
                placeholder="e.g., Meat, Grains, Packaging..."
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-orange-500"
              />
              <datalist id="categories">
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                Food &amp; supplies decrease with use. Durable items (fridge, tables) can use Equipment &amp; Fixtures.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                Unit <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-orange-500"
              >
                <option value="kg" className="bg-white dark:bg-[#0d111a]">Kilogram (kg)</option>
                <option value="g" className="bg-white dark:bg-[#0d111a]">Gram (g)</option>
                <option value="L" className="bg-white dark:bg-[#0d111a]">Liter (L)</option>
                <option value="ml" className="bg-white dark:bg-[#0d111a]">Milliliter (ml)</option>
                <option value="pcs" className="bg-white dark:bg-[#0d111a]">Pieces (pcs)</option>
                <option value="bottle" className="bg-white dark:bg-[#0d111a]">Bottle (bottle)</option>
                <option value="can" className="bg-white dark:bg-[#0d111a]">Can (can)</option>
                <option value="dozen" className="bg-white dark:bg-[#0d111a]">Dozen (dozen)</option>
                <option value="box" className="bg-white dark:bg-[#0d111a]">Box (box)</option>
                <option value="bag" className="bg-white dark:bg-[#0d111a]">Bag (bag)</option>
                <option value="pack" className="bg-white dark:bg-[#0d111a]">Pack (pack)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                {isEditing ? 'Current Quantity (Locked)' : 'Opening Quantity'}{' '}
                {!isEditing && <span className="text-red-500">*</span>}
              </label>
              <input
                type="number"
                required={!isEditing}
                disabled={isEditing}
                min="0"
                step="0.01"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: parseFloat(e.target.value) || 0 })}
                className={`w-full px-3 py-2 border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-orange-500 ${
                  isEditing
                    ? 'bg-gray-100 dark:bg-[#090d16] text-gray-500 dark:text-gray-400 cursor-not-allowed'
                    : 'bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white'
                }`}
              />
              {isEditing && (
                <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-1">
                  Use Record Movement → Stocktake Adjustment to change stock with audit history.
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                Minimum Quantity <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={formData.minQuantity}
                onChange={(e) =>
                  setFormData({ ...formData, minQuantity: parseFloat(e.target.value) })
                }
                className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                Maximum Quantity
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={formData.maxQuantity || ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    maxQuantity: e.target.value ? parseFloat(e.target.value) : undefined,
                  })
                }
                className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                Unit Cost (ETB) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={formData.cost}
                onChange={(e) => setFormData({ ...formData, cost: parseFloat(e.target.value) })}
                className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                Expiry Date
              </label>
              <input
                type="date"
                value={formData.expiryDate}
                onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                Batch Number
              </label>
              <input
                type="text"
                value={formData.batchNumber}
                onChange={(e) => setFormData({ ...formData, batchNumber: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-orange-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 dark:border-[#283044] text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-[#141b2b] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg cursor-pointer"
            >
              {item ? 'Update Item' : 'Add Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface MovementModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: InventoryItem;
  onSubmit: (data: AddMovementInput) => void;
}

export function MovementModal({ isOpen, onClose, item, onSubmit }: MovementModalProps) {
  const [formData, setFormData] = useState({
    type: 'IN' as 'IN' | 'OUT' | 'ADJUSTMENT' | 'WASTE',
    quantity: 0,
    reference: '',
    notes: '',
    costPerUnit: item.cost || 0,
    totalCost: 0,
    supplier: '',
    paymentMethod: 'Cash',
    expiryDate: '',
  });

  const handleTypeChange = (nextType: 'IN' | 'OUT' | 'ADJUSTMENT' | 'WASTE') => {
    setFormData((prev) => ({
      ...prev,
      type: nextType,
      quantity: nextType === 'ADJUSTMENT' ? item.quantity : 0,
      costPerUnit: nextType === 'IN' ? prev.costPerUnit || item.cost || 0 : prev.costPerUnit,
      totalCost: 0,
    }));
  };

  const handleQuantityChange = (quantity: number) => {
    setFormData((prev) => ({
      ...prev,
      quantity,
      totalCost: prev.type === 'IN' ? Math.round(quantity * prev.costPerUnit * 100) / 100 : 0,
    }));
  };

  const handleCostPerUnitChange = (costPerUnit: number) => {
    setFormData((prev) => ({
      ...prev,
      costPerUnit,
      totalCost: Math.round(prev.quantity * costPerUnit * 100) / 100,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      inventoryId: item.id,
      type: formData.type,
      quantity: formData.quantity,
      reference: formData.reference || undefined,
      notes: formData.notes || undefined,
      costPerUnit: formData.type === 'IN' && formData.costPerUnit > 0 ? formData.costPerUnit : undefined,
      totalCost: formData.type === 'IN' && formData.totalCost > 0 ? formData.totalCost : undefined,
      supplier: formData.type === 'IN' && formData.supplier ? formData.supplier : undefined,
      paymentMethod: formData.type === 'IN' && formData.paymentMethod ? formData.paymentMethod : undefined,
      expiryDate: formData.type === 'IN' && formData.expiryDate ? formData.expiryDate : undefined,
    });
  };

  const adjustmentDelta = Math.round((formData.quantity - item.quantity) * 10000) / 10000;
  const previewQty =
    formData.type === 'IN'
      ? Math.round((item.quantity + formData.quantity) * 10000) / 10000
      : formData.type === 'OUT' || formData.type === 'WASTE'
      ? Math.round((item.quantity - formData.quantity) * 10000) / 10000
      : formData.quantity;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="p-6 border-b border-gray-200 dark:border-[#283044] sticky top-0 bg-white dark:bg-[#0d111a] z-10">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Record Stock Movement</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Item: <span className="font-semibold text-gray-900 dark:text-[#eab308]">{item.name}</span> (Current:{' '}
            {item.quantity} {item.unit})
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Movement Type <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={formData.type}
              onChange={(e) => handleTypeChange(e.target.value as 'IN' | 'OUT' | 'ADJUSTMENT' | 'WASTE')}
              className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-[#eab308]"
            >
              <option value="IN">Stock In (Add)</option>
              <option value="OUT">Stock Out (Deduct)</option>
              <option value="WASTE">Waste / Spoilage</option>
              <option value="ADJUSTMENT">Stocktake Adjustment (Set Count)</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {formData.type === 'ADJUSTMENT'
                ? `Actual Counted Quantity (${item.unit})`
                : `Quantity (${item.unit})`}{' '}
              <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              required
              min={formData.type === 'ADJUSTMENT' ? '0' : '0.01'}
              step="0.01"
              value={formData.quantity}
              onChange={(e) => handleQuantityChange(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-[#eab308]"
            />
          </div>

          {formData.type === 'IN' && (
            <div className="border-t border-gray-200 dark:border-[#283044] pt-4 mt-2">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                Payment Details
              </h3>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Cost per {item.unit}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.costPerUnit}
                    onChange={(e) => handleCostPerUnitChange(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-[#eab308]"
                    placeholder="0.00"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Total Cost (ETB)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.totalCost}
                    onChange={(e) =>
                      setFormData({ ...formData, totalCost: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-[#eab308]"
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className="mt-3">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Supplier Name
                </label>
                <input
                  type="text"
                  value={formData.supplier}
                  onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                  className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-[#eab308]"
                  placeholder="e.g., ABC Market"
                />
              </div>

              <div className="mt-3">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Payment Method
                </label>
                <select
                  value={formData.paymentMethod}
                  onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                  className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-[#eab308]"
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank transfer">Bank transfer</option>
                  <option value="Card">Card</option>
                  <option value="CBE Birr">CBE Birr</option>
                  <option value="Telebirr">Telebirr</option>
                </select>
              </div>

              <div className="mt-3">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Expiry Date (Optional)
                </label>
                <input
                  type="date"
                  value={formData.expiryDate}
                  onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                  className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-[#eab308]"
                />
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                  Updates this item&apos;s expiry date when left filled; leave blank to keep existing date.
                </p>
              </div>

              {formData.totalCost > 0 && (
                <div className="mt-3 bg-amber-50 dark:bg-[#141b2b] border border-amber-200 dark:border-[#eab308]/30 rounded-lg p-3">
                  <p className="text-sm text-amber-800 dark:text-amber-300">
                    <strong>Expense will be auto-created:</strong>{' '}
                    <span className="font-bold text-amber-900 dark:text-[#eab308]">
                      {formData.totalCost.toLocaleString()} ETB
                    </span>
                    <br />
                    <span className="text-xs text-amber-700 dark:text-amber-400">
                      Category: Ingredients | Status: Paid
                    </span>
                  </p>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Reference
            </label>
            <input
              type="text"
              placeholder="e.g., Invoice #123, Supplier Delivery"
              value={formData.reference}
              onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
              className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-[#eab308]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Notes
            </label>
            <textarea
              rows={3}
              placeholder="Additional details..."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-[#eab308]"
            />
          </div>

          <div className="bg-blue-50 dark:bg-[#092233] border border-blue-200 dark:border-blue-800 rounded-lg p-3">
            <p className="text-sm text-blue-800 dark:text-blue-300">
              <strong>New quantity will be:</strong>{' '}
              <span className={`font-bold ${previewQty < 0 ? 'text-red-600 dark:text-red-400' : 'text-blue-900 dark:text-blue-200'}`}>
                {previewQty} {item.unit}
              </span>
              {formData.type === 'ADJUSTMENT' && (
                <span className="ml-2 text-xs text-blue-700 dark:text-blue-300">
                  ({adjustmentDelta >= 0 ? '+' : ''}{adjustmentDelta} {item.unit})
                </span>
              )}
            </p>
          </div>

          <div className="flex gap-3 pt-4 sticky bottom-0 bg-white dark:bg-[#0d111a] border-t border-gray-200 dark:border-[#283044] -mx-6 px-6 pb-6">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 dark:border-[#283044] text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-[#141b2b] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={previewQty < 0}
              className="flex-1 px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold rounded-lg cursor-pointer"
            >
              Record Movement
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface MovementHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: InventoryItem;
  isDemoMode: boolean;
}

const MOVEMENT_BADGES: Record<string, { label: string; className: string; icon: any }> = {
  IN: {
    label: 'Stock In',
    className: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
    icon: ArrowDownLeft,
  },
  OUT: {
    label: 'Stock Out',
    className: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
    icon: ArrowUpRight,
  },
  WASTE: {
    label: 'Waste',
    className: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300',
    icon: Trash2,
  },
  ADJUSTMENT: {
    label: 'Adjustment',
    className: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
    icon: SlidersHorizontal,
  },
  TRANSFER: {
    label: 'Transfer',
    className: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
    icon: History,
  },
};

export function MovementHistoryModal({ isOpen, onClose, item, isDemoMode }: MovementHistoryModalProps) {
  const { data, isLoading } = useQuery({
    queryKey: ['inventory-movements', item.id],
    queryFn: () => inventoryApi.getMovements(item.id, 1, 50),
    enabled: isOpen && !isDemoMode,
  });

  if (!isOpen) return null;

  const movements = data?.movements || [];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] rounded-xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-gray-200 dark:border-[#283044] flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <History className="w-5 h-5 text-amber-500" />
              Stock Movement History
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5">
              <span className="font-semibold text-gray-900 dark:text-[#eab308]">{item.name}</span> · Current:{' '}
              {item.quantity} {item.unit} · Unit Cost: ETB {item.cost.toFixed(2)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-[#141b2b] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {isDemoMode ? (
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">
              Movement audit logs are stored in the live database. Switch to Live DB to inspect real history.
            </p>
          ) : isLoading ? (
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">Loading movements...</p>
          ) : movements.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">
              No movements recorded for this item yet.
            </p>
          ) : (
            <div className="divide-y divide-gray-200 dark:divide-[#283044]">
              {movements.map((mv) => {
                const badge = MOVEMENT_BADGES[mv.type] || MOVEMENT_BADGES.ADJUSTMENT;
                const Icon = badge.icon;
                return (
                  <div key={mv.id} className="py-3 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${badge.className}`}>
                          <Icon className="w-3 h-3" />
                          {badge.label}
                        </span>
                        {mv.reference && (
                          <span className="text-xs font-mono text-gray-600 dark:text-gray-300">
                            {mv.reference}
                          </span>
                        )}
                      </div>
                      {mv.notes && (
                        <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 break-words">
                          {mv.notes}
                        </p>
                      )}
                      <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1">
                        {new Date(mv.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-sm font-bold text-gray-900 dark:text-white">
                        {mv.type === 'OUT' || mv.type === 'WASTE' ? '-' : mv.type === 'IN' ? '+' : ''}
                        {mv.quantity} {item.unit}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
