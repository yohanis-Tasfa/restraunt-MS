import { Utensils } from 'lucide-react';

interface CheckoutOrderSummaryProps {
  items: any[];
  rates: { taxRate: number; vatRate: number; serviceCharge: number };
  subtotal: number;
  taxAndVat: number;
  serviceCharge: number;
  parsedDeliveryFee: number;
  parsedDiscount: number;
  total: number;
}

export function CheckoutOrderSummary({
  items,
  rates,
  subtotal,
  taxAndVat,
  serviceCharge,
  parsedDeliveryFee,
  parsedDiscount,
  total,
}: CheckoutOrderSummaryProps) {
  return (
    <div className="bg-gray-50 dark:bg-[#141b2b] rounded-xl p-4 border border-gray-200/80 dark:border-[#283044] space-y-3">
      <div className="flex items-center justify-between border-b border-gray-200/80 dark:border-[#283044] pb-2">
        <h3 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-1.5">
          <Utensils className="w-4 h-4 text-amber-600 dark:text-[#eab308]" />
          Ordered Meals ({items.reduce((sum, item) => sum + item.quantity, 0)})
        </h3>
        <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
          {items.length} item{items.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* List of meals being ordered */}
      <div className="max-h-44 overflow-y-auto space-y-2 pr-1 divide-y divide-gray-100 dark:divide-[#283044]">
        {items.map((item) => (
          <div key={item.id} className="pt-2 first:pt-0 flex items-start justify-between text-xs">
            <div className="flex-1 pr-2">
              <div className="font-semibold text-gray-900 dark:text-white flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-[#eab308] text-[11px] font-bold flex items-center justify-center shrink-0">
                  {item.quantity}x
                </span>
                <span>{item.menuItem?.name || 'Dish'}</span>
                {item.variant?.name && (
                  <span className="text-[10px] text-gray-500 dark:text-gray-400 font-normal">
                    ({item.variant.name})
                  </span>
                )}
              </div>
              {item.specialInstructions && (
                <p className="text-[11px] text-gray-500 dark:text-gray-400 italic pl-6.5 mt-0.5">
                  Note: {item.specialInstructions}
                </p>
              )}
            </div>
            <div className="text-right shrink-0">
              <span className="font-bold text-gray-900 dark:text-[#eab308]">
                {item.subtotal.toFixed(2)} ብር
              </span>
              <p className="text-[10px] text-gray-400 dark:text-gray-500">
                {(item.subtotal / item.quantity).toFixed(2)} each
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Pricing breakdown */}
      <div className="border-t border-gray-200/80 dark:border-[#283044] pt-2.5 space-y-1.5 text-xs">
        <div className="flex justify-between">
          <span className="text-gray-500 dark:text-gray-400">Subtotal</span>
          <span className="font-medium text-gray-900 dark:text-white">
            {subtotal.toFixed(2)} ብር
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500 dark:text-gray-400">
            Tax & VAT ({rates.taxRate + rates.vatRate}%)
          </span>
          <span className="font-medium text-gray-900 dark:text-white">
            {taxAndVat.toFixed(2)} ብር
          </span>
        </div>
        {serviceCharge > 0 && (
          <div className="flex justify-between">
            <span className="text-gray-500 dark:text-gray-400">
              Service Charge ({rates.serviceCharge}% Dine-In)
            </span>
            <span className="font-medium text-gray-900 dark:text-white">
              {serviceCharge.toFixed(2)} ብር
            </span>
          </div>
        )}
        {parsedDeliveryFee > 0 && (
          <div className="flex justify-between">
            <span className="text-gray-500 dark:text-gray-400">Delivery Fee</span>
            <span className="font-medium text-gray-900 dark:text-white">
              {parsedDeliveryFee.toFixed(2)} ብር
            </span>
          </div>
        )}
        {parsedDiscount > 0 && (
          <div className="flex justify-between text-rose-600 dark:text-rose-400">
            <span>Discount</span>
            <span className="font-medium">-{parsedDiscount.toFixed(2)} ብር</span>
          </div>
        )}
        <div className="flex justify-between text-base font-extrabold border-t border-gray-200/90 dark:border-[#283044] pt-2 text-gray-900 dark:text-white">
          <span>Total Payable</span>
          <span className="text-amber-700 dark:text-[#eab308]">{total.toFixed(2)} ብር</span>
        </div>
      </div>
    </div>
  );
}
