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

  const [tab, setTab] = useState<'BOOK' | 'LOOKUP' | 'CONFIRMED'>('BOOK');
  const [date, setDate] = useState(tomorrowDefault);
  const [guests, setGuests] = useState(2);
  const [slots, setSlots] = useState<
    Array<{ time: string; label: string; available: boolean; remainingSeats: number }>
  >([]);
  const [selectedTime, setSelectedTime] = useState('');
  const [restaurantInfo, setRestaurantInfo] = useState<{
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
  const [paymentMethod, setPaymentMethod] = useState<'TELEBIRR' | 'CBE_BIRR' | 'BANK_TRANSFER'>('TELEBIRR');
  const [transactionRef, setTransactionRef] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState('');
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
        setRestaurantInfo(res.restaurant || {});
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
    if (!proofFile && !transactionRef.trim()) {
      toast.error(
        'Pre-payment deposit is required: please upload transfer proof or enter transaction reference'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      let proofImageUrl: string | undefined;
      if (proofFile) {
        const uploaded = await ordersApi.uploadPublicProof(proofFile);
        proofImageUrl = uploaded.url;
      }

      const reservationDate = new Date(`${date}T${selectedTime}:00`).toISOString();
      const created = await reservationsApi.createPublicReservation({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || undefined,
        restaurantId: restaurantInfo.id,
        reservationDate,
        guests,
        notes: notes.trim() || undefined,
        paymentMethod,
        proofImageUrl,
        transactionRef: transactionRef.trim() || undefined,
      });

      setConfirmedReservation(created);
      setTab('CONFIRMED');
      toast.success('Table booking & deposit proof submitted!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to submit reservation');
    } finally {
      setIsSubmitting(false);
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
    setTransactionRef('');
    setProofFile(null);
    setProofPreview('');
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={resetAndClose}>
      <DialogContent className="sm:max-w-lg max-h-[92vh] overflow-y-auto bg-white text-gray-900 border border-gray-200 dark:bg-[#0d111a] dark:text-white dark:border-[#283044]">
        {tab !== 'CONFIRMED' && (
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-amber-700 dark:text-[#eab308]" />
              Reserve a Table
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-500 dark:text-white/70">
              {restaurantInfo.name || 'Yoni Restaurant'}
              {restaurantInfo.address ? ` • ${restaurantInfo.address}` : ''}
            </DialogDescription>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTab('BOOK')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  tab === 'BOOK'
                    ? 'bg-[#eab308] text-[#1a1203] border-[#eab308]'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:text-gray-900 dark:bg-[#141b2b] dark:text-white/75 dark:border-[#283044] dark:hover:text-white'
                }`}
              >
                New Reservation
              </button>
              <button
                type="button"
                onClick={() => setTab('LOOKUP')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  tab === 'LOOKUP'
                    ? 'bg-[#eab308] text-[#1a1203] border-[#eab308]'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:text-gray-900 dark:bg-[#141b2b] dark:text-white/75 dark:border-[#283044] dark:hover:text-white'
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
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 dark:bg-[#141b2b] dark:border-[#eab308]/40 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-amber-800 dark:text-[#eab308] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Pre-Paid Booking Deposit Required
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#eab308] text-[#1a1203] font-extrabold text-[11px]">
                  {depositAmount.toFixed(2)} ETB
                </span>
              </div>
              <p className="text-[11px] text-gray-700 dark:text-white/80 leading-relaxed">
                Your <strong>{depositAmount.toFixed(2)} ETB</strong> deposit is{' '}
                <strong className="text-amber-800 dark:text-[#eab308]">100% credited to your dining bill</strong> when seated.
                Tables are held for a <strong>{graceMinutes}-minute grace period</strong>; forfeited if no-show.
                Need changes? Call{' '}
                <strong className="text-gray-900 dark:text-white">{restaurantInfo.phone || '0965324292'}</strong> directly.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-gray-700 dark:text-white/80 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-amber-700 dark:text-[#eab308]" /> Date
                </label>
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:text-white dark:focus:border-[#eab308] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 dark:text-white/80 mb-1 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-amber-700 dark:text-[#eab308]" /> Party Size
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={guests}
                  onChange={(e) => setGuests(Math.max(1, Math.min(20, parseInt(e.target.value) || 1)))}
                  className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:text-white dark:focus:border-[#eab308] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-gray-700 dark:text-white/80 mb-1.5 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-[#eab308]" /> Available Time Slots
              </label>
              {loadingSlots ? (
                <div className="py-4 flex items-center justify-center text-gray-500 dark:text-white/70 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-700 dark:text-[#eab308]" /> Checking availability...
                </div>
              ) : slots.length === 0 ? (
                <p className="text-gray-500 dark:text-white/60 py-2">No slots loaded. Choose another date.</p>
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
                          ? 'bg-gray-100 border-gray-200 text-gray-400 dark:bg-[#121622]/50 dark:border-[#283044] dark:text-white/30 cursor-not-allowed line-through'
                          : selectedTime === slot.time
                          ? 'bg-[#eab308] text-[#1a1203] border-[#eab308]'
                          : 'bg-gray-50 text-gray-800 border-gray-200 hover:border-amber-500 dark:bg-[#141b2b] dark:text-white/85 dark:border-[#283044] dark:hover:border-[#eab308]'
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
                <User className="w-3.5 h-3.5 text-amber-700 dark:text-[#eab308] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  placeholder="Your Full Name *"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:text-white dark:placeholder:text-white/40 dark:focus:border-[#eab308] focus:outline-none"
                />
              </div>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-amber-700 dark:text-[#eab308] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  required
                  placeholder="Phone (e.g. 0911...) *"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:text-white dark:placeholder:text-white/40 dark:focus:border-[#eab308] focus:outline-none"
                />
              </div>
            </div>

            <div className="relative">
              <Mail className="w-3.5 h-3.5 text-amber-700 dark:text-[#eab308] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                placeholder="Email for confirmation (Optional)"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:text-white dark:placeholder:text-white/40 dark:focus:border-[#eab308] focus:outline-none"
              />
            </div>

            <textarea
              rows={2}
              placeholder="Special occasion, seating preference, or allergy notes (Optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:text-white dark:placeholder:text-white/40 dark:focus:border-[#eab308] focus:outline-none resize-none"
            />

            {/* Mandatory Deposit Pre-Payment Section */}
            <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 dark:bg-[#141b2b] dark:border-[#283044] space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-bold text-gray-900 dark:text-white uppercase tracking-wider text-[11px]">
                  Deposit Transfer Method ({depositAmount.toFixed(2)} ETB)
                </span>
                <div className="flex gap-1.5">
                  {(['TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                        paymentMethod === m
                          ? 'bg-[#eab308] text-[#1a1203]'
                          : 'bg-white text-gray-700 border border-gray-200 hover:border-gray-300 dark:bg-[#0d111a] dark:text-white/70 dark:border-[#283044]'
                      }`}
                    >
                      {m.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-white border border-gray-200 text-gray-700 dark:bg-[#121622] dark:border-[#283044] dark:text-white/85">
                {paymentMethod === 'TELEBIRR' && (
                  <p>
                    Send <strong>{depositAmount.toFixed(2)} ETB</strong> to Telebirr Merchant:{' '}
                    <strong className="text-amber-700 dark:text-[#eab308]">0911-123-456</strong> (Yoni Restaurant)
                  </p>
                )}
                {paymentMethod === 'CBE_BIRR' && (
                  <p>
                    Send <strong>{depositAmount.toFixed(2)} ETB</strong> to CBE Birr:{' '}
                    <strong className="text-amber-700 dark:text-[#eab308]">0911-123-456</strong> (Yoni Restaurant)
                  </p>
                )}
                {paymentMethod === 'BANK_TRANSFER' && (
                  <p>
                    Transfer <strong>{depositAmount.toFixed(2)} ETB</strong> to CBE Account:{' '}
                    <strong className="text-amber-700 dark:text-[#eab308]">1000-4829-19204</strong> (Yoni Restaurant)
                  </p>
                )}
              </div>

              <input
                type="text"
                placeholder="Transaction Reference # (required if no screenshot)"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:text-white dark:placeholder:text-white/40 font-mono dark:focus:border-[#eab308] focus:outline-none"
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
                    className="flex items-center justify-center gap-2 p-2.5 rounded-xl border border-dashed border-gray-300 hover:border-amber-500 bg-white text-gray-700 dark:border-[#283044] dark:hover:border-[#eab308] dark:bg-[#121622] cursor-pointer dark:text-white/80"
                  >
                    <Upload className="w-4 h-4 text-amber-700 dark:text-[#eab308]" />
                    <span>Upload Deposit Receipt Screenshot</span>
                  </label>
                ) : (
                  <div className="relative">
                    <img
                      src={proofPreview}
                      alt="Deposit proof"
                      className="w-full max-h-32 object-cover rounded-xl border border-[#eab308]"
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

            <Button
              type="submit"
              disabled={isSubmitting || !selectedTime}
              className="w-full py-3 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-extrabold rounded-xl cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing Booking...
                </>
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
                className="flex-1 px-3 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-amber-500 dark:bg-[#121622] dark:border-[#283044] dark:text-white dark:placeholder:text-white/40 font-mono uppercase dark:focus:border-[#eab308] focus:outline-none"
              />
              <Button
                type="submit"
                disabled={isLookingUp}
                className="bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold px-4 rounded-xl cursor-pointer"
              >
                {isLookingUp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              </Button>
            </form>

            {lookupResult && (
              <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 dark:bg-[#141b2b] dark:border-[#283044] space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-mono font-extrabold text-sm text-amber-700 dark:text-[#eab308]">
                    {lookupResult.confirmationCode}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 dark:bg-[#eab308]/20 dark:text-[#eab308] dark:border-[#eab308]/40">
                      {lookupResult.status}
                    </span>
                    {lookupResult.depositStatus && lookupResult.depositStatus !== 'NONE' && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white text-gray-900 border border-gray-200 dark:bg-[#121622] dark:text-white dark:border-[#283044]">
                        Deposit: {lookupResult.depositStatus.replace('_', ' ')}
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-gray-900 dark:text-white font-semibold">{lookupResult.customerName}</p>
                <p className="text-gray-600 dark:text-white/75">
                  {format(new Date(lookupResult.reservationDate), 'EEE, MMM dd yyyy • h:mm a')} &bull;{' '}
                  {lookupResult.guests} Guests
                </p>
                {lookupResult.graceExpiresAt && (
                  <p className="text-amber-700 dark:text-amber-300 font-medium flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Table held until {format(new Date(lookupResult.graceExpiresAt), 'h:mm a')} (15-min grace)
                  </p>
                )}
                {Number(lookupResult.depositAmount) > 0 && (
                  <p className="text-amber-700 dark:text-[#eab308] font-semibold">
                    Pre-paid Deposit: {Number(lookupResult.depositAmount).toFixed(2)} ETB (credited on bill)
                  </p>
                )}
                {lookupResult.tableNumber && (
                  <p className="text-amber-700 dark:text-[#eab308] font-bold">Assigned Table: {lookupResult.tableNumber}</p>
                )}
                {lookupResult.restaurant?.name && (
                  <p className="text-gray-500 dark:text-white/60 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {lookupResult.restaurant.name}
                  </p>
                )}
                <div className="pt-2 border-t border-gray-200 dark:border-[#283044] text-[11px] text-gray-600 dark:text-white/75 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
                    Running late or need changes? Call restaurant:
                  </span>
                  <a
                    href={`tel:${lookupResult.restaurant?.phone || restaurantInfo.phone || '0965324292'}`}
                    className="font-bold text-amber-700 dark:text-[#eab308] hover:underline shrink-0"
                  >
                    {lookupResult.restaurant?.phone || restaurantInfo.phone || '0965324292'}
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'CONFIRMED' && confirmedReservation && (
          <div className="text-center py-4 space-y-4">
            <div className="w-16 h-16 rounded-full bg-amber-50 border border-amber-200 text-amber-700 dark:bg-[#eab308]/20 dark:border-[#eab308]/50 flex items-center justify-center mx-auto dark:text-[#eab308]">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                {confirmedReservation.depositStatus === 'PAID'
                  ? 'Table Confirmed & Deposit Paid!'
                  : 'Reservation Submitted!'}
              </h2>
              <p className="text-xs text-gray-600 dark:text-white/75 mt-1">
                {confirmedReservation.depositStatus === 'PAID'
                  ? 'Your deposit is confirmed and will be automatically credited toward your bill when seated.'
                  : 'Our host/cashier is verifying your deposit proof and will assign your table shortly.'}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 dark:bg-[#141b2b] dark:border-[#283044] space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-gray-500 dark:text-white/60">Confirmation Code</p>
              <p className="text-2xl font-mono font-extrabold text-amber-700 dark:text-[#eab308]">
                {confirmedReservation.confirmationCode}
              </p>
              {(confirmedReservation.guestName || confirmedReservation.customerName) && (
                <p className="text-xs font-semibold text-gray-900 dark:text-white">
                  Guest: {confirmedReservation.guestName || confirmedReservation.customerName}
                </p>
              )}
              <p className="text-xs text-gray-700 dark:text-white/80">
                {format(new Date(confirmedReservation.reservationDate), 'EEE, MMM dd • h:mm a')} &bull;{' '}
                {confirmedReservation.guests} Guests
              </p>
              {confirmedReservation.graceExpiresAt && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  Grace Hold: table held until{' '}
                  {format(new Date(confirmedReservation.graceExpiresAt), 'h:mm a')}
                </p>
              )}
              <p className="text-[11px] text-amber-700 dark:text-[#eab308] font-semibold">
                Deposit: {Number(confirmedReservation.depositAmount || depositAmount).toFixed(2)} ETB (
                {String(confirmedReservation.depositStatus || 'PENDING_VERIFICATION').replace('_', ' ')})
              </p>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-white/65">
              Need to change plans? Self-cancellation is disabled — please call{' '}
              <a
                href={`tel:${confirmedReservation.restaurant?.phone || restaurantInfo.phone || '0965324292'}`}
                className="text-amber-700 dark:text-[#eab308] font-bold hover:underline"
              >
                {confirmedReservation.restaurant?.phone || restaurantInfo.phone || '0965324292'}
              </a>
              .
            </p>
            <Button
              type="button"
              onClick={resetAndClose}
              className="w-full bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold rounded-xl cursor-pointer"
            >
              Done
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
