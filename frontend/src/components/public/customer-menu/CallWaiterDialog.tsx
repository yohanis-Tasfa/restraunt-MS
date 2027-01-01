import { ArrowRight, Bell, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";

interface CallWaiterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tableNumber: string;
  isCallingAssistance: boolean;
  assistanceCooldown: number;
  onCallAssistance: () => void;
  onRequestBill: () => void;
}

export function CallWaiterDialog({
  open,
  onOpenChange,
  tableNumber,
  isCallingAssistance,
  assistanceCooldown,
  onCallAssistance,
  onRequestBill,
}: CallWaiterDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white text-gray-900 border border-gray-200 dark:bg-surface dark:text-white dark:border-line">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-gray-900 dark:text-white">
            <Bell className="w-5 h-5 text-amber-700 dark:text-brand" />
            Need Assistance? • Table {tableNumber}
          </DialogTitle>
          <DialogDescription className="text-xs text-gray-500 dark:text-white/70">
            Your waiter will be notified immediately to assist your table.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5 py-3">
          <button
            disabled={isCallingAssistance || assistanceCooldown > 0}
            onClick={onCallAssistance}
            className="w-full p-3.5 rounded-xl bg-gray-50 dark:bg-surface-raised border border-gray-200 dark:border-line hover:border-amber-500 dark:hover:border-brand text-left transition-all cursor-pointer flex items-center justify-between disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <div>
              <p className="text-sm font-bold text-gray-900 dark:text-white">
                {isCallingAssistance
                  ? "Calling Waiter..."
                  : assistanceCooldown > 0
                  ? `Waiter Notified (${assistanceCooldown}s)`
                  : "Call Waiter"}
              </p>
              <p className="text-xs text-gray-500 dark:text-white/60">
                Water, napkins, questions, or help
              </p>
            </div>
            {isCallingAssistance ? (
              <Loader2 className="w-4 h-4 text-amber-700 dark:text-brand animate-spin" />
            ) : (
              <ArrowRight className="w-4 h-4 text-amber-700 dark:text-brand" />
            )}
          </button>

          <button
            onClick={onRequestBill}
            className="w-full p-3.5 rounded-xl bg-gray-50 dark:bg-surface-raised border border-gray-200 dark:border-line hover:border-amber-500 dark:hover:border-brand text-left transition-all cursor-pointer flex items-center justify-between"
          >
            <div>
              <p className="text-sm font-bold text-gray-900 dark:text-white">
                Request Bill & Pay
              </p>
              <p className="text-xs text-gray-500 dark:text-white/60">
                Ready to pay cash, Telebirr, CBE, or card
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-amber-700 dark:text-brand" />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
