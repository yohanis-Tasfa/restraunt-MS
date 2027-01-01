import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Badge } from '../ui/badge';
import { Banknote, Upload, CheckCircle, Loader2, Camera, X } from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient from '../../api/client';
import uploadApi from '../../api/upload';
import { tipsApi } from '../../api/tips';
import { useAuthStore } from '../../store/authStore';

interface PaymentCollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  billRequest: {
    id: string;
    selectedItems: {
      orderId: string;
      orderNumber: string;
      items: Array<{
        id: string;
        name: string;
        quantity: number;
        price: number;
        subtotal: number;
      }>;
      subtotal: number;
      tax: number;
      total: number;
    };
    table: {
      id: string;
      number: string;
    };
  };
  onPaymentComplete: () => void;
}

type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'MOBILE' | 'TELEBIRR' | 'CBE_BIRR';

export default function PaymentCollectionDialog({
  open,
  onOpenChange,
  billRequest,
  onPaymentComplete,
}: PaymentCollectionDialogProps) {
  const { user } = useAuthStore();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [amount, setAmount] = useState<string>(billRequest.selectedItems.total.toFixed(2));
  const [amountReceived, setAmountReceived] = useState<string>('');
  const [tipRecipientId, setTipRecipientId] = useState<string>('');
  const [proofImage, setProofImage] = useState<File | null>(null);
  const [proofImagePreview, setProofImagePreview] = useState<string>('');
  const [transactionRef, setTransactionRef] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const billTotal = Number(billRequest.selectedItems.total || 0);
  const parsedAmount = parseFloat(amount);
  const tipPreview =
    Number.isFinite(parsedAmount) && parsedAmount > billTotal && billTotal > 0
      ? Math.round((parsedAmount - billTotal) * 100) / 100
      : 0;
  const appliedToBillPreview = Number.isFinite(parsedAmount)
    ? Math.max(0, Math.round(Math.min(parsedAmount, billTotal) * 100) / 100)
    : 0;
  const isWaiterUser = user?.role?.name === 'Waiter';

  const { data: tipStaff = [] } = useQuery({
    queryKey: ['tip-staff'],
    queryFn: () => tipsApi.getTipRecipients(),
    enabled: open && tipPreview > 0,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (open) {
      setTipRecipientId(isWaiterUser ? user?.id || '' : '');
    }
  }, [open, isWaiterUser, user?.id]);

  const change = paymentMethod === 'CASH' && amountReceived
    ? Math.max(0, parseFloat(amountReceived) - parseFloat(amount))
    : 0;

  // Handle image selection
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image size must be less than 5MB');
        return;
      }
      setProofImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setProofImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setProofImage(null);
    setProofImagePreview('');
  };

  // Collect payment mutation
  const collectPaymentMutation = useMutation({
    mutationFn: async () => {
      let proofImageUrl = '';

      // Upload image if provided (for transfer payments)
      if (proofImage) {
        setIsUploading(true);
        try {
          const uploadResult = await uploadApi.uploadImage(proofImage);
          proofImageUrl = uploadResult.url;
        } catch (error) {
          throw new Error('Failed to upload payment proof');
        } finally {
          setIsUploading(false);
        }
      }

      // Collect payment
      const paymentData: any = {
        orderId: billRequest.selectedItems.orderId,
        amount: parseFloat(amount),
        method: paymentMethod,
        notes,
      };

      if (paymentMethod === 'CASH' && amountReceived) {
        paymentData.amountReceived = parseFloat(amountReceived);
      }

      if (proofImageUrl) {
        paymentData.proofImageUrl = proofImageUrl;
      }

      if (transactionRef) {
        paymentData.transactionRef = transactionRef;
      }

      if (tipPreview > 0 && tipRecipientId) {
        paymentData.tipRecipientId = tipRecipientId;
      }

      const response = await apiClient.post('/payments/collect', paymentData);

      // Complete bill request
      await apiClient.patch(`/bill-requests/${billRequest.id}/complete`, {
        notes: `Payment collected: ${paymentMethod}`,
      });

      return response.data;
    },
    onSuccess: (data) => {
      setIsSuccess(true);
      toast.success('Payment collected successfully!');
      onPaymentComplete();
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to collect payment');
    },
  });

  const handleCollectPayment = () => {
    // Validation
    if (!amount || parseFloat(amount) <= 0) {
      toast.error('Please enter a valid payment amount');
      return;
    }

    if (paymentMethod === 'CASH') {
      if (!amountReceived || parseFloat(amountReceived) < parseFloat(amount)) {
        toast.error('Amount received must be greater than or equal to payment amount');
        return;
      }
    }

    if (['BANK_TRANSFER', 'MOBILE', 'TELEBIRR', 'CBE_BIRR'].includes(paymentMethod)) {
      if (!proofImage) {
        toast.error('Please upload payment proof for digital payments');
        return;
      }
    }

    if (tipPreview > 0 && !isWaiterUser && !tipRecipientId) {
      toast.error('Please select which waiter or staff member should receive this tip');
      return;
    }

    collectPaymentMutation.mutate();
  };

  const handleClose = () => {
    if (!collectPaymentMutation.isPending && !isUploading) {
      setIsSuccess(false);
      setPaymentMethod('CASH');
      setAmount(billRequest.selectedItems.total.toFixed(2));
      setAmountReceived('');
      setTipRecipientId(isWaiterUser ? user?.id || '' : '');
      setProofImage(null);
      setProofImagePreview('');
      setTransactionRef('');
      setNotes('');
      onOpenChange(false);
    }
  };

  // Success View
  if (isSuccess) {
    return (
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-md bg-white dark:bg-[#0d111a] border-gray-200 dark:border-[#283044]">
          <div className="text-center py-6">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-[#141b2b] flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-10 h-10 text-emerald-600 dark:text-emerald-400" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              Payment Collected!
            </h2>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              Order #{billRequest.selectedItems.orderNumber} - Table {billRequest.table.number}
            </p>
            
            <div className="bg-gray-50 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] rounded-xl p-4 mb-4">
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Amount Collected</p>
              <p className="text-3xl font-extrabold text-amber-600 dark:text-[#eab308]">{amount} ብር</p>
              <Badge className="mt-2 bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800/60">
                {paymentMethod}
              </Badge>
            </div>

            {paymentMethod === 'CASH' && change > 0 && (
              <div className="bg-orange-50 dark:bg-amber-950/30 border border-orange-200 dark:border-amber-900/50 rounded-xl p-3 mb-4">
                <p className="text-sm text-orange-800 dark:text-amber-300 font-medium">Change to Return</p>
                <p className="text-2xl font-bold text-orange-700 dark:text-amber-400">{change.toFixed(2)} ብር</p>
              </div>
            )}

            <Button className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer" onClick={handleClose}>
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Payment Collection View
  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="w-[95vw] sm:max-w-lg max-h-[92vh] overflow-y-auto p-4 sm:p-6 rounded-2xl bg-white dark:bg-[#0d111a] border-gray-200 dark:border-[#283044]">
        <DialogHeader>
          <DialogTitle className="text-gray-900 dark:text-white text-base sm:text-lg">Collect Payment - Table {billRequest.table.number}</DialogTitle>
          <DialogDescription className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm">
            Order #{billRequest.selectedItems.orderNumber}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Order Summary */}
          <div className="bg-gray-50 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] rounded-xl p-4">
            <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Bill Amount</h3>
            <div className="flex justify-between text-lg font-bold">
              <span className="text-gray-800 dark:text-gray-200">Total</span>
              <span className="text-amber-600 dark:text-[#eab308]">{billRequest.selectedItems.total.toFixed(2)} ብር</span>
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <Label className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 block">
              Payment Method
            </Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('CASH')}
                className={`flex flex-col items-center gap-2 px-4 py-3 rounded-xl border-2 transition-colors cursor-pointer ${
                  paymentMethod === 'CASH'
                    ? 'border-amber-600 dark:border-[#eab308] bg-amber-50 dark:bg-[#1e273b]'
                    : 'border-gray-200 dark:border-[#283044] bg-white dark:bg-[#141b2b] hover:border-gray-300 dark:hover:border-[#283044]'
                }`}
              >
                <Banknote className={`w-6 h-6 ${paymentMethod === 'CASH' ? 'text-amber-600 dark:text-[#eab308]' : 'text-gray-600 dark:text-gray-400'}`} />
                <span className={`text-sm font-medium ${paymentMethod === 'CASH' ? 'text-amber-800 dark:text-[#eab308]' : 'text-gray-700 dark:text-gray-300'}`}>Cash</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('BANK_TRANSFER')}
                className={`flex flex-col items-center gap-2 px-4 py-3 rounded-xl border-2 transition-colors cursor-pointer ${
                  paymentMethod === 'BANK_TRANSFER'
                    ? 'border-amber-600 dark:border-[#eab308] bg-amber-50 dark:bg-[#1e273b]'
                    : 'border-gray-200 dark:border-[#283044] bg-white dark:bg-[#141b2b] hover:border-gray-300 dark:hover:border-[#283044]'
                }`}
              >
                <Upload className={`w-6 h-6 ${paymentMethod === 'BANK_TRANSFER' ? 'text-amber-600 dark:text-[#eab308]' : 'text-gray-600 dark:text-gray-400'}`} />
                <span className={`text-sm font-medium ${paymentMethod === 'BANK_TRANSFER' ? 'text-amber-800 dark:text-[#eab308]' : 'text-gray-700 dark:text-gray-300'}`}>Transfer</span>
              </button>
            </div>
          </div>

          {/* Payment Amount */}
          <div>
            <Label htmlFor="amount" className="text-gray-700 dark:text-gray-300">Payment Amount (ብር)</Label>
            <Input
              id="amount"
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="mt-1 bg-white dark:bg-[#141b2b] border-gray-200 dark:border-[#283044] dark:text-white"
            />
          </div>

          {/* Live Tip Breakdown & Recipient Selector */}
          {tipPreview > 0 && (
            <div className="rounded-xl p-3 bg-amber-50/80 dark:bg-[#141b2b] border border-amber-300 dark:border-[#eab308]/45 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-600 dark:text-gray-400">Applied to Bill</span>
                <span className="font-bold text-gray-900 dark:text-white">
                  {appliedToBillPreview.toFixed(2)} ብር
                </span>
              </div>
              <div className="flex items-center justify-between text-sm font-extrabold border-t border-amber-200 dark:border-[#283044] pt-1.5">
                <span className="text-amber-800 dark:text-[#eab308]">Tip to Service Staff</span>
                <span className="text-amber-800 dark:text-[#eab308]">
                  +{tipPreview.toFixed(2)} ብር
                </span>
              </div>
              {!isWaiterUser && (
                <div>
                  <Label htmlFor="collectTipRecipient" className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                    Tip Recipient *
                  </Label>
                  <select
                    id="collectTipRecipient"
                    value={tipRecipientId}
                    onChange={(e) => setTipRecipientId(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-[#283044] bg-white dark:bg-[#0d111a] text-gray-900 dark:text-white"
                  >
                    <option value="">Select waiter / staff...</option>
                    {tipStaff.map((staff) => (
                      <option key={staff.id} value={staff.id}>
                        {staff.firstName} {staff.lastName}
                        {staff.role?.name ? ` (${staff.role.name})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Cash Payment Fields */}
          {paymentMethod === 'CASH' && (
            <>
              <div>
                <Label htmlFor="amountReceived" className="text-gray-700 dark:text-gray-300">Amount Received (ብር)</Label>
                <Input
                  id="amountReceived"
                  type="number"
                  step="0.01"
                  value={amountReceived}
                  onChange={(e) => setAmountReceived(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 bg-white dark:bg-[#141b2b] border-gray-200 dark:border-[#283044] dark:text-white"
                />
              </div>

              {amountReceived && parseFloat(amountReceived) >= parseFloat(amount) && (
                <div className="bg-emerald-50 dark:bg-[#141b2b] border border-emerald-200 dark:border-[#283044] rounded-xl p-3">
                  <p className="text-sm text-emerald-800 dark:text-emerald-300 font-medium mb-1">Change</p>
                  <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{change.toFixed(2)} ብር</p>
                </div>
              )}
            </>
          )}

          {/* Transfer Payment Fields */}
          {['BANK_TRANSFER', 'MOBILE', 'TELEBIRR', 'CBE_BIRR'].includes(paymentMethod) && (
            <>
              <div>
                <Label htmlFor="proofImage" className="text-gray-700 dark:text-gray-300">Payment Proof (Required)</Label>
                <div className="mt-2">
                  {proofImagePreview ? (
                    <div className="relative">
                      <img
                        src={proofImagePreview}
                        alt="Payment proof"
                        className="w-full h-48 object-cover rounded-lg border border-gray-200 dark:border-[#283044]"
                      />
                      <button
                        type="button"
                        onClick={removeImage}
                        className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-gray-300 dark:border-[#283044] bg-white/50 dark:bg-[#141b2b]/50 rounded-xl cursor-pointer hover:border-amber-500 dark:hover:border-[#eab308] transition-colors">
                      <Camera className="w-8 h-8 text-gray-400 dark:text-gray-500 mb-2" />
                      <span className="text-sm text-gray-500 dark:text-gray-400">Click to upload photo</span>
                      <input
                        id="proofImage"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageSelect}
                      />
                    </label>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="transactionRef" className="text-gray-700 dark:text-gray-300">Transaction Reference (Optional)</Label>
                <Input
                  id="transactionRef"
                  type="text"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="e.g., TXN123456789"
                  className="mt-1 bg-white dark:bg-[#141b2b] border-gray-200 dark:border-[#283044] dark:text-white"
                />
              </div>
            </>
          )}

          {/* Notes */}
          <div>
            <Label htmlFor="notes" className="text-gray-700 dark:text-gray-300">Notes (Optional)</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional notes..."
              rows={2}
              className="mt-1 bg-white dark:bg-[#141b2b] border-gray-200 dark:border-[#283044] dark:text-white"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              className="flex-1 dark:border-[#283044] dark:text-gray-300 dark:hover:bg-[#141b2b] cursor-pointer"
              onClick={handleClose}
              disabled={collectPaymentMutation.isPending || isUploading}
            >
              Cancel
            </Button>
            <Button
              className="flex-1 bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
              onClick={handleCollectPayment}
              disabled={collectPaymentMutation.isPending || isUploading}
            >
              {collectPaymentMutation.isPending || isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {isUploading ? 'Uploading...' : 'Processing...'}
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Collect Payment
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
