import {
  AlertTriangle,
  CheckCircle,
  CreditCard,
  FileText,
  Filter,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';

interface OrdersFiltersBarProps {
  combinedFilter: string;
  onCombinedFilterChange: (val: string) => void;
  statusFilter: string;
  paymentFilter: string;
  setStatusFilter: (val: string) => void;
  setPaymentFilter: (val: string) => void;
  isCashier: boolean;
  isManagerOrOwner: boolean;
  stats: {
    total: number;
    awaitingVerification: number;
    pending: number;
    ready: number;
    unpaid: number;
    paid: number;
  };
  pendingBillRequestsCount: number;
  deliveryAlertsCount: number;
}

export function OrdersFiltersBar({
  combinedFilter,
  onCombinedFilterChange,
  statusFilter,
  paymentFilter,
  setStatusFilter,
  setPaymentFilter,
  isCashier,
  isManagerOrOwner,
  stats,
  pendingBillRequestsCount,
  deliveryAlertsCount,
}: OrdersFiltersBarProps) {
  return (
    <>
      {/* Mobile Filter Dropdown (< 640px) */}
      <div className="sm:hidden mb-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 shrink-0 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" />
            Filter:
          </span>
          <div className="flex-1">
            <Select value={combinedFilter} onValueChange={onCombinedFilterChange}>
              <SelectTrigger className="w-full h-10 text-xs font-semibold bg-white dark:bg-surface-raised border-gray-200 dark:border-line text-gray-900 dark:text-gray-100 shadow-xs">
                <SelectValue placeholder="Filter orders..." />
              </SelectTrigger>
              <SelectContent className="bg-white dark:bg-surface border-gray-200 dark:border-line">
                <SelectItem value="all" className="text-xs font-medium">
                  All Orders ({stats.total})
                </SelectItem>
                <SelectItem
                  value="unpaid"
                  className="text-xs font-medium text-red-600 dark:text-red-400"
                >
                  Unpaid Orders ({stats.unpaid})
                </SelectItem>
                <SelectItem
                  value="paid"
                  className="text-xs font-medium text-emerald-600 dark:text-emerald-400"
                >
                  Paid Orders ({stats.paid})
                </SelectItem>
                {(isCashier || isManagerOrOwner) && (
                  <SelectItem
                    value="awaiting_verification"
                    className="text-xs font-medium text-amber-600 dark:text-amber-400"
                  >
                    Verify Online ({stats.awaitingVerification})
                  </SelectItem>
                )}
                {isCashier && (
                  <SelectItem
                    value="bill_requested"
                    className="text-xs font-medium text-blue-600 dark:text-blue-400"
                  >
                    Bill Requested ({pendingBillRequestsCount})
                  </SelectItem>
                )}
                {!isCashier && (
                  <>
                    <SelectItem
                      value="pending"
                      className="text-xs font-medium text-yellow-600 dark:text-yellow-400"
                    >
                      Pending ({stats.pending})
                    </SelectItem>
                    <SelectItem
                      value="ready"
                      className="text-xs font-medium text-orange-600 dark:text-orange-400"
                    >
                      Ready ({stats.ready})
                    </SelectItem>
                  </>
                )}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Desktop / Tablet Filter Tabs (>= 640px) */}
      <div className="hidden sm:block mb-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          <Button
            variant={statusFilter === 'all' && paymentFilter === 'all' ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setStatusFilter('all');
              setPaymentFilter('all');
            }}
            className={`shrink-0 whitespace-nowrap ${
              statusFilter === 'all' && paymentFilter === 'all'
                ? 'bg-amber-600 hover:bg-amber-700 text-white font-semibold'
                : 'bg-white dark:bg-surface-raised text-gray-900 dark:text-gray-300 border-gray-300 dark:border-line hover:bg-gray-50 dark:hover:bg-surface-hover'
            }`}
          >
            All Orders ({stats.total})
          </Button>

          {isCashier && (
            <Button
              variant={statusFilter === 'bill_requested' ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setStatusFilter('bill_requested');
                setPaymentFilter('all');
              }}
              className={`shrink-0 whitespace-nowrap ${
                statusFilter === 'bill_requested'
                  ? 'bg-blue-600 hover:bg-blue-700 text-white font-semibold'
                  : 'bg-white dark:bg-surface-raised text-gray-900 dark:text-gray-300 border-gray-300 dark:border-line hover:bg-gray-50 dark:hover:bg-surface-hover'
              }`}
            >
              <FileText className="w-4 h-4 mr-1.5" />
              Bill Requested ({pendingBillRequestsCount})
            </Button>
          )}

          {(isCashier || isManagerOrOwner) && stats.awaitingVerification > 0 && (
            <Button
              variant={statusFilter === 'awaiting_verification' ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setStatusFilter('awaiting_verification');
                setPaymentFilter('all');
              }}
              className={`shrink-0 whitespace-nowrap ${
                statusFilter === 'awaiting_verification'
                  ? 'bg-amber-600 hover:bg-amber-700 text-white font-semibold'
                  : 'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700/60 hover:bg-amber-100'
              }`}
            >
              <ShieldCheck className="w-4 h-4 mr-1.5" />
              Verify Online ({stats.awaitingVerification})
            </Button>
          )}

          {deliveryAlertsCount > 0 && (
            <Button
              variant={statusFilter === 'delivery_alerts' ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setStatusFilter('delivery_alerts');
                setPaymentFilter('all');
              }}
              className={`shrink-0 whitespace-nowrap ${
                statusFilter === 'delivery_alerts'
                  ? 'bg-rose-600 hover:bg-rose-700 text-white font-semibold'
                  : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-700/60 hover:bg-rose-100 animate-pulse'
              }`}
            >
              <AlertTriangle className="w-4 h-4 mr-1.5" />
              Delivery Alerts ({deliveryAlertsCount})
            </Button>
          )}

          {!isCashier && (
            <>
              <Button
                variant={statusFilter === 'pending' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setStatusFilter('pending');
                  setPaymentFilter('all');
                }}
                className={`shrink-0 whitespace-nowrap ${
                  statusFilter === 'pending'
                    ? 'bg-yellow-600 hover:bg-yellow-700 text-white'
                    : 'bg-white dark:bg-surface-raised text-gray-900 dark:text-gray-300 border-gray-300 dark:border-line hover:bg-gray-50 dark:hover:bg-surface-hover'
                }`}
              >
                Pending ({stats.pending})
              </Button>
              <Button
                variant={statusFilter === 'ready' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setStatusFilter('ready');
                  setPaymentFilter('all');
                }}
                className={`shrink-0 whitespace-nowrap ${
                  statusFilter === 'ready'
                    ? 'bg-orange-600 hover:bg-orange-700 text-white'
                    : 'bg-white dark:bg-surface-raised text-gray-900 dark:text-gray-300 border-gray-300 dark:border-line hover:bg-gray-50 dark:hover:bg-surface-hover'
                }`}
              >
                Ready ({stats.ready})
              </Button>
            </>
          )}

          <Button
            variant={paymentFilter === 'unpaid' ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setStatusFilter('all');
              setPaymentFilter('unpaid');
            }}
            className={`shrink-0 whitespace-nowrap ${
              paymentFilter === 'unpaid'
                ? 'bg-red-600 hover:bg-red-700 text-white font-semibold'
                : 'bg-white dark:bg-surface-raised text-gray-900 dark:text-gray-300 border-gray-300 dark:border-line hover:bg-gray-50 dark:hover:bg-surface-hover'
            }`}
          >
            <CreditCard className="w-4 h-4 mr-1.5" />
            Unpaid Orders ({stats.unpaid})
          </Button>
          <Button
            variant={paymentFilter === 'paid' ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setStatusFilter('all');
              setPaymentFilter('paid');
            }}
            className={`shrink-0 whitespace-nowrap ${
              paymentFilter === 'paid'
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white font-semibold'
                : 'bg-white dark:bg-surface-raised text-gray-900 dark:text-gray-300 border-gray-300 dark:border-line hover:bg-gray-50 dark:hover:bg-surface-hover'
            }`}
          >
            <CheckCircle className="w-4 h-4 mr-1.5 text-emerald-400" />
            Paid Orders ({stats.paid})
          </Button>
        </div>
      </div>

      {/* Urgent Delivery Alert Banner (Customer Issue or Late >35m in Transit) */}
      {deliveryAlertsCount > 0 && statusFilter !== 'delivery_alerts' && (
        <div className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 text-rose-900 dark:text-rose-200 text-xs sm:text-sm font-semibold">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              {deliveryAlertsCount} delivery order{deliveryAlertsCount > 1 ? 's require' : ' requires'} urgent check (customer reported non-delivery or rider overdue over 35m).
            </span>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setStatusFilter('delivery_alerts');
              setPaymentFilter('all');
            }}
            className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
          >
            Inspect Now
          </Button>
        </div>
      )}
    </>
  );
}
