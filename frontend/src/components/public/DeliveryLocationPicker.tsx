import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, MapPin, Navigation, Trash2, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

interface DeliveryLocationPickerProps {
  value: Coordinates | null;
  onChange: (coords: Coordinates | null) => void;
}

// Yoni Restaurant (Bole Road near Edna Mall, Addis Ababa)
const RESTAURANT_CENTER: [number, number] = [8.997123, 38.784105];

const createDeliveryPinIcon = () =>
  L.divIcon({
    className: 'rms-delivery-pin',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="width:28px;height:28px;border-radius:9999px;background:#eab308;border:3px solid #1a1203;box-shadow:0 4px 12px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;">
        <div style="width:8px;height:8px;border-radius:9999px;background:#1a1203;"></div>
      </div>
      <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid #1a1203;margin-top:-2px;"></div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });

const createRestaurantIcon = () =>
  L.divIcon({
    className: 'rms-restaurant-pin',
    html: `<div style="transform:translate(-50%,-50%);padding:2px 6px;border-radius:9999px;background:#060504;color:#eab308;border:1.5px solid #eab308;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.4);">
      Yoni Restaurant
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });

export default function DeliveryLocationPicker({
  value,
  onChange,
}: DeliveryLocationPickerProps) {
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!isMapOpen || !mapContainerRef.current) return;

    const initialCenter: [number, number] = value
      ? [value.latitude, value.longitude]
      : RESTAURANT_CENTER;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: value ? 16 : 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    // Subtle reference marker for restaurant location
    L.marker(RESTAURANT_CENTER, {
      icon: createRestaurantIcon(),
      interactive: false,
    }).addTo(map);

    const placeOrMoveMarker = (lat: number, lng: number, emit = true) => {
      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
      } else {
        const marker = L.marker([lat, lng], {
          icon: createDeliveryPinIcon(),
          draggable: true,
        }).addTo(map);

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onChangeRef.current({
            latitude: Number(pos.lat.toFixed(6)),
            longitude: Number(pos.lng.toFixed(6)),
          });
        });

        markerRef.current = marker;
      }

      if (emit) {
        onChangeRef.current({
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lng.toFixed(6)),
        });
      }
    };

    if (value) {
      placeOrMoveMarker(value.latitude, value.longitude, false);
    }

    map.on('click', (e: L.LeafletMouseEvent) => {
      placeOrMoveMarker(e.latlng.lat, e.latlng.lng, true);
    });

    mapInstanceRef.current = map;

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      clearTimeout(timer);
      markerRef.current = null;
      map.remove();
      mapInstanceRef.current = null;
    };
    // Only recreate map when container opens/closes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMapOpen]);

  // Keep marker synced if parent updates/clears coordinates while map is open
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!value) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    if (markerRef.current) {
      markerRef.current.setLatLng([value.latitude, value.longitude]);
    } else {
      const marker = L.marker([value.latitude, value.longitude], {
        icon: createDeliveryPinIcon(),
        draggable: true,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onChangeRef.current({
          latitude: Number(pos.lat.toFixed(6)),
          longitude: Number(pos.lng.toFixed(6)),
        });
      });
      markerRef.current = marker;
    }

    map.setView([value.latitude, value.longitude], Math.max(map.getZoom(), 16));
  }, [value]);

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      toast.error('Location access is not supported on this device/browser.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        onChange({ latitude: lat, longitude: lng });
        setIsMapOpen(true);
        setIsLocating(false);
        toast.success('Current GPS pin captured! Adjust on map if needed.');
      },
      (err) => {
        setIsLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          toast.error('Location permission denied. You can still tap Pick on Map instead.');
        } else {
          toast.error('Could not detect GPS location. Try tapping Pick on Map.');
        }
        setIsMapOpen(true);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  return (
    <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 dark:bg-[#141b2b] dark:border-[#283044] space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <p className="font-semibold text-gray-900 dark:text-white text-xs flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-700 dark:text-[#eab308]" />
            Map Location for Delivery Driver (Optional)
          </p>
          <p className="text-[11px] text-gray-500 dark:text-white/60 mt-0.5">
            Drop a pin or share GPS so the rider gets Google Maps directions straight to your gate.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleUseCurrentGps}
          disabled={isLocating}
          className="px-3 py-2 rounded-xl bg-white hover:bg-gray-100 border border-gray-300 hover:border-amber-500 text-gray-800 dark:bg-[#0d111a] dark:hover:bg-[#1e273b] dark:border-[#283044] dark:hover:border-[#eab308] text-xs font-semibold dark:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
        >
          {isLocating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-700 dark:text-[#eab308]" />
          ) : (
            <LocateFixed className="w-3.5 h-3.5 text-amber-700 dark:text-[#eab308]" />
          )}
          <span>{isLocating ? 'Locating...' : 'Use My GPS'}</span>
        </button>

        <button
          type="button"
          onClick={() => setIsMapOpen((prev) => !prev)}
          className="px-3 py-2 rounded-xl bg-white hover:bg-gray-100 border border-gray-300 hover:border-amber-500 text-gray-800 dark:bg-[#0d111a] dark:hover:bg-[#1e273b] dark:border-[#283044] dark:hover:border-[#eab308] text-xs font-semibold dark:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <MapPin className="w-3.5 h-3.5 text-amber-700 dark:text-[#eab308]" />
          <span>{isMapOpen ? 'Hide Map' : 'Pick on Map'}</span>
          {isMapOpen ? (
            <ChevronUp className="w-3.5 h-3.5 text-gray-500 dark:text-white/60" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-gray-500 dark:text-white/60" />
          )}
        </button>
      </div>

      {value && (
        <div className="p-2 rounded-lg bg-white border border-amber-300 dark:bg-[#121622] dark:border-[#eab308]/40 flex items-center justify-between gap-2 flex-wrap text-[11px]">
          <div className="text-gray-700 dark:text-white/85 font-mono">
            Pin: <span className="text-amber-700 dark:text-[#eab308] font-bold">{value.latitude.toFixed(6)}, {value.longitude.toFixed(6)}</span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${value.latitude},${value.longitude}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-amber-700 dark:text-[#eab308] hover:underline font-semibold"
            >
              <Navigation className="w-3 h-3" />
              Preview
            </a>
            <button
              type="button"
              onClick={() => onChange(null)}
              className="inline-flex items-center gap-1 text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 cursor-pointer"
              title="Clear map pin"
            >
              <Trash2 className="w-3 h-3" />
              Clear
            </button>
          </div>
        </div>
      )}

      {isMapOpen && (
        <div className="space-y-1.5">
          <div
            ref={mapContainerRef}
            className="w-full h-52 sm:h-56 rounded-xl overflow-hidden border border-gray-300 dark:border-[#283044] z-0"
          />
          <p className="text-[10px] text-gray-500 dark:text-white/60 text-center">
            Tap anywhere on the map or drag the gold pin to set your exact drop-off point.
          </p>
        </div>
      )}
    </div>
  );
}
