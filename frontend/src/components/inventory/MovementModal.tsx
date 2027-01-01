import { useState } from 'react';
import type { AddMovementInput, InventoryItem } from '../../api/inventory';
import { round2, round4 } from '../../utils/format';
import { INVENTORY_PAYMENT_METHODS } from './constants';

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
      totalCost: prev.type === 'IN' ? round2(quantity * prev.costPerUnit) : 0,
    }));
  };

  const handleCostPerUnitChange = (costPerUnit: number) => {
    setFormData((prev) => ({
      ...prev,
      costPerUnit,
      totalCost: round2(prev.quantity * costPerUnit),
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

  const adjustmentDelta = round4(formData.quantity - item.quantity);
  const previewQty =
    formData.type === 'IN'
      ? round4(item.quantity + formData.quantity)
      : formData.type === 'OUT' || formData.type === 'WASTE'
      ? round4(item.quantity - formData.quantity)
      : formData.quantity;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] rounded-xl max-w-md w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="shrink-0 p-6 border-b border-gray-200 dark:border-[#283044]">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Record Stock Movement</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Item: <span className="font-semibold text-gray-900 dark:text-[#eab308]">{item.name}</span> (Current:{' '}
            {item.quantity} {item.unit})
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4">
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
              <div className="border-t border-gray-200 dark:border-[#283044] pt-4 mt-2 space-y-3">
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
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

                <div>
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

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={formData.paymentMethod}
                    onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                    className="w-full px-3 py-2 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-[#eab308]"
                  >
                    {INVENTORY_PAYMENT_METHODS.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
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
                    Updates this item&apos;s expiry date when filled; leave blank to keep existing date.
                  </p>
                </div>

                {formData.totalCost > 0 && (
                  <div className="bg-amber-50 dark:bg-[#141b2b] border border-amber-200 dark:border-[#eab308]/30 rounded-lg p-3">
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
          </div>

          <div className="shrink-0 flex gap-3 px-6 py-4 bg-white dark:bg-[#0d111a] border-t border-gray-200 dark:border-[#283044]">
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
