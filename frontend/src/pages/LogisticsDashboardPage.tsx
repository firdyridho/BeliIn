import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Truck,
  Package,
  Clock,
  CheckCircle2,
  MapPin,
  UserCheck,
  Upload,
  Loader2,
  ShieldAlert,
  Navigation,
  ExternalLink,
  RefreshCw,
  Map as MapIcon,
} from 'lucide-react';
import {
  logisticsApi,
  CourierSummary,
  LogisticsOverviewResponse,
} from '../api/logistics';
import { useAuthStore } from '../store/authStore';
import { compressImageIfNeeded, resolveMediaUrl } from '../utils/media';
import { formatDate } from '../utils/formatters';
import { LogisticsLayout, LogisticsSection } from '../components/logistics/LogisticsLayout';
import { CourierRouteMap } from '../components/logistics/CourierRouteMap';
import { StatusBadge } from '../components/common/StatusBadge';
import { Button, EmptyState, Modal, Skeleton, useToast, cn } from '../components/ui';

type EventCode =
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'FAILED'
  | 'RETURNED';

const EVENT_PRESETS: Array<{ code: EventCode; label: string; defaultDesc: string }> = [
  { code: 'PICKED_UP', label: 'Dijemput Kurir', defaultDesc: 'Paket telah dijemput dari toko penjual.' },
  { code: 'IN_TRANSIT', label: 'Dalam Perjalanan (Hub)', defaultDesc: 'Paket tiba dan diproses di Hub Sortir AnterIn.' },
  { code: 'OUT_FOR_DELIVERY', label: 'Kurir Menuju Alamat', defaultDesc: 'Kurir sedang dalam perjalanan mengantar paket ke penerima.' },
  { code: 'DELIVERED', label: 'Terkirim ke Penerima', defaultDesc: 'Paket telah diterima dengan baik oleh penerima.' },
  { code: 'FAILED', label: 'Pengiriman Terkendala', defaultDesc: 'Alamat tidak ditemukan atau penerima tidak di tempat.' },
];

export const LogisticsDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuthStore();
  const toast = useToast();
  const proofInputRef = useRef<HTMLInputElement>(null);

  const hasAccess =
    !!user?.roles?.includes('anterin_operator') ||
    !!user?.roles?.includes('courier') ||
    !!user?.roles?.includes('admin');

  const [activeSection, setActiveSection] = useState<LogisticsSection>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState<LogisticsOverviewResponse | null>(null);
  const [shipments, setShipments] = useState<any[]>([]);

  // Assign Courier Modal
  const [assignTarget, setAssignTarget] = useState<any | null>(null);
  const [selectedCourierId, setSelectedCourierId] = useState<number>(0);
  const [assigning, setAssigning] = useState(false);

  // Update Status / Delivery Proof Modal
  const [updateTarget, setUpdateTarget] = useState<any | null>(null);
  const [eventCode, setEventCode] = useState<EventCode>('PICKED_UP');
  const [location, setLocation] = useState('Hub Sortir AnterIn');
  const [description, setDescription] = useState('Paket telah dijemput dari toko penjual.');
  const [proofNote, setProofNote] = useState('');
  const [proofImage, setProofImage] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Interactive Map Route Modal & Map Tab Selected Shipment
  const [mapModalTarget, setMapModalTarget] = useState<any | null>(null);
  const [selectedMapShipmentId, setSelectedMapShipmentId] = useState<number | null>(null);

  const loadLogisticsData = async () => {
    setLoading(true);
    try {
      const [ovRes, shRes] = await Promise.allSettled([
        logisticsApi.getOverview(),
        logisticsApi.getShipments(),
      ]);

      if (ovRes.status === 'fulfilled' && ovRes.value.data) {
        setOverview(ovRes.value.data);
        if (ovRes.value.data.couriers.length > 0 && selectedCourierId === 0) {
          setSelectedCourierId(ovRes.value.data.couriers[0].id);
        }
      }
      if (shRes.status === 'fulfilled') {
        const list = shRes.value.data || [];
        setShipments(list);
        if (list.length > 0 && selectedMapShipmentId === null) {
          setSelectedMapShipmentId(list[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login?redirect=/logistics');
      return;
    }
    if (!hasAccess) {
      setLoading(false);
      return;
    }
    loadLogisticsData();
  }, [isAuthenticated, hasAccess, navigate]);

  const handleOpenAssign = (shipment: any) => {
    setAssignTarget(shipment);
    setSelectedCourierId(
      shipment.courier?.id || overview?.couriers?.[0]?.id || 0
    );
  };

  const handleAssignCourier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget || !selectedCourierId) return;
    setAssigning(true);
    try {
      await logisticsApi.assignCourier(assignTarget.id, selectedCourierId);
      toast.success('Kurir berhasil ditugaskan ke pengiriman ini.');
      setAssignTarget(null);
      await loadLogisticsData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menugaskan kurir.');
    } finally {
      setAssigning(false);
    }
  };

  const handleOpenUpdateStatus = (shipment: any) => {
    const nextMap: Record<string, EventCode> = {
      pending_pickup: 'PICKED_UP',
      picked_up: 'IN_TRANSIT',
      in_transit: 'OUT_FOR_DELIVERY',
      out_for_delivery: 'DELIVERED',
    };
    const suggested = nextMap[shipment.status] || 'IN_TRANSIT';
    const preset = EVENT_PRESETS.find((p) => p.code === suggested) || EVENT_PRESETS[0];

    setUpdateTarget(shipment);
    setEventCode(preset.code);
    setDescription(preset.defaultDesc);
    setLocation(
      preset.code === 'DELIVERED' || preset.code === 'OUT_FOR_DELIVERY'
        ? shipment.destination?.city || 'Lokasi Penerima'
        : shipment.origin?.city || 'Hub AnterIn Express'
    );
    setProofNote(shipment.delivery_proof_note || '');
    setProofImage(shipment.delivery_proof_image || '');
  };

  const handleProofFileChange = async (file?: File) => {
    if (!file) return;
    setUploadingProof(true);
    try {
      const prepared = await compressImageIfNeeded(file);
      const res = await logisticsApi.uploadProof(prepared);
      if (res.data?.url) {
        setProofImage(res.data.url);
        toast.success('Foto bukti pengantaran terunggah.');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mengunggah foto bukti.');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleSubmitStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateTarget) return;
    setUpdatingStatus(true);
    try {
      await logisticsApi.updateStatus(updateTarget.id, {
        event_code: eventCode,
        location: location.trim(),
        description: description.trim(),
        delivery_proof_note: proofNote.trim() || undefined,
        delivery_proof_image: proofImage || undefined,
      });
      toast.success('Status pengiriman & riwayat tracking diperbarui.');
      setUpdateTarget(null);
      await loadLogisticsData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui status pengiriman.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const filteredShipments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shipments.filter((sh) => {
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'unassigned' ? !sh.courier : sh.status === statusFilter);
      const matchSearch =
        !q ||
        (sh.tracking_number || '').toLowerCase().includes(q) ||
        (sh.seller_order_number || '').toLowerCase().includes(q) ||
        (sh.store_name || '').toLowerCase().includes(q) ||
        (sh.destination?.recipient_name || '').toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [shipments, statusFilter, searchQuery]);

  if (!hasAccess && !loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 text-center shadow-card space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-extrabold text-ink-primary">Akses Khusus Tim AnterIn</h1>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Halaman ini hanya tersedia untuk role <strong>anterin_operator</strong>,{' '}
            <strong>courier</strong>, atau <strong>admin</strong>.
          </p>
          <Link to="/">
            <Button variant="primary" size="sm">
              Kembali ke Beranda
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const summary = overview?.summary;
  const isOperator = !!overview?.is_operator;

  return (
    <LogisticsLayout
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      user={user}
      isOperator={isOperator}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      pendingPickupCount={summary?.pending_pickup || 0}
      onLogout={() => {
        logout();
        navigate('/login');
      }}
    >
      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-28 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : (
        <>
          {/* ================= OVERVIEW ================= */}
          {activeSection === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-rose-600 text-white p-5 shadow-soft space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-rose-100">Menunggu Pickup</span>
                    <Clock className="w-4 h-4 text-rose-100" />
                  </div>
                  <p className="text-2xl font-black">{summary?.pending_pickup || 0}</p>
                  <p className="text-[11px] text-rose-100">
                    {isOperator ? `${summary?.unassigned || 0} belum ada kurir` : 'Siap dijemput'}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">Dalam Perjalanan</span>
                    <Truck className="w-4 h-4 text-brand-600" />
                  </div>
                  <p className="text-2xl font-black text-ink-primary">{summary?.in_transit || 0}</p>
                  <p className="text-[11px] text-ink-secondary">Picked up &amp; Hub Transit</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">Sedang Diantar</span>
                    <Navigation className="w-4 h-4 text-amber-500" />
                  </div>
                  <p className="text-2xl font-black text-amber-600">
                    {summary?.out_for_delivery || 0}
                  </p>
                  <p className="text-[11px] text-ink-secondary">Menuju alamat penerima</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">Selesai Terkirim</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  </div>
                  <p className="text-2xl font-black text-emerald-700">{summary?.delivered || 0}</p>
                  <p className="text-[11px] text-ink-secondary">
                    Dari {summary?.total_shipments || 0} total resi
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-ink-primary">
                  Antrian Pengiriman Terbaru
                </h2>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={loadLogisticsData}
                    leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  >
                    Refresh
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setActiveSection('shipments')}
                    className="bg-rose-600 hover:bg-rose-700"
                  >
                    Kelola Semua Resi
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* ================= SHIPMENTS LIST (Also shown under Overview bottom) ================= */}
          {(activeSection === 'overview' || activeSection === 'shipments') && (
            <div className="space-y-4 mt-4">
              {activeSection === 'shipments' && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                    {[
                      { key: 'all', label: 'Semua' },
                      ...(isOperator ? [{ key: 'unassigned', label: 'Belum Ditugaskan' }] : []),
                      { key: 'pending_pickup', label: 'Menunggu Pickup' },
                      { key: 'picked_up', label: 'Dijemput' },
                      { key: 'in_transit', label: 'Transit' },
                      { key: 'out_for_delivery', label: 'Sedang Diantar' },
                      { key: 'delivered', label: 'Terkirim' },
                    ].map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() => setStatusFilter(chip.key)}
                        className={cn(
                          'px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors',
                          statusFilter === chip.key
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white text-ink-secondary border-slate-200 hover:bg-slate-50'
                        )}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={loadLogisticsData}
                    leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  >
                    Refresh
                  </Button>
                </div>
              )}

              {filteredShipments.length === 0 ? (
                <EmptyState
                  icon={<Package className="w-7 h-7 text-rose-600" />}
                  title="Belum ada tugas pengiriman"
                  description={
                    isOperator
                      ? 'Pengiriman akan muncul saat seller menyerahkan pesanan ke AnterIn Express.'
                      : 'Belum ada paket yang ditugaskan kepada Anda saat ini.'
                  }
                />
              ) : (
                <div className="space-y-4">
                  {(activeSection === 'overview'
                    ? filteredShipments.slice(0, 6)
                    : filteredShipments
                  ).map((sh) => (
                    <div
                      key={sh.id}
                      className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-extrabold text-sm text-ink-primary">
                              {sh.tracking_number}
                            </span>
                            <StatusBadge type="shipment" status={sh.status} size="sm" />
                            {sh.service_name && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                                {sh.service_name}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-ink-secondary">
                            Order Toko: <strong className="font-mono">{sh.seller_order_number || '-'}</strong> •{' '}
                            Berat: <strong>{sh.weight_gram}g</strong>
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {sh.courier ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
                              <UserCheck className="w-3.5 h-3.5" />
                              Kurir: {sh.courier.name}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
                              Belum Ada Kurir
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Asal Penjemputan (Toko)
                          </span>
                          <p className="font-bold text-ink-primary">
                            {sh.store_name || sh.origin?.store_name || 'Seller BeliIn'}
                          </p>
                          <p className="text-ink-secondary">{sh.origin?.city || '-'}</p>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Tujuan Pengantaran (Pembeli)
                          </span>
                          <p className="font-bold text-ink-primary">
                            {sh.destination?.recipient_name || sh.destination?.receiver_name || 'Penerima'}{' '}
                            {sh.destination?.phone || sh.destination?.phone_number
                              ? `(${sh.destination?.phone || sh.destination?.phone_number})`
                              : ''}
                          </p>
                          <p className="text-ink-secondary leading-relaxed">
                            {sh.destination?.address_line || sh.destination?.full_address || '-'}{' '}
                            {sh.destination?.city ? `• ${sh.destination.city}` : ''}
                          </p>
                        </div>
                      </div>

                      {(sh.delivery_proof_note || sh.delivery_proof_image) && (
                        <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-3">
                            {sh.delivery_proof_image && (
                              <img
                                src={resolveMediaUrl(sh.delivery_proof_image)}
                                alt="Bukti pengantaran"
                                className="w-12 h-12 rounded-lg object-cover border border-emerald-200"
                              />
                            )}
                            <div>
                              <p className="font-bold text-emerald-900">Bukti Pengantaran Tersimpan</p>
                              <p className="text-emerald-800">{sh.delivery_proof_note || '-'}</p>
                            </div>
                          </div>
                          {sh.delivered_at && (
                            <span className="text-[11px] text-emerald-700 font-semibold">
                              {formatDate(sh.delivered_at)}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <Link
                          to={`/tracking?tracking_number=${sh.tracking_number}`}
                          className="text-xs font-bold text-brand-600 hover:underline inline-flex items-center gap-1"
                        >
                          <span>Lihat Halaman Tracking Publik</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setMapModalTarget(sh)}
                            leftIcon={<MapIcon className="w-3.5 h-3.5 text-brand-600" />}
                          >
                            Peta Rute
                          </Button>
                          {isOperator && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenAssign(sh)}
                              leftIcon={<UserCheck className="w-3.5 h-3.5" />}
                            >
                              {sh.courier ? 'Ganti Kurir' : 'Tugaskan Kurir'}
                            </Button>
                          )}
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleOpenUpdateStatus(sh)}
                            leftIcon={<MapPin className="w-3.5 h-3.5" />}
                            className="bg-rose-600 hover:bg-rose-700"
                          >
                            Update Status / Bukti Antar
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================= MAP TAB ================= */}
          {activeSection === 'map' && (
            <div className="space-y-4">
              {shipments.length === 0 ? (
                <EmptyState
                  icon={<MapIcon className="w-6 h-6" />}
                  title="Belum Ada Pengiriman untuk Dipetakan"
                  description="Ketika pesanan siap dikirim atau ditugaskan kepada Anda, rute antar akan tampil di peta ini."
                />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-4 space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                    {shipments.map((sh) => {
                      const active = (selectedMapShipmentId ?? shipments[0]?.id) === sh.id;
                      return (
                        <button
                          key={sh.id}
                          type="button"
                          onClick={() => setSelectedMapShipmentId(sh.id)}
                          className={cn(
                            'w-full text-left p-3.5 rounded-2xl border transition-all space-y-1.5',
                            active
                              ? 'bg-rose-50/70 border-rose-500 shadow-xs'
                              : 'bg-white border-slate-200/90 hover:border-rose-200'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-mono font-extrabold text-ink-primary">
                              {sh.tracking_number}
                            </span>
                            <StatusBadge type="shipment" status={sh.status} size="sm" />
                          </div>
                          <p className="text-xs font-bold text-ink-primary truncate">
                            {sh.destination?.recipient_name || sh.destination?.receiver_name || 'Penerima'}
                          </p>
                          <p className="text-[11px] text-ink-secondary truncate">
                            {sh.origin?.city || 'Asal'} → {sh.destination?.city || 'Tujuan'}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="lg:col-span-8">
                    {(() => {
                      const activeSh =
                        shipments.find((s) => s.id === selectedMapShipmentId) || shipments[0];
                      if (!activeSh) return null;
                      return (
                        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                            <div>
                              <h3 className="text-sm font-extrabold text-ink-primary">
                                Rute Pengiriman {activeSh.tracking_number}
                              </h3>
                              <p className="text-[11px] text-ink-secondary">
                                Toko: {activeSh.store_name || activeSh.origin?.store_name || '-'}
                              </p>
                            </div>
                            <Button
                              variant="primary"
                              size="xs"
                              onClick={() => handleOpenUpdateStatus(activeSh)}
                              leftIcon={<MapPin className="w-3.5 h-3.5" />}
                              className="bg-rose-600 hover:bg-rose-700"
                            >
                              Update Status
                            </Button>
                          </div>

                          <CourierRouteMap
                            originCity={activeSh.origin?.city}
                            destinationCity={activeSh.destination?.city}
                            destinationAddress={
                              activeSh.destination?.address_line ||
                              activeSh.destination?.full_address
                            }
                            destinationLat={activeSh.destination?.latitude}
                            destinationLng={activeSh.destination?.longitude}
                            recipientName={
                              activeSh.destination?.recipient_name ||
                              activeSh.destination?.receiver_name
                            }
                            status={activeSh.status}
                            trackingNumber={activeSh.tracking_number}
                            heightClass="h-80"
                          />
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= COURIERS TAB ================= */}
          {activeSection === 'couriers' && isOperator && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(overview?.couriers || []).map((c: CourierSummary) => (
                <div
                  key={c.id}
                  className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 font-extrabold flex items-center justify-center text-sm">
                        {c.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-ink-primary">{c.name}</p>
                        <p className="text-[11px] text-ink-secondary">{c.email}</p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase">
                      {c.status}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-ink-secondary">Paket Aktif Ditangani</span>
                    <strong className="text-sm text-rose-700">{c.active_shipments_count}</strong>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Assign Courier Modal */}
      <Modal
        isOpen={!!assignTarget}
        onClose={() => setAssignTarget(null)}
        size="sm"
        title="Tugaskan Kurir AnterIn"
        description={`Pilih kurir untuk resi ${assignTarget?.tracking_number || ''}`}
      >
        <form onSubmit={handleAssignCourier} className="space-y-4">
          <div className="space-y-2">
            {(overview?.couriers || []).length === 0 ? (
              <p className="text-xs text-rose-600">
                Belum ada user dengan role courier. Tambahkan lewat Admin Panel atau jalankan
                seeder.
              </p>
            ) : (
              (overview?.couriers || []).map((c) => (
                <label
                  key={c.id}
                  className={cn(
                    'flex items-center justify-between p-3 rounded-xl border cursor-pointer text-xs',
                    selectedCourierId === c.id
                      ? 'border-rose-600 bg-rose-50/60'
                      : 'border-slate-200 bg-white'
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="courier"
                      checked={selectedCourierId === c.id}
                      onChange={() => setSelectedCourierId(c.id)}
                    />
                    <span>
                      <strong className="block">{c.name}</strong>
                      <span className="text-[11px] text-ink-secondary">{c.phone || c.email}</span>
                    </span>
                  </span>
                  <span className="text-[11px] font-bold text-slate-600">
                    {c.active_shipments_count} aktif
                  </span>
                </label>
              ))
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setAssignTarget(null)}>
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={assigning}
              disabled={!selectedCourierId}
              className="bg-rose-600 hover:bg-rose-700"
            >
              Simpan Penugasan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Update Status & Delivery Proof Modal */}
      <Modal
        isOpen={!!updateTarget}
        onClose={() => setUpdateTarget(null)}
        size="md"
        title="Update Status Pengiriman"
        description={`Resi: ${updateTarget?.tracking_number || ''}`}
      >
        <form onSubmit={handleSubmitStatusUpdate} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1.5">
              Status Perjalanan
            </label>
            <select
              value={eventCode}
              onChange={(e) => {
                const code = e.target.value as EventCode;
                setEventCode(code);
                const found = EVENT_PRESETS.find((p) => p.code === code);
                if (found) setDescription(found.defaultDesc);
              }}
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-rose-600"
            >
              {EVENT_PRESETS.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.label} ({p.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              Lokasi Saat Ini <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-rose-600"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              Keterangan Event <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-rose-600"
            />
          </div>

          {/* Proof of Delivery Section (especially for DELIVERED) */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
            <p className="text-xs font-bold text-ink-primary">
              Bukti Pengantaran (Opsional / Disarankan saat Terkirim)
            </p>
            <div>
              <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                Nama Penerima / Catatan Kurir
              </label>
              <input
                type="text"
                value={proofNote}
                onChange={(e) => setProofNote(e.target.value)}
                placeholder="Contoh: Diterima langsung oleh Budi / Satpam"
                className="w-full p-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-rose-600"
              />
            </div>

            <div>
              <input
                ref={proofInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleProofFileChange(e.target.files?.[0])}
              />
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploadingProof}
                  onClick={() => proofInputRef.current?.click()}
                  leftIcon={
                    uploadingProof ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )
                  }
                >
                  {uploadingProof ? 'Mengunggah...' : 'Upload Foto Bukti'}
                </Button>
                {proofImage && (
                  <img
                    src={resolveMediaUrl(proofImage)}
                    alt="Preview bukti"
                    className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={() => setUpdateTarget(null)}>
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={updatingStatus}
              disabled={uploadingProof}
              className="bg-rose-600 hover:bg-rose-700"
            >
              Simpan Status
            </Button>
          </div>
        </form>
      </Modal>

      {/* Route Map Modal */}
      <Modal
        isOpen={!!mapModalTarget}
        onClose={() => setMapModalTarget(null)}
        title={`Peta Rute ${mapModalTarget?.tracking_number || ''}`}
        description={`${mapModalTarget?.origin?.city || 'Asal'} → ${mapModalTarget?.destination?.city || 'Tujuan'}`}
        size="lg"
      >
        {mapModalTarget && (
          <CourierRouteMap
            originCity={mapModalTarget.origin?.city}
            destinationCity={mapModalTarget.destination?.city}
            destinationAddress={
              mapModalTarget.destination?.address_line ||
              mapModalTarget.destination?.full_address
            }
            destinationLat={mapModalTarget.destination?.latitude}
            destinationLng={mapModalTarget.destination?.longitude}
            recipientName={
              mapModalTarget.destination?.recipient_name ||
              mapModalTarget.destination?.receiver_name
            }
            status={mapModalTarget.status}
            trackingNumber={mapModalTarget.tracking_number}
            heightClass="h-80"
          />
        )}
      </Modal>
    </LogisticsLayout>
  );
};
