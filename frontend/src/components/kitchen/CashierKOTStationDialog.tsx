import { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { Printer, ChefHat, CheckCircle2, Smartphone, Monitor, Trash2 } from 'lucide-react';
import { useWebSocket } from '../../contexts/WebSocketContext';
import { useAuthStore } from '../../store/authStore';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';

export interface KotJob {
  id: string;
  order: any;
  items: any[];
  clientOrigin: 'MOBILE' | 'DESKTOP';
  isAddOn?: boolean;
  timestamp: string;
}

interface CashierKOTStationDialogProps {
  externalJob?: KotJob | null;
  onClearExternalJob?: () => void;
}

const STATION_ELIGIBLE_ROLES = ['Cashier', 'Manager', 'Owner', 'Admin', 'Super Admin'];

function playKotChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [880, 1174].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.01, start);
      gain.gain.exponentialRampToValueAtTime(0.22, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
      osc.start(start);
      osc.stop(start + 0.32);
    });
  } catch {
    // Ignore autoplay restriction errors
  }
}

/**
 * Standard Cashier KOT Print Station Dialog:
 * Listens for `kot:print_needed` WebSocket events (e.g. mobile waiter orders & verified pre-paid online orders)
 * and queues Kitchen Order Tickets for 1-click physical printing on the cashier desktop.
 */
export default function CashierKOTStationDialog({
  externalJob,
  onClearExternalJob,
}: CashierKOTStationDialogProps) {
  const { socket } = useWebSocket();
  const { user } = useAuthStore();
  const userRole = user?.role?.name || '';
  const [queue, setQueue] = useState<KotJob[]>([]);
  const [open, setOpen] = useState(false);
  const [printedIds, setPrintedIds] = useState<Record<string, boolean>>({});
  const seenJobIdsRef = useRef<Set<string>>(new Set());

  const isDesktopStation =
    typeof window !== 'undefined' &&
    window.innerWidth >= 1024 &&
    STATION_ELIGIBLE_ROLES.includes(userRole);

  useEffect(() => {
    if (!externalJob) return;
    setQueue((prev) => {
      const withoutDup = prev.filter((j) => j.id !== externalJob.id);
      return [externalJob, ...withoutDup];
    });
    setOpen(true);
  }, [externalJob]);

  useEffect(() => {
    if (!socket || !isDesktopStation) return;

    const handleKotPrintNeeded = (payload: any) => {
      const order = payload?.order;
      if (!order?.id) return;

      const jobKey = `${order.id}-${payload?.timestamp || Date.now()}`;
      if (seenJobIdsRef.current.has(jobKey)) return;
      seenJobIdsRef.current.add(jobKey);

      const items =
        Array.isArray(payload?.items) && payload.items.length > 0
          ? payload.items
          : Array.isArray(order.items)
          ? order.items
          : [];

      const job: KotJob = {
        id: jobKey,
        order,
        items,
        clientOrigin: payload?.clientOrigin === 'MOBILE' ? 'MOBILE' : 'DESKTOP',
        isAddOn: Boolean(payload?.isAddOn),
        timestamp: payload?.timestamp || new Date().toISOString(),
      };

      const isOnOwnDesktopPos =
        job.clientOrigin === 'DESKTOP' &&
        !job.isAddOn &&
        window.location.pathname.includes('/admin/pos');

      // Mobile waiter orders & non-POS orders auto-pop immediately on Cashier desktop
      if (!isOnOwnDesktopPos) {
        setQueue((prev) => [...prev, job]);
        setOpen(true);
        playKotChime();
      }
    };

    socket.on('kot:print_needed', handleKotPrintNeeded);
    return () => {
      socket.off('kot:print_needed', handleKotPrintNeeded);
    };
  }, [socket, isDesktopStation]);

  const currentJob = queue[0] || null;

  const handleClose = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen && externalJob && onClearExternalJob) {
      onClearExternalJob();
    }
  };

  const handlePrintAndNext = () => {
    if (!currentJob) return;
    setPrintedIds((prev) => ({ ...prev, [currentJob.id]: true }));
    window.print();
    setQueue((prev) => {
      const remaining = prev.slice(1);
      if (remaining.length === 0) {
        setOpen(false);
        if (externalJob && onClearExternalJob) {
          onClearExternalJob();
        }
      }
      return remaining;
    });
  };

  const handleDismissCurrent = () => {
    setQueue((prev) => {
      const remaining = prev.slice(1);
      if (remaining.length === 0) {
        setOpen(false);
        if (externalJob && onClearExternalJob) {
          onClearExternalJob();
        }
      }
      return remaining;
    });
  };

  const handleClearAll = () => {
    setQueue([]);
    setOpen(false);
    if (externalJob && onClearExternalJob) {
      onClearExternalJob();
    }
  };

  return (
    <>
      {queue.length > 0 && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-4 right-4 z-40 no-print flex items-center gap-2 px-4 py-2.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white shadow-lg font-bold text-xs cursor-pointer animate-pulse"
        >
          <Printer className="w-4 h-4" />
          <span>KOT Print Queue ({queue.length})</span>
        </button>
      )}

      <Dialog open={open && Boolean(currentJob)} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-md bg-white dark:bg-[#14110d] border border-gray-200 dark:border-[#332a1b]">
          <DialogHeader className="no-print">
            <div className="flex items-center justify-between pr-6">
              <DialogTitle className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
                <ChefHat className="w-5 h-5 text-amber-600 dark:text-[#eab308]" />
                Cashier KOT Print Station
              </DialogTitle>
              {queue.length > 1 && (
                <Badge className="bg-amber-100 text-amber-800 dark:bg-[#262016] dark:text-[#eab308] border-amber-300 dark:border-[#473822]">
                  1 of {queue.length} queued
                </Badge>
              )}
            </div>
            <DialogDescription className="text-xs text-gray-500 dark:text-gray-400">
              {currentJob?.clientOrigin === 'MOBILE'
                ? 'Fired from a mobile waiter device — print ticket for kitchen rail.'
                : 'Kitchen Order Ticket ready for thermal slip printing.'}
            </DialogDescription>
          </DialogHeader>

          {currentJob && (
            <div className="space-y-3">
              <div className="no-print flex items-center justify-between text-xs px-1">
                <span className="inline-flex items-center gap-1.5 font-medium text-gray-600 dark:text-gray-300">
                  {currentJob.clientOrigin === 'MOBILE' ? (
                    <Smartphone className="w-3.5 h-3.5 text-blue-600" />
                  ) : (
                    <Monitor className="w-3.5 h-3.5 text-amber-600" />
                  )}
                  Origin: {currentJob.clientOrigin}
                  {currentJob.isAddOn ? ' • ADD-ON ROUND' : ''}
                </span>
                {printedIds[currentJob.id] && (
                  <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Printed
                  </span>
                )}
              </div>

              <div className="print-slip border border-gray-300 dark:border-[#332a1b] p-4 rounded-lg bg-white dark:bg-[#1c1812] font-mono text-xs space-y-3 text-gray-900 dark:text-gray-100 max-h-[55vh] overflow-y-auto">
                <div className="text-center border-b border-dashed border-gray-300 dark:border-[#332a1b] pb-2">
                  <h3 className="font-extrabold text-sm uppercase tracking-wider text-gray-900 dark:text-white">
                    {currentJob.isAddOn ? 'KITCHEN ADD-ON TICKET' : 'KITCHEN ORDER TICKET'}
                  </h3>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    {user?.branch?.name || currentJob.order?.branch?.name || 'Main Branch'}
                  </p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                    {format(new Date(currentJob.order?.createdAt || currentJob.timestamp), 'MMM dd, yyyy HH:mm:ss')}
                  </p>
                </div>

                <div className="flex items-center justify-between border-b border-dashed border-gray-300 dark:border-[#332a1b] pb-2 font-bold text-sm text-gray-900 dark:text-white">
                  <span>
                    {currentJob.order?.table?.number
                      ? `TABLE ${currentJob.order.table.number}`
                      : currentJob.order?.type || 'ORDER'}
                  </span>
                  <span>#{String(currentJob.order?.orderNumber || '').slice(-8)}</span>
                </div>

                {currentJob.order?.paymentStatus === 'PAID' && (
                  <div className="text-[11px] font-bold uppercase tracking-wide text-center py-1 rounded bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900">
                    PRE-PAID AT COUNTER ({currentJob.order.paymentMethod || 'PAID'})
                  </div>
                )}

                <div className="space-y-2 py-1">
                  {currentJob.items.map((it: any, idx: number) => (
                    <div key={idx} className="border-b border-dotted border-gray-200 dark:border-[#2a2217] pb-1.5 last:border-b-0">
                      <div className="flex justify-between font-bold text-sm text-gray-900 dark:text-white">
                        <span>
                          {it.quantity}x {it.menuItem?.name || it.name || 'Dish'}
                        </span>
                      </div>
                      {it.variantName && (
                        <p className="text-[11px] text-gray-600 dark:text-gray-400 pl-4">
                          Variant: {it.variantName}
                        </p>
                      )}
                      {it.notes && (
                        <p className="text-[11px] font-semibold text-red-600 dark:text-red-400 pl-4 italic">
                          Note: {it.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {currentJob.order?.notes && (
                  <div className="border-t border-dashed border-gray-300 dark:border-[#332a1b] pt-2 text-[11px] font-semibold text-amber-700 dark:text-[#eab308]">
                    ORDER NOTE: {currentJob.order.notes}
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="no-print gap-2 sm:gap-2 flex-wrap">
            {queue.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearAll}
                className="text-gray-500 hover:text-red-600 text-xs cursor-pointer mr-auto"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" />
                Clear Queue
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={handleDismissCurrent}
              className="cursor-pointer dark:border-[#332a1b]"
            >
              Skip / Close
            </Button>
            <Button
              type="button"
              onClick={handlePrintAndNext}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
            >
              <Printer className="w-4 h-4 mr-1.5" />
              {queue.length > 1 ? 'Print KOT & Next' : 'Print KOT Slip'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
