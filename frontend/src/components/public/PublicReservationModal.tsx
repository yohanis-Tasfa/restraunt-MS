import { useState, useEffect, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { reservationsApi } from '../../api/reservations';
import { ordersApi } from '../../api/orders';
import { paymentsApi } from '../../api/payments';
import {
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  Loader2,
  Search,
  MapPin,
  Phone,
  User,
  Mail,
  Upload,
  ShieldCheck,
  AlertTriangle,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

interface PublicReservationModalProps {
  open: boolean;
  onClose: () => void;
}

export default function PublicReservationModal({ open, onClose }: PublicReservationModalProps) {
  const tomorrowDefault = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<'BOOK' | 'LOOKUP' | 'GATEWAY_SANDBOX' | 'CONFIRMED'>('BOOK');
  const [date, setDate] = useState(tomorrowDefault);
  const [guests, setGuests] = useState(2);
  const [slots, setSlots] = useState<
    Array<{ time: string; label: string; available: boolean; remainingSeats: number }>
  >([]);
  const [selectedTime, setSelectedTime] = useState('');
  const [branchInfo, setBranchInfo] = useState<{
    id?: string;
    name?: string;
    address?: string;
    phone?: string;
  }>({});
  const [depositAmount, setDepositAmount] = useState<number>(200);
  const [graceMinutes, setGraceMinutes] = useState<number>(15);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMode, setPaymentMode] = useState<'MANUAL_PROOF' | 'GATEWAY'>('MANUAL_PROOF');
  const [paymentMethod, setPaymentMethod] = useState<'TELEBIRR' | 'CBE_BIRR' | 'BANK_TRANSFER'>('TELEBIRR');
  const [gatewayProvider, setGatewayProvider] = useState<'CHAPA' | 'TELEBIRR_API' | 'CBE_BIRR_API'>('CHAPA');
  const [transactionRef, setTransactionRef] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState('');
  const [sandboxSession, setSandboxSession] = useState<{
    txRef: string;
    provider: string;
    amount: number;
  } | null>(null);
  const [isSimulatingWebhook, setIsSimulatingWebhook] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedReservation, setConfirmedReservation] = useState<any>(null);

  // Lookup tab state
  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState<any>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);

  useEffect(() => {
    if (!open || tab !== 'BOOK') return;
    setLoadingSlots(true);
    reservationsApi
      .getPublicAvailability({ date, guests })
      .then((res) => {
        setBranchInfo(res.branch || {});
        if (typeof res.depositAmount === 'number' && res.depositAmount > 0) {
          setDepositAmount(res.depositAmount);
        }
        if (typeof res.graceMinutes === 'number' && res.graceMinutes >= 5) {
          setGraceMinutes(res.graceMinutes);
        }
        setSlots(res.slots || []);
        const firstAvailable = (res.slots || []).find((s) => s.available);
        setSelectedTime((prev) =>
          res.slots?.some((s) => s.time === prev && s.available)
            ? prev
            : firstAvailable?.time || ''
        );
      })
      .catch(() => {
        setSlots([]);
      })
      .finally(() => setLoadingSlots(false));
  }, [open, date, guests, tab]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image screenshot of your payment receipt');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Receipt screenshot must be smaller than 5MB');
      return;
    }
    setProofFile(file);
    setProofPreview(URL.createObjectURL(file));
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTime) {
      toast.error('Please select an available time slot');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      toast.error('Please enter your name and phone number');
      return;
    }
    if (paymentMode === 'MANUAL_PROOF' && !proofFile && !transactionRef.trim()) {
      toast.error(
        'Pre-payment deposit is required: please upload transfer proof or enter transaction reference'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      let proofImageUrl: string | undefined;
      if (paymentMode === 'MANUAL_PROOF' && proofFile) {
        const uploaded = await ordersApi.uploadPublicProof(proofFile);
        proofImageUrl = uploaded.url;
      }

      const reservationDate = new Date(`${date}T${selectedTime}:00`).toISOString();
      const created = await reservationsApi.createPublicReservation({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || undefined,
        branchId: branchInfo.id,
        reservationDate,
        guests,
        notes: notes.trim() || undefined,
        paymentMode,
        paymentMethod:
          paymentMode === 'GATEWAY'
            ? gatewayProvider === 'TELEBIRR_API'
              ? 'TELEBIRR'
              : gatewayProvider === 'CBE_BIRR_API'
              ? 'CBE_BIRR'
              : 'CARD'
            : paymentMethod,
        proofImageUrl,
        transactionRef: paymentMode === 'MANUAL_PROOF' ? transactionRef.trim() || undefined : undefined,
        provider: paymentMode === 'GATEWAY' ? gatewayProvider : undefined,
        returnUrl: window.location.origin,
      });

      setConfirmedReservation(created);

      if (paymentMode === 'GATEWAY' && created.gateway) {
        if (created.gateway.checkoutUrl) {
          toast.success('Redirecting to payment gateway...');
          window.location.href = created.gateway.checkoutUrl;
          return;
        }
        setSandboxSession({
          txRef: created.gateway.txRef,
          provider: created.gateway.provider,
          amount: Number(created.depositAmount || depositAmount),
        });
        setTab('GATEWAY_SANDBOX');
        toast.success('Gateway deposit checkout ready (Sandbox Mode)');
        return;
      }

      setTab('CONFIRMED');
      toast.success('Table booking & deposit proof submitted!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to submit reservation');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSandboxOutcome = async (outcome: 'success' | 'failed') => {
    if (!sandboxSession) return;
    setIsSimulatingWebhook(true);
    try {
      const result = await paymentsApi.simulateSandboxWebhook(
        sandboxSession.txRef,
        outcome,
        sandboxSession.provider.toLowerCase()
      );
      if (outcome === 'failed' || !result?.processed) {
        toast.error('Gateway deposit failed — please retry or submit transfer proof');
        setTab('BOOK');
        return;
      }
      setConfirmedReservation((prev: any) =>
        prev
          ? {
              ...prev,
              status: result.status || 'CONFIRMED',
              depositStatus: result.depositStatus || 'PAID',
            }
          : prev
      );
      setTab('CONFIRMED');
      toast.success('Deposit verified & table confirmed!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gateway webhook verification failed');
    } finally {
      setIsSimulatingWebhook(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupCode.trim()) return;
    setIsLookingUp(true);
    setLookupResult(null);
    try {
      const data = await reservationsApi.lookupPublicReservation(lookupCode.trim());
      setLookupResult(data);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Reservation not found');
    } finally {
      setIsLookingUp(false);
    }
  };

  const resetAndClose = () => {
    setTab('BOOK');
    setConfirmedReservation(null);
    setLookupResult(null);
    setSandboxSession(null);
    setTransactionRef('');
    setProofFile(null);
    setProofPreview('');
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={resetAndClose}>
      <DialogContent className="sm:max-w-lg max-h-[92vh] overflow-y-auto bg-[#042417] text-white border border-[#145d3e]">
        {tab !== 'CONFIRMED' && tab !== 'GATEWAY_SANDBOX' && (
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#00e676]" />
              Reserve a Table
            </DialogTitle>
            <DialogDescription className="text-xs text-white/70">
              {branchInfo.name || 'Yoni Restaurant'}
              {branchInfo.address ? ` • ${branchInfo.address}` : ''}
            </DialogDescription>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTab('BOOK')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  tab === 'BOOK'
                    ? 'bg-[#00e676] text-[#032314] border-[#00e676]'
                    : 'bg-[#083a26] text-white/75 border-[#145d3e] hover:text-white'
                }`}
              >
                New Reservation
              </button>
              <button
                type="button"
                onClick={() => setTab('LOOKUP')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  tab === 'LOOKUP'
                    ? 'bg-[#00e676] text-[#032314] border-[#00e676]'
                    : 'bg-[#083a26] text-white/75 border-[#145d3e] hover:text-white'
                }`}
              >
                Check Existing Booking
              </button>
            </div>
          </DialogHeader>
        )}

        {tab === 'BOOK' && (
          <form onSubmit={handleBook} className="space-y-3.5 text-xs pt-1">
            {/* Deposit & 15-Minute Grace Policy Banner */}
            <div className="p-3 rounded-xl bg-[#083a26] border border-[#00e676]/40 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#00e676] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Pre-Paid Booking Deposit Required
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#00e676] text-[#032314] font-extrabold text-[11px]">
                  {depositAmount.toFixed(2)} ETB
                </span>
              </div>
              <p className="text-[11px] text-white/80 leading-relaxed">
                Your <strong>{depositAmount.toFixed(2)} ETB</strong> deposit is{' '}
                <strong className="text-[#00e676]">100% credited to your dining bill</strong> when seated.
                Tables are held for a <strong>{graceMinutes}-minute grace period</strong>; forfeited if no-show.
                Need changes? Call{' '}
                <strong className="text-white">{branchInfo.phone || '0965324292'}</strong> directly.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-white/80 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#00e676]" /> Date
                </label>
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#031d13] border border-[#145d3e] text-white focus:border-[#00e676] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-white/80 mb-1 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#00e676]" /> Party Size
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={guests}
                  onChange={(e) => setGuests(Math.max(1, Math.min(20, parseInt(e.target.value) || 1)))}
                  className="w-full px-3 py-2 rounded-xl bg-[#031d13] border border-[#145d3e] text-white focus:border-[#00e676] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-white/80 mb-1.5 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#00e676]" /> Available Time Slots
              </label>
              {loadingSlots ? (
                <div className="py-4 flex items-center justify-center text-white/70 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#00e676]" /> Checking availability...
                </div>
              ) : slots.length === 0 ? (
                <p className="text-white/60 py-2">No slots loaded. Choose another date.</p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-36 overflow-y-auto pr-1">
                  {slots.map((slot) => (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setSelectedTime(slot.time)}
                      className={`py-2 px-2 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                        !slot.available
                          ? 'bg-[#031d13]/50 border-[#143225] text-white/30 cursor-not-allowed line-through'
                          : selectedTime === slot.time
                          ? 'bg-[#00e676] text-[#032314] border-[#00e676]'
                          : 'bg-[#083a26] text-white/85 border-[#145d3e] hover:border-[#00e676]'
                      }`}
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="relative">
                <User className="w-3.5 h-3.5 text-[#00e676] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  placeholder="Your Full Name *"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#031d13] border border-[#145d3e] text-white focus:border-[#00e676] focus:outline-none"
                />
              </div>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-[#00e676] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  required
                  placeholder="Phone (e.g. 0911...) *"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#031d13] border border-[#145d3e] text-white focus:border-[#00e676] focus:outline-none"
                />
              </div>
            </div>

            <div className="relative">
              <Mail className="w-3.5 h-3.5 text-[#00e676] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                placeholder="Email for confirmation (Optional)"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#031d13] border border-[#145d3e] text-white focus:border-[#00e676] focus:outline-none"
              />
            </div>

            <textarea
              rows={2}
              placeholder="Special occasion, seating preference, or allergy notes (Optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#031d13] border border-[#145d3e] text-white focus:border-[#00e676] focus:outline-none resize-none"
            />

            {/* Mandatory Deposit Pre-Payment Section */}
            <div className="p-3.5 rounded-xl bg-[#083a26] border border-[#145d3e] space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-bold text-white uppercase tracking-wider text-[11px]">
                  Deposit Payment Method ({depositAmount.toFixed(2)} ETB)
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMode('MANUAL_PROOF')}
                    className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer border ${
                      paymentMode === 'MANUAL_PROOF'
                        ? 'bg-[#00e676] text-[#032314] border-[#00e676]'
                        : 'bg-[#031d13] text-white/75 border-[#145d3e]'
                    }`}
                  >
                    Transfer Proof
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMode('GATEWAY')}
                    className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer border ${
                      paymentMode === 'GATEWAY'
                        ? 'bg-[#00e676] text-[#032314] border-[#00e676]'
                        : 'bg-[#031d13] text-white/75 border-[#145d3e]'
                    }`}
                  >
                    Instant Gateway
                  </button>
                </div>
              </div>

              {paymentMode === 'GATEWAY' ? (
                <div className="space-y-2">
                  <div className="flex gap-1.5 flex-wrap">
                    {(['CHAPA', 'TELEBIRR_API', 'CBE_BIRR_API'] as const).map((prov) => (
                      <button
                        key={prov}
                        type="button"
                        onClick={() => setGatewayProvider(prov)}
                        className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                          gatewayProvider === prov
                            ? 'bg-[#00e676] text-[#032314]'
                            : 'bg-[#031d13] text-white/70 border border-[#145d3e]'
                        }`}
                      >
                        {prov.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-white/75 bg-[#031d13] p-2.5 rounded-lg border border-[#145d3e]">
                    Automated checkout confirms your table instantly upon payment verification.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex gap-1.5">
                    {(['TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                          paymentMethod === m
                            ? 'bg-[#00e676] text-[#032314]'
                            : 'bg-[#042417] text-white/70 border border-[#145d3e]'
                        }`}
                      >
                        {m.replace('_', ' ')}
                      </button>
                    ))}
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#031d13] border border-[#145d3e] text-white/85">
                    {paymentMethod === 'TELEBIRR' && (
                      <p>
                        Send <strong>{depositAmount.toFixed(2)} ETB</strong> to Telebirr Merchant:{' '}
                        <strong className="text-[#00e676]">0911-123-456</strong> (Yoni Restaurant)
                      </p>
                    )}
                    {paymentMethod === 'CBE_BIRR' && (
                      <p>
                        Send <strong>{depositAmount.toFixed(2)} ETB</strong> to CBE Birr:{' '}
                        <strong className="text-[#00e676]">0911-123-456</strong> (Yoni Restaurant)
                      </p>
                    )}
                    {paymentMethod === 'BANK_TRANSFER' && (
                      <p>
                        Transfer <strong>{depositAmount.toFixed(2)} ETB</strong> to CBE Account:{' '}
                        <strong className="text-[#00e676]">1000-4829-19204</strong> (Yoni Restaurant)
                      </p>
                    )}
                  </div>

                  <input
                    type="text"
                    placeholder="Transaction Reference # (required if no screenshot)"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#031d13] border border-[#145d3e] text-white font-mono focus:border-[#00e676] focus:outline-none"
                  />

                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                      id="reservation-deposit-proof-file"
                    />
                    {!proofPreview ? (
                      <label
                        htmlFor="reservation-deposit-proof-file"
                        className="flex items-center justify-center gap-2 p-2.5 rounded-xl border border-dashed border-[#145d3e] hover:border-[#00e676] bg-[#031d13] cursor-pointer text-white/80"
                      >
                        <Upload className="w-4 h-4 text-[#00e676]" />
                        <span>Upload Deposit Receipt Screenshot</span>
                      </label>
                    ) : (
                      <div className="relative">
                        <img
                          src={proofPreview}
                          alt="Deposit proof"
                          className="w-full max-h-32 object-cover rounded-xl border border-[#00e676]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setProofFile(null);
                            setProofPreview('');
                            if (fileInputRef.current) fileInputRef.current.value = '';
                          }}
                          className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/70 text-white hover:bg-rose-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <Button
              type="submit"
              disabled={isSubmitting || !selectedTime}
              className="w-full py-3 bg-[#00e676] hover:bg-[#00c853] text-[#032314] font-extrabold rounded-xl cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing Booking...
                </>
              ) : paymentMode === 'GATEWAY' ? (
                `Pay ${depositAmount.toFixed(2)} ETB via ${gatewayProvider.replace('_', ' ')}`
              ) : (
                `Submit Table & Deposit (${depositAmount.toFixed(2)} ETB)`
              )}
            </Button>
          </form>
        )}

        {tab === 'LOOKUP' && (
          <div className="space-y-4 pt-1 text-xs">
            <form onSubmit={handleLookup} className="flex gap-2">
              <input
                type="text"
                required
                placeholder="Enter Confirmation Code (e.g. RES-A1B2C3)"
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value.toUpperCase())}
                className="flex-1 px-3 py-2.5 rounded-xl bg-[#031d13] border border-[#145d3e] text-white font-mono uppercase focus:border-[#00e676] focus:outline-none"
              />
              <Button
                type="submit"
                disabled={isLookingUp}
                className="bg-[#00e676] hover:bg-[#00c853] text-[#032314] font-bold px-4 rounded-xl cursor-pointer"
              >
                {isLookingUp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              </Button>
            </form>

            {lookupResult && (
              <div className="p-4 rounded-2xl bg-[#083a26] border border-[#145d3e] space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-mono font-extrabold text-sm text-[#00e676]">
                    {lookupResult.confirmationCode}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#00e676]/20 text-[#00e676] border border-[#00e676]/40">
                      {lookupResult.status}
                    </span>
                    {lookupResult.depositStatus && lookupResult.depositStatus !== 'NONE' && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#031d13] text-white border border-[#145d3e]">
                        Deposit: {lookupResult.depositStatus.replace('_', ' ')}
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-white font-semibold">{lookupResult.customerName}</p>
                <p className="text-white/75">
                  {format(new Date(lookupResult.reservationDate), 'EEE, MMM dd yyyy • h:mm a')} &bull;{' '}
                  {lookupResult.guests} Guests
                </p>
                {lookupResult.graceExpiresAt && (
                  <p className="text-amber-300 font-medium flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Table held until {format(new Date(lookupResult.graceExpiresAt), 'h:mm a')} (15-min grace)
                  </p>
                )}
                {Number(lookupResult.depositAmount) > 0 && (
                  <p className="text-[#00e676] font-semibold">
                    Pre-paid Deposit: {Number(lookupResult.depositAmount).toFixed(2)} ETB (credited on bill)
                  </p>
                )}
                {lookupResult.tableNumber && (
                  <p className="text-[#00e676] font-bold">Assigned Table: {lookupResult.tableNumber}</p>
                )}
                {lookupResult.branch?.name && (
                  <p className="text-white/60 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {lookupResult.branch.name}
                  </p>
                )}
                <div className="pt-2 border-t border-[#145d3e] text-[11px] text-white/75 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    Running late or need changes? Call restaurant:
                  </span>
                  <a
                    href={`tel:${lookupResult.branch?.phone || branchInfo.phone || '0965324292'}`}
                    className="font-bold text-[#00e676] hover:underline shrink-0"
                  >
                    {lookupResult.branch?.phone || branchInfo.phone || '0965324292'}
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'GATEWAY_SANDBOX' && sandboxSession && (
          <div className="py-3 space-y-4 text-center">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-white text-center">
                {sandboxSession.provider.replace('_', ' ')} Sandbox Deposit Checkout
              </DialogTitle>
              <DialogDescription className="text-xs text-white/70 text-center">
                Complete sandbox webhook simulation to verify your deposit and confirm your table automatically.
              </DialogDescription>
            </DialogHeader>
            <div className="p-4 rounded-2xl bg-[#083a26] border border-[#145d3e] space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-white/60">Deposit Reference</p>
              <p className="text-sm font-mono font-bold text-[#00e676]">{sandboxSession.txRef}</p>
              <p className="text-2xl font-extrabold text-white pt-1">
                {sandboxSession.amount.toFixed(2)} ETB
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                type="button"
                disabled={isSimulatingWebhook}
                onClick={() => handleSandboxOutcome('success')}
                className="flex-1 bg-[#00e676] hover:bg-[#00c853] text-[#032314] font-bold rounded-xl cursor-pointer"
              >
                {isSimulatingWebhook ? 'Verifying Deposit...' : 'Simulate Deposit Paid'}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isSimulatingWebhook}
                onClick={() => handleSandboxOutcome('failed')}
                className="border-rose-500/50 text-rose-300 hover:bg-rose-500/15 hover:text-white rounded-xl cursor-pointer"
              >
                Simulate Failed
              </Button>
            </div>
          </div>
        )}

        {tab === 'CONFIRMED' && confirmedReservation && (
          <div className="text-center py-4 space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#00e676]/20 border border-[#00e676]/50 flex items-center justify-center mx-auto text-[#00e676]">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">
                {confirmedReservation.depositStatus === 'PAID'
                  ? 'Table Confirmed & Deposit Paid!'
                  : 'Reservation Submitted!'}
              </h2>
              <p className="text-xs text-white/75 mt-1">
                {confirmedReservation.depositStatus === 'PAID'
                  ? 'Your deposit is confirmed and will be automatically credited toward your bill when seated.'
                  : 'Our host/cashier is verifying your deposit proof and will assign your table shortly.'}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#083a26] border border-[#145d3e] space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-white/60">Confirmation Code</p>
              <p className="text-2xl font-mono font-extrabold text-[#00e676]">
                {confirmedReservation.confirmationCode}
              </p>
              <p className="text-xs text-white/80">
                {format(new Date(confirmedReservation.reservationDate), 'EEE, MMM dd • h:mm a')} &bull;{' '}
                {confirmedReservation.guests} Guests
              </p>
              {confirmedReservation.graceExpiresAt && (
                <p className="text-[11px] text-amber-300">
                  Grace Hold: table held until{' '}
                  {format(new Date(confirmedReservation.graceExpiresAt), 'h:mm a')}
                </p>
              )}
              <p className="text-[11px] text-[#00e676] font-semibold">
                Deposit: {Number(confirmedReservation.depositAmount || depositAmount).toFixed(2)} ETB (
                {String(confirmedReservation.depositStatus || 'PENDING_VERIFICATION').replace('_', ' ')})
              </p>
            </div>
            <p className="text-[11px] text-white/65">
              Need to change plans? Self-cancellation is disabled — please call{' '}
              <a
                href={`tel:${confirmedReservation.branch?.phone || branchInfo.phone || '0965324292'}`}
                className="text-[#00e676] font-bold hover:underline"
              >
                {confirmedReservation.branch?.phone || branchInfo.phone || '0965324292'}
              </a>
              .
            </p>
            <Button
              type="button"
              onClick={resetAndClose}
              className="w-full bg-[#00e676] hover:bg-[#00c853] text-[#032314] font-bold rounded-xl cursor-pointer"
            >
              Done
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
