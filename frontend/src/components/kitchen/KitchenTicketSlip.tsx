import { format } from 'date-fns';

export interface KitchenTicketSlipProps {
  order: any;
  items?: any[];
  branchName?: string;
  isAddOn?: boolean;
  fallbackTimestamp?: string;
  className?: string;
}

/**
 * Formats an order number into a clean short KOT ticket identifier
 * (e.g., "MAIN-001-20261228-0001-96" -> "0001-96", avoiding leading hyphens).
 */
export function formatKotTicketNumber(orderNumber?: string | null): string {
  const raw = String(orderNumber || '').trim();
  if (!raw) return 'NEW';
  const parts = raw.split('-').filter(Boolean);
  if (parts.length >= 2) {
    return parts.slice(-2).join('-');
  }
  return raw.replace(/^-+/, '') || raw;
}

function formatAddonNames(addons: any): string[] {
  if (!Array.isArray(addons)) return [];
  return addons
    .map((addon) => {
      if (typeof addon === 'string') return addon.trim();
      if (addon && typeof addon === 'object') {
        return String(addon.name || addon.addon?.name || '').trim();
      }
      return '';
    })
    .filter(Boolean);
}

/**
 * Shared printable Kitchen Order Ticket (KOT) slip rendered by both POS/Orders Print KOT
 * modal and Cashier Auto-Print Station so all physical kitchen slips are uniform and legible.
 */
export default function KitchenTicketSlip({
  order,
  items: propItems,
  branchName,
  isAddOn = false,
  fallbackTimestamp,
  className = '',
}: KitchenTicketSlipProps) {
  if (!order) return null;

  const items =
    Array.isArray(propItems) && propItems.length > 0
      ? propItems
      : Array.isArray(order.items)
      ? order.items
      : [];

  const totalPortions = items.reduce(
    (sum: number, item: any) => sum + Math.max(1, Number(item.quantity || 1)),
    0
  );

  const shortTicket = formatKotTicketNumber(order.orderNumber);
  const resolvedBranch =
    branchName || order.branch?.restaurant?.name || order.branch?.name || 'Yoni Restaurant';
  const timestampSource = order.createdAt || fallbackTimestamp || new Date().toISOString();
  const formattedTime = format(new Date(timestampSource), 'MMM dd, yyyy • HH:mm:ss');

  const serverUser = order.createdBy || order.table?.assignedWaiter;
  const serverName = serverUser
    ? `${serverUser.firstName || ''} ${serverUser.lastName || ''}`.trim()
    : order.customerName || 'Counter POS';

  const orderTypeLabel = String(order.type || 'DINE_IN').replace('_', ' ');
  const headerPrimaryLabel = order.table?.number
    ? `TABLE ${order.table.number}`
    : orderTypeLabel;

  const combinedOrderNote = [order.specialInstructions, order.notes]
    .map((v) => String(v || '').trim())
    .filter(Boolean)
    .filter((val, idx, arr) => arr.indexOf(val) === idx)
    .join(' • ');

  return (
    <div
      className={`print-slip print-slip-kot bg-white dark:bg-[#141b2b] border border-gray-300 dark:border-[#283044] rounded-lg p-4 sm:p-5 font-mono text-gray-900 dark:text-gray-100 space-y-3 ${className}`}
    >
      {/* Ticket Title & Branch Metadata */}
      <div className="text-center border-b-2 border-dashed border-gray-800 dark:border-[#283044] pb-2.5 space-y-0.5">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gray-600 dark:text-amber-300">
          {resolvedBranch}
        </p>
        <h3 className="font-black text-base uppercase tracking-wider text-gray-900 dark:text-white">
          {isAddOn ? 'KITCHEN ADD-ON TICKET' : 'KITCHEN ORDER TICKET'}
        </h3>
        <p className="text-[11px] text-gray-600 dark:text-gray-400">
          {formattedTime}
        </p>
        {order.orderNumber && (
          <p className="text-[10px] text-gray-500 dark:text-gray-400">
            Order: #{order.orderNumber}
          </p>
        )}
      </div>

      {/* Prominent Table / Channel & Short Ticket Number */}
      <div className="flex items-center justify-between border-b-2 border-dashed border-gray-800 dark:border-[#283044] pb-2.5 gap-2">
        <div>
          <p className="text-xl font-black tracking-tight text-gray-900 dark:text-white leading-none">
            {headerPrimaryLabel}
          </p>
          <p className="text-[10px] font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400 mt-1">
            {orderTypeLabel}
            {order.pickupTime ? ` • Pickup ${order.pickupTime}` : ''}
          </p>
        </div>
        <div className="text-right">
          <p className="text-lg font-black text-gray-900 dark:text-[#eab308] leading-none">
            #{shortTicket}
          </p>
          <p className="text-[10px] font-bold uppercase tracking-wider mt-1 text-gray-700 dark:text-gray-300">
            {order.paymentStatus === 'PAID'
              ? `PRE-PAID${order.paymentMethod ? ` (${order.paymentMethod})` : ''}`
              : 'OPEN TAB'}
          </p>
        </div>
      </div>

      {/* Server / Guest Row */}
      <div className="flex items-center justify-between text-[11px] text-gray-700 dark:text-gray-300 border-b border-dashed border-gray-400 dark:border-[#283044] pb-2">
        <span>
          <strong>Server:</strong> {serverName}
        </span>
        {order.customerName && order.table?.number && (
          <span>
            <strong>Guest:</strong> {order.customerName}
          </span>
        )}
      </div>

      {/* Column Header */}
      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b border-gray-300 dark:border-[#283044] pb-1">
        <span>Qty &amp; Dish</span>
        <span>Done</span>
      </div>

      {/* Kitchen Line Items */}
      <div className="divide-y divide-dotted divide-gray-300 dark:divide-[#283044]">
        {items.map((item: any, idx: number) => {
          const dishName = item.menuItem?.name || item.name || 'Dish';
          const variantName = item.variantName || item.variant?.name;
          const addonNames = formatAddonNames(item.addons);

          return (
            <div key={idx} className="py-2 first:pt-1 last:pb-1">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm sm:text-base font-black text-gray-900 dark:text-white leading-snug">
                    {item.quantity}x {dishName}
                  </p>
                  {variantName && (
                    <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 pl-4 mt-0.5">
                      ↳ Size: {variantName}
                    </p>
                  )}
                  {addonNames.length > 0 && (
                    <p className="text-xs text-gray-700 dark:text-gray-300 pl-4 mt-0.5">
                      + Add-ons: {addonNames.join(', ')}
                    </p>
                  )}
                  {item.notes && (
                    <p className="text-xs font-bold text-red-700 dark:text-red-400 pl-4 mt-0.5 uppercase">
                      ** Note: {item.notes}
                    </p>
                  )}
                </div>
                <span
                  className="w-4 h-4 mt-0.5 shrink-0 border-2 border-gray-800 dark:border-gray-300 inline-block"
                  aria-hidden="true"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Order-Level Kitchen Note */}
      {combinedOrderNote && (
        <div className="border-2 border-gray-800 dark:border-amber-500/60 p-2 rounded text-xs font-bold text-gray-900 dark:text-amber-300">
          KITCHEN NOTE: {combinedOrderNote}
        </div>
      )}

      {/* Totals & Rail Cut Line */}
      <div className="border-t-2 border-dashed border-gray-800 dark:border-[#283044] pt-2 space-y-1.5">
        <div className="flex items-center justify-between text-xs font-extrabold text-gray-900 dark:text-white">
          <span>TOTAL ITEMS:</span>
          <span>
            {totalPortions} portion{totalPortions !== 1 ? 's' : ''} ({items.length} line
            {items.length !== 1 ? 's' : ''})
          </span>
        </div>
        <p className="text-center text-[10px] tracking-[0.2em] uppercase text-gray-500 dark:text-gray-400 pt-1">
          - - - - KITCHEN RAIL COPY - - - -
        </p>
      </div>
    </div>
  );
}
