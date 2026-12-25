import { useState } from 'react';
import type { CreateInventoryInput, InventoryItem } from '../../api/inventory';

interface ItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: InventoryItem | null;
  onSubmit: (data: Omit<CreateInventoryInput, 'branchId'>) => void;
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const submitData = {
      ...formData,
      maxQuantity: formData.maxQuantity || undefined,
      expiryDate: formData.expiryDate || undefined,
      batchNumber: formData.batchNumber || undefined,
    };

    onSubmit(submitData);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#091a13] rounded-2xl shadow-xl border border-gray-200 dark:border-[#143225] max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200 dark:border-[#143225]">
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
                className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-orange-500"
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
                className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                Category
              </label>
              <input
                type="text"
                list="categories"
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-orange-500"
              />
              <datalist id="categories">
                {categories.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                Unit <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-orange-500"
              >
                <option value="kg" className="bg-white dark:bg-[#091a13]">Kilogram (kg)</option>
                <option value="g" className="bg-white dark:bg-[#091a13]">Gram (g)</option>
                <option value="L" className="bg-white dark:bg-[#091a13]">Liter (L)</option>
                <option value="ml" className="bg-white dark:bg-[#091a13]">Milliliter (ml)</option>
                <option value="pcs" className="bg-white dark:bg-[#091a13]">Pieces (pcs)</option>
                <option value="box" className="bg-white dark:bg-[#091a13]">Box</option>
                <option value="bag" className="bg-white dark:bg-[#091a13]">Bag</option>
                <option value="pack" className="bg-white dark:bg-[#091a13]">Pack</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                Current Quantity <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: parseFloat(e.target.value) })}
                className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-orange-500"
              />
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
                className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-orange-500"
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
                className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-orange-500"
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
                className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-orange-500"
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
                className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-orange-500"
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
                className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-orange-500"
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
              className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 dark:border-[#143225] text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-[#0c2219] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-green-500 hover:bg-green-600 text-white font-bold rounded-lg cursor-pointer"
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
  onSubmit: (data: {
    inventoryId: string;
    type: 'IN' | 'OUT' | 'ADJUSTMENT' | 'WASTE' | 'TRANSFER';
    quantity: number;
    reference?: string;
    notes?: string;
    costPerUnit?: number;
    totalCost?: number;
    supplier?: string;
    paymentMethod?: string;
  }) => void;
}

export function MovementModal({ isOpen, onClose, item, onSubmit }: MovementModalProps) {
  const [formData, setFormData] = useState({
    type: 'IN' as 'IN' | 'OUT' | 'ADJUSTMENT' | 'WASTE' | 'TRANSFER',
    quantity: 0,
    reference: '',
    notes: '',
    costPerUnit: 0,
    totalCost: 0,
    supplier: '',
    paymentMethod: 'Cash',
  });

  const handleQuantityChange = (quantity: number) => {
    setFormData({
      ...formData,
      quantity,
      totalCost: quantity * formData.costPerUnit,
    });
  };

  const handleCostPerUnitChange = (costPerUnit: number) => {
    setFormData({
      ...formData,
      costPerUnit,
      totalCost: formData.quantity * costPerUnit,
    });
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
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="p-6 border-b border-gray-200 dark:border-[#143225] sticky top-0 bg-white dark:bg-[#091a13] z-10">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Record Stock Movement</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Item: <span className="font-semibold text-gray-900 dark:text-[#00e676]">{item.name}</span> (Current:{' '}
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
              onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
              className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-[#00e676]"
            >
              <option value="IN">Stock In (Add)</option>
              <option value="OUT">Stock Out (Deduct)</option>
              <option value="ADJUSTMENT">Adjustment</option>
              <option value="WASTE">Waste/Spoilage</option>
              <option value="TRANSFER">Transfer</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Quantity ({item.unit}) <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              value={formData.quantity}
              onChange={(e) => handleQuantityChange(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-[#00e676]"
            />
          </div>

          {formData.type === 'IN' && (
            <div className="border-t border-gray-200 dark:border-[#143225] pt-4 mt-2">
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
                    className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-[#00e676]"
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
                    className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-[#00e676]"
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
                  className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-[#00e676]"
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
                  className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-[#00e676]"
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank transfer">Bank transfer</option>
                  <option value="Card">Card</option>
                  <option value="CBE Birr">CBE Birr</option>
                  <option value="Telebirr">Telebirr</option>
                  <option value="M-Pesa">M-Pesa</option>
                </select>
              </div>

              {formData.totalCost > 0 && (
                <div className="mt-3 bg-green-50 dark:bg-[#072417] border border-green-200 dark:border-[#00e676]/30 rounded-lg p-3">
                  <p className="text-sm text-green-800 dark:text-green-300">
                    <strong>Expense will be auto-created:</strong>{' '}
                    <span className="font-bold text-green-900 dark:text-[#00e676]">
                      {formData.totalCost.toLocaleString()} ETB
                    </span>
                    <br />
                    <span className="text-xs text-green-700 dark:text-green-400">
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
              placeholder="e.g., Invoice #123, Transfer from Branch A"
              value={formData.reference}
              onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
              className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-[#00e676]"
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
              className="w-full px-3 py-2 bg-white dark:bg-[#071a12] text-gray-900 dark:text-white border border-gray-300 dark:border-[#143225] rounded-lg focus:ring-2 focus:ring-[#00e676]"
            />
          </div>

          <div className="bg-blue-50 dark:bg-[#092233] border border-blue-200 dark:border-blue-800 rounded-lg p-3">
            <p className="text-sm text-blue-800 dark:text-blue-300">
              <strong>New quantity will be:</strong>{' '}
              <span className="font-bold text-blue-900 dark:text-blue-200">
                {formData.type === 'IN'
                  ? item.quantity + formData.quantity
                  : formData.type === 'OUT' || formData.type === 'WASTE'
                  ? item.quantity - formData.quantity
                  : 'Adjusted'}{' '}
                {item.unit}
              </span>
            </p>
          </div>

          <div className="flex gap-3 pt-4 sticky bottom-0 bg-white dark:bg-[#091a13] border-t border-gray-200 dark:border-[#143225] -mx-6 px-6 pb-6">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 dark:border-[#143225] text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-[#0c2219] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-green-500 hover:bg-green-600 text-white font-bold rounded-lg cursor-pointer"
            >
              Record Movement
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
