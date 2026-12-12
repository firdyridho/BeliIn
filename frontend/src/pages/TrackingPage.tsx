import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Truck, Search, Send, AlertCircle, Clock } from 'lucide-react';
import { trackingApi } from '../api/tracking';
import { Shipment } from '../types';
import { TrackingTimeline } from '../components/tracking/TrackingTimeline';
import { CourierRouteMap } from '../components/logistics/CourierRouteMap';
import { Button, Skeleton, useToast } from '../components/ui';

const RECENT_AWB_KEY = 'beliin_recent_awbs';

function getRecentAwbs(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_AWB_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
  } catch {
    return [];
  }
}

function saveRecentAwb(awb: string) {
  const clean = awb.trim();
  if (!clean) return;
  const list = getRecentAwbs().filter((a) => a !== clean);
  localStorage.setItem(RECENT_AWB_KEY, JSON.stringify([clean, ...list].slice(0, 5)));
}

const SIM_PRESETS = [
  {
    status: 'picked_up',
    label: 'Pickup Kurir',
    location: 'Gudang Penjual — Jakarta Selatan',
    description: 'Paket telah di-pickup oleh kurir AnterIn Express.',
  },
  {
    status: 'in_transit',
    label: 'Transit Hub',
    location: 'Hub Sortir AnterIn Pusat',
    description: 'Paket telah tiba di fasilitas penyortiran AnterIn.',
  },
  {
    status: 'out_for_delivery',
    label: 'Menuju Penerima',
    location: 'Cabang Pengantaran Tujuan',
    description: 'Kurir sedang membawa paket menuju alamat penerima.',
  },
  {
    status: 'delivered',
    label: 'Terkirim',
    location: 'Alamat Penerima',
    description: 'Paket telah diterima langsung oleh penerima.',
  },
];

export const TrackingPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const [trackingNumber, setTrackingNumber] = useState(searchParams.get('tracking_number') || '');
  const [recentAwbs, setRecentAwbs] = useState<string[]>(() => getRecentAwbs());
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [simLocation, setSimLocation] = useState('Hub Transit Jakarta Selatan');
  const [simDescription, setSimDescription] = useState(
    'Paket telah tiba di fasilitas penyortiran AnterIn.'
  );
  const [simStatus, setSimStatus] = useState('in_transit');
  const [isSimulating, setIsSimulating] = useState(false);

  const handleTrack = async (awb: string) => {
    if (!awb.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await trackingApi.trackShipment(awb.trim());
      setShipment(res.data);
      saveRecentAwb(awb.trim());
      setRecentAwbs(getRecentAwbs());
    } catch (err: any) {
      setErrorMsg(
        err.response?.data?.message || 'Nomor resi tidak ditemukan. Pastikan nomor resi benar.'
      );
      setShipment(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const q = searchParams.get('tracking_number');
    if (q) {
      setTrackingNumber(q);
      handleTrack(q);
    }
  }, [searchParams]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (trackingNumber.trim()) {
      setSearchParams({ tracking_number: trackingNumber.trim() });
    }
  };

  const handleApplyPreset = (preset: (typeof SIM_PRESETS)[number]) => {
    setSimStatus(preset.status);
    setSimLocation(preset.location);
    setSimDescription(preset.description);
  };

  const handleAdvanceSimulation = async () => {
    if (!shipment?.tracking_number) return;
    setIsSimulating(true);
    try {
      const res = await trackingApi.advanceEvent(shipment.tracking_number, {
        status: simStatus,
        location: simLocation,
        description: simDescription,
      });
      setShipment(res.data);
      toast.success('Status pergerakan kurir berhasil diperbarui!');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menambahkan event simulasi kurir.');
    } finally {
      setIsSimulating(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-4 sm:py-8 space-y-6 pb-20">
      {/* Brand Logistics Banner */}
      <div className="bg-gradient-to-r from-slate-50 via-white to-rose-50/70 text-ink-primary border border-slate-200/90 rounded-3xl p-6 sm:p-10 shadow-card relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 w-64 h-64 rounded-full bg-rose-100/60 blur-2xl"
        />
        <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-3 text-center sm:text-left">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600">
              <Truck className="w-4 h-4" />
              <span>Layanan Pelacakan Resmi</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink-primary">
              Lacak Pengiriman AnterIn Express
            </h1>
            <p className="text-xs sm:text-sm text-ink-secondary max-w-md leading-relaxed">
              Ketahui posisi dan riwayat perjalanan paket belanjaanmu secara akurat dan transparan.
            </p>
          </div>
          <img
            src="/brand/AnterIn.png"
            alt="AnterIn - Aman Sampai Tujuan, Tenang di Perjalanan"
            className="h-14 sm:h-16 w-auto shrink-0 object-contain"
          />
        </div>
      </div>

      {/* Search Bar & Recent History */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-4">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder="Masukkan Nomor Resi (Contoh: ANTERIN-EXP-...)"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              className="w-full pl-11 pr-4 py-3 text-xs sm:text-sm bg-surface-bg border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-anterin-500/25 focus:border-anterin-500 font-mono transition-all"
            />
            <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
          </div>
          <Button
            type="submit"
            variant="anterin"
            size="lg"
            isLoading={loading}
            loadingText="Mencari..."
          >
            Lacak Resi
          </Button>
        </form>

        {recentAwbs.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-secondary">
              <Clock className="w-3.5 h-3.5" /> Resi Terakhir:
            </span>
            {recentAwbs.map((awb) => (
              <button
                key={awb}
                type="button"
                onClick={() => setSearchParams({ tracking_number: awb })}
                className="px-2.5 py-1 rounded-lg bg-anterin-50 hover:bg-anterin-100 text-anterin-800 border border-anterin-200/70 text-[11px] font-mono font-semibold transition-colors"
              >
                {awb}
              </button>
            ))}
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Loading Skeleton */}
      {loading && <Skeleton className="h-72 w-full rounded-2xl" />}

      {/* Shipment Details & Timeline */}
      {!loading && shipment && (
        <div className="space-y-6 animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-3">
            <h2 className="text-sm font-extrabold text-ink-primary">
              Peta Rute &amp; Estimasi Pengiriman AnterIn
            </h2>
            <CourierRouteMap
              originCity={(shipment as any).origin?.city || 'Jakarta'}
              originLat={(shipment as any).origin?.latitude}
              originLng={(shipment as any).origin?.longitude}
              destinationCity={(shipment as any).destination?.city || shipment.recipient_address}
              destinationAddress={(shipment as any).destination?.address_line || shipment.recipient_address}
              destinationLat={(shipment as any).destination?.latitude}
              destinationLng={(shipment as any).destination?.longitude}
              courierLat={(shipment as any).courier_lat}
              courierLng={(shipment as any).courier_lng}
              courierLocationUpdatedAt={(shipment as any).courier_location_updated_at}
              recipientName={(shipment as any).destination?.recipient_name || shipment.recipient_name}
              status={shipment.status}
              trackingNumber={shipment.tracking_number}
              heightClass="h-64"
            />
          </div>

          <TrackingTimeline shipment={shipment} />

          {/* Simulation Controls for testing courier events */}
          <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 shadow-elevated space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-xs font-bold text-anterin-400 uppercase tracking-wider">
                <Truck className="w-4 h-4" />
                <span>Simulasi Kurir AnterIn (Sandbox Testing)</span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">
                Developer &amp; QA Tool
              </span>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-anterin-400" /> Template Cepat:
              </span>
              {SIM_PRESETS.map((preset) => (
                <button
                  key={preset.status}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-semibold transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Status Kurir</label>
                <select
                  value={simStatus}
                  onChange={(e) => setSimStatus(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:ring-1 focus:ring-anterin-500"
                >
                  <option value="picked_up">Kurir Telah Pickup (picked_up)</option>
                  <option value="in_transit">Sedang Transit (in_transit)</option>
                  <option value="out_for_delivery">Kurir Mengantar (out_for_delivery)</option>
                  <option value="delivered">Terkirim ke Penerima (delivered)</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Lokasi Hub / Titik</label>
                <input
                  type="text"
                  value={simLocation}
                  onChange={(e) => setSimLocation(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:ring-1 focus:ring-anterin-500"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Keterangan Aktivitas</label>
                <input
                  type="text"
                  value={simDescription}
                  onChange={(e) => setSimDescription(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:ring-1 focus:ring-anterin-500"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <Button
                variant="anterin"
                size="sm"
                isLoading={isSimulating}
                loadingText="Memperbarui..."
                onClick={handleAdvanceSimulation}
                leftIcon={<Send className="w-3.5 h-3.5" />}
              >
                Kirim Update Event Kurir
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
