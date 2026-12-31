import { useQuery } from '@tanstack/react-query';
import { ordersApi, type PublicRestaurantConfig } from '../api/orders';

export const DEFAULT_RESTAURANT_INFO = {
  name: 'Yoni Restaurant',
  phone: '+251 965 324 292',
  email: '',
  address: 'Bole Road, Near Edna Mall',
  city: 'Addis Ababa',
  openingTime: '08:00',
  closingTime: '22:00',
} as const;

export function formatTime12h(time24?: string | null): string {
  if (!time24 || !/^\d{1,2}:\d{2}/.test(time24.trim())) return '';
  const [hStr, mStr] = time24.trim().split(':');
  const hour = parseInt(hStr, 10);
  const minute = parseInt(mStr, 10);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return time24;
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${String(minute).padStart(2, '0')} ${suffix}`;
}

export function formatHoursRange(openingTime?: string | null, closingTime?: string | null): string {
  const open = formatTime12h(openingTime || DEFAULT_RESTAURANT_INFO.openingTime);
  const close = formatTime12h(closingTime || DEFAULT_RESTAURANT_INFO.closingTime);
  if (open && close) return `${open} \u2013 ${close}`;
  return '8:00 AM \u2013 10:00 PM';
}

export function isRestaurantOpenNow(
  openingTime?: string | null,
  closingTime?: string | null,
  now = new Date()
): boolean {
  const openRaw = openingTime || DEFAULT_RESTAURANT_INFO.openingTime;
  const closeRaw = closingTime || DEFAULT_RESTAURANT_INFO.closingTime;
  const [oh, om] = openRaw.split(':').map((n) => parseInt(n, 10));
  const [ch, cm] = closeRaw.split(':').map((n) => parseInt(n, 10));
  if (![oh, om, ch, cm].every(Number.isFinite)) return true;

  const currentMins = now.getHours() * 60 + now.getMinutes();
  const openMins = oh * 60 + om;
  const closeMins = ch * 60 + cm;

  if (closeMins === openMins) return true;
  if (closeMins > openMins) {
    return currentMins >= openMins && currentMins < closeMins;
  }
  // Handles overnight schedules (e.g., 10:00 AM to 12:30 AM)
  return currentMins >= openMins || currentMins < closeMins;
}

export function usePublicRestaurantConfig() {
  const query = useQuery<PublicRestaurantConfig>({
    queryKey: ['public-restaurant-config'],
    queryFn: () => ordersApi.getPublicConfig(),
    staleTime: 5 * 60_000,
    retry: 2,
  });

  const config = query.data;
  const name = config?.name?.trim() || DEFAULT_RESTAURANT_INFO.name;
  const phone = config?.phone?.trim() || DEFAULT_RESTAURANT_INFO.phone;
  const phoneHref = `tel:${phone.replace(/[^\d+]/g, '')}`;
  const email = config?.email?.trim() || DEFAULT_RESTAURANT_INFO.email;
  const address = config?.address?.trim() || DEFAULT_RESTAURANT_INFO.address;
  const city = config?.city?.trim() || DEFAULT_RESTAURANT_INFO.city;
  const fullLocation = address.toLowerCase().includes(city.toLowerCase())
    ? address
    : `${address}, ${city}`;
  const openingTime = config?.openingTime || DEFAULT_RESTAURANT_INFO.openingTime;
  const closingTime = config?.closingTime || DEFAULT_RESTAURANT_INFO.closingTime;
  const hoursRange = formatHoursRange(openingTime, closingTime);
  const isOpen = isRestaurantOpenNow(openingTime, closingTime);
  const deliveryFee = config?.deliveryFee ?? 100;

  return {
    ...query,
    config,
    name,
    phone,
    phoneHref,
    email,
    address,
    city,
    fullLocation,
    openingTime,
    closingTime,
    hoursRange,
    isOpen,
    deliveryFee,
  };
}
