import { Banknote, Building2, Camera, CreditCard, Smartphone, X } from 'lucide-react';
import toast from 'react-hot-toast';

export type PosPaymentMethod = 'CASH' | 'TELEBIRR' | 'CBE_BIRR' | 'BANK_TRANSFER' | 'CARD';

const POS_PAYMENT_METHODS: Array<{
  id: PosPaymentMethod;
  label: string;
  icon: typeof Banknote;
}> = [
  { id: 'CASH', label: 'Cash', icon: Banknote },
  { id: 'TELEBIRR', label: 'Telebirr', icon: Smartphone },
  { id: 'CBE_BIRR', label: 'CBE Birr', icon: Smartphone },
  { id: 'BANK_TRANSFER', label: 'Bank / CBE', icon: Building2 },
  { id: 'CARD', label: 'Card', icon: CreditCard },
];

interface CheckoutPaymentSectionProps {
  total: number;
  paymentMethod: PosPaymentMethod;
  setPaymentMethod: (method: PosPaymentMethod) => void;
  isDigitalTransfer: boolean;
  cashReceivedInput: string;
  setCashReceivedInput: (value: string) => void;
  transactionRef: string;
  setTransactionRef: (value: string) => void;
  proofImagePreview: string;
  onProofSelected: (file: File | null, previewUrl: string) => void;
}

export function CheckoutPaymentSection({
  total,
  paymentMethod,
  setPaymentMethod,
  isDigitalTransfer,
  cashReceivedInput,
  setCashReceivedInput,
  transactionRef,
  setTransactionRef,
  proofImagePreview,
  onProofSelected,
}: CheckoutPaymentSectionProps) {
  const handleProofSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Screenshot image size must be less than 5MB');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      onProofSelected(file, reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 block">
          Payment Method
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {POS_PAYMENT_METHODS.map((pm) => {
            const Icon = pm.icon;
            const active = paymentMethod === pm.id;
            return (
              <button
                key={pm.id}
                type="button"
                onClick={() => setPaymentMethod(pm.id)}
                className={`flex flex-col items-center justify-center gap-1.5 px-2 py-2.5 rounded-lg border-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-amber-600 dark:border-[#eab308] bg-amber-50 dark:bg-[#1e273b]'
                    : 'border-gray-200 dark:border-[#283044] bg-white dark:bg-[#141b2b] hover:border-gray-300 dark:hover:border-[#283044]'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${
                    active ? 'text-amber-600 dark:text-[#eab308]' : 'text-gray-700 dark:text-gray-400'
                  }`}
                />
                <span
                  className={`text-[11px] font-semibold leading-tight text-center ${
                    active ? 'text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-300'
                  }`}
                >
                  {pm.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Cash Received & Live Change Box */}
      {paymentMethod === 'CASH' && (
        <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="pos-cash-received"
              className="text-xs font-bold uppercase tracking-wide text-gray-700 dark:text-gray-300"
            >
              Cash Received (ብር) *
            </label>
            <button
              type="button"
              onClick={() => setCashReceivedInput(total.toFixed(2))}
              className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 hover:bg-amber-200 dark:bg-[#1e273b] dark:hover:bg-[#283044] text-amber-800 dark:text-[#eab308] border border-amber-300 dark:border-[#283044] cursor-pointer transition-colors"
            >
              Exact ({total.toFixed(2)})
            </button>
          </div>

          <input
            id="pos-cash-received"
            type="number"
            min="0"
            step="0.01"
            value={cashReceivedInput}
            onChange={(e) => setCashReceivedInput(e.target.value)}
            placeholder={`Enter cash received (min ${total.toFixed(2)})`}
            className="w-full px-3 py-2 text-sm font-bold rounded-lg border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
          />

          <div className="flex flex-wrap gap-1.5">
            {Array.from(
              new Set([Math.ceil(total), 200, 500, 1000, 2000].filter((v) => v >= Math.floor(total)))
            )
              .slice(0, 4)
              .map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCashReceivedInput(String(preset))}
                  className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-white dark:bg-[#0d111a] border border-gray-200 dark:border-[#283044] hover:border-amber-500 dark:hover:border-[#eab308] text-gray-700 dark:text-gray-300 cursor-pointer"
                >
                  {preset} ብር
                </button>
              ))}
          </div>

          {cashReceivedInput.trim() !== '' &&
            !Number.isNaN(parseFloat(cashReceivedInput)) &&
            (parseFloat(cashReceivedInput) >= total - 0.01 ? (
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50">
                <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  Change to Return
                </span>
                <span className="text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                  {Math.max(0, parseFloat(cashReceivedInput) - total).toFixed(2)} ብር
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50">
                <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                  Remaining Short
                </span>
                <span className="text-sm font-bold text-rose-700 dark:text-rose-400">
                  {(total - parseFloat(cashReceivedInput)).toFixed(2)} ብር
                </span>
              </div>
            ))}
        </div>
      )}

      {/* Digital Transfer / Card Screenshot Proof & Reference */}
      {paymentMethod !== 'CASH' && (
        <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] space-y-3">
          <div>
            <label className="text-xs font-bold uppercase tracking-wide text-gray-700 dark:text-gray-300 block mb-1.5">
              {isDigitalTransfer
                ? `${POS_PAYMENT_METHODS.find((m) => m.id === paymentMethod)?.label} Payment Screenshot *`
                : 'Card POS Slip / Screenshot (Optional)'}
            </label>
            {proofImagePreview ? (
              <div className="relative">
                <img
                  src={proofImagePreview}
                  alt="Payment proof screenshot"
                  className="w-full h-36 object-cover rounded-lg border border-gray-200 dark:border-[#283044]"
                />
                <button
                  type="button"
                  onClick={() => onProofSelected(null, '')}
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white shadow cursor-pointer"
                  title="Remove screenshot"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed border-gray-300 dark:border-[#283044] bg-white/70 dark:bg-[#0d111a]/70 rounded-lg cursor-pointer hover:border-amber-500 dark:hover:border-[#eab308] transition-colors">
                <Camera className="w-6 h-6 text-amber-600 dark:text-[#eab308] mb-1" />
                <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                  Click to upload transfer / payment screenshot
                </span>
                <span className="text-[10px] text-gray-400">PNG, JPG up to 5MB</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleProofSelect}
                />
              </label>
            )}
          </div>

          <div>
            <label
              htmlFor="pos-tx-ref"
              className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1"
            >
              Transaction / Reference ID (Optional)
            </label>
            <input
              id="pos-tx-ref"
              type="text"
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
              placeholder={
                isDigitalTransfer
                  ? 'e.g., Telebirr / CBE ref number...'
                  : 'e.g., POS terminal auth code...'
              }
              className="w-full px-3 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
