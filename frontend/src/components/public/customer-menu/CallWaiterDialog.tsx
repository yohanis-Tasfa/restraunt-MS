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
      <DialogContent className="sm:max-w-md bg-white text-gray-900 border border-gray-200 dark:bg-[#0d111a] dark:text-white dark:border-[#283044]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-gray-900 dark:text-white">
            <Bell className="w-5 h-5 text-amber-700 dark:text-[#eab308]" />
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
            className="w-full p-3.5 rounded-xl bg-gray-50 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] hover:border-amber-500 dark:hover:border-[#eab308] text-left transition-all cursor-pointer flex items-center justify-between disabled:opacity-60 disabled:cursor-not-allowed"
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
              <Loader2 className="w-4 h-4 text-amber-700 dark:text-[#eab308] animate-spin" />
            ) : (
              <ArrowRight className="w-4 h-4 text-amber-700 dark:text-[#eab308]" />
            )}
          </button>

          <button
            onClick={onRequestBill}
            className="w-full p-3.5 rounded-xl bg-gray-50 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] hover:border-amber-500 dark:hover:border-[#eab308] text-left transition-all cursor-pointer flex items-center justify-between"
          >
            <div>
              <p className="text-sm font-bold text-gray-900 dark:text-white">
                Request Bill & Pay
              </p>
              <p className="text-xs text-gray-500 dark:text-white/60">
                Ready to pay cash, Telebirr, CBE, or card
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-amber-700 dark:text-[#eab308]" />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
