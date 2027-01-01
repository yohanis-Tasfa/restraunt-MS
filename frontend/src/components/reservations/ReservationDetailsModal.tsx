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
  getReservationGuestName,
  getReservationGuestPhone,
  type Reservation,
} from '../../api/reservations';
import type { Order } from '../../api/orders';
import type { Table } from '../../api/tables';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Input } from '../ui/input';
import { getDepositBadgeClass, getGraceTimerInfo } from './reservationModalHelpers';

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
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0d111a] border-gray-200 dark:border-[#283044]">
        <DialogHeader>
          <DialogTitle className="text-gray-900 dark:text-white">Reservation Details</DialogTitle>
        </DialogHeader>

        {reservation && (
          <div className="space-y-4 text-gray-900 dark:text-gray-100">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Customer</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {getReservationGuestName(reservation)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Phone</p>
                {getReservationGuestPhone(reservation) ? (
                  <a
                    href={`tel:${getReservationGuestPhone(reservation)}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-[#eab308] hover:underline"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    {getReservationGuestPhone(reservation)}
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
                    <Badge className="bg-emerald-100 text-emerald-800 dark:bg-[#1e273b] dark:text-emerald-400 text-[10px]">
                      ONLINE
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {graceInfo && (
              <div className="p-3 rounded-lg border bg-gray-50 dark:bg-[#141b2b] border-gray-200 dark:border-[#283044] flex flex-wrap items-center justify-between gap-2">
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
                {getReservationGuestPhone(reservation) && (
                  <a
                    href={`tel:${getReservationGuestPhone(reservation)}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call Guest
                  </a>
                )}
              </div>
            )}

            {(Number(reservation.depositAmount || 0) > 0 ||
              (reservation.depositStatus && reservation.depositStatus !== 'NONE')) && (
              <div className="p-3.5 rounded-lg border bg-amber-50/50 dark:bg-[#141b2b] border-amber-200 dark:border-[#283044] space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-[#eab308]" />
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

                {reservation.depositTxRef && (
                  <p className="text-xs font-mono text-gray-600 dark:text-gray-300">
                    Ref: {reservation.depositTxRef}
                  </p>
                )}

                {reservation.depositProofUrl && (
                  <div className="space-y-1.5">
                    <a
                      href={reservation.depositProofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-[#eab308] hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Full Proof Receipt
                    </a>
                    <img
                      src={reservation.depositProofUrl}
                      alt="Deposit payment proof"
                      className="max-h-40 rounded-lg border border-gray-200 dark:border-[#283044] object-contain bg-black/10"
                    />
                  </div>
                )}

                {reservation.depositStatus === 'PENDING_VERIFICATION' &&
                  canConfirm &&
                  onVerifyDeposit && (
                    <div className="pt-2 border-t border-amber-200/70 dark:border-[#283044] space-y-2.5">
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
                                      ? 'bg-amber-600 text-white border-amber-600'
                                      : 'bg-white dark:bg-[#0d111a] text-gray-700 dark:text-gray-300 border-gray-300 dark:border-[#283044]'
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
                            className="bg-amber-600 hover:bg-amber-700 text-white font-bold"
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
                  <div className="pt-2 border-t border-amber-200/70 dark:border-[#283044] space-y-2">
                    <p className="text-xs text-amber-800 dark:text-[#eab308] font-medium">
                      Auto-credits to the next Dine-In order created for this table.
                    </p>
                    {openDineInOrders.length > 0 && onApplyDepositToOrder && (canSeat || canConfirm) && (
                      <div className="flex flex-wrap gap-2 items-center">
                        <select
                          value={selectedOrderId}
                          onChange={(e) => setSelectedOrderId(e.target.value)}
                          className="flex-1 min-w-[180px] h-9 px-2.5 rounded-md border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#0d111a] text-xs dark:text-white"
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
                <p className="text-sm bg-gray-50 dark:bg-[#141b2b] border border-gray-100 dark:border-[#283044] p-3 rounded whitespace-pre-line">
                  {reservation.notes}
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-4 border-t border-gray-200 dark:border-[#283044]">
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
                    className="flex-1 bg-amber-600 hover:bg-amber-700 text-white font-medium"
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
