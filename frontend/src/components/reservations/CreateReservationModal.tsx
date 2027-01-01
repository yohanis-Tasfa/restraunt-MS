import { Users, X } from 'lucide-react';
import type { Table } from '../../api/tables';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import type { ReservationFormState } from './reservationModalHelpers';

interface TableSuggestion {
  tables: Table[];
  totalCapacity: number;
  waste: number;
}

interface CreateReservationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: ReservationFormState;
  setFormData: React.Dispatch<React.SetStateAction<ReservationFormState>>;
  availableTables: Table[];
  suggestedTables: TableSuggestion[];
  selectedTablesCapacity: number;
  isPending: boolean;
  onSubmit: () => void;
}

export function CreateReservationModal({
  open,
  onOpenChange,
  formData,
  setFormData,
  availableTables,
  suggestedTables,
  selectedTablesCapacity,
  isPending,
  onSubmit,
}: CreateReservationModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0d111a] border-gray-200 dark:border-[#283044]">
        <DialogHeader>
          <DialogTitle className="text-gray-900 dark:text-white">New Reservation</DialogTitle>
          <DialogDescription className="text-gray-500 dark:text-gray-400">
            Create a new table reservation
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="firstName">First Name *</Label>
              <Input
                id="firstName"
                value={formData.customerFirstName}
                onChange={(e) => setFormData({ ...formData, customerFirstName: e.target.value })}
                placeholder="John"
              />
            </div>
            <div>
              <Label htmlFor="lastName">Last Name *</Label>
              <Input
                id="lastName"
                value={formData.customerLastName}
                onChange={(e) => setFormData({ ...formData, customerLastName: e.target.value })}
                placeholder="Doe"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="phone">Phone *</Label>
              <Input
                id="phone"
                type="tel"
                value={formData.customerPhone}
                onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })}
                placeholder="+251 912 345 678"
              />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.customerEmail}
                onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })}
                placeholder="john@example.com"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="datetime">Date & Time *</Label>
            <Input
              id="datetime"
              type="datetime-local"
              value={formData.reservationDateTime}
              onChange={(e) => setFormData({ ...formData, reservationDateTime: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="guests">Number of Guests *</Label>
              <Input
                id="guests"
                type="number"
                min="1"
                value={formData.guests}
                onChange={(e) => setFormData({ ...formData, guests: e.target.value })}
                placeholder="4"
              />
            </div>
            <div>
              <Label>Selected Tables Capacity</Label>
              <div className="flex items-center gap-2 h-10 px-3 py-2 border border-gray-300 rounded-md bg-gray-50">
                <Users className="w-4 h-4 text-gray-500" />
                <span className="font-medium">
                  {selectedTablesCapacity > 0 ? selectedTablesCapacity : '—'}
                </span>
                {formData.guests && selectedTablesCapacity > 0 && (
                  <span
                    className={`ml-auto text-xs ${
                      selectedTablesCapacity >= parseInt(formData.guests)
                        ? 'text-emerald-600'
                        : 'text-red-600'
                    }`}
                  >
                    {selectedTablesCapacity >= parseInt(formData.guests)
                      ? 'Sufficient'
                      : 'Insufficient'}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div>
            <Label>Table Assignment (Optional)</Label>
            <p className="text-xs text-gray-500 mb-2">
              Select one or more tables for this reservation
            </p>

            {suggestedTables.length > 0 && formData.guests && (
              <div className="mb-3 p-3 bg-blue-50 border border-blue-200 rounded-md">
                <p className="text-xs font-medium text-blue-900 mb-2">
                  Suggested table combinations for {formData.guests} guests:
                </p>
                <div className="space-y-1">
                  {suggestedTables.map((suggestion, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setFormData({
                          ...formData,
                          tableIds: suggestion.tables.map((t) => t.id),
                        });
                      }}
                      className="w-full text-left px-2 py-1.5 text-xs bg-white hover:bg-blue-100 border border-blue-200 rounded transition-colors"
                    >
                      <span className="font-medium">
                        {suggestion.tables.map((t) => `Table ${t.number}`).join(' + ')}
                      </span>
                      <span className="text-gray-600 ml-2">
                        ({suggestion.tables.map((t) => t.capacity).join(' + ')} ={' '}
                        {suggestion.totalCapacity} seats)
                      </span>
                      {suggestion.waste === 0 && (
                        <span className="ml-2 text-emerald-600">Perfect fit!</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="border border-gray-300 rounded-md max-h-48 overflow-y-auto">
              {availableTables.length === 0 ? (
                <div className="p-4 text-center text-sm text-gray-500">
                  No available tables at the moment
                </div>
              ) : (
                <div className="divide-y divide-gray-200">
                  {availableTables.map((table) => {
                    const isSelected = formData.tableIds.includes(table.id);
                    return (
                      <label
                        key={table.id}
                        className={`flex items-center gap-3 p-3 cursor-pointer hover:bg-gray-50 transition-colors ${
                          isSelected ? 'bg-amber-50' : ''
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setFormData({
                                ...formData,
                                tableIds: [...formData.tableIds, table.id],
                              });
                            } else {
                              setFormData({
                                ...formData,
                                tableIds: formData.tableIds.filter((id) => id !== table.id),
                              });
                            }
                          }}
                          className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500"
                        />
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-gray-900">Table {table.number}</span>
                            <div className="flex items-center gap-1 text-sm text-gray-600">
                              <Users className="w-4 h-4" />
                              <span>{table.capacity} seats</span>
                            </div>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {formData.tableIds.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {formData.tableIds.map((tableId) => {
                  const table = availableTables.find((t) => t.id === tableId);
                  if (!table) return null;
                  return (
                    <div
                      key={tableId}
                      className="inline-flex items-center gap-2 px-3 py-1 bg-amber-100 text-amber-800 rounded-full text-sm"
                    >
                      <span>
                        Table {table.number} ({table.capacity})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setFormData({
                            ...formData,
                            tableIds: formData.tableIds.filter((id) => id !== tableId),
                          });
                        }}
                        className="hover:bg-amber-200 rounded-full p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <Label htmlFor="notes">Special Notes</Label>
            <textarea
              id="notes"
              className="w-full px-3 py-2 border border-gray-300 dark:border-[#283044] dark:bg-[#141b2b] dark:text-white rounded-md focus:outline-none focus:ring-2 focus:ring-amber-500"
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Any special requests or dietary restrictions..."
            />
          </div>

          <div className="p-3 rounded-lg bg-amber-50/60 dark:bg-[#141b2b] border border-amber-200 dark:border-[#283044] space-y-2">
            <p className="text-xs font-bold text-gray-800 dark:text-gray-200">
              Pre-Paid Phone/Walk-in Deposit (Optional)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <Label htmlFor="depositAmount" className="text-xs">Deposit (ETB)</Label>
                <Input
                  id="depositAmount"
                  type="number"
                  min="0"
                  placeholder="200"
                  value={formData.depositAmount}
                  onChange={(e) => setFormData({ ...formData, depositAmount: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="depositMethod" className="text-xs">Method</Label>
                <select
                  id="depositMethod"
                  value={formData.depositMethod}
                  onChange={(e) => setFormData({ ...formData, depositMethod: e.target.value })}
                  className="w-full h-10 px-2.5 rounded-md border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#0d111a] text-sm dark:text-white"
                >
                  <option value="TELEBIRR">Telebirr</option>
                  <option value="CBE_BIRR">CBE Birr</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash Deposit</option>
                </select>
              </div>
              <div>
                <Label htmlFor="depositTxRef" className="text-xs">Tx Reference</Label>
                <Input
                  id="depositTxRef"
                  placeholder="Ref #"
                  value={formData.depositTxRef}
                  onChange={(e) => setFormData({ ...formData, depositTxRef: e.target.value })}
                />
              </div>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={isPending}>
            {isPending ? 'Creating...' : 'Create Reservation'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
