import {
  CheckCircle,
  Edit,
  MoreVertical,
  QrCode,
  ShoppingCart,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import { TableStatus, type Table } from '../../api/tables';
import { Button } from '../ui/button';
import { formatTableLabel, getTableStatusMeta } from './tableDisplayHelpers';

interface TableCardProps {
  table: Table;
  isManager: boolean;
  isWaiter: boolean;
  isAssignedToMe: boolean;
  isMenuOpen: boolean;
  isClearingThis: boolean;
  isUpdatingThis: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onOpenEdit: (table: Table) => void;
  onOpenQR: (table: Table) => void;
  onOpenWaiter: (table: Table) => void;
  onUnassignWaiter: (tableId: string) => void;
  onDeleteTable: (tableId: string) => void;
  onOrderClick: (tableNumber: string) => void;
  onUpdateStatus: (tableId: string, status: TableStatus) => void;
  onClearTable: (table: Table) => void;
}

export function TableCard({
  table,
  isManager,
  isWaiter,
  isAssignedToMe,
  isMenuOpen,
  isClearingThis,
  isUpdatingThis,
  onToggleMenu,
  onCloseMenu,
  onOpenEdit,
  onOpenQR,
  onOpenWaiter,
  onUnassignWaiter,
  onDeleteTable,
  onOrderClick,
  onUpdateStatus,
  onClearTable,
}: TableCardProps) {
  const hasActiveSession = Boolean(table.customerSessions && table.customerSessions.length > 0);
  const statusMeta = getTableStatusMeta(table.status);

  return (
    <div
      className={`relative flex flex-col justify-between gap-3 rounded-xl bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] border-l-[3px] ${statusMeta.accent} p-3.5 transition-colors hover:bg-gray-50/60 dark:hover:bg-[#141b2b]/80 ${
        isAssignedToMe ? 'ring-1 ring-amber-500/40 dark:ring-[#eab308]/40' : ''
      }`}
    >
      {/* Row 1: Title, Status Pill & Overflow Menu */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-bold text-base text-gray-900 dark:text-white truncate">
            {formatTableLabel(table.number)}
          </span>
          {hasActiveSession && (
            <span title="Active QR session" className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500" />
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-medium leading-none ${statusMeta.pill}`}
          >
            {statusMeta.label}
          </span>

          {isWaiter ? (
            <button
              onClick={() => onOpenQR(table)}
              title="QR Code & PIN"
              className="p-1 rounded-md text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#1e273b] transition-colors cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
            </button>
          ) : (
            <div className="relative">
              <button
                onClick={onToggleMenu}
                aria-label="Table options"
                className={`p-1 rounded-md transition-colors cursor-pointer ${
                  isMenuOpen
                    ? 'bg-gray-100 dark:bg-[#1e273b] text-gray-900 dark:text-white'
                    : 'text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#1e273b]'
                }`}
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {isMenuOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={onCloseMenu} />
                  <div className="absolute right-0 top-8 z-30 w-44 rounded-xl bg-white dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] shadow-lg py-1">
                    <button
                      onClick={() => {
                        onCloseMenu();
                        onOpenEdit(table);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-gray-50 dark:hover:bg-[#1e273b] flex items-center gap-2 text-gray-700 dark:text-gray-200 cursor-pointer"
                    >
                      <Edit className="w-3.5 h-3.5 text-blue-500" />
                      Edit Table
                    </button>
                    <button
                      onClick={() => {
                        onCloseMenu();
                        onOpenQR(table);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-gray-50 dark:hover:bg-[#1e273b] flex items-center gap-2 text-gray-700 dark:text-gray-200 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5 text-amber-500 dark:text-[#eab308]" />
                      QR Code & PIN
                    </button>
                    <button
                      onClick={() => {
                        onCloseMenu();
                        onOpenWaiter(table);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-gray-50 dark:hover:bg-[#1e273b] flex items-center gap-2 text-gray-700 dark:text-gray-200 cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                      {table.assignedWaiter ? 'Change Waiter' : 'Assign Waiter'}
                    </button>
                    {table.assignedWaiter && (
                      <button
                        onClick={() => {
                          onCloseMenu();
                          onUnassignWaiter(table.id);
                        }}
                        className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-gray-50 dark:hover:bg-[#1e273b] flex items-center gap-2 text-gray-700 dark:text-gray-200 cursor-pointer"
                      >
                        <UserMinus className="w-3.5 h-3.5 text-gray-400" />
                        Unassign Waiter
                      </button>
                    )}
                    <div className="my-1 border-t border-gray-100 dark:border-[#283044]" />
                    <button
                      onClick={() => {
                        onCloseMenu();
                        onDeleteTable(table.id);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 text-rose-600 dark:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Table
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Compact Metadata (seats, QR/PIN, waiter) */}
      <div className="space-y-1 text-xs text-gray-500 dark:text-gray-400">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5 shrink-0" />
            {table.capacity} seats
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            {table.qrCodeUrl && (
              <button
                onClick={() => onOpenQR(table)}
                title="QR active — click to view"
                className="text-amber-600 dark:text-[#eab308] hover:opacity-80 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
              </button>
            )}
            {table.tablePin && (
              <button
                onClick={() => onOpenQR(table)}
                title="Click to view QR & rotate PIN"
                className="font-mono text-[11px] text-gray-500 dark:text-gray-400 hover:text-amber-600 dark:hover:text-[#eab308] transition-colors cursor-pointer"
              >
                PIN {table.tablePin}
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center min-w-0">
          {isManager ? (
            <button
              onClick={() => onOpenWaiter(table)}
              className="inline-flex items-center gap-1 text-xs truncate hover:text-amber-600 dark:hover:text-[#eab308] transition-colors cursor-pointer"
              title={table.assignedWaiter ? 'Change waiter' : 'Assign waiter'}
            >
              <UserCheck
                className={`w-3.5 h-3.5 shrink-0 ${
                  table.assignedWaiter
                    ? 'text-amber-600 dark:text-[#eab308]'
                    : 'text-gray-400 dark:text-gray-500'
                }`}
              />
              <span
                className={`truncate ${
                  table.assignedWaiter
                    ? 'font-medium text-gray-700 dark:text-gray-200'
                    : 'text-gray-400 dark:text-gray-500'
                }`}
              >
                {table.assignedWaiter
                  ? `${table.assignedWaiter.firstName} ${table.assignedWaiter.lastName}`
                  : 'Assign waiter'}
              </span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 truncate">
              <UserCheck
                className={`w-3.5 h-3.5 shrink-0 ${
                  table.assignedWaiter ? 'text-amber-600 dark:text-[#eab308]' : 'text-gray-400'
                }`}
              />
              <span
                className={
                  table.assignedWaiter
                    ? 'font-medium text-amber-700 dark:text-[#eab308]'
                    : 'text-gray-400 dark:text-gray-500'
                }
              >
                {table.assignedWaiter ? 'Assigned to you' : 'Open table'}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Row 3: Uniform Single-Row Actions */}
      <div className="mt-auto pt-2.5 border-t border-gray-100 dark:border-[#1e273b] flex items-center gap-2">
        {table.status === TableStatus.AVAILABLE && (
          <>
            <Button
              size="sm"
              className="flex-1 h-8 px-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] gap-1 cursor-pointer"
              onClick={() => onOrderClick(table.number)}
            >
              <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
              Order
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={isUpdatingThis}
              className="h-8 px-2.5 text-xs font-medium border-gray-200 dark:border-[#283044] bg-transparent text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1e273b] cursor-pointer"
              onClick={() => onUpdateStatus(table.id, TableStatus.OCCUPIED)}
            >
              Seat
            </Button>
          </>
        )}

        {table.status === TableStatus.OCCUPIED && (
          <>
            <Button
              size="sm"
              className="flex-1 h-8 px-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 dark:bg-[#eab308] dark:hover:bg-[#ca8a04] text-white dark:text-[#1a1203] gap-1 cursor-pointer"
              onClick={() => onOrderClick(table.number)}
            >
              <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
              Order
            </Button>
            <Button
              size="sm"
              variant="outline"
              title={
                hasActiveSession
                  ? 'End active QR session & clear table'
                  : 'Clear table and mark available'
              }
              className="h-8 px-2.5 text-xs font-medium border-orange-300 dark:border-orange-800/60 bg-transparent text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/30 cursor-pointer"
              onClick={() => onClearTable(table)}
              disabled={isClearingThis}
            >
              {isClearingThis ? '...' : 'Clear'}
            </Button>
          </>
        )}

        {table.status !== TableStatus.AVAILABLE && table.status !== TableStatus.OCCUPIED && (
          <Button
            size="sm"
            variant="outline"
            disabled={isUpdatingThis}
            className="w-full h-8 px-2 text-xs font-medium border-emerald-300 dark:border-emerald-800/60 bg-transparent text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer gap-1.5"
            onClick={() => onUpdateStatus(table.id, TableStatus.AVAILABLE)}
          >
            <CheckCircle className="w-3.5 h-3.5 shrink-0" />
            {isUpdatingThis ? 'Updating...' : 'Set Available'}
          </Button>
        )}
      </div>
    </div>
  );
}
