import { Download, X } from 'lucide-react';
import type { ViewingProof } from './types';

interface TransferProofViewerModalProps {
  open: boolean;
  proof: ViewingProof | null;
  formatCurrency: (val: number) => string;
  onClose: () => void;
}

export function TransferProofViewerModal({
  open,
  proof,
  formatCurrency,
  onClose,
}: TransferProofViewerModalProps) {
  if (!open || !proof) return null;

  return (
    <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4 animate-in fade-in">
      <div className="bg-white dark:bg-[#0d111a] rounded-xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border dark:border-[#283044]">
        <div className="shrink-0 p-4 border-b border-gray-200 dark:border-[#283044] flex justify-between items-center bg-gray-50 dark:bg-[#141b2b]">
          <div>
            <span className="text-xs uppercase font-mono font-bold tracking-wider text-amber-700 dark:text-[#eab308]">
              OFFICIAL TRANSFER PROOF
            </span>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              {proof.empName} &bull;{' '}
              <span className="dark:text-[#eab308]">{formatCurrency(proof.amount)}</span>
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-6 flex flex-col items-center">
          <div className="max-h-[60vh] overflow-auto border border-gray-200 dark:border-[#283044] rounded-xl shadow-inner bg-gray-100 dark:bg-[#141b2b] flex items-center justify-center p-2">
            <img
              src={proof.image}
              alt="Transfer Screenshot"
              className="max-h-[55vh] object-contain rounded-lg"
            />
          </div>

          <div className="w-full mt-4 bg-gray-50 dark:bg-[#141b2b] p-3 rounded-lg border border-gray-200 dark:border-[#283044] flex justify-between items-center text-xs text-gray-600 dark:text-gray-300">
            <div>
              <span className="font-semibold text-gray-800 dark:text-white">Channel:</span>{' '}
              {proof.channel}
            </div>
            <div>
              <span className="font-semibold text-gray-800 dark:text-white">Ref:</span>{' '}
              <span className="font-mono">{proof.ref}</span>
            </div>
          </div>
        </div>

        <div className="shrink-0 w-full flex justify-end gap-2 px-6 py-3.5 border-t border-gray-200 dark:border-[#283044] bg-white dark:bg-[#0d111a]">
          <a
            href={proof.image}
            download={`Transfer-Proof-${proof.ref}.png`}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 dark:border-[#283044] rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#141b2b] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Screenshot
          </a>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-gray-800 hover:bg-gray-900 dark:bg-[#283044] dark:hover:bg-[#283044] text-white rounded-lg text-xs font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
