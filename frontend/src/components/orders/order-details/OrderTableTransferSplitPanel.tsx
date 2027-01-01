import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowRightLeft, Split } from 'lucide-react';
import { ordersApi, type Order } from '../../../api/orders';
import { tablesApi } from '../../../api/tables';
import { Button } from '../../ui/button';

interface OrderTableTransferSplitPanelProps {
  open: boolean;
  order: Order;
  isCashier: boolean;
  totalUnitsCount: number;
  onOrderMutated?: (updated?: Order) => void;
}

export function OrderTableTransferSplitPanel({
  open,
  order,
  isCashier,
  totalUnitsCount,
  onOrderMutated,
}: OrderTableTransferSplitPanelProps) {
  const queryClient = useQueryClient();
  const [showTransferPanel, setShowTransferPanel] = useState(false);
  const [targetTableId, setTargetTableId] = useState('');
  const [showSplitPanel, setShowSplitPanel] = useState(false);
  const [splitSelections, setSplitSelections] = useState<Record<string, number>>({});

  const { data: tablesResp } = useQuery({
    queryKey: ['tables'],
    queryFn: () => tablesApi.getTables(),
    enabled: Boolean(open && showTransferPanel),
  });

  const transferTables = (tablesResp?.data || []).filter((t: any) => t.id !== order.tableId);

  const transferMutation = useMutation({
    mutationFn: () => ordersApi.transferTable(order.id, targetTableId),
    onSuccess: (updated) => {
      toast.success('Order transferred to new table!');
      setShowTransferPanel(false);
      setTargetTableId('');
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      onOrderMutated?.(updated);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to transfer table');
    },
  });

  const splitMutation = useMutation({
    mutationFn: (itemsPayload: Array<{ orderItemId: string; quantity?: number }>) =>
      ordersApi.splitOrder(order.id, itemsPayload),
    onSuccess: (res) => {
      toast.success(
        `Created split check #${res.splitOrder.orderNumber} (${res.splitOrder.total.toFixed(2)} ETB)`
      );
      setShowSplitPanel(false);
      setSplitSelections({});
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      onOrderMutated?.(res.parentOrder);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to split order');
    },
  });

  return (
    <div className="p-3 rounded-xl bg-gray-50 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {order.type === 'DINE_IN' && !isCashier && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setShowTransferPanel((v) => !v);
              setShowSplitPanel(false);
            }}
            className="h-8 text-xs font-semibold gap-1 cursor-pointer"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            Transfer Table
          </Button>
        )}

        {totalUnitsCount >= 2 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setShowSplitPanel((v) => !v);
              setShowTransferPanel(false);
            }}
            className="h-8 text-xs font-semibold gap-1 cursor-pointer"
          >
            <Split className="w-3.5 h-3.5" />
            Split Check By Item
          </Button>
        )}
      </div>

      {showTransferPanel && (
        <div className="pt-2 border-t border-gray-200 dark:border-[#283044] flex flex-wrap items-center gap-2">
          <select
            value={targetTableId}
            onChange={(e) => setTargetTableId(e.target.value)}
            className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs rounded-lg border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white"
          >
            <option value="">Select destination table...</option>
            {transferTables.map((t: any) => (
              <option key={t.id} value={t.id}>
                Table {t.number} ({t.capacity} seats • {t.status})
              </option>
            ))}
          </select>
          <Button
            type="button"
            size="sm"
            disabled={!targetTableId || transferMutation.isPending}
            onClick={() => transferMutation.mutate()}
            className="h-8 text-xs bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
          >
            {transferMutation.isPending ? 'Moving...' : 'Confirm Move'}
          </Button>
        </div>
      )}

      {showSplitPanel && (
        <div className="pt-2 border-t border-gray-200 dark:border-[#283044] space-y-2 text-xs">
          <p className="font-semibold text-gray-700 dark:text-gray-300">
            Select item quantities to move onto a separate printable check (at least 1 item stays here):
          </p>
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {(order.items || []).map((item: any) => {
              const qtySelected = splitSelections[item.id] || 0;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044]"
                >
                  <span className="font-medium text-gray-900 dark:text-white truncate">
                    {item.quantity}x {item.menuItem?.name || 'Dish'} (Br {Number(item.price).toFixed(2)})
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-gray-500 dark:text-gray-400">Move:</span>
                    <input
                      type="number"
                      min={0}
                      max={item.quantity}
                      value={qtySelected}
                      onChange={(e) => {
                        const v = Math.max(
                          0,
                          Math.min(item.quantity, parseInt(e.target.value, 10) || 0)
                        );
                        setSplitSelections((prev) => ({ ...prev, [item.id]: v }));
                      }}
                      className="w-14 px-2 py-1 text-center rounded border border-gray-300 dark:border-[#283044] bg-gray-50 dark:bg-[#141b2b] text-gray-900 dark:text-white"
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <Button
            type="button"
            size="sm"
            disabled={
              splitMutation.isPending ||
              Object.values(splitSelections).every((q) => !q || q <= 0)
            }
            onClick={() => {
              const payload = Object.entries(splitSelections)
                .filter(([, q]) => q > 0)
                .map(([orderItemId, quantity]) => ({ orderItemId, quantity }));
              splitMutation.mutate(payload);
            }}
            className="w-full h-8 text-xs bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
          >
            {splitMutation.isPending ? 'Splitting Bill...' : 'Create Separate Check'}
          </Button>
        </div>
      )}
    </div>
  );
}
