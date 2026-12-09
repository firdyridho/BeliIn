import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Wallet,
  TrendingUp,
  RotateCcw,
  Banknote,
  BookOpen,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  XCircle,
  ExternalLink,
} from 'lucide-react';
import {
  financeApi,
  FinanceLedgerItem,
  FinanceOverviewResponse,
  FinancePayoutItem,
} from '../api/finance';
import { RETURN_REASON_LABELS, RETURN_STATUS_LABELS } from '../api/returns';
import { ReturnRequestItem } from '../types';
import { useAuthStore } from '../store/authStore';
import { formatDate, formatRupiah } from '../utils/formatters';
import { resolveMediaUrl } from '../utils/media';
import { FinanceLayout, FinanceSection } from '../components/finance/FinanceLayout';
import { Button, EmptyState, Modal, Skeleton, useToast, cn } from '../components/ui';

const ENTRY_TYPE_LABELS: Record<string, string> = {
  payment_received: 'Pembayaran Masuk',
  commission_fee: 'Komisi Platform',
  seller_payout: 'Pencairan Seller',
  refund: 'Refund Pembeli',
};

export const FinanceDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuthStore();
  const toast = useToast();

  const hasAccess = !!(
    user?.roles?.includes('finance') || user?.roles?.includes('admin')
  );

  const [activeSection, setActiveSection] = useState<FinanceSection>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState<FinanceOverviewResponse | null>(null);
  const [returnsList, setReturnsList] = useState<ReturnRequestItem[]>([]);
  const [ledgerList, setLedgerList] = useState<FinanceLedgerItem[]>([]);
  const [payoutsList, setPayoutsList] = useState<FinancePayoutItem[]>([]);

  const [returnStatusFilter, setReturnStatusFilter] = useState<string>('all');
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<string>('all');

  // Resolve Return Modal
  const [resolveTarget, setResolveTarget] = useState<ReturnRequestItem | null>(null);
  const [resolveAction, setResolveAction] = useState<'refund' | 'reject'>('refund');
  const [financeNote, setFinanceNote] = useState('');
  const [resolving, setResolving] = useState(false);

  const loadFinanceData = async () => {
    setLoading(true);
    try {
      const [ovRes, retRes, ledRes, payRes] = await Promise.allSettled([
        financeApi.getOverview(),
        financeApi.getReturns(),
        financeApi.getLedger(),
        financeApi.getPayouts(),
      ]);

      if (ovRes.status === 'fulfilled') setOverview(ovRes.value.data);
      if (retRes.status === 'fulfilled') setReturnsList(retRes.value.data || []);
      if (ledRes.status === 'fulfilled') setLedgerList(ledRes.value.data || []);
      if (payRes.status === 'fulfilled') setPayoutsList(payRes.value.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login?redirect=/finance');
      return;
    }
    if (!hasAccess) {
      setLoading(false);
      return;
    }
    loadFinanceData();
  }, [isAuthenticated, hasAccess, navigate]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleResolveReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolveTarget) return;
    setResolving(true);
    try {
      await financeApi.resolveReturn(resolveTarget.id, {
        action: resolveAction,
        finance_note: financeNote.trim() || undefined,
      });
      toast.success(
        resolveAction === 'refund'
          ? 'Dana refund berhasil dicairkan dan dicatat ke buku besar.'
          : 'Pengajuan retur ditutup.'
      );
      setResolveTarget(null);
      setFinanceNote('');
      await loadFinanceData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memproses keputusan retur.');
    } finally {
      setResolving(false);
    }
  };

  const filteredReturns = useMemo(() => {
    return returnsList.filter((ret) => {
      if (returnStatusFilter !== 'all' && ret.status !== returnStatusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          ret.return_number.toLowerCase().includes(q) ||
          (ret.order_number || '').toLowerCase().includes(q) ||
          (ret.store_name || '').toLowerCase().includes(q) ||
          (ret.buyer_name || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [returnsList, returnStatusFilter, searchQuery]);

  const filteredLedger = useMemo(() => {
    return ledgerList.filter((item) => {
      if (ledgerTypeFilter !== 'all' && item.entry_type !== ledgerTypeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.idempotency_key.toLowerCase().includes(q) ||
          (item.order_number || '').toLowerCase().includes(q) ||
          (item.store_name || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [ledgerList, ledgerTypeFilter, searchQuery]);

  const filteredPayouts = useMemo(() => {
    return payoutsList.filter((p) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        p.reference_number.toLowerCase().includes(q) ||
        p.store_name.toLowerCase().includes(q) ||
        p.seller_name.toLowerCase().includes(q)
      );
    });
  }, [payoutsList, searchQuery]);

  if (!isAuthenticated) return null;

  if (!hasAccess) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4 shadow-card">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-extrabold text-ink-primary">Akses Khusus Tim Finance</h2>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Dashboard Finance Platform hanya dapat diakses oleh akun dengan role{' '}
            <strong>Finance</strong> atau <strong>Admin</strong>.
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
              className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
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
    <FinanceLayout
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      user={user}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      pendingReturnsCount={summary?.pending_returns_count || 0}
      onLogout={handleLogout}
    >
      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Skeleton key={n} className="h-28 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      ) : (
        <>
          {/* ================= OVERVIEW SECTION ================= */}
          {activeSection === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">
                      Total Dana Masuk
                    </span>
                    <Wallet className="w-4 h-4 text-brand-600" />
                  </div>
                  <p className="text-2xl font-black text-ink-primary">
                    {formatRupiah(summary?.total_payment_received || 0)}
                  </p>
                  <p className="text-[11px] text-ink-secondary">
                    GMV Produk: {formatRupiah(summary?.gross_merchant_sales || 0)}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">
                      Pendapatan Komisi &amp; Layanan
                    </span>
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                  </div>
                  <p className="text-2xl font-black text-emerald-700">
                    {formatRupiah(summary?.total_platform_revenue || 0)}
                  </p>
                  <p className="text-[11px] text-ink-secondary">
                    Komisi 5%: {formatRupiah(summary?.commission_from_sales || 0)} • Biaya Layanan:{' '}
                    {formatRupiah(summary?.service_fees_collected || 0)}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">
                      Estimasi Kas Bersih Platform
                    </span>
                    <Wallet className="w-4 h-4 text-emerald-700" />
                  </div>
                  <p className="text-2xl font-black text-ink-primary">
                    {formatRupiah(summary?.net_platform_cash || 0)}
                  </p>
                  <p className="text-[11px] text-ink-secondary">
                    Dana Masuk − Payout Seller − Refund
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">
                      Total Payout ke Seller
                    </span>
                    <Banknote className="w-4 h-4 text-blue-600" />
                  </div>
                  <p className="text-2xl font-black text-ink-primary">
                    {formatRupiah(summary?.total_seller_payouts || 0)}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSection('payouts')}
                    className="text-[11px] font-bold text-brand-600 hover:underline"
                  >
                    Lihat Riwayat Payout →
                  </button>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">
                      Total Refund Dicairkan
                    </span>
                    <RotateCcw className="w-4 h-4 text-rose-600" />
                  </div>
                  <p className="text-2xl font-black text-rose-700">
                    {formatRupiah(summary?.total_refunded || 0)}
                  </p>
                  <p className="text-[11px] text-ink-secondary">
                    Menunggu proses: {formatRupiah(summary?.pending_refund_amount || 0)} (
                    {summary?.pending_returns_count || 0} pengajuan)
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">
                      Catatan Buku Besar
                    </span>
                    <BookOpen className="w-4 h-4 text-slate-600" />
                  </div>
                  <p className="text-2xl font-black text-ink-primary">
                    {summary?.ledger_entries_count || 0}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSection('ledger')}
                    className="text-[11px] font-bold text-brand-600 hover:underline"
                  >
                    Buka Audit Ledger →
                  </button>
                </div>
              </div>

              {/* 6-Month Cashflow Breakdown */}
              {overview?.monthly_series && (
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-ink-primary">
                        Arus Kas Bulanan (6 Bulan Terakhir)
                      </h3>
                      <p className="text-[11px] text-ink-secondary">
                        Perbandingan dana pembayaran masuk, pencairan seller, dan refund pembeli
                      </p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-y border-slate-200 text-ink-secondary uppercase text-[10px] font-bold">
                        <tr>
                          <th className="px-4 py-2.5">Bulan</th>
                          <th className="px-4 py-2.5 text-right">Dana Masuk</th>
                          <th className="px-4 py-2.5 text-right">Payout Seller</th>
                          <th className="px-4 py-2.5 text-right">Refund Pembeli</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {overview.monthly_series.map((row) => (
                          <tr key={row.month} className="hover:bg-slate-50/70">
                            <td className="px-4 py-2.5 font-bold text-ink-primary">{row.month}</td>
                            <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">
                              {formatRupiah(row.received)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-semibold text-brand-700">
                              {formatRupiah(row.payouts)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-semibold text-rose-600">
                              {formatRupiah(row.refunds)}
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

          {/* ================= RETURNS & REFUNDS SECTION ================= */}
          {activeSection === 'returns' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: 'Semua' },
                  { id: 'seller_approved', label: 'Siap Cair (Disetujui Toko)' },
                  { id: 'requested', label: 'Menunggu Toko' },
                  { id: 'seller_rejected', label: 'Ditolak Toko' },
                  { id: 'refunded', label: 'Sudah Refund' },
                  { id: 'closed', label: 'Ditutup' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setReturnStatusFilter(tab.id)}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors',
                      returnStatusFilter === tab.id
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-ink-secondary border-slate-200 hover:bg-slate-50'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {filteredReturns.length === 0 ? (
                <EmptyState
                  icon={<RotateCcw className="w-6 h-6" />}
                  title="Tidak Ada Pengajuan Retur"
                  description="Belum ada pengajuan retur atau refund yang cocok dengan filter."
                />
              ) : (
                <div className="space-y-3">
                  {filteredReturns.map((ret) => {
                    const meta = RETURN_STATUS_LABELS[ret.status] || {
                      label: ret.status,
                      tone: 'bg-slate-100 text-slate-700 border-slate-200',
                    };
                    const canResolve = !['refunded', 'closed'].includes(ret.status);

                    return (
                      <div
                        key={ret.id}
                        className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-mono font-extrabold text-ink-primary">
                                {ret.return_number}
                              </span>
                              <span className="text-xs text-ink-secondary">
                                • Order {ret.order_number} ({ret.seller_order_number})
                              </span>
                            </div>
                            <p className="text-[11px] text-ink-secondary mt-0.5">
                              Toko: <strong className="text-ink-primary">{ret.store_name}</strong> •
                              Pembeli: <strong className="text-ink-primary">{ret.buyer_name}</strong>
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-emerald-700">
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
                          {ret.seller_note && (
                            <p className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-ink-secondary">
                              Catatan Toko: {ret.seller_note}
                            </p>
                          )}
                          {ret.finance_note && (
                            <p className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-[11px] text-emerald-800">
                              Keputusan Finance ({ret.resolved_by_name || 'Finance'}): {ret.finance_note}
                            </p>
                          )}
                        </div>

                        {canResolve && (
                          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              leftIcon={<XCircle className="w-3.5 h-3.5" />}
                              onClick={() => {
                                setResolveTarget(ret);
                                setResolveAction('reject');
                                setFinanceNote('');
                              }}
                            >
                              Tutup / Tolak Klaim
                            </Button>
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                              onClick={() => {
                                setResolveTarget(ret);
                                setResolveAction('refund');
                                setFinanceNote('Refund disetujui dan dicairkan ke saldo pembeli.');
                              }}
                            >
                              Cairkan Refund ({formatRupiah(ret.refund_amount)})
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

          {/* ================= LEDGER SECTION ================= */}
          {activeSection === 'ledger' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: 'Semua Entri' },
                  { id: 'payment_received', label: 'Pembayaran Masuk' },
                  { id: 'seller_payout', label: 'Payout Seller' },
                  { id: 'refund', label: 'Refund Pembeli' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLedgerTypeFilter(tab.id)}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors',
                      ledgerTypeFilter === tab.id
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-ink-secondary border-slate-200 hover:bg-slate-50'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {filteredLedger.length === 0 ? (
                <EmptyState
                  icon={<BookOpen className="w-6 h-6" />}
                  title="Belum Ada Catatan Buku Besar"
                  description="Transaksi pembayaran, pencairan dana seller, dan refund akan muncul di sini."
                />
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-ink-secondary uppercase text-[10px] font-bold tracking-wider">
                        <tr>
                          <th className="px-4 py-3">Tipe Entri</th>
                          <th className="px-4 py-3">Referensi / Idempotency</th>
                          <th className="px-4 py-3">Pesanan / Toko</th>
                          <th className="px-4 py-3">Arah</th>
                          <th className="px-4 py-3 text-right">Nominal</th>
                          <th className="px-4 py-3">Waktu</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredLedger.map((entry) => (
                          <tr key={entry.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-bold text-ink-primary">
                              {ENTRY_TYPE_LABELS[entry.entry_type] || entry.entry_type}
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-ink-secondary">
                              {entry.idempotency_key}
                            </td>
                            <td className="px-4 py-3 text-ink-secondary">
                              {entry.order_number || '-'}
                              {entry.store_name ? ` • ${entry.store_name}` : ''}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                                  entry.direction === 'credit'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-rose-50 text-rose-700'
                                )}
                              >
                                {entry.direction === 'credit' ? (
                                  <ArrowDownRight className="w-3 h-3" />
                                ) : (
                                  <ArrowUpRight className="w-3 h-3" />
                                )}
                                {entry.direction}
                              </span>
                            </td>
                            <td
                              className={cn(
                                'px-4 py-3 text-right font-extrabold',
                                entry.direction === 'credit'
                                  ? 'text-emerald-700'
                                  : 'text-rose-600'
                              )}
                            >
                              {entry.direction === 'credit' ? '+' : '-'}
                              {formatRupiah(entry.amount)}
                            </td>
                            <td className="px-4 py-3 text-[11px] text-ink-secondary">
                              {entry.created_at ? formatDate(entry.created_at) : '-'}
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

          {/* ================= PAYOUTS SECTION ================= */}
          {activeSection === 'payouts' && (
            <div className="space-y-4">
              {filteredPayouts.length === 0 ? (
                <EmptyState
                  icon={<Banknote className="w-6 h-6" />}
                  title="Belum Ada Penarikan Seller"
                  description="Riwayat pencairan keuntungan toko penjual akan tercatat di tabel ini."
                />
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-ink-secondary uppercase text-[10px] font-bold tracking-wider">
                        <tr>
                          <th className="px-4 py-3">Ref Penarikan</th>
                          <th className="px-4 py-3">Toko / Penjual</th>
                          <th className="px-4 py-3">Rekening Tujuan</th>
                          <th className="px-4 py-3 text-right">Nominal</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Tanggal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredPayouts.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-mono font-bold text-ink-primary">
                              {p.reference_number}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-bold text-ink-primary">{p.store_name}</p>
                              <p className="text-[11px] text-ink-secondary">{p.seller_name}</p>
                            </td>
                            <td className="px-4 py-3 text-ink-secondary">{p.account_summary}</td>
                            <td className="px-4 py-3 text-right font-extrabold text-brand-700">
                              {formatRupiah(p.net_amount)}
                            </td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase">
                                {p.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-[11px] text-ink-secondary">
                              {p.processed_at
                                ? formatDate(p.processed_at)
                                : p.created_at
                                ? formatDate(p.created_at)
                                : '-'}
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
        </>
      )}

      {/* Resolve Return Modal */}
      <Modal
        isOpen={!!resolveTarget}
        onClose={() => setResolveTarget(null)}
        title={resolveAction === 'refund' ? 'Konfirmasi Pencairan Refund' : 'Tutup Klaim Retur'}
        description={
          resolveTarget
            ? `${resolveTarget.return_number} • ${formatRupiah(resolveTarget.refund_amount)}`
            : undefined
        }
        size="md"
      >
        <form onSubmit={handleResolveReturn} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1.5">
              Catatan Tim Finance
            </label>
            <textarea
              rows={3}
              required={resolveAction === 'reject'}
              value={financeNote}
              onChange={(e) => setFinanceNote(e.target.value)}
              placeholder="Tuliskan catatan pencairan dana atau alasan penutupan klaim..."
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="md" onClick={() => setResolveTarget(null)}>
              Batal
            </Button>
            <Button
              type="submit"
              variant={resolveAction === 'refund' ? 'primary' : 'danger'}
              size="md"
              isLoading={resolving}
            >
              {resolveAction === 'refund' ? 'Cairkan & Catat Ledger' : 'Tutup Klaim'}
            </Button>
          </div>
        </form>
      </Modal>
    </FinanceLayout>
  );
};
