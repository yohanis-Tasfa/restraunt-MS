import { useState, useEffect } from 'react';
import { ShieldAlert, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Button } from '../ui/button';

export interface FakeCallConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tableNumber?: string | number;
  requestTypeLabel?: string;
  isLoading?: boolean;
  onConfirm: (reason: string) => void;
}

const FAKE_CALL_REASONS = [
  'Empty table — no guests seated',
  'Accidental / pocket tap',
  'Repeated prank spam from QR code',
];

export default function FakeCallConfirmDialog({
  open,
  onOpenChange,
  tableNumber,
  requestTypeLabel,
  isLoading = false,
  onConfirm,
}: FakeCallConfirmDialogProps) {
  const [selectedReason, setSelectedReason] = useState(FAKE_CALL_REASONS[0]);
  const [customReason, setCustomReason] = useState('');

  useEffect(() => {
    if (open) {
      setSelectedReason(FAKE_CALL_REASONS[0]);
      setCustomReason('');
    }
  }, [open]);

  const handleConfirm = () => {
    const finalReason = customReason.trim() || selectedReason;
    onConfirm(finalReason);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white dark:bg-[#14110d] border border-gray-200 dark:border-[#332a1b]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-red-600 dark:text-red-400">
            <ShieldAlert className="w-5 h-5" />
            Mark as Fake / Prank Call
          </DialogTitle>
          <DialogDescription className="text-xs text-gray-600 dark:text-gray-400 pt-1">
            Table <span className="font-semibold text-gray-900 dark:text-white">{tableNumber || 'N/A'}</span>
            {requestTypeLabel ? ` (${requestTypeLabel})` : ''}: this will dismiss the call, close the guest QR session if no active orders exist, keep the table Available, and block this device from sending calls for 2 hours.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div>
            <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">
              Reason (optional)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {FAKE_CALL_REASONS.map((reason) => {
                const active = selectedReason === reason && !customReason.trim();
                return (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => {
                      setSelectedReason(reason);
                      setCustomReason('');
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-gray-50 dark:bg-[#1c1812] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-[#332a1b] hover:border-red-300'
                    }`}
                  >
                    {reason}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Custom note
            </label>
            <input
              type="text"
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="Or type a custom note..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-[#332a1b] bg-white dark:bg-[#1c1812] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
            className="cursor-pointer dark:border-[#332a1b]"
          >
            Back
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={isLoading}
            className="bg-red-600 hover:bg-red-700 text-white cursor-pointer"
          >
            {isLoading && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
            Dismiss &amp; Block Caller (2h)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
