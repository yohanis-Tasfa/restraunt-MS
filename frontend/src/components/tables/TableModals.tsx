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
      <DialogContent className="bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225]">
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
              className="bg-white dark:bg-[#071a12] border-gray-200 dark:border-[#143225] dark:text-white"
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
              className="bg-white dark:bg-[#071a12] border-gray-200 dark:border-[#143225] dark:text-white"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="dark:border-[#143225] dark:text-gray-300 dark:hover:bg-[#0c2219]"
          >
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={isPending}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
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
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225]">
        <DialogHeader>
          <DialogTitle className="text-gray-900 dark:text-white">
            QR Code - Table {table?.number}
          </DialogTitle>
          <DialogDescription className="text-gray-500 dark:text-gray-400">
            {isManager
              ? 'Generate, download, or regenerate table digital QR code'
              : 'Customer ordering QR code for quick scanning and ordering'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {table && (
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-emerald-50 dark:bg-[#071a12] border border-emerald-200 dark:border-[#143225]">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-emerald-800 dark:text-[#00e676]">
                  Seated Guest Join PIN
                </p>
                <p className="text-2xl font-mono font-extrabold tracking-widest text-gray-900 dark:text-white mt-0.5">
                  {table.tablePin || '----'}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onRotatePin(table.id)}
                disabled={isRotatingPin}
                className="text-xs dark:border-[#143225] dark:text-gray-200 dark:hover:bg-[#0c2219] cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 mr-1.5 ${isRotatingPin ? 'animate-spin' : ''}`}
                />
                Rotate PIN
              </Button>
            </div>
          )}

          {table?.qrCodeUrl ? (
            <>
              <div className="flex justify-center p-6 bg-gray-50 dark:bg-white rounded-xl border border-gray-200 dark:border-[#143225]">
                <img
                  src={table.qrCodeUrl}
                  alt={`QR Code for Table ${table.number}`}
                  className="w-64 h-64 object-contain"
                />
              </div>
              <div className="flex gap-2">
                {isManager && (
                  <Button
                    variant="outline"
                    className="flex-1 text-xs dark:border-[#143225] dark:text-gray-300 dark:hover:bg-[#0c2219]"
                    onClick={() => onRegenerateQR(table.id)}
                    disabled={isRegeneratingQR}
                  >
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                    {isRegeneratingQR ? 'Regenerating...' : 'Regenerate'}
                  </Button>
                )}
                <Button
                  variant="outline"
                  className="flex-1 text-xs dark:border-[#143225] dark:text-gray-300 dark:hover:bg-[#0c2219]"
                  onClick={() => onDownloadQR(table.id, table.number)}
                >
                  <Download className="w-3.5 h-3.5 mr-1.5" />
                  Download PNG
                </Button>
              </div>
            </>
          ) : (
            <div className="text-center py-8">
              <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-[#0c2219] flex items-center justify-center mx-auto mb-4">
                <QrCode className="w-8 h-8 text-gray-400 dark:text-gray-500" />
              </div>
              <p className="text-gray-600 dark:text-gray-400 mb-4 text-sm">
                No QR code generated yet for this table
              </p>
              {isManager ? (
                <Button
                  onClick={() => onGenerateQR(table?.id || '')}
                  disabled={isGeneratingQR}
                  className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
                >
                  <QrCode className="w-4 h-4 mr-2" />
                  {isGeneratingQR ? 'Generating...' : 'Generate QR Code'}
                </Button>
              ) : (
                <p className="text-xs text-gray-400">
                  Please request a manager to generate this QR code
                </p>
              )}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="dark:border-[#143225] dark:text-gray-300 dark:hover:bg-[#0c2219]"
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
      <DialogContent className="bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225]">
        <DialogHeader>
          <DialogTitle className="text-gray-900 dark:text-white">
            Assign Waiter - Table {table?.number}
          </DialogTitle>
          <DialogDescription className="text-gray-500 dark:text-gray-400">
            Assign or change the primary server assigned to this table
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {table?.assignedWaiter && (
            <div className="p-4 bg-emerald-50 dark:bg-[#071a12] border border-emerald-200 dark:border-[#143225] rounded-xl">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-emerald-800 dark:text-[#00e676] font-semibold uppercase tracking-wider">
                    Currently Assigned Server
                  </p>
                  <p className="text-sm font-bold text-emerald-950 dark:text-white mt-0.5">
                    {table.assignedWaiter.firstName} {table.assignedWaiter.lastName}
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400">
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
                className="mt-1 bg-white dark:bg-[#071a12] border-gray-200 dark:border-[#143225] dark:text-white"
              >
                <SelectValue placeholder="Choose a waiter" />
              </SelectTrigger>
              <SelectContent className="bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225]">
                {waiters.length === 0 ? (
                  <div className="p-2 text-sm text-gray-500 dark:text-gray-400">
                    No active waiters found
                  </div>
                ) : (
                  waiters.map((waiter: Employee) => (
                    <SelectItem
                      key={waiter.userId}
                      value={waiter.userId}
                      className="dark:text-gray-200 dark:focus:bg-[#123627]"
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
            className="dark:border-[#143225] dark:text-gray-300 dark:hover:bg-[#0c2219]"
          >
            Cancel
          </Button>
          <Button
            onClick={onAssign}
            disabled={isAssigning || !selectedWaiterId}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
          >
            {isAssigning ? 'Assigning...' : 'Assign Waiter'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
