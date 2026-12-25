import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { reservationsApi } from '../../api/reservations';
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
} from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

interface PublicReservationModalProps {
  open: boolean;
  onClose: () => void;
}

export default function PublicReservationModal({ open, onClose }: PublicReservationModalProps) {
  const tomorrowDefault = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const [tab, setTab] = useState<'BOOK' | 'LOOKUP' | 'CONFIRMED'>('BOOK');
  const [date, setDate] = useState(tomorrowDefault);
  const [guests, setGuests] = useState(2);
  const [slots, setSlots] = useState<
    Array<{ time: string; label: string; available: boolean; remainingSeats: number }>
  >([]);
  const [selectedTime, setSelectedTime] = useState('');
  const [branchInfo, setBranchInfo] = useState<{ id?: string; name?: string; address?: string }>({});
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [notes, setNotes] = useState('');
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

    setIsSubmitting(true);
    try {
      const reservationDate = new Date(`${date}T${selectedTime}:00`).toISOString();
      const created = await reservationsApi.createPublicReservation({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || undefined,
        branchId: branchInfo.id,
        reservationDate,
        guests,
        notes: notes.trim() || undefined,
      });
      setConfirmedReservation(created);
      setTab('CONFIRMED');
      toast.success('Table reservation submitted!');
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
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={resetAndClose}>
      <DialogContent className="sm:max-w-lg max-h-[92vh] overflow-y-auto bg-[#042417] text-white border border-[#145d3e]">
        {tab !== 'CONFIRMED' && (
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

            <Button
              type="submit"
              disabled={isSubmitting || !selectedTime}
              className="w-full py-3 bg-[#00e676] hover:bg-[#00c853] text-[#032314] font-extrabold rounded-xl cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Confirming Booking...
                </>
              ) : (
                `Request Table for ${guests} ${guests === 1 ? 'Guest' : 'Guests'}`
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
              <div className="p-4 rounded-2xl bg-[#083a26] border border-[#145d3e] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-extrabold text-sm text-[#00e676]">
                    {lookupResult.confirmationCode}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#00e676]/20 text-[#00e676] border border-[#00e676]/40">
                    {lookupResult.status}
                  </span>
                </div>
                <p className="text-white font-semibold">{lookupResult.customerName}</p>
                <p className="text-white/75">
                  {format(new Date(lookupResult.reservationDate), 'EEE, MMM dd yyyy • h:mm a')} &bull;{' '}
                  {lookupResult.guests} Guests
                </p>
                {lookupResult.tableNumber && (
                  <p className="text-[#00e676] font-bold">Assigned Table: {lookupResult.tableNumber}</p>
                )}
                {lookupResult.branch?.name && (
                  <p className="text-white/60 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {lookupResult.branch.name}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {tab === 'CONFIRMED' && confirmedReservation && (
          <div className="text-center py-4 space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#00e676]/20 border border-[#00e676]/50 flex items-center justify-center mx-auto text-[#00e676]">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Reservation Requested!</h2>
              <p className="text-xs text-white/75 mt-1">
                Our host team will review and assign your table shortly. Save your code to check status anytime.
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
            </div>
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
