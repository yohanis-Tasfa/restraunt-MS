import { useEffect, useState } from 'react';
import { Download, QrCode, RefreshCw } from 'lucide-react';
import type { Table } from '../../api/tables';
import type { Employee } from '../../api/employees';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';

function formatTableLabel(number?: string): string {
  if (!number) return '';
  const trimmed = number.trim();
  return /^t\d/i.test(trimmed) ? trimmed : `Table ${trimmed}`;
}

interface TableFormModalProps {
  mode: 'create' | 'edit';
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: { number: string; capacity: string };
  setFormData: React.Dispatch<React.SetStateAction<{ number: string; capacity: string }>>;
  isPending: boolean;
  onSubmit: () => void;
}

export function TableFormModal({
  mode,
  open,
  onOpenChange,
  formData,
  setFormData,
  isPending,
  onSubmit,
}: TableFormModalProps) {
  const isEdit = mode === 'edit';
  const idPrefix = isEdit ? 'edit-' : '';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-white dark:bg-[#0d111a] border-gray-200 dark:border-[#283044]">
        <DialogHeader>
          <DialogTitle className="text-gray-900 dark:text-white">
            {isEdit ? 'Edit Table' : 'Add New Table'}
          </DialogTitle>
          <DialogDescription className="text-gray-500 dark:text-gray-400">
            {isEdit
              ? 'Update table number and seating capacity'
              : 'Create a new table for your restaurant branch'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor={`${idPrefix}number`} className="text-gray-900 dark:text-gray-200">
              Table Number *
            </Label>
            <Input
              id={`${idPrefix}number`}
              placeholder="e.g., 1, A1, T-101"
              value={formData.number}
              onChange={(e) => setFormData({ ...formData, number: e.target.value })}
              className="bg-white dark:bg-[#141b2b] border-gray-200 dark:border-[#283044] dark:text-white"
            />
          </div>
          <div>
            <Label htmlFor={`${idPrefix}capacity`} className="text-gray-900 dark:text-gray-200">
              {isEdit ? 'Capacity *' : 'Capacity (Seats) *'}
            </Label>
            <Input
              id={`${idPrefix}capacity`}
              type="number"
              min="1"
              placeholder="Number of seats"
              value={formData.capacity}
              onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
              className="bg-white dark:bg-[#141b2b] border-gray-200 dark:border-[#283044] dark:text-white"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="dark:border-[#283044] dark:text-gray-300 dark:hover:bg-[#141b2b]"
          >
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={isPending}
            className="bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] font-semibold"
          >
            {isPending
              ? isEdit
                ? 'Updating...'
                : 'Creating...'
              : isEdit
              ? 'Update Table'
              : 'Create Table'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface TableQRModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  table: Table | null;
  isManager: boolean;
  isRotatingPin: boolean;
  isGeneratingQR: boolean;
  isRegeneratingQR: boolean;
  onRotatePin: (id: string) => void;
  onGenerateQR: (id: string) => void;
  onRegenerateQR: (id: string) => void;
  onDownloadQR: (id: string, tableNumber: string) => void;
}

export function TableQRModal({
  open,
  onOpenChange,
  table,
  isManager,
  isRotatingPin,
  isGeneratingQR,
  isRegeneratingQR,
  onRotatePin,
  onGenerateQR,
  onRegenerateQR,
  onDownloadQR,
}: TableQRModalProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [table?.qrCodeUrl]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm bg-white dark:bg-[#0d111a] border-gray-200 dark:border-[#283044]">
        <DialogHeader>
          <DialogTitle className="text-gray-900 dark:text-white">
            QR Code — {formatTableLabel(table?.number)}
          </DialogTitle>
          <DialogDescription className="text-gray-500 dark:text-gray-400">
            {isManager
              ? 'Scan, download, or regenerate the table QR code'
              : 'Show this QR code to seated guests to order'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {table && (
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-50 dark:bg-[#141b2b] border border-amber-200 dark:border-[#283044]">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-amber-800 dark:text-[#eab308]">
                  Guest Join PIN
                </p>
                <p className="text-2xl font-mono font-extrabold tracking-widest text-gray-900 dark:text-white leading-tight mt-0.5">
                  {table.tablePin || '----'}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onRotatePin(table.id)}
                disabled={isRotatingPin}
                className="h-8 px-2.5 text-xs dark:border-[#283044] dark:text-gray-200 dark:hover:bg-[#1e273b] cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 mr-1.5 ${isRotatingPin ? 'animate-spin' : ''}`}
                />
                Rotate PIN
              </Button>
            </div>
          )}

          {table?.qrCodeUrl ? (
            <div className="space-y-3">
              <div className="relative flex items-center justify-center p-4 bg-white rounded-xl border border-gray-200 dark:border-[#283044] mx-auto w-fit">
                {imgError ? (
                  <div className="w-52 h-52 flex flex-col items-center justify-center text-center gap-2 text-gray-500">
                    <QrCode className="w-8 h-8 text-gray-400" />
                    <p className="text-xs">Failed to load QR image.</p>
                    {isManager && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs"
                        onClick={() => onRegenerateQR(table.id)}
                        disabled={isRegeneratingQR}
                      >
                        Try Regenerating
                      </Button>
                    )}
                  </div>
                ) : (
                  <img
                    src={table.qrCodeUrl}
                    alt={`QR Code for ${formatTableLabel(table.number)}`}
                    className={`w-52 h-52 object-contain transition-opacity ${
                      isRegeneratingQR ? 'opacity-40' : 'opacity-100'
                    }`}
                    onError={() => setImgError(true)}
                  />
                )}
                {isRegeneratingQR && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/60">
                    <RefreshCw className="w-6 h-6 text-amber-600 animate-spin" />
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                {isManager && (
                  <Button
                    variant="outline"
                    className="flex-1 h-9 text-xs dark:border-[#283044] dark:text-gray-200 dark:hover:bg-[#1e273b] cursor-pointer"
                    onClick={() => onRegenerateQR(table.id)}
                    disabled={isRegeneratingQR}
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 mr-1.5 ${isRegeneratingQR ? 'animate-spin' : ''}`}
                    />
                    {isRegeneratingQR ? 'Regenerating...' : 'Regenerate'}
                  </Button>
                )}
                <Button
                  className="flex-1 h-9 text-xs font-semibold bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] cursor-pointer"
                  onClick={() => onDownloadQR(table.id, table.number)}
                >
                  <Download className="w-3.5 h-3.5 mr-1.5" />
                  Download PNG
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-center py-6 rounded-xl border border-dashed border-gray-200 dark:border-[#283044] bg-gray-50/60 dark:bg-[#141b2b]/50">
              <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-[#1e273b] flex items-center justify-center mx-auto mb-3">
                <QrCode className="w-6 h-6 text-gray-400 dark:text-gray-500" />
              </div>
              <p className="text-gray-600 dark:text-gray-400 mb-4 text-xs">
                No QR code generated yet for this table
              </p>
              {isManager ? (
                <Button
                  onClick={() => onGenerateQR(table?.id || '')}
                  disabled={isGeneratingQR || !table?.id}
                  className="h-9 px-4 bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] text-xs font-semibold cursor-pointer"
                >
                  {isGeneratingQR ? (
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <QrCode className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  {isGeneratingQR ? 'Generating...' : 'Generate QR Code'}
                </Button>
              ) : (
                <p className="text-xs text-gray-400">
                  Ask a manager to generate this QR code
                </p>
              )}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-9 text-xs dark:border-[#283044] dark:text-gray-300 dark:hover:bg-[#1e273b] cursor-pointer"
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface WaiterAssignmentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  table: Table | null;
  waiters: Employee[];
  selectedWaiterId: string;
  setSelectedWaiterId: (id: string) => void;
  isAssigning: boolean;
  isUnassigning: boolean;
  onAssign: () => void;
  onUnassign: (tableId: string) => void;
}

export function WaiterAssignmentModal({
  open,
  onOpenChange,
  table,
  waiters,
  selectedWaiterId,
  setSelectedWaiterId,
  isAssigning,
  isUnassigning,
  onAssign,
  onUnassign,
}: WaiterAssignmentModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-white dark:bg-[#0d111a] border-gray-200 dark:border-[#283044]">
        <DialogHeader>
          <DialogTitle className="text-gray-900 dark:text-white">
            Assign Waiter — {formatTableLabel(table?.number)}
          </DialogTitle>
          <DialogDescription className="text-gray-500 dark:text-gray-400">
            Assign or change the primary server assigned to this table
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {table?.assignedWaiter && (
            <div className="p-4 bg-amber-50 dark:bg-[#141b2b] border border-amber-200 dark:border-[#283044] rounded-xl">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-amber-800 dark:text-[#eab308] font-semibold uppercase tracking-wider">
                    Currently Assigned Server
                  </p>
                  <p className="text-sm font-bold text-amber-950 dark:text-white mt-0.5">
                    {table.assignedWaiter.firstName} {table.assignedWaiter.lastName}
                  </p>
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    {table.assignedWaiter.email}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs"
                  onClick={() => onUnassign(table.id)}
                  disabled={isUnassigning}
                >
                  {isUnassigning ? 'Removing...' : 'Remove'}
                </Button>
              </div>
            </div>
          )}
          <div>
            <Label htmlFor="waiter-select" className="text-gray-900 dark:text-gray-200">
              Select Waiter
            </Label>
            <Select value={selectedWaiterId} onValueChange={setSelectedWaiterId}>
              <SelectTrigger
                id="waiter-select"
                className="mt-1 bg-white dark:bg-[#141b2b] border-gray-200 dark:border-[#283044] dark:text-white"
              >
                <SelectValue placeholder="Choose a waiter" />
              </SelectTrigger>
              <SelectContent className="bg-white dark:bg-[#0d111a] border-gray-200 dark:border-[#283044]">
                {waiters.length === 0 ? (
                  <div className="p-2 text-sm text-gray-500 dark:text-gray-400">
                    No active waiters found
                  </div>
                ) : (
                  waiters.map((waiter: Employee) => (
                    <SelectItem
                      key={waiter.userId}
                      value={waiter.userId}
                      className="dark:text-gray-200 dark:focus:bg-[#1e273b]"
                    >
                      {waiter.user.firstName} {waiter.user.lastName} ({waiter.position || 'Waiter'})
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="dark:border-[#283044] dark:text-gray-300 dark:hover:bg-[#141b2b]"
          >
            Cancel
          </Button>
          <Button
            onClick={onAssign}
            disabled={isAssigning || !selectedWaiterId}
            className="bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] font-semibold"
          >
            {isAssigning ? 'Assigning...' : 'Assign Waiter'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
