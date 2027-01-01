import { useQuery } from '@tanstack/react-query';
import { History, ArrowDownLeft, ArrowUpRight, Trash2, SlidersHorizontal, X } from 'lucide-react';
import inventoryApi from '../../api/inventory';
import type { InventoryItem } from '../../api/inventory';
import { formatCurrency } from '../../utils/format';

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
        <div className="shrink-0 p-5 border-b border-gray-200 dark:border-[#283044] flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <History className="w-5 h-5 text-amber-500" />
              Stock Movement History
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5">
              <span className="font-semibold text-gray-900 dark:text-[#eab308]">{item.name}</span> · Current:{' '}
              {item.quantity} {item.unit} · Unit Cost: {formatCurrency(item.cost)}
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

        <div className="flex-1 min-h-0 overflow-y-auto p-5">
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
