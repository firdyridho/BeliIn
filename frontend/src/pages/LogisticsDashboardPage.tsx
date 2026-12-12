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
  Crosshair,
  PackagePlus,
  SlidersHorizontal,
  Send,
  Wallet,
} from 'lucide-react';
import {
  logisticsApi,
  CourierSummary,
  LogisticsOverviewResponse,
  AnterinTariffRule,
  AnterinTariffProposal,
} from '../api/logistics';
import { checkoutApi } from '../api/checkout';
import { useAuthStore } from '../store/authStore';
import { compressImageIfNeeded, resolveMediaUrl } from '../utils/media';
import { formatDate, formatRupiah } from '../utils/formatters';
import { acquireAccuratePosition } from '../utils/gps';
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
  const [shipmentTypeFilter, setShipmentTypeFilter] = useState<'all' | 'marketplace' | 'walk_in'>('all');
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState<LogisticsOverviewResponse | null>(null);
  const [shipments, setShipments] = useState<any[]>([]);

  // Assign Courier Modal
  const [assignTarget, setAssignTarget] = useState<any | null>(null);
  const [selectedCourierId, setSelectedCourierId] = useState<number>(0);
  const [assigning, setAssigning] = useState(false);

  // Update Status / Delivery Proof Modal + Live GPS
  const [updateTarget, setUpdateTarget] = useState<any | null>(null);
  const [eventCode, setEventCode] = useState<EventCode>('PICKED_UP');
  const [location, setLocation] = useState('Hub Sortir AnterIn');
  const [description, setDescription] = useState('Paket telah dijemput dari toko penjual.');
  const [proofNote, setProofNote] = useState('');
  const [proofImage, setProofImage] = useState('');
  const [statusCourierLat, setStatusCourierLat] = useState<string>('');
  const [statusCourierLng, setStatusCourierLng] = useState<string>('');
  const [locatingStatusGps, setLocatingStatusGps] = useState(false);
  const [statusGpsAccuracy, setStatusGpsAccuracy] = useState<number | null>(null);
  const [pingingGpsId, setPingingGpsId] = useState<number | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Walk-In Counter Shipping State (Operator only)
  const [walkInServiceId, setWalkInServiceId] = useState<number>(0);
  const [walkInSenderName, setWalkInSenderName] = useState('');
  const [walkInSenderPhone, setWalkInSenderPhone] = useState('');
  const [walkInSenderCity, setWalkInSenderCity] = useState('Jakarta Selatan');
  const [walkInSenderAddress, setWalkInSenderAddress] = useState('');
  const [walkInSenderLat, setWalkInSenderLat] = useState<string>('');
  const [walkInSenderLng, setWalkInSenderLng] = useState<string>('');
  const [locatingSenderGps, setLocatingSenderGps] = useState(false);
  const [walkInRecipientName, setWalkInRecipientName] = useState('');
  const [walkInRecipientPhone, setWalkInRecipientPhone] = useState('');
  const [walkInRecipientCity, setWalkInRecipientCity] = useState('Bandung');
  const [walkInRecipientAddress, setWalkInRecipientAddress] = useState('');
  const [walkInRecipientLat, setWalkInRecipientLat] = useState<string>('');
  const [walkInRecipientLng, setWalkInRecipientLng] = useState<string>('');
  const [locatingRecipientGps, setLocatingRecipientGps] = useState(false);
  const [walkInWeightGram, setWalkInWeightGram] = useState<number>(1000);
  const [walkInNotes, setWalkInNotes] = useState('');
  const [walkInIsPaid, setWalkInIsPaid] = useState(true);
  const [walkInCourierId, setWalkInCourierId] = useState<string>('');
  const [walkInQuote, setWalkInQuote] = useState<{ rate: number; distance_km?: number; etd?: string } | null>(null);
  const [submittingWalkIn, setSubmittingWalkIn] = useState(false);

  // Operator Tariff Governance State
  const [tariffRules, setTariffRules] = useState<AnterinTariffRule[]>([]);
  const [tariffProposals, setTariffProposals] = useState<AnterinTariffProposal[]>([]);
  const [proposalServiceCode, setProposalServiceCode] = useState<'reg' | 'sameday' | 'instant' | 'cargo'>('reg');
  const [proposalBaseFee, setProposalBaseFee] = useState<number>(8000);
  const [proposalPerKm, setProposalPerKm] = useState<number>(450);
  const [proposalPerKg, setProposalPerKg] = useState<number>(2500);
  const [proposalMinFee, setProposalMinFee] = useState<number>(8000);
  const [proposalReason, setProposalReason] = useState('');
  const [submittingProposal, setSubmittingProposal] = useState(false);

  // Interactive Map Route Modal & Map Tab Selected Shipment
  const [mapModalTarget, setMapModalTarget] = useState<any | null>(null);
  const [selectedMapShipmentId, setSelectedMapShipmentId] = useState<number | null>(null);

  const loadLogisticsData = async () => {
    setLoading(true);
    try {
      const [ovRes, shRes, tariffRes] = await Promise.allSettled([
        logisticsApi.getOverview(),
        logisticsApi.getShipments(),
        logisticsApi.getTariffs(),
      ]);

      if (ovRes.status === 'fulfilled' && ovRes.value.data) {
        setOverview(ovRes.value.data);
        if (ovRes.value.data.couriers.length > 0 && selectedCourierId === 0) {
          setSelectedCourierId(ovRes.value.data.couriers[0].id);
        }
        if (ovRes.value.data.services && ovRes.value.data.services.length > 0 && walkInServiceId === 0) {
          setWalkInServiceId(ovRes.value.data.services[0].id);
        }
      }
      if (shRes.status === 'fulfilled') {
        const list = shRes.value.data || [];
        setShipments(list);
        if (list.length > 0 && selectedMapShipmentId === null) {
          setSelectedMapShipmentId(list[0].id);
        }
      }
      if (tariffRes.status === 'fulfilled' && tariffRes.value.data) {
        const rules = tariffRes.value.data.rules || [];
        setTariffRules(rules);
        setTariffProposals(tariffRes.value.data.proposals || []);
        const currentRule = rules.find((r) => r.service_code === proposalServiceCode) || rules[0];
        if (currentRule && !proposalReason) {
          setProposalBaseFee(currentRule.base_fee);
          setProposalPerKm(currentRule.per_km_rate);
          setProposalPerKg(currentRule.per_kg_rate);
          setProposalMinFee(currentRule.min_fee);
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
    setStatusCourierLat(shipment.courier_lat !== null && shipment.courier_lat !== undefined ? String(shipment.courier_lat) : '');
    setStatusCourierLng(shipment.courier_lng !== null && shipment.courier_lng !== undefined ? String(shipment.courier_lng) : '');
    setStatusGpsAccuracy(null);
  };

  const reverseCityAndAddress = async (lat: number, lng: number) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1&accept-language=id`
      );
      if (!res.ok) return null;
      const data = await res.json();
      const addr = data?.address || {};
      const rawCity = addr.city || addr.town || addr.municipality || addr.county || addr.state_district || '';
      const cleanCity = String(rawCity).replace(/^(Kota Administrasi|Kota|Kabupaten)\s+/i, '').trim();
      const shortStreet = [addr.road, addr.suburb || addr.village, cleanCity].filter(Boolean).join(', ');
      return {
        city: cleanCity,
        address: shortStreet || data.display_name || '',
      };
    } catch {
      return null;
    }
  };

  const handleCaptureStatusGps = async () => {
    setLocatingStatusGps(true);
    try {
      const fix = await acquireAccuratePosition({ targetAccuracyMeters: 35, maxWaitMs: 5500 });
      setStatusCourierLat(String(fix.lat));
      setStatusCourierLng(String(fix.lng));
      setStatusGpsAccuracy(fix.accuracy);
      const rev = await reverseCityAndAddress(fix.lat, fix.lng);
      if (rev?.address) setLocation(rev.address);
      if (fix.isLowAccuracy) {
        toast.warning(`GPS terdeteksi ±${fix.accuracy}m (sinyal jaringan). Pastikan titik & lokasi sudah benar.`);
      } else {
        toast.success(`Lokasi GPS kurir berhasil dikunci (±${fix.accuracy}m).`);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Gagal membaca GPS perangkat.');
    } finally {
      setLocatingStatusGps(false);
    }
  };

  const handlePingLiveGps = async (shipment: any) => {
    setPingingGpsId(shipment.id);
    try {
      const fix = await acquireAccuratePosition({ targetAccuracyMeters: 35, maxWaitMs: 5000 });
      await logisticsApi.updateCourierLocation(shipment.id, fix.lat, fix.lng);
      toast.success(`Posisi GPS kurir untuk ${shipment.tracking_number} diperbarui (±${fix.accuracy}m).`);
      await loadLogisticsData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Gagal mengirim koordinat GPS kurir.');
    } finally {
      setPingingGpsId(null);
    }
  };

  const handleUseWalkInGps = async (target: 'sender' | 'recipient') => {
    if (target === 'sender') setLocatingSenderGps(true);
    else setLocatingRecipientGps(true);
    try {
      const fix = await acquireAccuratePosition({ targetAccuracyMeters: 35, maxWaitMs: 5500 });
      const rev = await reverseCityAndAddress(fix.lat, fix.lng);
      if (target === 'sender') {
        setWalkInSenderLat(String(fix.lat));
        setWalkInSenderLng(String(fix.lng));
        if (rev?.city) setWalkInSenderCity(rev.city);
        if (rev?.address) setWalkInSenderAddress(rev.address);
      } else {
        setWalkInRecipientLat(String(fix.lat));
        setWalkInRecipientLng(String(fix.lng));
        if (rev?.city) setWalkInRecipientCity(rev.city);
        if (rev?.address) setWalkInRecipientAddress(rev.address);
      }
      toast.success(`Koordinat GPS ${target === 'sender' ? 'pengirim' : 'penerima'} berhasil diambil (±${fix.accuracy}m).`);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal membaca GPS perangkat.');
    } finally {
      if (target === 'sender') setLocatingSenderGps(false);
      else setLocatingRecipientGps(false);
    }
  };

  useEffect(() => {
    if (activeSection !== 'walkin') return;
    const services = overview?.services || [];
    const selectedService = services.find((s) => s.id === walkInServiceId) || services[0];
    if (!selectedService || !walkInSenderCity.trim() || !walkInRecipientCity.trim()) return;

    let active = true;
    checkoutApi
      .getRates({
        origin_city: walkInSenderCity,
        origin_lat: walkInSenderLat ? Number(walkInSenderLat) : undefined,
        origin_lng: walkInSenderLng ? Number(walkInSenderLng) : undefined,
        destination_city: walkInRecipientCity,
        destination_lat: walkInRecipientLat ? Number(walkInRecipientLat) : undefined,
        destination_lng: walkInRecipientLng ? Number(walkInRecipientLng) : undefined,
        total_weight: Math.max(100, walkInWeightGram || 1000),
      })
      .then((res) => {
        if (!active) return;
        const match = (res.data || []).find((r) => r.service_code === selectedService.service_code) || res.data?.[0];
        setWalkInQuote(match ? { rate: match.rate, distance_km: match.distance_km, etd: match.etd } : null);
      })
      .catch(() => {
        if (active) setWalkInQuote(null);
      });

    return () => {
      active = false;
    };
  }, [
    activeSection,
    walkInServiceId,
    walkInSenderCity,
    walkInSenderLat,
    walkInSenderLng,
    walkInRecipientCity,
    walkInRecipientLat,
    walkInRecipientLng,
    walkInWeightGram,
    overview?.services,
  ]);

  const handleCreateWalkInShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    const serviceId = walkInServiceId || overview?.services?.[0]?.id;
    if (!serviceId) {
      toast.error('Layanan AnterIn Express belum tersedia.');
      return;
    }
    setSubmittingWalkIn(true);
    try {
      const res = await logisticsApi.createWalkInShipment({
        shipping_service_id: serviceId,
        sender_name: walkInSenderName.trim(),
        sender_phone: walkInSenderPhone.trim(),
        sender_city: walkInSenderCity.trim(),
        sender_address: walkInSenderAddress.trim(),
        sender_lat: walkInSenderLat ? Number(walkInSenderLat) : null,
        sender_lng: walkInSenderLng ? Number(walkInSenderLng) : null,
        recipient_name: walkInRecipientName.trim(),
        recipient_phone: walkInRecipientPhone.trim(),
        recipient_city: walkInRecipientCity.trim(),
        recipient_address: walkInRecipientAddress.trim(),
        recipient_lat: walkInRecipientLat ? Number(walkInRecipientLat) : null,
        recipient_lng: walkInRecipientLng ? Number(walkInRecipientLng) : null,
        weight_gram: Math.max(100, Number(walkInWeightGram) || 1000),
        package_notes: walkInNotes.trim() || undefined,
        is_paid: walkInIsPaid,
        courier_id: walkInCourierId ? Number(walkInCourierId) : null,
      });
      toast.success(
        `Resi Walk-In berhasil dibuat: ${res.data?.tracking_number || '-'} (${formatRupiah(res.data?.shipping_cost || 0)})`
      );
      setWalkInSenderName('');
      setWalkInSenderPhone('');
      setWalkInSenderAddress('');
      setWalkInRecipientName('');
      setWalkInRecipientPhone('');
      setWalkInRecipientAddress('');
      setWalkInNotes('');
      await loadLogisticsData();
      setActiveSection('shipments');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal membuat pengiriman walk-in.');
    } finally {
      setSubmittingWalkIn(false);
    }
  };

  const handleSelectProposalService = (code: 'reg' | 'sameday' | 'instant' | 'cargo') => {
    setProposalServiceCode(code);
    const matched = tariffRules.find((r) => r.service_code === code);
    if (matched) {
      setProposalBaseFee(matched.base_fee);
      setProposalPerKm(matched.per_km_rate);
      setProposalPerKg(matched.per_kg_rate);
      setProposalMinFee(matched.min_fee);
    }
  };

  const handleSubmitTariffProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposalReason.trim()) {
      toast.error('Isi alasan perubahan tarif untuk ditinjau tim Finance.');
      return;
    }
    setSubmittingProposal(true);
    try {
      await logisticsApi.proposeTariff({
        service_code: proposalServiceCode,
        base_fee: Number(proposalBaseFee),
        per_km_rate: Number(proposalPerKm),
        per_kg_rate: Number(proposalPerKg),
        min_fee: Number(proposalMinFee),
        reason: proposalReason.trim(),
      });
      toast.success('Usulan perubahan tarif berhasil dikirim ke Finance untuk persetujuan.');
      setProposalReason('');
      await loadLogisticsData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengirim usulan tarif.');
    } finally {
      setSubmittingProposal(false);
    }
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
      const parsedLat = statusCourierLat.trim() !== '' ? Number(statusCourierLat) : undefined;
      const parsedLng = statusCourierLng.trim() !== '' ? Number(statusCourierLng) : undefined;
      await logisticsApi.updateStatus(updateTarget.id, {
        event_code: eventCode,
        location: location.trim(),
        description: description.trim(),
        delivery_proof_note: proofNote.trim() || undefined,
        delivery_proof_image: proofImage || undefined,
        courier_lat: parsedLat !== undefined && !Number.isNaN(parsedLat) ? parsedLat : undefined,
        courier_lng: parsedLng !== undefined && !Number.isNaN(parsedLng) ? parsedLng : undefined,
      });
      toast.success('Status pengiriman, koordinat GPS & riwayat tracking diperbarui.');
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
      const matchType =
        shipmentTypeFilter === 'all' || (sh.shipment_type || 'marketplace') === shipmentTypeFilter;
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'unassigned' ? !sh.courier : sh.status === statusFilter);
      const matchSearch =
        !q ||
        (sh.tracking_number || '').toLowerCase().includes(q) ||
        (sh.seller_order_number || '').toLowerCase().includes(q) ||
        (sh.store_name || '').toLowerCase().includes(q) ||
        (sh.origin?.sender_name || '').toLowerCase().includes(q) ||
        (sh.destination?.recipient_name || '').toLowerCase().includes(q) ||
        (sh.destination?.city || '').toLowerCase().includes(q);
      return matchType && matchStatus && matchSearch;
    });
  }, [shipments, shipmentTypeFilter, statusFilter, searchQuery]);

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

              {isOperator && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveSection('walkin')}
                    className="text-left p-5 rounded-2xl bg-gradient-to-br from-rose-50 to-white border border-rose-200 hover:border-rose-400 transition-all shadow-2xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center">
                        <PackagePlus className="w-4 h-4" />
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10px] font-bold uppercase">
                        Loket AnterIn
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-ink-primary">
                      Kirim Paket Walk-In (Non-BeliIn)
                    </h3>
                    <p className="text-xs text-ink-secondary">
                      Input paket pelanggan langsung di kantor hub dengan GPS &amp; ongkir otomatis masuk kas Finance.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveSection('tariffs')}
                    className="text-left p-5 rounded-2xl bg-gradient-to-br from-amber-50 to-white border border-amber-200 hover:border-amber-400 transition-all shadow-2xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center">
                        <SlidersHorizontal className="w-4 h-4" />
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
                        Persetujuan Finance
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-ink-primary">
                      Atur Tarif Jarak &amp; Berat AnterIn
                    </h3>
                    <p className="text-xs text-ink-secondary">
                      Kelola tarif per km/kg &amp; ajukan perubahan tarif simulasi ongkir untuk disetujui tim Finance.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveSection('shipments')}
                    className="text-left p-5 rounded-2xl bg-gradient-to-br from-slate-50 to-white border border-slate-200 hover:border-slate-400 transition-all shadow-2xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-9 h-9 rounded-xl bg-slate-800 text-white flex items-center justify-center">
                        <Truck className="w-4 h-4" />
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-200 text-slate-700 text-[10px] font-bold uppercase">
                        {summary?.walk_in_count || 0} Walk-In
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-ink-primary">
                      Tugaskan Kurir &amp; Pantau GPS
                    </h3>
                    <p className="text-xs text-ink-secondary">
                      Assign armada kurir, pantau posisi GPS live di peta rute, dan verifikasi bukti pengantaran.
                    </p>
                  </button>
                </div>
              )}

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
                  <div className="flex flex-wrap items-center gap-2">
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

                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                      {[
                        { key: 'all' as const, label: 'Semua Tipe' },
                        { key: 'marketplace' as const, label: 'Order BeliIn' },
                        { key: 'walk_in' as const, label: 'Loket Walk-In' },
                      ].map((t) => (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => setShipmentTypeFilter(t.key)}
                          className={cn(
                            'px-2.5 py-1 rounded-lg transition-colors',
                            shipmentTypeFilter === t.key
                              ? 'bg-white text-ink-primary shadow-2xs font-bold'
                              : 'text-ink-secondary hover:text-ink-primary'
                          )}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isOperator && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setActiveSection('walkin')}
                        leftIcon={<PackagePlus className="w-3.5 h-3.5" />}
                        className="bg-rose-600 hover:bg-rose-700"
                      >
                        Kirim Paket Loket
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={loadLogisticsData}
                      leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                    >
                      Refresh
                    </Button>
                  </div>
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
                            {sh.shipment_type === 'walk_in' ? (
                              <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold uppercase">
                                Walk-In Loket
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 text-[10px] font-bold uppercase">
                                Order BeliIn
                              </span>
                            )}
                            {sh.service_name && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                                {sh.service_name}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-ink-secondary">
                            {sh.shipment_type === 'walk_in' ? (
                              <>
                                Ongkir Loket: <strong className="text-ink-primary">{formatRupiah(sh.shipping_cost || 0)}</strong>{' '}
                                ({sh.walk_in_payment_status === 'paid' ? 'Lunas ke Kas Finance' : 'Belum Bayar'}) •{' '}
                              </>
                            ) : (
                              <>
                                Order Toko: <strong className="font-mono">{sh.seller_order_number || '-'}</strong> •{' '}
                              </>
                            )}
                            Berat: <strong>{sh.weight_gram}g</strong>
                            {sh.courier_lat !== null && sh.courier_lat !== undefined && (
                              <> • <span className="text-emerald-700 font-semibold">GPS Kurir Live ({Number(sh.courier_lat).toFixed(4)}, {Number(sh.courier_lng).toFixed(4)})</span></>
                            )}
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
                            isLoading={pingingGpsId === sh.id}
                            onClick={() => handlePingLiveGps(sh)}
                            leftIcon={<Crosshair className="w-3.5 h-3.5 text-emerald-600" />}
                          >
                            Kirim GPS Saya
                          </Button>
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

          {/* ================= WALK-IN COUNTER SHIPPING (OPERATOR) ================= */}
          {activeSection === 'walkin' && isOperator && (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-7 shadow-card space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-extrabold text-ink-primary flex items-center gap-2">
                    <PackagePlus className="w-5 h-5 text-rose-600" />
                    <span>Input Paket Loket AnterIn Express (Walk-In Non-BeliIn)</span>
                  </h2>
                  <p className="text-xs text-ink-secondary mt-1">
                    Layani pelanggan umum yang datang langsung mengirim paket dari kantor/hub AnterIn. Ongkir otomatis dihitung berdasarkan jarak + berat dan masuk ke pembukuan Finance.
                  </p>
                </div>
                {walkInQuote && (
                  <div className="px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-right">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 block">
                      Estimasi Tarif AnterIn ({walkInQuote.distance_km ?? '-'} km)
                    </span>
                    <span className="text-lg font-black text-rose-700 tabular-nums">
                      {formatRupiah(walkInQuote.rate)}
                    </span>
                    <span className="text-[10px] text-rose-800 block">{walkInQuote.etd}</span>
                  </div>
                )}
              </div>

              <form onSubmit={handleCreateWalkInShipment} className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Sender Column */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-extrabold text-ink-primary uppercase tracking-wider">
                        1. Data Pengirim
                      </h3>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        isLoading={locatingSenderGps}
                        onClick={() => handleUseWalkInGps('sender')}
                        leftIcon={<Crosshair className="w-3.5 h-3.5" />}
                      >
                        Ambil GPS Loket/Pengirim
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={walkInSenderName}
                        onChange={(e) => setWalkInSenderName(e.target.value)}
                        placeholder="Nama pengirim *"
                        className="p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-rose-600"
                      />
                      <input
                        type="tel"
                        required
                        value={walkInSenderPhone}
                        onChange={(e) => setWalkInSenderPhone(e.target.value)}
                        placeholder="No. HP pengirim *"
                        className="p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-rose-600"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      value={walkInSenderCity}
                      onChange={(e) => setWalkInSenderCity(e.target.value)}
                      placeholder="Kota asal (Contoh: Jakarta Selatan) *"
                      className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-rose-600"
                    />
                    <textarea
                      rows={2}
                      required
                      value={walkInSenderAddress}
                      onChange={(e) => setWalkInSenderAddress(e.target.value)}
                      placeholder="Alamat lengkap asal / loket *"
                      className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-rose-600"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        step="0.000001"
                        value={walkInSenderLat}
                        onChange={(e) => setWalkInSenderLat(e.target.value)}
                        placeholder="Lat asal (opsional)"
                        className="p-2 text-[11px] font-mono rounded-xl border border-slate-200 bg-white"
                      />
                      <input
                        type="number"
                        step="0.000001"
                        value={walkInSenderLng}
                        onChange={(e) => setWalkInSenderLng(e.target.value)}
                        placeholder="Lng asal (opsional)"
                        className="p-2 text-[11px] font-mono rounded-xl border border-slate-200 bg-white"
                      />
                    </div>
                  </div>

                  {/* Recipient Column */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-extrabold text-ink-primary uppercase tracking-wider">
                        2. Data Penerima
                      </h3>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        isLoading={locatingRecipientGps}
                        onClick={() => handleUseWalkInGps('recipient')}
                        leftIcon={<Crosshair className="w-3.5 h-3.5" />}
                      >
                        Ambil GPS Penerima
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={walkInRecipientName}
                        onChange={(e) => setWalkInRecipientName(e.target.value)}
                        placeholder="Nama penerima *"
                        className="p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-rose-600"
                      />
                      <input
                        type="tel"
                        required
                        value={walkInRecipientPhone}
                        onChange={(e) => setWalkInRecipientPhone(e.target.value)}
                        placeholder="No. HP penerima *"
                        className="p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-rose-600"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      value={walkInRecipientCity}
                      onChange={(e) => setWalkInRecipientCity(e.target.value)}
                      placeholder="Kota tujuan (Contoh: Bandung / Surabaya) *"
                      className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-rose-600"
                    />
                    <textarea
                      rows={2}
                      required
                      value={walkInRecipientAddress}
                      onChange={(e) => setWalkInRecipientAddress(e.target.value)}
                      placeholder="Alamat lengkap penerima *"
                      className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-rose-600"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        step="0.000001"
                        value={walkInRecipientLat}
                        onChange={(e) => setWalkInRecipientLat(e.target.value)}
                        placeholder="Lat tujuan (opsional)"
                        className="p-2 text-[11px] font-mono rounded-xl border border-slate-200 bg-white"
                      />
                      <input
                        type="number"
                        step="0.000001"
                        value={walkInRecipientLng}
                        onChange={(e) => setWalkInRecipientLng(e.target.value)}
                        placeholder="Lng tujuan (opsional)"
                        className="p-2 text-[11px] font-mono rounded-xl border border-slate-200 bg-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Service, Weight, Courier & Payment */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-ink-primary block mb-1">
                      Layanan AnterIn *
                    </label>
                    <select
                      value={walkInServiceId}
                      onChange={(e) => setWalkInServiceId(Number(e.target.value))}
                      className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-rose-600"
                    >
                      {(overview?.services || []).map((svc) => (
                        <option key={svc.id} value={svc.id}>
                          {svc.service_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-ink-primary block mb-1">
                      Berat Paket (gram) *
                    </label>
                    <input
                      type="number"
                      min={100}
                      max={100000}
                      step={100}
                      required
                      value={walkInWeightGram}
                      onChange={(e) => setWalkInWeightGram(Number(e.target.value) || 500)}
                      className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-rose-600"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-ink-primary block mb-1">
                      Langsung Tugaskan Kurir (Opsional)
                    </label>
                    <select
                      value={walkInCourierId}
                      onChange={(e) => setWalkInCourierId(e.target.value)}
                      className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-rose-600"
                    >
                      <option value="">Tugaskan Nanti</option>
                      {overview?.couriers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.active_shipments_count} aktif)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-ink-primary block mb-1">
                      Isi / Catatan Paket
                    </label>
                    <input
                      type="text"
                      value={walkInNotes}
                      onChange={(e) => setWalkInNotes(e.target.value)}
                      placeholder="Dokumen, pecah belah, dll."
                      className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-rose-600"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-primary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={walkInIsPaid}
                      onChange={(e) => setWalkInIsPaid(e.target.checked)}
                      className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                    />
                    <Wallet className="w-4 h-4 text-emerald-600" />
                    <span>Ongkir sudah dibayar tunai/QRIS di loket (otomatis catat kas Finance)</span>
                  </label>

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={submittingWalkIn}
                    leftIcon={<PackagePlus className="w-4 h-4" />}
                    className="bg-rose-600 hover:bg-rose-700"
                  >
                    Terbitkan Resi Walk-In
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* ================= OPERATOR TARIFF GOVERNANCE ================= */}
          {activeSection === 'tariffs' && isOperator && (
            <div className="space-y-6">
              {/* Active Tariffs */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-4">
                <div>
                  <h2 className="text-base font-extrabold text-ink-primary flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-rose-600" />
                    <span>Tarif Resmi AnterIn Express Saat Ini (Jarak + Berat)</span>
                  </h2>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Rumus: Biaya Dasar + (Jarak Haversine km × Tarif/km) + ((kg − 1) × Tarif/kg tambahan), minimal sesuai Min. Ongkir.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {tariffRules.map((rule) => (
                    <div
                      key={rule.service_code}
                      className="p-4 rounded-xl bg-slate-50 border border-slate-200/90 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <strong className="text-ink-primary">{rule.service_name}</strong>
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-mono font-bold uppercase">
                          {rule.service_code}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-secondary">Base: <strong className="text-ink-primary">{formatRupiah(rule.base_fee)}</strong></p>
                      <p className="text-[11px] text-ink-secondary">Per km: <strong className="text-ink-primary">{formatRupiah(rule.per_km_rate)}/km</strong></p>
                      <p className="text-[11px] text-ink-secondary">Per kg: <strong className="text-ink-primary">{formatRupiah(rule.per_kg_rate)}/kg</strong></p>
                      <p className="text-[11px] text-ink-secondary">Min: <strong className="text-emerald-700">{formatRupiah(rule.min_fee)}</strong></p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Propose Tariff Form */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-4">
                <div>
                  <h3 className="text-sm font-extrabold text-ink-primary">
                    Ajukan Perubahan Tarif ke Tim Finance
                  </h3>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Sesuai kebijakan tata kelola, perubahan tarif simulasi dan ongkos kirim dari Operator harus mendapat persetujuan tim Finance sebelum berlaku.
                  </p>
                </div>

                <form onSubmit={handleSubmitTariffProposal} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-ink-primary block mb-1">
                        Layanan
                      </label>
                      <select
                        value={proposalServiceCode}
                        onChange={(e) => handleSelectProposalService(e.target.value as any)}
                        className="w-full p-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-semibold"
                      >
                        <option value="reg">AnterIn Regular (reg)</option>
                        <option value="sameday">AnterIn Same Day (sameday)</option>
                        <option value="instant">AnterIn Instant (instant)</option>
                        <option value="cargo">AnterIn Cargo (cargo)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-primary block mb-1">
                        Biaya Dasar (Rp)
                      </label>
                      <input
                        type="number"
                        min={1000}
                        step={500}
                        required
                        value={proposalBaseFee}
                        onChange={(e) => setProposalBaseFee(Number(e.target.value) || 0)}
                        className="w-full p-2 text-xs rounded-xl border border-slate-200 bg-slate-50 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-primary block mb-1">
                        Tarif per km (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={50}
                        required
                        value={proposalPerKm}
                        onChange={(e) => setProposalPerKm(Number(e.target.value) || 0)}
                        className="w-full p-2 text-xs rounded-xl border border-slate-200 bg-slate-50 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-primary block mb-1">
                        Tarif per kg (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={500}
                        required
                        value={proposalPerKg}
                        onChange={(e) => setProposalPerKg(Number(e.target.value) || 0)}
                        className="w-full p-2 text-xs rounded-xl border border-slate-200 bg-slate-50 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-primary block mb-1">
                        Minimum Ongkir (Rp)
                      </label>
                      <input
                        type="number"
                        min={1000}
                        step={500}
                        required
                        value={proposalMinFee}
                        onChange={(e) => setProposalMinFee(Number(e.target.value) || 0)}
                        className="w-full p-2 text-xs rounded-xl border border-slate-200 bg-slate-50 tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      required
                      value={proposalReason}
                      onChange={(e) => setProposalReason(e.target.value)}
                      placeholder="Alasan penyesuaian tarif (misal: Kenaikan tarif tol & operasional kurir antar kota)..."
                      className="flex-1 p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-rose-600"
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      isLoading={submittingProposal}
                      leftIcon={<Send className="w-3.5 h-3.5" />}
                      className="bg-rose-600 hover:bg-rose-700 shrink-0"
                    >
                      Kirim Usulan ke Finance
                    </Button>
                  </div>
                </form>
              </div>

              {/* Proposal History */}
              <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-card">
                <div className="px-5 py-4 border-b border-slate-100">
                  <h3 className="text-sm font-extrabold text-ink-primary">
                    Riwayat Usulan Tarif &amp; Status Persetujuan Finance
                  </h3>
                </div>
                {tariffProposals.length === 0 ? (
                  <div className="p-6 text-center text-xs text-ink-secondary">
                    Belum ada usulan perubahan tarif yang diajukan.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {tariffProposals.map((p) => (
                      <div key={p.id} className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <strong className="text-ink-primary">{p.service_name}</strong>
                            <span
                              className={cn(
                                'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                                p.status === 'approved'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : p.status === 'rejected'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-amber-100 text-amber-800'
                              )}
                            >
                              {p.status === 'approved'
                                ? 'Disetujui Finance'
                                : p.status === 'rejected'
                                ? 'Ditolak'
                                : 'Menunggu Finance'}
                            </span>
                          </div>
                          <p className="text-[11px] text-ink-secondary">
                            Base {formatRupiah(p.base_fee)} • {formatRupiah(p.per_km_rate)}/km •{' '}
                            {formatRupiah(p.per_kg_rate)}/kg • Min {formatRupiah(p.min_fee)}
                          </p>
                          <p className="text-[11px] text-ink-primary">Alasan: {p.reason}</p>
                          {p.review_note && (
                            <p className="text-[11px] text-slate-600">
                              Catatan {p.reviewed_by_name || 'Finance'}: <strong>{p.review_note}</strong>
                            </p>
                          )}
                        </div>
                        <span className="text-[11px] text-ink-secondary">
                          {p.created_at ? formatDate(p.created_at) : '-'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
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
                            originLat={activeSh.origin?.latitude}
                            originLng={activeSh.origin?.longitude}
                            destinationCity={activeSh.destination?.city}
                            destinationAddress={
                              activeSh.destination?.address_line ||
                              activeSh.destination?.full_address
                            }
                            destinationLat={activeSh.destination?.latitude}
                            destinationLng={activeSh.destination?.longitude}
                            courierLat={activeSh.courier_lat}
                            courierLng={activeSh.courier_lng}
                            courierLocationUpdatedAt={activeSh.courier_location_updated_at}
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
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-xs font-semibold text-ink-primary">
                Lokasi Saat Ini <span className="text-rose-500">*</span>
              </label>
              <Button
                type="button"
                variant="outline"
                size="xs"
                isLoading={locatingStatusGps}
                onClick={handleCaptureStatusGps}
                leftIcon={<Crosshair className="w-3.5 h-3.5" />}
              >
                Ambil GPS Lokasi Sekarang
              </Button>
            </div>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-rose-600"
            />
            {statusCourierLat && statusCourierLng && (
              <p className="text-[11px] font-mono text-emerald-700 mt-1">
                GPS terekam: {statusCourierLat}, {statusCourierLng}
                {statusGpsAccuracy !== null ? ` (±${statusGpsAccuracy}m)` : ''}
              </p>
            )}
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
            originLat={mapModalTarget.origin?.latitude}
            originLng={mapModalTarget.origin?.longitude}
            destinationCity={mapModalTarget.destination?.city}
            destinationAddress={
              mapModalTarget.destination?.address_line ||
              mapModalTarget.destination?.full_address
            }
            destinationLat={mapModalTarget.destination?.latitude}
            destinationLng={mapModalTarget.destination?.longitude}
            courierLat={mapModalTarget.courier_lat}
            courierLng={mapModalTarget.courier_lng}
            courierLocationUpdatedAt={mapModalTarget.courier_location_updated_at}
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
