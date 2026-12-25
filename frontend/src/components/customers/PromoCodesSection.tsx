import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Tag, Trash2, CheckCircle2, Ban, X } from 'lucide-react';
import { promosApi, type PromoCode, type CreatePromoData } from '../../api/promos';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

interface PromoCodesSectionProps {
  restaurantId?: string;
}

export default function PromoCodesSection({ restaurantId }: PromoCodesSectionProps) {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<{
    code: string;
    description: string;
    discountType: 'PERCENTAGE' | 'FIXED';
    discountValue: string;
    minOrderAmount: string;
    maxDiscountAmount: string;
    maxUses: string;
    expiresAt: string;
  }>({
    code: '',
    description: '',
    discountType: 'PERCENTAGE',
    discountValue: '10',
    minOrderAmount: '0',
    maxDiscountAmount: '',
    maxUses: '',
    expiresAt: '',
  });

  const { data: promosResp, isLoading } = useQuery({
    queryKey: ['promo-codes'],
    queryFn: () => promosApi.getAll({ limit: 100 }),
  });

  const promos: PromoCode[] = promosResp?.data || [];

  const createMutation = useMutation({
    mutationFn: (payload: CreatePromoData) => promosApi.create(payload),
    onSuccess: () => {
      toast.success('Promo code created');
      queryClient.invalidateQueries({ queryKey: ['promo-codes'] });
      setIsModalOpen(false);
      setForm({
        code: '',
        description: '',
        discountType: 'PERCENTAGE',
        discountValue: '10',
        minOrderAmount: '0',
        maxDiscountAmount: '',
        maxUses: '',
        expiresAt: '',
      });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to create promo code');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      promosApi.update(id, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['promo-codes'] });
      toast.success('Promo code status updated');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to update promo code');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => promosApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['promo-codes'] });
      toast.success('Promo code deleted');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to delete promo code');
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code.trim()) return;
    createMutation.mutate({
      code: form.code.trim().toUpperCase(),
      description: form.description.trim() || undefined,
      discountType: form.discountType,
      discountValue: parseFloat(form.discountValue) || 0,
      minOrderAmount: parseFloat(form.minOrderAmount) || 0,
      maxDiscountAmount: form.maxDiscountAmount ? parseFloat(form.maxDiscountAmount) : null,
      maxUses: form.maxUses ? parseInt(form.maxUses, 10) : null,
      expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
      restaurantId,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3 bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-4">
        <div>
          <h2 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Tag className="w-4 h-4 text-emerald-600 dark:text-[#00e676]" />
            Promotional &amp; Coupon Codes
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Valid across both POS checkout and online takeaway/delivery orders.
          </p>
        </div>
        <Button
          onClick={() => setIsModalOpen(true)}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Promo Code
        </Button>
      </div>

      {isLoading ? (
        <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-10 text-center text-gray-500">
          Loading promo codes...
        </div>
      ) : promos.length === 0 ? (
        <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-10 text-center text-gray-500 text-sm">
          No promo codes created yet. Create codes like WELCOME10 or WEEKEND50.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {promos.map((p) => (
            <div
              key={p.id}
              className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono font-extrabold text-base text-emerald-700 dark:text-[#00e676]">
                      {p.code}
                    </span>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      {p.description || 'No description'}
                    </p>
                  </div>
                  <Badge
                    className={
                      p.isActive
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-[#123627] dark:text-[#00e676]'
                        : 'bg-gray-100 text-gray-600 dark:bg-[#1a1a1a] dark:text-gray-400'
                    }
                  >
                    {p.isActive ? 'Active' : 'Paused'}
                  </Badge>
                </div>

                <div className="mt-3 p-2.5 rounded-lg bg-gray-50 dark:bg-[#071a12] border border-gray-100 dark:border-[#143225] text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">Discount</span>
                    <span className="font-bold text-gray-900 dark:text-white">
                      {p.discountType === 'PERCENTAGE'
                        ? `${p.discountValue}%`
                        : `${p.discountValue.toFixed(2)} ETB`}
                      {p.maxDiscountAmount ? ` (max ${p.maxDiscountAmount} ETB)` : ''}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">Min. Subtotal</span>
                    <span className="font-semibold text-gray-900 dark:text-white">
                      {p.minOrderAmount.toFixed(2)} ETB
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">Uses</span>
                    <span className="font-semibold text-gray-900 dark:text-white">
                      {p.usedCount} / {p.maxUses ?? '∞'}
                    </span>
                  </div>
                  {p.expiresAt && (
                    <div className="flex justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Expires</span>
                      <span>{format(new Date(p.expiresAt), 'MMM dd, yyyy')}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-2 pt-2 border-t border-gray-100 dark:border-[#143225]">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => toggleMutation.mutate({ id: p.id, isActive: !p.isActive })}
                  className="flex-1 text-xs font-semibold gap-1 cursor-pointer"
                >
                  {p.isActive ? (
                    <>
                      <Ban className="w-3.5 h-3.5 text-amber-600" /> Pause
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Activate
                    </>
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (window.confirm(`Delete promo code ${p.code}?`)) {
                      deleteMutation.mutate(p.id);
                    }
                  }}
                  className="text-xs text-red-600 border-red-200 dark:border-red-900/40 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#091a13] border border-gray-200 dark:border-[#143225] rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-200 dark:border-[#143225] pb-3">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">Create Promo Code</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Code *
                </label>
                <Input
                  required
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  placeholder="e.g. WELCOME10"
                  className="font-mono uppercase dark:bg-[#071a12] dark:border-[#143225]"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Description
                </label>
                <Input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="10% welcome discount"
                  className="dark:bg-[#071a12] dark:border-[#143225]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Discount Type
                  </label>
                  <select
                    value={form.discountType}
                    onChange={(e) => setForm({ ...form, discountType: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-md border border-gray-300 dark:border-[#143225] bg-white dark:bg-[#071a12] text-gray-900 dark:text-white"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED">Fixed Amount (ETB)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Value *
                  </label>
                  <Input
                    type="number"
                    required
                    min="0.1"
                    step="0.1"
                    value={form.discountValue}
                    onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Min Subtotal (ETB)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    value={form.minOrderAmount}
                    onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Max Discount Cap
                  </label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="Optional"
                    value={form.maxDiscountAmount}
                    onChange={(e) => setForm({ ...form, maxDiscountAmount: e.target.value })}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Max Uses
                  </label>
                  <Input
                    type="number"
                    min="1"
                    placeholder="Unlimited"
                    value={form.maxUses}
                    onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Expiry Date
                  </label>
                  <Input
                    type="date"
                    value={form.expiresAt}
                    onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                    className="dark:bg-[#071a12] dark:border-[#143225]"
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  {createMutation.isPending ? 'Saving...' : 'Create Code'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
