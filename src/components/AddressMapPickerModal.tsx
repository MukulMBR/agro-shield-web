import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CheckCircle2,
  Crosshair,
  Loader2,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { SHOP_CONFIG } from '../config/shop';

export interface PickedMapAddress {
  lat: number;
  lng: number;
  street: string;
  village: string;
  pincode: string;
  displayLabel: string;
  mapPinUrl: string;
}

interface NominatimAddress {
  road?: string;
  neighbourhood?: string;
  suburb?: string;
  hamlet?: string;
  village?: string;
  town?: string;
  city?: string;
  county?: string;
  state_district?: string;
  postcode?: string;
}

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
  address?: NominatimAddress;
}

function buildPinIcon() {
  return L.divIcon({
    className: 'custom-delivery-pin',
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:38px;height:38px;">
      <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(234,88,12,0.28);animation:ping 1.6s cubic-bezier(0,0,0.2,1) infinite;"></span>
      <div style="width:28px;height:28px;border-radius:9999px;background:#EA580C;border:3px solid #ffffff;box-shadow:0 6px 16px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;">
        <div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div>
      </div>
    </div>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
  });
}

function extractAddressParts(addr?: NominatimAddress, fallbackDisplay = '') {
  const street =
    [addr?.road, addr?.neighbourhood, addr?.suburb].filter(Boolean).join(', ') || '';
  const village =
    addr?.village || addr?.hamlet || addr?.town || addr?.city || addr?.county || '';
  const pincode = addr?.postcode || '';
  return {
    street,
    village,
    pincode,
    displayLabel: fallbackDisplay || [street, village, pincode].filter(Boolean).join(', '),
  };
}

export function AddressMapPickerModal({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (picked: PickedMapAddress) => void;
}) {
  const { t } = useTranslation();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: SHOP_CONFIG.coordinates.lat,
    lng: SHOP_CONFIG.coordinates.lng,
  });
  const [addressParts, setAddressParts] = useState<{
    street: string;
    village: string;
    pincode: string;
    displayLabel: string;
  }>({
    street: '',
    village: '',
    pincode: '',
    displayLabel: 'Tap anywhere on map or use Current GPS',
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<NominatimResult[]>([]);
  const [busyGeo, setBusyGeo] = useState(false);

  const reverseLookup = async (lat: number, lng: number) => {
    setBusyGeo(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`
      );
      if (res.ok) {
        const data = (await res.json()) as NominatimResult;
        setAddressParts(extractAddressParts(data.address, data.display_name));
      }
    } catch {
      // Allow manual pin selection even if reverse geocoder is unreachable
      setAddressParts((prev) => ({
        ...prev,
        displayLabel: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      }));
    } finally {
      setBusyGeo(false);
    }
  };

  useEffect(() => {
    if (!open || !mapContainerRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [coords.lat, coords.lng],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([coords.lat, coords.lng], {
      icon: buildPinIcon(),
      draggable: true,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      setCoords({ lat: pos.lat, lng: pos.lng });
      void reverseLookup(pos.lat, pos.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      setCoords({ lat: e.latlng.lat, lng: e.latlng.lng });
      void reverseLookup(e.latlng.lat, e.latlng.lng);
    });

    mapInstanceRef.current = map;
    markerRef.current = marker;

    window.setTimeout(() => map.invalidateSize(), 180);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
    // Intentionally initialize once per modal open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const movePinTo = (lat: number, lng: number, zoom = 16) => {
    setCoords({ lat, lng });
    markerRef.current?.setLatLng([lat, lng]);
    mapInstanceRef.current?.flyTo([lat, lng], zoom, { duration: 0.65 });
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) return;
    setBusyGeo(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        movePinTo(lat, lng, 17);
        void reverseLookup(lat, lng);
      },
      () => {
        setBusyGeo(false);
      },
      { enableHighAccuracy: true, timeout: 9000 }
    );
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setBusyGeo(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&addressdetails=1&limit=5&q=${encodeURIComponent(q)}`
      );
      if (res.ok) {
        const list = (await res.json()) as NominatimResult[];
        setSearchResults(list);
      }
    } finally {
      setBusyGeo(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1150] flex items-center justify-center bg-[#0D2118]/70 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={t('checkout.mapModalTitle')}
      data-lenis-prevent
    >
      <div className="flex w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 bg-[#1B4332] px-5 py-3.5 text-white">
          <div>
            <h3 className="text-base font-extrabold">{t('checkout.mapModalTitle')}</h3>
            <p className="text-[11px] text-emerald-100/85">{t('checkout.mapModalSub')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close map picker"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search + Locate Bar */}
        <div className="border-b border-slate-200 bg-[#F6F8F4] p-3 space-y-2">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="map-location-search"
                name="mapLocationSearch"
                aria-label={t('checkout.mapSearchPlaceholder')}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('checkout.mapSearchPlaceholder')}
                className="w-full min-h-[40px] rounded-xl border border-emerald-200 bg-white pl-9 pr-3 text-xs sm:text-sm text-slate-900 outline-none focus:border-[#1B4332]"
              />
            </div>
            <button
              type="submit"
              disabled={busyGeo}
              className="rounded-xl bg-[#1B4332] px-3.5 text-xs font-bold text-white hover:bg-[#143527] cursor-pointer"
            >
              Search
            </button>
            <button
              type="button"
              onClick={handleUseGps}
              disabled={busyGeo}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 text-xs font-extrabold text-[#1B4332] hover:bg-emerald-50 cursor-pointer shrink-0"
            >
              {busyGeo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Crosshair className="h-3.5 w-3.5 text-[#EA580C]" />}
              <span className="hidden sm:inline">{t('checkout.useGpsBtn')}</span>
            </button>
          </form>

          {searchResults.length > 0 && (
            <div className="max-h-32 overflow-y-auto rounded-xl border border-emerald-200 bg-white divide-y divide-slate-100">
              {searchResults.map((r, i) => (
                <button
                  key={`${r.lat}-${r.lon}-${i}`}
                  type="button"
                  onClick={() => {
                    const lat = Number(r.lat);
                    const lng = Number(r.lon);
                    movePinTo(lat, lng, 16);
                    setAddressParts(extractAddressParts(r.address, r.display_name));
                    setSearchResults([]);
                  }}
                  className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-emerald-50 cursor-pointer"
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#EA580C] mt-0.5" />
                  <span className="line-clamp-2 font-medium text-slate-800">{r.display_name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Interactive Leaflet Canvas */}
        <div ref={mapContainerRef} className="h-[280px] sm:h-[340px] w-full bg-emerald-50" />

        {/* Live Selected Address Footer */}
        <div className="border-t border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-[#F4F8F4] p-3">
            <MapPin className="h-4 w-4 shrink-0 text-[#EA580C] mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                {busyGeo ? t('checkout.locating') : `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`}
              </div>
              <p className="text-xs font-semibold text-slate-800 line-clamp-2 mt-0.5">
                {addressParts.displayLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onConfirm({
                lat: coords.lat,
                lng: coords.lng,
                street: addressParts.street,
                village: addressParts.village,
                pincode: addressParts.pincode,
                displayLabel: addressParts.displayLabel,
                mapPinUrl: `https://maps.google.com/?q=${coords.lat.toFixed(6)},${coords.lng.toFixed(6)}`,
              })
            }
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#15803D] transition-all active:scale-[0.99] cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{t('checkout.mapConfirmBtn')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
