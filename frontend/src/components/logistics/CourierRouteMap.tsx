import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Navigation, MapPin, Copy, ExternalLink, Clock, Route as RouteIcon } from 'lucide-react';
import { Button, useToast } from '../ui';

interface Coordinates {
  lat: number;
  lng: number;
  label: string;
}

const CITY_COORDINATES: Record<string, [number, number]> = {
  jakarta: [-6.2088, 106.8456],
  'jakarta selatan': [-6.2615, 106.8106],
  'jakarta pusat': [-6.1862, 106.8341],
  'jakarta barat': [-6.1674, 106.7637],
  'jakarta timur': [-6.225, 106.9004],
  'jakarta utara': [-6.1214, 106.912],
  bogor: [-6.5971, 106.806],
  depok: [-6.4025, 106.7942],
  tangerang: [-6.1702, 106.6403],
  'tangerang selatan': [-6.2886, 106.7179],
  bekasi: [-6.2383, 106.9756],
  bandung: [-6.9175, 107.6191],
  semarang: [-6.9667, 110.4167],
  yogyakarta: [-7.7956, 110.3695],
  jogja: [-7.7956, 110.3695],
  surabaya: [-7.2575, 112.7521],
  malang: [-7.9666, 112.6326],
  solo: [-7.5755, 110.8243],
  surakarta: [-7.5755, 110.8243],
  medan: [3.5952, 98.6722],
  palembang: [-2.9761, 104.7754],
  makassar: [-5.1477, 119.4327],
  denpasar: [-8.6705, 115.2126],
  bali: [-8.4095, 115.1889],
  balikpapan: [-1.2379, 116.8529],
  banjarmasin: [-3.3186, 114.5944],
  pekanbaru: [0.5071, 101.4478],
  lampung: [-5.4292, 105.261],
};

function resolveCityCoords(city?: string | null, fallbackIndex = 0): Coordinates {
  const clean = (city || '').trim();
  const lower = clean.toLowerCase();

  for (const [key, coords] of Object.entries(CITY_COORDINATES)) {
    if (lower.includes(key)) {
      return { lat: coords[0], lng: coords[1], label: clean };
    }
  }

  // Deterministic fallback near Jabodetabek / Java
  const defaults: Array<[number, number, string]> = [
    [-6.2088, 106.8456, 'Jakarta Hub'],
    [-6.2615, 106.8106, 'Jakarta Selatan'],
    [-6.9175, 107.6191, 'Bandung'],
  ];
  const pick = defaults[fallbackIndex % defaults.length];
  return { lat: pick[0], lng: pick[1], label: clean || pick[2] };
}

function haversineKm(a: Coordinates, b: Coordinates): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

function createPinIcon(color: string, label: string) {
  return L.divIcon({
    className: 'beliin-map-pin',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="background:${color};color:#fff;font-size:10px;font-weight:700;padding:3px 7px;border-radius:8px;white-space:nowrap;box-shadow:0 4px 10px rgba(15,23,42,0.22);border:1.5px solid #fff;">${label}</div>
      <div style="width:10px;height:10px;background:${color};border:2px solid #fff;border-radius:9999px;margin-top:2px;box-shadow:0 2px 6px rgba(15,23,42,0.3);"></div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

interface CourierRouteMapProps {
  originCity?: string | null;
  originLat?: number | null;
  originLng?: number | null;
  destinationCity?: string | null;
  destinationAddress?: string | null;
  destinationLat?: number | null;
  destinationLng?: number | null;
  courierLat?: number | null;
  courierLng?: number | null;
  courierLocationUpdatedAt?: string | null;
  recipientName?: string | null;
  status?: string;
  trackingNumber?: string;
  heightClass?: string;
  showActions?: boolean;
}

export const CourierRouteMap: React.FC<CourierRouteMapProps> = ({
  originCity,
  originLat,
  originLng,
  destinationCity,
  destinationAddress,
  destinationLat,
  destinationLng,
  courierLat,
  courierLng,
  courierLocationUpdatedAt,
  recipientName,
  status = 'pending_pickup',
  trackingNumber,
  heightClass = 'h-72',
  showActions = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const toast = useToast();
  const [tileError, setTileError] = useState(false);

  const origin = useMemo(() => {
    if (
      originLat !== undefined &&
      originLat !== null &&
      originLng !== undefined &&
      originLng !== null &&
      !Number.isNaN(Number(originLat)) &&
      !Number.isNaN(Number(originLng))
    ) {
      return {
        lat: Number(originLat),
        lng: Number(originLng),
        label: originCity || 'Titik Asal',
      };
    }
    return resolveCityCoords(originCity || 'Jakarta Pusat', 0);
  }, [originCity, originLat, originLng]);
  const destination = useMemo(() => {
    if (
      destinationLat !== undefined &&
      destinationLat !== null &&
      destinationLng !== undefined &&
      destinationLng !== null &&
      !Number.isNaN(Number(destinationLat)) &&
      !Number.isNaN(Number(destinationLng))
    ) {
      return {
        lat: Number(destinationLat),
        lng: Number(destinationLng),
        label: destinationCity || 'Titik Lokasi Pembeli',
      };
    }
    return resolveCityCoords(destinationCity || 'Jakarta Selatan', 1);
  }, [destinationCity, destinationLat, destinationLng]);

  // Midpoint / courier progress along route
  const progressRatio = useMemo(() => {
    switch (status) {
      case 'picked_up':
        return 0.25;
      case 'in_transit':
        return 0.55;
      case 'out_for_delivery':
        return 0.85;
      case 'delivered':
        return 1;
      default:
        return 0.05;
    }
  }, [status]);

  const hasLiveCourierGps =
    courierLat !== undefined &&
    courierLat !== null &&
    courierLng !== undefined &&
    courierLng !== null &&
    !Number.isNaN(Number(courierLat)) &&
    !Number.isNaN(Number(courierLng));

  const courierCoords: Coordinates = useMemo(() => {
    if (hasLiveCourierGps) {
      return {
        lat: Number(courierLat),
        lng: Number(courierLng),
        label: 'GPS Kurir Live',
      };
    }

    // Slightly offset destination if same city so route polyline is visible
    const targetLat =
      Math.abs(destination.lat - origin.lat) < 0.01 ? destination.lat + 0.04 : destination.lat;
    const targetLng =
      Math.abs(destination.lng - origin.lng) < 0.01 ? destination.lng + 0.05 : destination.lng;

    return {
      lat: origin.lat + (targetLat - origin.lat) * progressRatio,
      lng: origin.lng + (targetLng - origin.lng) * progressRatio,
      label: 'Posisi Estimasi Kurir AnterIn',
    };
  }, [hasLiveCourierGps, courierLat, courierLng, origin, destination, progressRatio]);

  const effectiveDest: Coordinates = useMemo(() => {
    if (Math.abs(destination.lat - origin.lat) < 0.01 && Math.abs(destination.lng - origin.lng) < 0.01) {
      return {
        lat: destination.lat + 0.04,
        lng: destination.lng + 0.05,
        label: destination.label,
      };
    }
    return destination;
  }, [origin, destination]);

  const distanceKm = useMemo(
    () => Math.max(4, haversineKm(origin, effectiveDest)),
    [origin, effectiveDest]
  );

  const etaText = useMemo(() => {
    if (status === 'delivered') return 'Sudah tiba di tujuan';
    if (distanceKm <= 25) return '35 - 60 menit';
    if (distanceKm <= 150) return '2 - 5 jam';
    return '1 - 2 hari';
  }, [distanceKm, status]);

  useEffect(() => {
    if (!containerRef.current) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(containerRef.current, {
      scrollWheelZoom: false,
      attributionControl: true,
    });
    mapRef.current = map;

    const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18,
    });
    tileLayer.on('tileerror', () => setTileError(true));
    tileLayer.addTo(map);

    const originLatLng: [number, number] = [origin.lat, origin.lng];
    const destLatLng: [number, number] = [effectiveDest.lat, effectiveDest.lng];
    const courierLatLng: [number, number] = [courierCoords.lat, courierCoords.lng];

    // Full planned route (dashed slate)
    L.polyline([originLatLng, destLatLng], {
      color: '#94A3B8',
      weight: 3,
      dashArray: '6, 8',
      opacity: 0.75,
    }).addTo(map);

    // Completed leg (solid AnterIn red)
    L.polyline([originLatLng, courierLatLng], {
      color: '#E11D48',
      weight: 4,
      opacity: 0.9,
    }).addTo(map);

    L.marker(originLatLng, {
      icon: createPinIcon('#2563EB', `Asal: ${origin.label}`),
    }).addTo(map);

    L.marker(destLatLng, {
      icon: createPinIcon('#059669', `Tujuan: ${effectiveDest.label}`),
    }).addTo(map);

    if (status !== 'delivered') {
      L.marker(courierLatLng, {
        icon: createPinIcon('#E11D48', 'Kurir AnterIn'),
      }).addTo(map);
    }

    const bounds = L.latLngBounds([originLatLng, destLatLng, courierLatLng]);
    map.fitBounds(bounds, { padding: [45, 45] });

    window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [origin, effectiveDest, courierCoords, status]);

  const googleMapsUrl = useMemo(() => {
    if (
      destinationLat !== undefined &&
      destinationLat !== null &&
      destinationLng !== undefined &&
      destinationLng !== null
    ) {
      return `https://www.google.com/maps/dir/?api=1&destination=${Number(destinationLat)},${Number(destinationLng)}`;
    }
    const query = [destinationAddress, destinationCity].filter(Boolean).join(', ');
    if (query) {
      return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${effectiveDest.lat},${effectiveDest.lng}`;
  }, [destinationLat, destinationLng, destinationAddress, destinationCity, effectiveDest]);

  const handleCopyAddress = () => {
    const text = [recipientName, destinationAddress, destinationCity].filter(Boolean).join(' - ');
    if (!text) return;
    navigator.clipboard.writeText(text);
    toast.success('Alamat tujuan penerima berhasil disalin.');
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
          <span className="text-[10px] text-ink-secondary flex items-center gap-1">
            <RouteIcon className="w-3 h-3 text-brand-600" /> Estimasi Jarak
          </span>
          <p className="font-extrabold text-ink-primary mt-0.5">± {distanceKm} km</p>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
          <span className="text-[10px] text-ink-secondary flex items-center gap-1">
            <Clock className="w-3 h-3 text-rose-600" /> Perkiraan Tiba
          </span>
          <p className="font-extrabold text-ink-primary mt-0.5">{etaText}</p>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
          <span className="text-[10px] text-ink-secondary flex items-center gap-1">
            <MapPin className="w-3 h-3 text-emerald-600" /> Rute Kota
          </span>
          <p className="font-bold text-ink-primary truncate mt-0.5">
            {origin.label} → {effectiveDest.label}
          </p>
        </div>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
        <div ref={containerRef} className={`w-full ${heightClass} z-0`} />
        {hasLiveCourierGps && (
          <div className="absolute top-2.5 left-2.5 z-[400] bg-emerald-600/95 text-white backdrop-blur-xs px-2.5 py-1 rounded-lg shadow-xs text-[10px] font-bold inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            <span>
              Live GPS Kurir
              {courierLocationUpdatedAt
                ? ` • ${new Date(courierLocationUpdatedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`
                : ''}
            </span>
          </div>
        )}
        {trackingNumber && (
          <div className="absolute top-2.5 right-2.5 z-[400] bg-white/95 backdrop-blur-xs px-2.5 py-1 rounded-lg border border-slate-200 shadow-xs text-[10px] font-mono font-bold text-ink-primary">
            {trackingNumber}
          </div>
        )}
        {tileError && (
          <div className="px-3 py-1.5 bg-amber-50 border-t border-amber-200 text-[11px] text-amber-800">
            Sebagian ubin peta OpenStreetMap gagal dimuat, namun koordinat rute tetap aktif.
          </div>
        )}
      </div>

      {showActions && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-ink-secondary truncate max-w-md">
            <strong className="text-ink-primary">{recipientName || 'Penerima'}:</strong>{' '}
            {destinationAddress || destinationCity || 'Alamat tujuan tersimpan'}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {(destinationAddress || destinationCity) && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                leftIcon={<Copy className="w-3.5 h-3.5" />}
                onClick={handleCopyAddress}
              >
                Salin Alamat
              </Button>
            )}
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors shadow-xs"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Navigasi Google Maps</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
