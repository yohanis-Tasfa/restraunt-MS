import { useEffect, useState } from 'react';
import {
  CheckCircle,
  PackageCheck,
  Plus,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import type { PurchaseOrder } from '../../api/purchaseOrders';
import type { Supplier } from '../../api/suppliers';

export interface POFormItem {
  id: string;
  inventoryId: string;
  name: string;
  quantity: number;
  price: number;
  unit: string;
  isCustom?: boolean;
}

export interface AvailableIngredientOption {
  id: string;
  name: string;
  unit: string;
  defaultPrice: number;
}

interface ApprovePurchaseOrderModalProps {
  order: PurchaseOrder | null;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function ApprovePurchaseOrderModal({
  order,
  isSubmitting,
  onClose,
  onConfirm,
}: ApprovePurchaseOrderModalProps) {
  if (!order) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#0d111a] rounded-2xl max-w-md w-full shadow-2xl border border-gray-200 dark:border-[#283044] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="p-4 bg-blue-700 dark:bg-blue-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-blue-200" />
            <h3 className="font-bold text-sm">Approve Purchase Order</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-blue-200 hover:text-white hover:bg-blue-800 dark:hover:bg-blue-900"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="bg-blue-50 dark:bg-[#092233] border border-blue-200 dark:border-blue-900/50 rounded-xl p-4 space-y-2">
            <div className="flex justify-between items-center">
              <span className="font-bold text-blue-950 dark:text-blue-200 text-sm">
                PO #{order.orderNumber}
              </span>
              <span className="font-mono font-black text-blue-900 dark:text-[#eab308] text-base">
                Br {order.total.toLocaleString()}
              </span>
            </div>
            <p className="text-blue-800 dark:text-blue-300">
              Supplier: <strong className="text-blue-950 dark:text-white">{order.supplier?.name}</strong>
            </p>
            {order.notes && (
              <p className="text-gray-500 dark:text-gray-400 text-[11px] italic">
                Note: {order.notes}
              </p>
            )}
          </div>

          <div>
            <span className="font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 text-[10px]">
              Items to be Approved:
            </span>
            <div className="mt-1 bg-gray-50 dark:bg-[#141b2b] rounded-lg p-2.5 border border-gray-200 dark:border-[#283044] space-y-1.5 max-h-40 overflow-y-auto">
              {order.items?.map((item) => (
                <div key={item.id} className="flex justify-between items-center">
                  <span className="font-medium text-gray-800 dark:text-gray-200">
                    {item.inventory?.name} ({item.quantity} {item.inventory?.unit})
                  </span>
                  <span className="font-mono font-bold text-gray-900 dark:text-[#eab308]">
                    Br {item.subtotal.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 bg-gray-50 dark:bg-[#0d111a] border-t border-gray-200 dark:border-[#283044] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#141b2b] rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className="px-4 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle className="w-4 h-4" />
            <span>Confirm Approval</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface ReceivePurchaseOrderModalProps {
  order: PurchaseOrder | null;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: (expiryDates: Record<string, string>) => void;
}

export function ReceivePurchaseOrderModal({
  order,
  isSubmitting,
  onClose,
  onConfirm,
}: ReceivePurchaseOrderModalProps) {
  const [expiryDates, setExpiryDates] = useState<Record<string, string>>({});

  useEffect(() => {
    setExpiryDates({});
  }, [order?.id]);

  if (!order) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#0d111a] rounded-2xl max-w-lg w-full shadow-2xl border border-gray-200 dark:border-[#283044] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="p-4 bg-amber-700 dark:bg-amber-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-amber-200" />
            <h3 className="font-bold text-sm">Receive Shipment - PO #{order.orderNumber}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-amber-200 hover:text-white hover:bg-amber-800 dark:hover:bg-amber-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="bg-amber-50 dark:bg-[#141b2b] border border-amber-200 dark:border-amber-900/50 rounded-xl p-4 space-y-1.5">
            <div className="flex justify-between items-center">
              <span className="font-bold text-amber-950 dark:text-amber-200 text-sm">
                PO #{order.orderNumber}
              </span>
              <span className="font-mono font-black text-amber-900 dark:text-[#eab308] text-base">
                Br {order.total.toLocaleString()}
              </span>
            </div>
            <p className="text-amber-800 dark:text-amber-300">
              Supplier:{' '}
              <strong className="text-amber-950 dark:text-white">{order.supplier?.name}</strong>
            </p>
          </div>

          <div className="space-y-1.5">
            <span className="font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 text-[10px]">
              Delivered Items to Stock:
            </span>
            <div className="bg-gray-50 dark:bg-[#141b2b] rounded-lg p-3 border border-gray-200 dark:border-[#283044] space-y-3 max-h-60 overflow-y-auto">
              {order.items?.map((item) => (
                <div key={item.id} className="space-y-1.5 pb-2.5 last:pb-0 border-b last:border-b-0 border-gray-200/70 dark:border-[#283044]">
                  <div className="flex justify-between items-center text-xs">
                    <div>
                      <span className="font-semibold text-gray-800 dark:text-gray-200">
                        {item.inventory?.name}
                      </span>
                      <div className="text-[11px] text-gray-400 dark:text-gray-500">
                        {item.quantity} {item.inventory?.unit} @ Br {item.price}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-gray-900 dark:text-[#eab308]">
                      Br {item.subtotal.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[10px] font-medium text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      Expiry Date (optional):
                    </label>
                    <input
                      type="date"
                      value={expiryDates[item.id] || ''}
                      onChange={(e) =>
                        setExpiryDates((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      className="px-2 py-1 text-[11px] bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-md focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-gray-500 dark:text-gray-400">
              Leave blank to keep each item&apos;s current expiry date unchanged.
            </p>
          </div>
        </div>

        <div className="p-4 bg-gray-50 dark:bg-[#0d111a] border-t border-gray-200 dark:border-[#283044] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#141b2b] rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onConfirm(expiryDates)}
            className="px-4 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <PackageCheck className="w-4 h-4" />
            <span>Confirm Receipt</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface CreatePurchaseOrderModalProps {
  open: boolean;
  onClose: () => void;
  suppliers: Supplier[];
  availableIngredients: AvailableIngredientOption[];
  newPoSupplierId: string;
  setNewPoSupplierId: (val: string) => void;
  newPoExpectedDate: string;
  setNewPoExpectedDate: (val: string) => void;
  newPoNotes: string;
  setNewPoNotes: (val: string) => void;
  formItems: POFormItem[];
  estimatedTotal: number;
  onAddItemRow: () => void;
  onRemoveItemRow: (id: string) => void;
  onIngredientChange: (rowId: string, ingredientId: string) => void;
  onFieldChange: (
    rowId: string,
    field: 'name' | 'quantity' | 'price' | 'unit',
    value: any
  ) => void;
  onSaveOrder: (targetStatus: 'SUBMITTED' | 'APPROVED') => void;
}

export function CreatePurchaseOrderModal({
  open,
  onClose,
  suppliers,
  availableIngredients,
  newPoSupplierId,
  setNewPoSupplierId,
  newPoExpectedDate,
  setNewPoExpectedDate,
  newPoNotes,
  setNewPoNotes,
  formItems,
  estimatedTotal,
  onAddItemRow,
  onRemoveItemRow,
  onIngredientChange,
  onFieldChange,
  onSaveOrder,
}: CreatePurchaseOrderModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#0d111a] rounded-2xl max-w-2xl w-full shadow-2xl border border-gray-200 dark:border-[#283044] overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        <div className="p-4 bg-gray-900 dark:bg-black/80 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-amber-400" />
            <h3 className="font-bold text-sm">Create New Purchase Order</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 dark:hover:bg-gray-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs overflow-y-auto flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                Select Supplier *
              </label>
              <select
                value={newPoSupplierId}
                onChange={(e) => setNewPoSupplierId(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-amber-500 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white font-medium"
              >
                <option value="">-- Choose Supplier --</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.phone || 'Supplier'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                Expected Delivery Date
              </label>
              <input
                type="date"
                value={newPoExpectedDate}
                onChange={(e) => setNewPoExpectedDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-amber-500 bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-gray-800 dark:text-gray-200">
                Order Items &amp; Quantities *
              </label>
              <button
                type="button"
                onClick={onAddItemRow}
                className="px-2.5 py-1 bg-amber-50 dark:bg-[#141b2b] hover:bg-amber-100 dark:hover:bg-[#1e273b] text-amber-700 dark:text-[#eab308] border border-amber-300 dark:border-[#283044] rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Item</span>
              </button>
            </div>

            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {formItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-gray-200 dark:border-[#283044] bg-gray-50/70 dark:bg-[#141b2b] space-y-2 hover:border-gray-300 dark:hover:border-[#283044] transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-gray-400 dark:text-gray-500 w-5">
                      #{idx + 1}
                    </span>

                    <div className="flex-1">
                      {!item.isCustom ? (
                        <select
                          value={item.inventoryId}
                          onChange={(e) => onIngredientChange(item.id, e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#283044] rounded-lg bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white font-medium focus:ring-2 focus:ring-amber-500"
                        >
                          <optgroup label="Standard Ingredients">
                            {availableIngredients.map((ing) => (
                              <option key={ing.id} value={ing.id}>
                                {ing.name} ({ing.unit})
                              </option>
                            ))}
                          </optgroup>
                          <option value="__custom__">+ Custom Ingredient (Type Name)...</option>
                        </select>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            placeholder="Enter ingredient name..."
                            value={item.name}
                            onChange={(e) => onFieldChange(item.id, 'name', e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#283044] rounded-lg bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white font-medium focus:ring-2 focus:ring-amber-500"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onIngredientChange(item.id, availableIngredients[0]?.id || 'ing-1')
                            }
                            className="text-[11px] text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white underline whitespace-nowrap cursor-pointer"
                          >
                            Select list
                          </button>
                        </div>
                      )}
                    </div>

                    {formItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onRemoveItemRow(item.id)}
                        className="p-1.5 text-gray-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors cursor-pointer"
                        title="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-1">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 mb-0.5">
                        Quantity
                      </label>
                      <input
                        type="number"
                        min="0.1"
                        step="any"
                        value={item.quantity || ''}
                        onChange={(e) =>
                          onFieldChange(
                            item.id,
                            'quantity',
                            Math.max(0, parseFloat(e.target.value) || 0)
                          )
                        }
                        className="w-full px-2 py-1.5 text-xs border border-gray-300 dark:border-[#283044] rounded-lg bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white font-mono font-bold text-right"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 mb-0.5">
                        Unit
                      </label>
                      <select
                        value={item.unit}
                        onChange={(e) => onFieldChange(item.id, 'unit', e.target.value)}
                        className="w-full px-2 py-1.5 text-xs border border-gray-300 dark:border-[#283044] rounded-lg bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white font-medium"
                      >
                        <option value="kg">kg</option>
                        <option value="L">L</option>
                        <option value="bottle">bottle</option>
                        <option value="pcs">pcs</option>
                        <option value="box">box</option>
                        <option value="crate">crate</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 mb-0.5">
                        Unit Price (Br)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={item.price || ''}
                        onChange={(e) =>
                          onFieldChange(
                            item.id,
                            'price',
                            Math.max(0, parseFloat(e.target.value) || 0)
                          )
                        }
                        className="w-full px-2 py-1.5 text-xs border border-gray-300 dark:border-[#283044] rounded-lg bg-white dark:bg-[#0d111a] text-gray-900 dark:text-[#eab308] font-mono font-bold text-right"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 mb-0.5">
                        Subtotal
                      </label>
                      <div className="px-2 py-1.5 bg-gray-100 dark:bg-[#141b2b] rounded-lg text-xs font-mono font-black text-gray-900 dark:text-[#eab308] text-right truncate">
                        Br {((item.quantity || 0) * (item.price || 0)).toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              Procurement Notes
            </label>
            <input
              type="text"
              placeholder="e.g. Urgent restocking for holiday weekend"
              value={newPoNotes}
              onChange={(e) => setNewPoNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-gray-300 dark:border-[#283044] rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white"
            />
          </div>

          <div className="p-3 bg-amber-50 dark:bg-[#141b2b] rounded-xl border border-amber-200 dark:border-amber-900/50 flex justify-between items-center">
            <span className="font-bold text-amber-950 dark:text-amber-200">
              Estimated Order Total:
            </span>
            <span className="text-base font-black text-amber-950 dark:text-[#eab308] font-mono">
              Br{' '}
              {estimatedTotal.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>
        </div>

        <div className="p-4 bg-gray-50 dark:bg-[#0d111a] border-t border-gray-200 dark:border-[#283044] flex flex-wrap items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#141b2b] rounded-lg cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSaveOrder('SUBMITTED')}
            className="px-3.5 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors cursor-pointer"
          >
            Save as Pending Approval
          </button>
          <button
            type="button"
            onClick={() => onSaveOrder('APPROVED')}
            className="px-4 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-lg shadow-sm cursor-pointer"
          >
            Approve &amp; Issue PO
          </button>
        </div>
      </div>
    </div>
  );
}
