import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  Search,
  Crosshair,
  Loader2,
  CheckCircle2,
  Navigation,
  AlertTriangle,
} from 'lucide-react';
import { authApi } from '../../api/auth';
import { UserAddress } from '../../types';
import { acquireAccuratePosition } from '../../utils/gps';
import { Button, Modal, useToast } from '../ui';

interface AddressFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingAddress?: UserAddress | null;
  defaultRecipientName?: string;
  defaultPhone?: string;
  onSaved: (saved: UserAddress) => void | Promise<void>;
}

interface NominatimAddress {
  road?: string;
  house_number?: string;
  neighbourhood?: string;
  quarter?: string;
  hamlet?: string;
  village?: string;
  suburb?: string;
  city_district?: string;
  district?: string;
  town?: string;
  city?: string;
  municipality?: string;
  county?: string;
  state_district?: string;
  state?: string;
  region?: string;
  postcode?: string;
}

interface NominatimResult {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  address?: NominatimAddress;
}

const DEFAULT_LAT = -6.2088;
const DEFAULT_LNG = 106.8456;

function createPickerIcon() {
  return L.divIcon({
    className: 'beliin-address-pin',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="background:#2563EB;color:#fff;font-size:10px;font-weight:700;padding:3px 8px;border-radius:8px;white-space:nowrap;box-shadow:0 4px 12px rgba(37,99,235,0.35);border:2px solid #fff;">Titik Antar</div>
      <div style="width:12px;height:12px;background:#2563EB;border:2.5px solid #fff;border-radius:9999px;margin-top:2px;box-shadow:0 2px 6px rgba(15,23,42,0.35);"></div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function extractAddressFields(result: NominatimResult) {
  const a = result.address || {};
  const province = a.state || a.region || '';
  const city =
    a.city ||
    a.town ||
    a.municipality ||
    a.county ||
    a.state_district ||
    '';
  const district =
    a.city_district ||
    a.district ||
    a.suburb ||
    '';
  const village =
    a.village ||
    a.quarter ||
    a.neighbourhood ||
    a.hamlet ||
    '';
  const postalCode = a.postcode || '';

  const streetParts = [a.road, a.house_number].filter(Boolean).join(' ');
  const fallbackLine = result.display_name
    .split(',')
    .slice(0, 3)
    .map((s) => s.trim())
    .join(', ');

  return {
    province: province.trim(),
    city: city.trim(),
    district: district.trim(),
    village: village.trim(),
    postalCode: postalCode.trim(),
    addressLine: (streetParts || fallbackLine).trim(),
  };
}

export const AddressFormModal: React.FC<AddressFormModalProps> = ({
  isOpen,
  onClose,
  editingAddress,
  defaultRecipientName = '',
  defaultPhone = '',
  onSaved,
}) => {
  const toast = useToast();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const [recipientName, setRecipientName] = useState('');
  const [phone, setPhone] = useState('');
  const [province, setProvince] = useState('DKI Jakarta');
  const [city, setCity] = useState('Jakarta Selatan');
  const [district, setDistrict] = useState('Kebayoran Baru');
  const [village, setVillage] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [latitude, setLatitude] = useState<number>(DEFAULT_LAT);
  const [longitude, setLongitude] = useState<number>(DEFAULT_LNG);
  const [hasCustomPin, setHasCustomPin] = useState(false);

  // Interactive Map + Auto-fill state
  const [autoFillEnabled, setAutoFillEnabled] = useState(true);
  const [mapQuery, setMapQuery] = useState('');
  const [searchResults, setSearchResults] = useState<NominatimResult[]>([]);
  const [searchingMap, setSearchingMap] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsLowAccuracy, setGpsLowAccuracy] = useState(false);
  const [reverseBusy, setReverseBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  const autoFillRef = useRef(autoFillEnabled);
  autoFillRef.current = autoFillEnabled;

  // Populate fields when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setGpsAccuracy(null);
    setGpsLowAccuracy(false);

    if (editingAddress) {
      setRecipientName(editingAddress.recipient_name || editingAddress.receiver_name || '');
      setPhone(editingAddress.phone || editingAddress.phone_number || '');
      setProvince(editingAddress.province || 'DKI Jakarta');
      setCity(editingAddress.city || 'Jakarta Selatan');
      setDistrict(editingAddress.district || '');
      setVillage(editingAddress.village || '');
      setPostalCode(editingAddress.postal_code || '');
      setAddressLine(editingAddress.address_line || editingAddress.full_address || '');
      setIsDefault(!!editingAddress.is_default);
      const lat = editingAddress.latitude ? Number(editingAddress.latitude) : DEFAULT_LAT;
      const lng = editingAddress.longitude ? Number(editingAddress.longitude) : DEFAULT_LNG;
      setLatitude(lat);
      setLongitude(lng);
      setHasCustomPin(
        editingAddress.latitude !== null &&
          editingAddress.latitude !== undefined &&
          editingAddress.longitude !== null &&
          editingAddress.longitude !== undefined
      );
    } else {
      setRecipientName(defaultRecipientName);
      setPhone(defaultPhone);
      setProvince('DKI Jakarta');
      setCity('Jakarta Selatan');
      setDistrict('Kebayoran Baru');
      setVillage('');
      setPostalCode('');
      setAddressLine('');
      setIsDefault(false);
      setLatitude(DEFAULT_LAT);
      setLongitude(DEFAULT_LNG);
      setHasCustomPin(false);
    }

    setMapQuery('');
    setSearchResults([]);
  }, [isOpen, editingAddress, defaultRecipientName, defaultPhone]);

  const applyReverseGeocode = async (lat: number, lng: number, forceFill = false) => {
    if (!forceFill && !autoFillRef.current) return;
    setReverseBusy(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&accept-language=id&lat=${lat}&lon=${lng}`
      );
      if (!res.ok) return;
      const data: NominatimResult = await res.json();
      const parsed = extractAddressFields(data);

      if (parsed.province) setProvince(parsed.province);
      if (parsed.city) setCity(parsed.city);
      if (parsed.district) setDistrict(parsed.district);
      if (parsed.village) setVillage(parsed.village);
      if (parsed.postalCode) setPostalCode(parsed.postalCode);
      if (parsed.addressLine) setAddressLine(parsed.addressLine);
    } catch {
      // Keep user's manual fields intact if reverse lookup is unavailable
    } finally {
      setReverseBusy(false);
    }
  };

  // Initialize Leaflet Map when modal is open
  useEffect(() => {
    if (!isOpen || !mapContainerRef.current) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
      markerRef.current = null;
    }

    const startLat = editingAddress?.latitude ? Number(editingAddress.latitude) : DEFAULT_LAT;
    const startLng = editingAddress?.longitude ? Number(editingAddress.longitude) : DEFAULT_LNG;

    const map = L.map(mapContainerRef.current, {
      center: [startLat, startLng],
      zoom: hasCustomPin ? 16 : 13,
      scrollWheelZoom: true,
    });
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([startLat, startLng], {
      draggable: true,
      icon: createPickerIcon(),
    }).addTo(map);
    markerRef.current = marker;

    const updatePin = (lat: number, lng: number) => {
      const roundedLat = Number(lat.toFixed(6));
      const roundedLng = Number(lng.toFixed(6));
      setLatitude(roundedLat);
      setLongitude(roundedLng);
      setHasCustomPin(true);
      marker.setLatLng([roundedLat, roundedLng]);
      applyReverseGeocode(roundedLat, roundedLng);
    };

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      updatePin(pos.lat, pos.lng);
    });

    map.on('click', (ev: L.LeafletMouseEvent) => {
      updatePin(ev.latlng.lat, ev.latlng.lng);
    });

    const t = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);

    return () => {
      window.clearTimeout(t);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [isOpen]);

  const moveMapTo = (lat: number, lng: number, zoom = 16) => {
    const roundedLat = Number(lat.toFixed(6));
    const roundedLng = Number(lng.toFixed(6));
    setLatitude(roundedLat);
    setLongitude(roundedLng);
    setHasCustomPin(true);
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([roundedLat, roundedLng]);
      mapRef.current.setView([roundedLat, roundedLng], zoom, { animate: true });
    }
  };

  const handleSearchMap = async () => {
    const q = mapQuery.trim();
    if (q.length < 3) {
      toast.info('Ketik minimal 3 huruf nama jalan, perumahan, atau kecamatan.');
      return;
    }
    setSearchingMap(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=id&accept-language=id&limit=5&q=${encodeURIComponent(
          q
        )}`
      );
      if (!res.ok) throw new Error('Search failed');
      const items: NominatimResult[] = await res.json();
      setSearchResults(items);
      if (items.length === 0) {
        toast.info('Lokasi tidak ditemukan. Coba kata kunci lebih umum atau klik langsung di peta.');
      }
    } catch {
      toast.error('Gagal mencari alamat dari peta. Anda tetap bisa klik peta atau isi manual.');
    } finally {
      setSearchingMap(false);
    }
  };

  const handlePickSuggestion = (item: NominatimResult) => {
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    moveMapTo(lat, lng, 16);
    setSearchResults([]);
    setMapQuery(item.display_name.split(',').slice(0, 2).join(','));

    if (autoFillEnabled) {
      const parsed = extractAddressFields(item);
      if (parsed.province) setProvince(parsed.province);
      if (parsed.city) setCity(parsed.city);
      if (parsed.district) setDistrict(parsed.district);
      if (parsed.village) setVillage(parsed.village);
      if (parsed.postalCode) setPostalCode(parsed.postalCode);
      if (parsed.addressLine) setAddressLine(parsed.addressLine);
      toast.success('Koordinat & detail alamat diisi otomatis dari peta.');
    }
  };

  const handleUseGps = async () => {
    setLocatingGps(true);
    try {
      const fix = await acquireAccuratePosition({ targetAccuracyMeters: 35, maxWaitMs: 5500 });
      setGpsAccuracy(fix.accuracy);
      setGpsLowAccuracy(fix.isLowAccuracy);
      moveMapTo(fix.lat, fix.lng, fix.isLowAccuracy ? 13 : 18);
      await applyReverseGeocode(fix.lat, fix.lng, true);
      if (fix.isLowAccuracy) {
        toast.warning(
          `Perangkat mendeteksi lokasi jaringan/IP (akurasi ±${fix.accuracy}m). Mohon geser pin biru ke titik tepat Anda.`
        );
      } else {
        toast.success(`Lokasi GPS presisi ditemukan (±${fix.accuracy} meter) dan alamat diisi otomatis.`);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengambil sinyal GPS. Silakan klik atau geser pin di peta.');
    } finally {
      setLocatingGps(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        recipient_name: recipientName.trim(),
        phone: phone.trim(),
        province: province.trim(),
        city: city.trim(),
        district: district.trim(),
        village: village.trim() || undefined,
        postal_code: postalCode.trim(),
        address_line: addressLine.trim(),
        latitude: hasCustomPin ? latitude : null,
        longitude: hasCustomPin ? longitude : null,
        is_default: isDefault,
      };

      const res = editingAddress
        ? await authApi.updateAddress(editingAddress.id, payload)
        : await authApi.createAddress(payload);

      toast.success(editingAddress ? 'Alamat berhasil diperbarui.' : 'Alamat baru berhasil disimpan.');
      await onSaved(res.data);
      onClose();
    } catch (err: any) {
      const apiErrors = err.response?.data?.errors;
      const firstErr = apiErrors ? Object.values(apiErrors).flat()[0] : null;
      toast.error(String(firstErr || err.response?.data?.message || 'Gagal menyimpan alamat.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title={editingAddress ? 'Edit Alamat & Titik Peta' : 'Tambah Alamat Pengiriman Lengkap'}
      description="Cari lokasi, pakai GPS, atau geser pin di peta untuk mengisi detail alamat otomatis."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Interactive Map & Auto-Fill Panel */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-ink-primary">
              <MapPin className="w-4 h-4 text-brand-600" />
              <span>Pin Lokasi Pengiriman (OpenStreetMap)</span>
            </div>
            <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-ink-primary cursor-pointer">
              <input
                type="checkbox"
                checked={autoFillEnabled}
                onChange={(e) => setAutoFillEnabled(e.target.checked)}
                className="rounded text-brand-600"
              />
              <span>Isi alamat otomatis saat pin dipilih</span>
            </label>
          </div>

          {/* Search Address + GPS Button */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={mapQuery}
                onChange={(e) => setMapQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSearchMap();
                  }
                }}
                placeholder="Cari jalan, perumahan, gedung, atau kecamatan..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={searchingMap}
                onClick={handleSearchMap}
              >
                Cari Peta
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                isLoading={locatingGps}
                onClick={handleUseGps}
                leftIcon={<Crosshair className="w-3.5 h-3.5" />}
              >
                Lokasi Saya (GPS)
              </Button>
            </div>
          </div>

          {/* Search Suggestions Dropdown */}
          {searchResults.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-44 overflow-y-auto shadow-xs">
              {searchResults.map((item) => (
                <button
                  key={item.place_id}
                  type="button"
                  onClick={() => handlePickSuggestion(item)}
                  className="w-full text-left px-3 py-2 hover:bg-brand-50/60 transition-colors flex items-start gap-2 text-xs"
                >
                  <Navigation className="w-3.5 h-3.5 text-brand-600 mt-0.5 shrink-0" />
                  <span className="text-ink-primary leading-snug">{item.display_name}</span>
                </button>
              ))}
            </div>
          )}

          {/* Leaflet Interactive Map */}
          <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-200">
            <div ref={mapContainerRef} className="w-full h-56 sm:h-64 z-0" />
            {reverseBusy && (
              <div className="absolute top-2.5 left-2.5 z-[400] px-2.5 py-1 rounded-lg bg-white/95 border border-slate-200 shadow-xs text-[11px] font-semibold text-brand-700 inline-flex items-center gap-1.5">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Mengisi alamat otomatis...</span>
              </div>
            )}
            <div className="px-3 py-1.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-ink-secondary">
                Klik atau geser pin biru pada peta untuk akurasi kurir AnterIn.
              </span>
              {hasCustomPin ? (
                <span className="font-mono font-bold text-emerald-700 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  {latitude.toFixed(5)}, {longitude.toFixed(5)}
                  {gpsAccuracy !== null && (
                    <span className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-sans ${gpsLowAccuracy ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                      ±{gpsAccuracy}m
                    </span>
                  )}
                </span>
              ) : (
                <span className="text-ink-muted">Pin peta opsional (default pusat kota)</span>
              )}
            </div>
            {gpsLowAccuracy && (
              <div className="px-3 py-1.5 bg-amber-50 border-t border-amber-200 flex items-center gap-2 text-[11px] text-amber-900">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>
                  Perkiraan GPS saat ini berakurasi rendah (±{gpsAccuracy}m, biasanya karena jaringan Wi-Fi/ISP desktop). Ketik nama jalan di pencarian peta atau geser pin biru ke titik tepat Anda.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Recipient Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              Nama Penerima <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              No. Handphone Penerima <span className="text-rose-500">*</span>
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="081234567890"
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
            />
          </div>
        </div>

        {/* Region Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              Provinsi <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              placeholder="Contoh: DKI Jakarta"
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              Kota / Kabupaten <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Contoh: Jakarta Selatan"
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              Kecamatan <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="Contoh: Kebayoran Baru"
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              Kelurahan / Desa
            </label>
            <input
              type="text"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder="Contoh: Senayan"
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              Kode Pos <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              placeholder="12190"
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
            />
          </div>
        </div>

        {/* Full Street Address */}
        <div>
          <label className="text-xs font-semibold text-ink-primary block mb-1">
            Alamat Lengkap (Nama Jalan, No. Rumah, RT/RW, Blok, Patokan){' '}
            <span className="text-rose-500">*</span>
          </label>
          <textarea
            rows={2}
            required
            value={addressLine}
            onChange={(e) => setAddressLine(e.target.value)}
            placeholder="Contoh: Jl. Jend. Sudirman Kav. 60, No. 14, Depan Halte..."
            className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-primary cursor-pointer">
          <input
            type="checkbox"
            checked={isDefault}
            onChange={(e) => setIsDefault(e.target.checked)}
            className="rounded text-brand-600"
          />
          <span>Jadikan sebagai alamat utama pengiriman</span>
        </label>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant="primary" size="sm" isLoading={saving}>
            Simpan Alamat Lengkap
          </Button>
        </div>
      </form>
    </Modal>
  );
};
