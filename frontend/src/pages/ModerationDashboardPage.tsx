import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  MessageSquareWarning,
  Scale,
  ShieldAlert,
  Archive,
  RotateCcw,
  Star,
  EyeOff,
  Eye,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import {
  moderationApi,
  ModerationOverviewResponse,
  ModerationProductItem,
  ModerationReviewItem,
} from '../api/moderation';
import { RETURN_REASON_LABELS, RETURN_STATUS_LABELS } from '../api/returns';
import { GlobalReturnPolicy, ReturnRequestItem } from '../types';
import { useAuthStore } from '../store/authStore';
import { formatDate, formatRupiah } from '../utils/formatters';
import { resolveMediaUrl } from '../utils/media';
import { ModerationLayout, ModerationSection } from '../components/moderation/ModerationLayout';
import { ChatWorkspace } from '../components/chat/ChatWorkspace';
import { InternalCommsPanel } from '../components/common/InternalCommsPanel';
import { Button, EmptyState, Modal, Skeleton, useToast, cn } from '../components/ui';

export const ModerationDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuthStore();
  const toast = useToast();

  const hasAccess = !!(
    user?.roles?.includes('moderator') || user?.roles?.includes('admin')
  );

  const [activeSection, setActiveSection] = useState<ModerationSection>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState<ModerationOverviewResponse | null>(null);
  const [products, setProducts] = useState<ModerationProductItem[]>([]);
  const [reviews, setReviews] = useState<ModerationReviewItem[]>([]);
  const [disputes, setDisputes] = useState<ReturnRequestItem[]>([]);

  const [productFilter, setProductFilter] = useState<string>('all');
  const [reviewFilter, setReviewFilter] = useState<string>('all');
  const [disputeFilter, setDisputeFilter] = useState<string>('all');

  // Product Archive Reason Modal
  const [archiveTarget, setArchiveTarget] = useState<ModerationProductItem | null>(null);
  const [archiveReason, setArchiveReason] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  // Dispute Escalate Modal
  const [disputeTarget, setDisputeTarget] = useState<ReturnRequestItem | null>(null);
  const [disputeMode, setDisputeMode] = useState<'verify' | 'escalate'>('verify');
  const [disputeDecision, setDisputeDecision] = useState<'approve' | 'reject' | 'escalate_refund' | 'close'>('approve');
  const [moderatorNote, setModeratorNote] = useState('');
  const [resolvingDispute, setResolvingDispute] = useState(false);

  // Global Return Policy
  const [returnPolicy, setReturnPolicy] = useState<GlobalReturnPolicy | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ovRes, prRes, rvRes, dsRes, polRes] = await Promise.allSettled([
        moderationApi.getOverview(),
        moderationApi.getProducts(),
        moderationApi.getReviews(),
        moderationApi.getDisputes(),
        moderationApi.getReturnPolicy(),
      ]);

      if (ovRes.status === 'fulfilled') setOverview(ovRes.value.data);
      if (prRes.status === 'fulfilled') setProducts(prRes.value.data || []);
      if (rvRes.status === 'fulfilled') setReviews(rvRes.value.data || []);
      if (dsRes.status === 'fulfilled') setDisputes(dsRes.value.data || []);
      if (polRes.status === 'fulfilled') setReturnPolicy(polRes.value.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login?redirect=/moderation');
      return;
    }
    if (!hasAccess) {
      setLoading(false);
      return;
    }
    loadData();
  }, [isAuthenticated, hasAccess, navigate]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleArchiveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!archiveTarget) return;
    setBusyId(archiveTarget.id);
    try {
      await moderationApi.updateProductStatus(
        archiveTarget.id,
        'archived',
        archiveReason.trim() || undefined
      );
      toast.success(`Produk "${archiveTarget.name}" diturunkan (archived).`);
      setArchiveTarget(null);
      setArchiveReason('');
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memoderasi produk.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRestoreProduct = async (prod: ModerationProductItem) => {
    setBusyId(prod.id);
    try {
      await moderationApi.updateProductStatus(prod.id, 'published');
      toast.success(`Produk "${prod.name}" dipublikasikan kembali.`);
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memulihkan produk.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleReview = async (rev: ModerationReviewItem) => {
    const next = rev.status === 'published' ? 'hidden' : 'published';
    setBusyId(rev.id);
    try {
      await moderationApi.updateReviewStatus(rev.id, next);
      toast.success(
        next === 'hidden'
          ? 'Ulasan disembunyikan dari publik.'
          : 'Ulasan dipublikasikan kembali.'
      );
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memperbarui status ulasan.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeTarget) return;
    setResolvingDispute(true);
    try {
      if (disputeMode === 'verify') {
        const decision = disputeDecision === 'reject' ? 'reject' : 'approve';
        await moderationApi.verifyReturn(disputeTarget.id, {
          decision,
          moderator_note: moderatorNote.trim(),
        });
        toast.success(
          decision === 'approve'
            ? 'Retur lolos verifikasi standar & diteruskan ke Toko/Seller.'
            : 'Retur ditolak karena tidak memenuhi standar aplikasi.'
        );
      } else {
        const decision = disputeDecision === 'close' ? 'close' : 'escalate_refund';
        await moderationApi.resolveDispute(disputeTarget.id, {
          decision,
          moderator_note: moderatorNote.trim(),
        });
        toast.success(
          decision === 'escalate_refund'
            ? 'Sengketa dieskalasi ke tim Finance untuk refund.'
            : 'Sengketa retur ditutup.'
        );
      }
      setDisputeTarget(null);
      setModeratorNote('');
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memproses keputusan retur.');
    } finally {
      setResolvingDispute(false);
    }
  };

  const handleSaveGlobalReturnPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnPolicy) return;
    setSavingPolicy(true);
    try {
      const res = await moderationApi.updateReturnPolicy({
        min_return_window_days: Number(returnPolicy.min_return_window_days) || 3,
        max_return_window_days: Number(returnPolicy.max_return_window_days) || 14,
        require_evidence_image: !!returnPolicy.require_evidence_image,
        allowed_reason_codes: returnPolicy.allowed_reason_codes?.length
          ? returnPolicy.allowed_reason_codes
          : ['damaged', 'wrong_item', 'not_as_described', 'missing_parts', 'other'],
        policy_guidelines: returnPolicy.policy_guidelines,
      });
      setReturnPolicy(res.data);
      toast.success('Standar retur global aplikasi berhasil disimpan.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menyimpan standar retur global.');
    } finally {
      setSavingPolicy(false);
    }
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (productFilter !== 'all' && p.status !== productFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.store_name.toLowerCase().includes(q) ||
          p.category_name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, productFilter, searchQuery]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (reviewFilter !== 'all' && r.status !== reviewFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.product_name.toLowerCase().includes(q) ||
          r.buyer_name.toLowerCase().includes(q) ||
          (r.comment || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [reviews, reviewFilter, searchQuery]);

  const filteredDisputes = useMemo(() => {
    return disputes.filter((d) => {
      if (disputeFilter !== 'all' && d.status !== disputeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          d.return_number.toLowerCase().includes(q) ||
          (d.order_number || '').toLowerCase().includes(q) ||
          (d.store_name || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [disputes, disputeFilter, searchQuery]);

  if (!isAuthenticated) return null;

  if (!hasAccess) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4 shadow-card">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-extrabold text-ink-primary">Akses Khusus Moderator</h2>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Panel Moderasi hanya dapat diakses oleh akun dengan role{' '}
            <strong>Moderator</strong> atau <strong>Admin</strong>.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link
              to="/"
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-ink-primary hover:bg-slate-50"
            >
              Ke Beranda
            </Link>
            <Link
              to="/login"
              className="px-4 py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold hover:bg-indigo-800"
            >
              Ganti Akun
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const summary = overview?.summary;

  return (
    <ModerationLayout
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      user={user}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      disputedCount={summary?.disputed_returns || 0}
      onLogout={handleLogout}
    >
      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-28 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      ) : (
        <>
          {/* ================= OVERVIEW ================= */}
          {activeSection === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">
                      Produk Katalog Aktif
                    </span>
                    <ShoppingBag className="w-4 h-4 text-brand-600" />
                  </div>
                  <p className="text-2xl font-black text-ink-primary">
                    {summary?.published_products || 0}
                  </p>
                  <p className="text-[11px] text-ink-secondary">
                    Diarsipkan / Takedown:{' '}
                    <strong className="text-rose-600">{summary?.archived_products || 0}</strong>
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">
                      Ulasan Terbit
                    </span>
                    <MessageSquareWarning className="w-4 h-4 text-indigo-600" />
                  </div>
                  <p className="text-2xl font-black text-ink-primary">
                    {summary?.published_reviews || 0}
                  </p>
                  <p className="text-[11px] text-ink-secondary">
                    Disembunyikan:{' '}
                    <strong className="text-amber-700">{summary?.hidden_reviews || 0}</strong>
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">
                      Sengketa / Retur Terbuka
                    </span>
                    <Scale className="w-4 h-4 text-amber-600" />
                  </div>
                  <p className="text-2xl font-black text-amber-700">
                    {summary?.disputed_returns || 0}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSection('disputes')}
                    className="text-[11px] font-bold text-indigo-700 hover:underline"
                  >
                    Tinjau Sengketa Retur →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= PRODUCTS MODERATION ================= */}
          {activeSection === 'products' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: 'Semua Status' },
                  { id: 'published', label: 'Aktif (Published)' },
                  { id: 'archived', label: 'Ditinjau / Takedown' },
                  { id: 'draft', label: 'Draft' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setProductFilter(tab.id)}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors',
                      productFilter === tab.id
                        ? 'bg-indigo-700 text-white border-indigo-700'
                        : 'bg-white text-ink-secondary border-slate-200 hover:bg-slate-50'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {filteredProducts.length === 0 ? (
                <EmptyState
                  icon={<ShoppingBag className="w-6 h-6" />}
                  title="Tidak Ada Produk"
                  description="Belum ada produk yang cocok dengan filter pencarian."
                />
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-ink-secondary uppercase text-[10px] font-bold tracking-wider">
                        <tr>
                          <th className="px-4 py-3">Produk</th>
                          <th className="px-4 py-3">Toko</th>
                          <th className="px-4 py-3 text-right">Harga Mulai</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Aksi Moderasi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredProducts.map((prod) => (
                          <tr key={prod.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0">
                                  {prod.primary_image && (
                                    <img
                                      src={resolveMediaUrl(prod.primary_image)}
                                      alt={prod.name}
                                      className="w-full h-full object-cover"
                                    />
                                  )}
                                </div>
                                <div>
                                  <p className="font-bold text-ink-primary line-clamp-1 max-w-xs">
                                    {prod.name}
                                  </p>
                                  <p className="text-[11px] text-ink-secondary">
                                    {prod.category_name}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-ink-primary font-semibold">
                              {prod.store_name}
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-ink-primary">
                              {formatRupiah(prod.min_price)}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={cn(
                                  'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                                  prod.status === 'published'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : prod.status === 'archived'
                                    ? 'bg-rose-50 text-rose-700'
                                    : 'bg-amber-50 text-amber-700'
                                )}
                              >
                                {prod.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              {prod.status === 'published' ? (
                                <Button
                                  type="button"
                                  variant="danger"
                                  size="xs"
                                  leftIcon={<Archive className="w-3.5 h-3.5" />}
                                  onClick={() => {
                                    setArchiveTarget(prod);
                                    setArchiveReason('');
                                  }}
                                >
                                  Takedown
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="xs"
                                  isLoading={busyId === prod.id}
                                  leftIcon={<CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                                  onClick={() => handleRestoreProduct(prod)}
                                >
                                  Pulihkan
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= REVIEWS MODERATION ================= */}
          {activeSection === 'reviews' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: 'Semua Ulasan' },
                  { id: 'published', label: 'Ditampilkan' },
                  { id: 'hidden', label: 'Disembunyikan' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setReviewFilter(tab.id)}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors',
                      reviewFilter === tab.id
                        ? 'bg-indigo-700 text-white border-indigo-700'
                        : 'bg-white text-ink-secondary border-slate-200 hover:bg-slate-50'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {filteredReviews.length === 0 ? (
                <EmptyState
                  icon={<MessageSquareWarning className="w-6 h-6" />}
                  title="Belum Ada Ulasan"
                  description="Ulasan pembeli akan tampil di sini untuk pengawasan kualitas."
                />
              ) : (
                <div className="space-y-3">
                  {filteredReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-ink-primary">{rev.product_name}</p>
                          <p className="text-[11px] text-ink-secondary">
                            Toko: <strong>{rev.store_name}</strong> • Pembeli:{' '}
                            <strong>{rev.buyer_name}</strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={cn(
                                  'w-3.5 h-3.5',
                                  s <= rev.rating
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-200'
                                )}
                              />
                            ))}
                          </div>
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                              rev.status === 'published'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            )}
                          >
                            {rev.status === 'published' ? 'Tayang' : 'Disembunyikan'}
                          </span>
                        </div>
                      </div>

                      {rev.comment && <p className="text-xs text-ink-primary">{rev.comment}</p>}

                      <div className="flex justify-end pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          isLoading={busyId === rev.id}
                          leftIcon={
                            rev.status === 'published' ? (
                              <EyeOff className="w-3.5 h-3.5 text-rose-600" />
                            ) : (
                              <Eye className="w-3.5 h-3.5 text-emerald-600" />
                            )
                          }
                          onClick={() => handleToggleReview(rev)}
                        >
                          {rev.status === 'published' ? 'Sembunyikan Ulasan' : 'Tampilkan Ulasan'}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================= DISPUTES & RETURN GATEKEEPER ================= */}
          {activeSection === 'disputes' && (
            <div className="space-y-5">
              {returnPolicy && (
                <form
                  onSubmit={handleSaveGlobalReturnPolicy}
                  className="bg-white rounded-2xl border border-indigo-200/80 p-5 shadow-card space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="text-sm font-extrabold text-ink-primary">
                        Standar Retur Global Platform BeliIn
                      </h3>
                      <p className="text-xs text-ink-secondary">
                        Menjadi acuan verifikasi Moderator &amp; batas minimum yang wajib dipatuhi standar retur per produk Seller.
                      </p>
                    </div>
                    <Button type="submit" variant="primary" size="sm" isLoading={savingPolicy} className="bg-indigo-700 hover:bg-indigo-800">
                      Simpan Standar Retur
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="font-semibold block mb-1">Minimal Hari Retur</label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={returnPolicy.min_return_window_days}
                        onChange={(e) =>
                          setReturnPolicy({ ...returnPolicy, min_return_window_days: Number(e.target.value) || 1 })
                        }
                        className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Maksimal Hari Retur Produk</label>
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={returnPolicy.max_return_window_days}
                        onChange={(e) =>
                          setReturnPolicy({ ...returnPolicy, max_return_window_days: Number(e.target.value) || 14 })
                        }
                        className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50"
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={returnPolicy.require_evidence_image}
                          onChange={(e) =>
                            setReturnPolicy({ ...returnPolicy, require_evidence_image: e.target.checked })
                          }
                          className="rounded text-indigo-700"
                        />
                        <span>Wajib Unggah Foto Bukti Kendala</span>
                      </label>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold block mb-1">Pedoman Standar Retur Aplikasi</label>
                    <textarea
                      rows={2}
                      required
                      minLength={10}
                      value={returnPolicy.policy_guidelines}
                      onChange={(e) => setReturnPolicy({ ...returnPolicy, policy_guidelines: e.target.value })}
                      className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50"
                    />
                  </div>
                </form>
              )}

              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: 'Semua Retur' },
                  { id: 'requested', label: 'Perlu Cek Standar Moderator' },
                  { id: 'moderator_approved', label: 'Lolos Moderator (Menunggu Toko)' },
                  { id: 'seller_rejected', label: 'Ditolak Toko (Perlu Mediasi)' },
                  { id: 'seller_approved', label: 'Disetujui Toko (Ke Finance)' },
                  { id: 'moderator_rejected', label: 'Ditolak Moderator' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDisputeFilter(tab.id)}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors',
                      disputeFilter === tab.id
                        ? 'bg-indigo-700 text-white border-indigo-700'
                        : 'bg-white text-ink-secondary border-slate-200 hover:bg-slate-50'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {filteredDisputes.length === 0 ? (
                <EmptyState
                  icon={<RotateCcw className="w-6 h-6" />}
                  title="Belum Ada Sengketa Retur"
                  description="Sengketa retur antara pembeli dan toko akan muncul di sini."
                />
              ) : (
                <div className="space-y-3">
                  {filteredDisputes.map((ret) => {
                    const meta = RETURN_STATUS_LABELS[ret.status] || {
                      label: ret.status,
                      tone: 'bg-slate-100 text-slate-700 border-slate-200',
                    };
                    const canVerify = ret.status === 'requested';
                    const canMediate = ret.status === 'seller_rejected';

                    return (
                      <div
                        key={ret.id}
                        className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono font-extrabold text-ink-primary">
                                {ret.return_number}
                              </span>
                              <span className="text-xs text-ink-secondary">
                                • {ret.order_number}
                              </span>
                            </div>
                            <p className="text-[11px] text-ink-secondary mt-0.5">
                              Toko: <strong className="text-ink-primary">{ret.store_name}</strong> •
                              Pembeli: <strong className="text-ink-primary">{ret.buyer_name}</strong> •{' '}
                              {ret.created_at ? formatDate(ret.created_at) : '-'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-indigo-700">
                              {formatRupiah(ret.refund_amount)}
                            </span>
                            <span
                              className={cn(
                                'px-2.5 py-0.5 rounded-md border text-[11px] font-bold',
                                meta.tone
                              )}
                            >
                              {meta.label}
                            </span>
                          </div>
                        </div>

                        <div className="text-xs space-y-1.5">
                          <p className="text-ink-secondary">
                            Alasan:{' '}
                            <strong className="text-ink-primary">
                              {RETURN_REASON_LABELS[ret.reason_code] || ret.reason_code}
                            </strong>
                          </p>
                          <p className="text-ink-primary">{ret.reason_detail}</p>
                          {ret.evidence_image && (
                            <a
                              href={resolveMediaUrl(ret.evidence_image)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-600 underline"
                            >
                              <span>Lihat Bukti Foto</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {ret.product_return_policies && ret.product_return_policies.length > 0 && (
                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] space-y-1">
                              <span className="font-bold text-ink-primary block">Standar Retur Produk:</span>
                              {ret.product_return_policies.map((pp, idx) => (
                                <p key={idx} className="text-ink-secondary">
                                  • <strong>{pp.product_name}</strong>: Batas{' '}
                                  {pp.return_window_days ?? returnPolicy?.min_return_window_days ?? 3} hari
                                  {pp.return_policy_note ? ` (${pp.return_policy_note})` : ''}
                                </p>
                              ))}
                            </div>
                          )}
                          {ret.moderator_note && (
                            <p className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200/80 text-[11px] text-indigo-800">
                              Verifikasi Moderator ({ret.moderator_name || 'Moderator'}): {ret.moderator_note}
                            </p>
                          )}
                          {ret.seller_note && (
                            <p className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-ink-secondary">
                              Catatan Toko / Mediasi: {ret.seller_note}
                            </p>
                          )}
                        </div>

                        {canVerify && (
                          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() => {
                                setDisputeTarget(ret);
                                setDisputeMode('verify');
                                setDisputeDecision('reject');
                                setModeratorNote('');
                              }}
                            >
                              Tolak (Tidak Sesuai Standar)
                            </Button>
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                setDisputeTarget(ret);
                                setDisputeMode('verify');
                                setDisputeDecision('approve');
                                setModeratorNote('Bukti & alasan retur memenuhi standar aplikasi serta standar produk. Diteruskan ke Seller.');
                              }}
                              className="bg-indigo-700 hover:bg-indigo-800"
                            >
                              Lolos Standar (Teruskan ke Toko)
                            </Button>
                          </div>
                        )}

                        {canMediate && (
                          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setDisputeTarget(ret);
                                setDisputeMode('escalate');
                                setDisputeDecision('close');
                                setModeratorNote('');
                              }}
                            >
                              Tutup Sengketa
                            </Button>
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                setDisputeTarget(ret);
                                setDisputeMode('escalate');
                                setDisputeDecision('escalate_refund');
                                setModeratorNote('Bukti pembeli valid. Eskalasi ke tim Finance untuk pencairan refund.');
                              }}
                            >
                              Eskalasi Refund ke Finance
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeSection === 'support_chat' && (
            <ChatWorkspace
              scope="moderator"
              emptyTitle="Belum Ada Tiket Help Center"
              emptyDescription="Live chat dari pengguna di halaman Help Center akan tampil dan dapat dibalas langsung di sini."
            />
          )}

          {activeSection === 'internal_comms' && <InternalCommsPanel />}
        </>
      )}

      {/* Archive Product Modal */}
      <Modal
        isOpen={!!archiveTarget}
        onClose={() => setArchiveTarget(null)}
        title="Turunkan Produk (Takedown)"
        description={archiveTarget?.name}
        size="md"
      >
        <form onSubmit={handleArchiveProduct} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1.5">
              Alasan Penurunan Produk
            </label>
            <textarea
              rows={3}
              required
              value={archiveReason}
              onChange={(e) => setArchiveReason(e.target.value)}
              placeholder="Contoh: Produk mengandung klaim menyesatkan atau melanggar kebijakan marketplace..."
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="md" onClick={() => setArchiveTarget(null)}>
              Batal
            </Button>
            <Button type="submit" variant="danger" size="md" isLoading={busyId === archiveTarget?.id}>
              Arsipkan Produk
            </Button>
          </div>
        </form>
      </Modal>

      {/* Resolve Dispute Modal */}
      <Modal
        isOpen={!!disputeTarget}
        onClose={() => setDisputeTarget(null)}
        title={
          disputeMode === 'verify'
            ? disputeDecision === 'approve'
              ? 'Loloskan Standar Retur ke Toko'
              : 'Tolak Pengajuan Retur (Tidak Sesuai Standar)'
            : disputeDecision === 'escalate_refund'
            ? 'Eskalasi Refund ke Finance'
            : 'Tutup Sengketa Retur'
        }
        description={disputeTarget?.return_number}
        size="md"
      >
        <form onSubmit={handleResolveDispute} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1.5">
              Catatan Keputusan Moderator (Min. 5 karakter)
            </label>
            <textarea
              rows={3}
              required
              minLength={5}
              value={moderatorNote}
              onChange={(e) => setModeratorNote(e.target.value)}
              placeholder="Tuliskan hasil verifikasi bukti terhadap standar aplikasi/produk..."
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="md" onClick={() => setDisputeTarget(null)}>
              Batal
            </Button>
            <Button
              type="submit"
              variant={disputeDecision === 'approve' || disputeDecision === 'escalate_refund' ? 'primary' : 'danger'}
              size="md"
              isLoading={resolvingDispute}
            >
              {disputeMode === 'verify'
                ? disputeDecision === 'approve'
                  ? 'Lolos Standar & Kirim ke Toko'
                  : 'Tolak Pengajuan'
                : disputeDecision === 'escalate_refund'
                ? 'Setujui & Teruskan ke Finance'
                : 'Tutup Sengketa'}
            </Button>
          </div>
        </form>
      </Modal>
    </ModerationLayout>
  );
};
