import { format } from 'date-fns';
import { CheckCircle, UserCheck, Users, X } from 'lucide-react';
import { ReservationStatus, type Reservation } from '../../api/reservations';
import type { Table } from '../../api/tables';
import { Badge } from '../ui/badge';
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

export interface ReservationFormState {
  customerFirstName: string;
  customerLastName: string;
  customerPhone: string;
  customerEmail: string;
  reservationDateTime: string;
  guests: string;
  tableIds: string[];
  notes: string;
}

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
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225]">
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
                        ? 'text-green-600'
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
                        <span className="ml-2 text-green-600">Perfect fit!</span>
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
                          isSelected ? 'bg-green-50' : ''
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
                          className="w-4 h-4 text-green-600 rounded focus:ring-green-500"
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
                      className="inline-flex items-center gap-2 px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm"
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
                        className="hover:bg-green-200 rounded-full p-0.5"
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
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
              rows={3}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Any special requests or dietary restrictions..."
            />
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

interface ReservationDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reservation: Reservation | null;
  getStatusColor: (status: ReservationStatus) => string;
  canConfirm: boolean;
  canSeat: boolean;
  canComplete: boolean;
  canMarkNoShow: boolean;
  canCancel: boolean;
  canDelete: boolean;
  onUpdateStatus: (status: ReservationStatus) => void;
  onCancelReservation: () => void;
  onDeleteReservation: () => void;
}

export function ReservationDetailsModal({
  open,
  onOpenChange,
  reservation,
  getStatusColor,
  canConfirm,
  canSeat,
  canComplete,
  canMarkNoShow,
  canCancel,
  canDelete,
  onUpdateStatus,
  onCancelReservation,
  onDeleteReservation,
}: ReservationDetailsModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225]">
        <DialogHeader>
          <DialogTitle className="text-gray-900 dark:text-white">Reservation Details</DialogTitle>
        </DialogHeader>

        {reservation && (
          <div className="space-y-4 text-gray-900 dark:text-gray-100">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Customer</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {reservation.customer.firstName} {reservation.customer.lastName}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Phone</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {reservation.customer.phone || '-'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Date & Time</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {format(new Date(reservation.reservationDate), 'PPP p')}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Guests</p>
                <p className="font-medium text-gray-900 dark:text-white flex items-center gap-1">
                  <Users className="w-4 h-4" />
                  {reservation.guests}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Table</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {reservation.reservationTables && reservation.reservationTables.length > 0
                    ? reservation.reservationTables.map((rt) => `Table ${rt.table.number}`).join(', ')
                    : reservation.table
                    ? `Table ${reservation.table.number}`
                    : 'Not assigned'}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Status</p>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Badge className={getStatusColor(reservation.status)}>{reservation.status}</Badge>
                  {reservation.confirmationCode && (
                    <Badge variant="outline" className="font-mono text-xs">
                      {reservation.confirmationCode}
                    </Badge>
                  )}
                  {reservation.source === 'ONLINE' && (
                    <Badge className="bg-emerald-100 text-emerald-800 dark:bg-[#123627] dark:text-[#00e676] text-[10px]">
                      ONLINE
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {reservation.notes && (
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Notes</p>
                <p className="text-sm bg-gray-50 dark:bg-[#071a12] border border-gray-100 dark:border-[#143225] p-3 rounded">
                  {reservation.notes}
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-4 border-t border-gray-200 dark:border-[#143225]">
              {canConfirm && reservation.status === ReservationStatus.PENDING && (
                <Button
                  onClick={() => onUpdateStatus(ReservationStatus.CONFIRMED)}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Confirm Booking
                </Button>
              )}

              {canSeat &&
                (reservation.status === ReservationStatus.CONFIRMED ||
                  reservation.status === ReservationStatus.PENDING) && (
                  <Button
                    onClick={() => onUpdateStatus(ReservationStatus.SEATED)}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                  >
                    <UserCheck className="w-4 h-4 mr-2" />
                    Seat Guests
                  </Button>
                )}

              {canComplete && reservation.status === ReservationStatus.SEATED && (
                <Button
                  onClick={() => onUpdateStatus(ReservationStatus.COMPLETED)}
                  className="flex-1 bg-gray-900 hover:bg-gray-800 text-white"
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Complete & Free Table
                </Button>
              )}

              {canMarkNoShow &&
                (reservation.status === ReservationStatus.CONFIRMED ||
                  reservation.status === ReservationStatus.PENDING) && (
                  <Button
                    variant="outline"
                    className="border-amber-300 text-amber-700 hover:bg-amber-50"
                    onClick={() => onUpdateStatus(ReservationStatus.NO_SHOW)}
                  >
                    Mark No-Show
                  </Button>
                )}

              {canCancel &&
                reservation.status !== ReservationStatus.COMPLETED &&
                reservation.status !== ReservationStatus.CANCELLED &&
                reservation.status !== ReservationStatus.NO_SHOW && (
                  <Button variant="destructive" onClick={onCancelReservation}>
                    <X className="w-4 h-4 mr-2" />
                    Cancel Booking
                  </Button>
                )}

              {canDelete && (
                <Button
                  variant="outline"
                  className="border-red-300 text-red-600 hover:bg-red-50"
                  onClick={onDeleteReservation}
                >
                  <X className="w-4 h-4 mr-2" />
                  Delete
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
