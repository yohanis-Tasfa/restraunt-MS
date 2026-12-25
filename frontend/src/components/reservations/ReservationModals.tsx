import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import {
  CheckCircle,
  Clock,
  ExternalLink,
  Phone,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  ReservationStatus,
  type Reservation,
  type ReservationDepositStatus,
} from '../../api/reservations';
import type { Order } from '../../api/orders';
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

export function getGraceTimerInfo(reservation: Reservation, nowMs: number) {
  if (
    reservation.status !== ReservationStatus.PENDING &&
    reservation.status !== ReservationStatus.CONFIRMED
  ) {
    return null;
  }

  const resMs = new Date(reservation.reservationDate).getTime();
  if (Number.isNaN(resMs)) return null;

  const graceMs = reservation.graceExpiresAt
    ? new Date(reservation.graceExpiresAt).getTime()
    : resMs + 15 * 60 * 1000;

  if (nowMs < resMs) {
    const minsUntil = Math.ceil((resMs - nowMs) / 60000);
    return {
      phase: 'UPCOMING' as const,
      graceDeadlineMs: graceMs,
      label:
        minsUntil <= 60
          ? `Arrives in ${minsUntil}m`
          : `Hold until ${format(new Date(graceMs), 'HH:mm')}`,
      badgeClass:
        'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300 border border-sky-200 dark:border-sky-800/40',
    };
  }

  if (nowMs <= graceMs) {
    const minsLeft = Math.max(1, Math.ceil((graceMs - nowMs) / 60000));
    return {
      phase: 'IN_GRACE' as const,
      graceDeadlineMs: graceMs,
      label: `15m Hold: ${minsLeft}m left`,
      badgeClass:
        'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700 animate-pulse',
    };
  }

  const minsOverdue = Math.max(1, Math.floor((nowMs - graceMs) / 60000));
  return {
    phase: 'EXPIRED' as const,
    graceDeadlineMs: graceMs,
    label: `Grace Overdue +${minsOverdue}m — Call Guest`,
    badgeClass:
      'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300 dark:border-rose-700 animate-pulse',
  };
}

export function getDepositBadgeClass(status?: ReservationDepositStatus) {
  switch (status) {
    case 'PAID':
      return 'bg-emerald-100 text-emerald-800 dark:bg-[#123627] dark:text-[#00e676] border border-emerald-200 dark:border-[#145d3e]';
    case 'PENDING_VERIFICATION':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700';
    case 'APPLIED':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800';
    case 'FORFEITED':
      return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800';
    default:
      return 'bg-gray-100 text-gray-700 dark:bg-[#0c2219] dark:text-gray-400 border border-gray-200 dark:border-[#143225]';
  }
}

export interface ReservationFormState {
  customerFirstName: string;
  customerLastName: string;
  customerPhone: string;
  customerEmail: string;
  reservationDateTime: string;
  guests: string;
  tableIds: string[];
  notes: string;
  depositAmount: string;
  depositMethod: string;
  depositTxRef: string;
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
              className="w-full px-3 py-2 border border-gray-300 dark:border-[#143225] dark:bg-[#071a12] dark:text-white rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Any special requests or dietary restrictions..."
            />
          </div>

          <div className="p-3 rounded-lg bg-emerald-50/60 dark:bg-[#071a12] border border-emerald-200 dark:border-[#143225] space-y-2">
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
                  className="w-full h-10 px-2.5 rounded-md border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#091a13] text-sm dark:text-white"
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

interface ReservationDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reservation: Reservation | null;
  availableTables?: Table[];
  openDineInOrders?: Order[];
  nowMs?: number;
  getStatusColor: (status: ReservationStatus) => string;
  canConfirm: boolean;
  canSeat: boolean;
  canComplete: boolean;
  canMarkNoShow: boolean;
  canCancel: boolean;
  canDelete: boolean;
  isVerifyingDeposit?: boolean;
  isApplyingDeposit?: boolean;
  onVerifyDeposit?: (id: string, approved: boolean, tableIds?: string[], reason?: string) => void;
  onApplyDepositToOrder?: (reservationId: string, orderId: string) => void;
  onUpdateStatus: (status: ReservationStatus) => void;
  onCancelReservation: () => void;
  onDeleteReservation: () => void;
}

export function ReservationDetailsModal({
  open,
  onOpenChange,
  reservation,
  availableTables = [],
  openDineInOrders = [],
  nowMs = Date.now(),
  getStatusColor,
  canConfirm,
  canSeat,
  canComplete,
  canMarkNoShow,
  canCancel,
  canDelete,
  isVerifyingDeposit = false,
  isApplyingDeposit = false,
  onVerifyDeposit,
  onApplyDepositToOrder,
  onUpdateStatus,
  onCancelReservation,
  onDeleteReservation,
}: ReservationDetailsModalProps) {
  const [selectedTableIds, setSelectedTableIds] = useState<string[]>([]);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState('');

  useEffect(() => {
    if (!reservation) return;
    const assignedIds =
      reservation.reservationTables && reservation.reservationTables.length > 0
        ? reservation.reservationTables.map((rt) => rt.table.id)
        : reservation.tableId
        ? [reservation.tableId]
        : [];
    setSelectedTableIds(assignedIds);
    setShowRejectBox(false);
    setRejectReason('');

    const matchingTableOrder = openDineInOrders.find((o) =>
      assignedIds.length > 0 ? assignedIds.includes(o.tableId || '') : false
    );
    setSelectedOrderId(matchingTableOrder?.id || openDineInOrders[0]?.id || '');
  }, [reservation?.id, open]);

  useEffect(() => {
    if (!selectedOrderId && openDineInOrders.length > 0) {
      setSelectedOrderId(openDineInOrders[0].id);
    }
  }, [openDineInOrders, selectedOrderId]);

  const graceInfo = reservation ? getGraceTimerInfo(reservation, nowMs) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#091a13] border-gray-200 dark:border-[#143225]">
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
                {reservation.customer.phone ? (
                  <a
                    href={`tel:${reservation.customer.phone}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-[#00e676] hover:underline"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    {reservation.customer.phone}
                  </a>
                ) : (
                  <p className="font-medium text-gray-900 dark:text-white">-</p>
                )}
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

            {/* 15-Minute Grace Timer & Call Guest Check-In Box */}
            {graceInfo && (
              <div className="p-3 rounded-lg border bg-gray-50 dark:bg-[#071a12] border-gray-200 dark:border-[#143225] flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      15-Min Grace Hold
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${graceInfo.badgeClass}`}>
                      {graceInfo.label}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Hold deadline: {format(new Date(graceInfo.graceDeadlineMs), 'p')} — Call guest to check before marking No-Show.
                  </p>
                </div>
                {reservation.customer.phone && (
                  <a
                    href={`tel:${reservation.customer.phone}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call Guest
                  </a>
                )}
              </div>
            )}

            {/* Pre-Payment Deposit Panel */}
            {(Number(reservation.depositAmount || 0) > 0 ||
              (reservation.depositStatus && reservation.depositStatus !== 'NONE')) && (
              <div className="p-3.5 rounded-lg border bg-emerald-50/50 dark:bg-[#071a12] border-emerald-200 dark:border-[#143225] space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-[#00e676]" />
                    Table Deposit: {Number(reservation.depositAmount || 0).toFixed(2)} ETB
                    {reservation.depositMethod ? ` (${reservation.depositMethod.replace('_', ' ')})` : ''}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${getDepositBadgeClass(
                      reservation.depositStatus
                    )}`}
                  >
                    {String(reservation.depositStatus || 'NONE').replace('_', ' ')}
                  </span>
                </div>

                {(reservation.depositTxRef || reservation.depositGatewayTxRef) && (
                  <p className="text-xs font-mono text-gray-600 dark:text-gray-300">
                    Ref: {reservation.depositTxRef || reservation.depositGatewayTxRef}
                  </p>
                )}

                {reservation.depositProofUrl && (
                  <div className="space-y-1.5">
                    <a
                      href={reservation.depositProofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-[#00e676] hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Full Proof Receipt
                    </a>
                    <img
                      src={reservation.depositProofUrl}
                      alt="Deposit payment proof"
                      className="max-h-40 rounded-lg border border-gray-200 dark:border-[#143225] object-contain bg-black/10"
                    />
                  </div>
                )}

                {reservation.depositStatus === 'PENDING_VERIFICATION' &&
                  canConfirm &&
                  onVerifyDeposit && (
                    <div className="pt-2 border-t border-emerald-200/70 dark:border-[#143225] space-y-2.5">
                      {availableTables.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                            Assign Table(s) on Verification
                          </p>
                          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                            {availableTables.map((t) => {
                              const picked = selectedTableIds.includes(t.id);
                              return (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() =>
                                    setSelectedTableIds((prev) =>
                                      prev.includes(t.id)
                                        ? prev.filter((id) => id !== t.id)
                                        : [...prev, t.id]
                                    )
                                  }
                                  className={`px-2 py-1 rounded text-xs font-semibold border cursor-pointer ${
                                    picked
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-white dark:bg-[#091a13] text-gray-700 dark:text-gray-300 border-gray-300 dark:border-[#143225]'
                                  }`}
                                >
                                  T{t.number} ({t.capacity}p)
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {!showRejectBox ? (
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            disabled={isVerifyingDeposit}
                            onClick={() =>
                              onVerifyDeposit(
                                reservation.id,
                                true,
                                selectedTableIds.length > 0 ? selectedTableIds : undefined
                              )
                            }
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                          >
                            {isVerifyingDeposit ? 'Verifying...' : 'Verify Deposit & Confirm'}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isVerifyingDeposit}
                            onClick={() => setShowRejectBox(true)}
                            className="border-rose-300 text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:border-rose-800"
                          >
                            Reject Proof
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <Input
                            placeholder="Reason for rejecting proof (optional)"
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                          />
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={isVerifyingDeposit}
                              onClick={() =>
                                onVerifyDeposit(
                                  reservation.id,
                                  false,
                                  undefined,
                                  rejectReason.trim() || 'Invalid payment proof'
                                )
                              }
                            >
                              Confirm Reject & Cancel
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setShowRejectBox(false)}
                            >
                              Back
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                {reservation.depositStatus === 'PAID' && !reservation.appliedOrderId && (
                  <div className="pt-2 border-t border-emerald-200/70 dark:border-[#143225] space-y-2">
                    <p className="text-xs text-emerald-800 dark:text-[#00e676] font-medium">
                      Auto-credits to the next Dine-In order created for this table.
                    </p>
                    {openDineInOrders.length > 0 && onApplyDepositToOrder && (canSeat || canConfirm) && (
                      <div className="flex flex-wrap gap-2 items-center">
                        <select
                          value={selectedOrderId}
                          onChange={(e) => setSelectedOrderId(e.target.value)}
                          className="flex-1 min-w-[180px] h-9 px-2.5 rounded-md border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#091a13] text-xs dark:text-white"
                        >
                          {openDineInOrders.map((ord) => (
                            <option key={ord.id} value={ord.id}>
                              #{ord.orderNumber}{' '}
                              {ord.table?.number ? `(Table ${ord.table.number})` : ''} —{' '}
                              {Number(ord.total || 0).toFixed(2)} ETB
                            </option>
                          ))}
                        </select>
                        <Button
                          type="button"
                          size="sm"
                          disabled={isApplyingDeposit || !selectedOrderId}
                          onClick={() => onApplyDepositToOrder(reservation.id, selectedOrderId)}
                          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                        >
                          {isApplyingDeposit ? 'Crediting...' : 'Credit to Order'}
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {reservation.depositStatus === 'APPLIED' && (
                  <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                    Deposit already credited toward customer dining order.
                  </p>
                )}

                {reservation.depositStatus === 'FORFEITED' && (
                  <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                    Deposit forfeited due to guest No-Show.
                  </p>
                )}
              </div>
            )}

            {reservation.notes && (
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Notes</p>
                <p className="text-sm bg-gray-50 dark:bg-[#071a12] border border-gray-100 dark:border-[#143225] p-3 rounded whitespace-pre-line">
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
                    No-Show (Forfeit & Free)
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
