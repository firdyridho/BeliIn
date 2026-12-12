import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Plus, RefreshCw, CheckCircle2, AlertTriangle, Save } from 'lucide-react';
import {
  financeApi,
  FinanceLedgerItem,
  FinancialAdjustmentItem,
  ReconciliationPreviewData,
  ReconciliationRunItem,
} from '../../api/finance';
import { formatDate, formatRupiah } from '../../utils/formatters';
import { Button, EmptyState, Skeleton, useToast, cn } from '../ui';

const ENTRY_TYPE_LABELS: Record<string, string> = {
  payment_received: 'Pembayaran Masuk',
  commission_fee: 'Komisi Platform',
  seller_payout: 'Pencairan Seller',
  refund: 'Refund Pembeli',
  adjustment: 'Penyesuaian (Adjustment)',
};

const ADJUSTMENT_TYPE_LABELS: Record<string, string> = {
  correction: 'Koreksi Selisih',
  reversal: 'Reversal / Pembatalan',
  manual_credit: 'Kredit Manual',
  manual_debit: 'Debit Manual',
};

interface FinanceReconciliationSectionProps {
  ledgerList: FinanceLedgerItem[];
  searchQuery: string;
  onRefreshAll: () => Promise<void> | void;
}

export const FinanceReconciliationSection: React.FC<FinanceReconciliationSectionProps> = ({
  ledgerList,
  searchQuery,
  onRefreshAll,
}) => {
  const toast = useToast();
  const [subTab, setSubTab] = useState<'reconciliation' | 'ledger'>('reconciliation');
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<string>('all');

  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 8)}01`;
  const [periodStart, setPeriodStart] = useState(monthStart);
  const [periodEnd, setPeriodEnd] = useState(today);
  const [notes, setNotes] = useState('');

  const [loadingRec, setLoadingRec] = useState(true);
  const [previewing, setPreviewing] = useState(false);
  const [savingRun, setSavingRun] = useState(false);

  const [preview, setPreview] = useState<ReconciliationPreviewData | null>(null);
  const [runs, setRuns] = useState<ReconciliationRunItem[]>([]);
  const [adjustments, setAdjustments] = useState<FinancialAdjustmentItem[]>([]);

  const loadReconciliationData = async () => {
    setLoadingRec(true);
    try {
      const [recRes, adjRes] = await Promise.all([
        financeApi.getReconciliations(),
        financeApi.getAdjustments(),
      ]);
      setRuns(recRes.data.runs || []);
      setPreview(recRes.data.current_preview || null);
      setAdjustments(adjRes.data.adjustments || []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat data rekonsiliasi.');
    } finally {
      setLoadingRec(false);
    }
  };

  useEffect(() => {
    loadReconciliationData();
  }, []);

  const handlePreview = async () => {
    setPreviewing(true);
    try {
      const res = await financeApi.previewReconciliation({
        period_start: periodStart,
        period_end: periodEnd,
      });
      setPreview(res.data);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menghitung preview rekonsiliasi.');
    } finally {
      setPreviewing(false);
    }
  };

  const handleSaveRun = async () => {
    setSavingRun(true);
    try {
      await financeApi.createReconciliation({
        period_start: periodStart,
        period_end: periodEnd,
        notes: notes.trim() || undefined,
      });
      toast.success('Snapshot rekonsiliasi berhasil disimpan.');
      setNotes('');
      await loadReconciliationData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menyimpan hasil rekonsiliasi.');
    } finally {
      setSavingRun(false);
    }
  };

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

  return (
    <div className="space-y-5">
      {/* Sub-navigation between Reconciliation & Ledger */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setSubTab('reconciliation')}
            className={cn(
              'px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors',
              subTab === 'reconciliation'
                ? 'bg-emerald-700 text-white'
                : 'text-slate-600 hover:text-ink-primary'
            )}
          >
            Rekonsiliasi &amp; Penyesuaian
          </button>
          <button
            type="button"
            onClick={() => setSubTab('ledger')}
            className={cn(
              'px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors',
              subTab === 'ledger'
                ? 'bg-emerald-700 text-white'
                : 'text-slate-600 hover:text-ink-primary'
            )}
          >
            Buku Besar (Ledger)
          </button>
        </div>

        <Link
          to="/finance/reconciliation/adjustments/new"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Catat Penyesuaian (Adjustment)
        </Link>
      </div>

      {subTab === 'reconciliation' ? (
        loadingRec ? (
          <Skeleton className="h-96 w-full rounded-2xl" />
        ) : (
          <div className="space-y-6">
            {/* Period Check Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="text-sm font-extrabold text-ink-primary">
                    Pencocokan Kas Periode (Payment vs Ledger)
                  </h2>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Bandingkan total pembayaran masuk, payout seller, dan refund terhadap mutasi buku besar append-only.
                  </p>
                </div>

                <div className="flex flex-wrap items-end gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-ink-secondary mb-1">
                      Dari Tanggal
                    </label>
                    <input
                      type="date"
                      value={periodStart}
                      onChange={(e) => setPeriodStart(e.target.value)}
                      className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-ink-secondary mb-1">
                      Sampai Tanggal
                    </label>
                    <input
                      type="date"
                      value={periodEnd}
                      onChange={(e) => setPeriodEnd(e.target.value)}
                      className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    isLoading={previewing}
                    onClick={handlePreview}
                    leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  >
                    Hitung Ulang
                  </Button>
                </div>
              </div>

              {preview && (
                <>
                  <div
                    className={cn(
                      'p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs',
                      preview.discrepancy_amount === 0
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      {preview.discrepancy_amount === 0 ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
                      )}
                      <div>
                        <strong className="block">
                          {preview.discrepancy_amount === 0
                            ? 'Cocok (Matched) — Tidak ada selisih kas pada periode ini'
                            : `Terdeteksi Selisih Sebesar ${formatRupiah(preview.discrepancy_amount)}`}
                        </strong>
                        <span className="text-[11px] opacity-90">
                          Periode {preview.period_start} s/d {preview.period_end}
                        </span>
                      </div>
                    </div>

                    {preview.discrepancy_amount !== 0 && (
                      <Link
                        to="/finance/reconciliation/adjustments/new"
                        className="px-3 py-1.5 rounded-lg bg-amber-800 text-white text-[11px] font-bold"
                      >
                        Buat Koreksi Selisih →
                      </Link>
                    )}
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl border border-slate-200">
                      <span className="text-[11px] text-ink-secondary block">Pembayaran Masuk</span>
                      <strong className="text-sm font-black text-ink-primary tabular-nums">
                        {formatRupiah(preview.expected_payments_total)}
                      </strong>
                    </div>
                    <div className="p-3.5 rounded-xl border border-slate-200">
                      <span className="text-[11px] text-ink-secondary block">Payout Keluar</span>
                      <strong className="text-sm font-black text-ink-primary tabular-nums">
                        {formatRupiah(preview.seller_payouts_total)}
                      </strong>
                    </div>
                    <div className="p-3.5 rounded-xl border border-slate-200">
                      <span className="text-[11px] text-ink-secondary block">Refund Keluar</span>
                      <strong className="text-sm font-black text-rose-700 tabular-nums">
                        {formatRupiah(preview.refunds_total)}
                      </strong>
                    </div>
                    <div className="p-3.5 rounded-xl border border-slate-200">
                      <span className="text-[11px] text-ink-secondary block">Kas Ekspektasi</span>
                      <strong className="text-sm font-black text-emerald-700 tabular-nums">
                        {formatRupiah(preview.net_expected_cash)}
                      </strong>
                    </div>
                    <div className="p-3.5 rounded-xl border border-slate-200">
                      <span className="text-[11px] text-ink-secondary block">Saldo Ledger</span>
                      <strong className="text-sm font-black text-slate-900 tabular-nums">
                        {formatRupiah(preview.net_ledger_cash)}
                      </strong>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Catatan berita acara rekonsiliasi (opsional)..."
                      className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600"
                    />
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      isLoading={savingRun}
                      onClick={handleSaveRun}
                      leftIcon={<Save className="w-3.5 h-3.5" />}
                      className="bg-emerald-700 hover:bg-emerald-800 shrink-0"
                    >
                      Simpan Hasil Rekonsiliasi
                    </Button>
                  </div>
                </>
              )}
            </div>

            {/* Saved Reconciliation Runs */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100">
                <h3 className="text-sm font-extrabold text-ink-primary">Riwayat Rekonsiliasi</h3>
              </div>
              {runs.length === 0 ? (
                <div className="p-6 text-center text-xs text-ink-secondary">
                  Belum ada riwayat rekonsiliasi tersimpan.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-ink-secondary text-[11px] font-semibold">
                      <tr>
                        <th className="px-4 py-3">Referensi</th>
                        <th className="px-4 py-3">Periode</th>
                        <th className="px-4 py-3 text-right">Ekspektasi</th>
                        <th className="px-4 py-3 text-right">Ledger</th>
                        <th className="px-4 py-3 text-right">Selisih</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Oleh</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {runs.map((run) => (
                        <tr key={run.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-bold text-ink-primary">
                            {run.reference_number}
                          </td>
                          <td className="px-4 py-3 text-ink-secondary">
                            {run.period_start} s/d {run.period_end}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {formatRupiah(run.net_expected_cash)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {formatRupiah(run.net_ledger_cash)}
                          </td>
                          <td className="px-4 py-3 text-right font-bold tabular-nums">
                            {formatRupiah(run.discrepancy_amount)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={cn(
                                'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                                run.status === 'matched' || run.status === 'resolved'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-800'
                              )}
                            >
                              {run.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[11px] text-ink-secondary">
                            {run.created_by_name}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Recent Financial Adjustments */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-ink-primary">
                  Riwayat Penyesuaian Ledger (Append-Only)
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    loadReconciliationData();
                    onRefreshAll();
                  }}
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Muat Ulang
                </button>
              </div>
              {adjustments.length === 0 ? (
                <div className="p-6 text-center text-xs text-ink-secondary">
                  Belum ada catatan penyesuaian.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-ink-secondary text-[11px] font-semibold">
                      <tr>
                        <th className="px-4 py-3">Tipe</th>
                        <th className="px-4 py-3">Akun</th>
                        <th className="px-4 py-3">Alasan</th>
                        <th className="px-4 py-3 text-right">Nominal</th>
                        <th className="px-4 py-3">Dicatat Oleh</th>
                        <th className="px-4 py-3">Tanggal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {adjustments.map((adj) => (
                        <tr key={adj.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-semibold text-ink-primary">
                            {ADJUSTMENT_TYPE_LABELS[adj.adjustment_type] || adj.adjustment_type}
                          </td>
                          <td className="px-4 py-3 text-ink-secondary capitalize">
                            {adj.account_owner_type} #{adj.account_owner_id}
                          </td>
                          <td className="px-4 py-3 text-ink-primary">{adj.reason}</td>
                          <td
                            className={cn(
                              'px-4 py-3 text-right font-extrabold tabular-nums',
                              adj.direction === 'credit' ? 'text-emerald-700' : 'text-rose-700'
                            )}
                          >
                            {adj.direction === 'credit' ? '+' : '-'}
                            {formatRupiah(adj.amount)}
                          </td>
                          <td className="px-4 py-3 text-[11px] text-ink-secondary">
                            {adj.created_by_name}
                          </td>
                          <td className="px-4 py-3 text-[11px] text-ink-secondary whitespace-nowrap">
                            {adj.created_at ? formatDate(adj.created_at) : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )
      ) : (
        /* Ledger Tab */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: 'Semua Mutasi' },
              { id: 'payment_received', label: 'Pembayaran Masuk' },
              { id: 'seller_payout', label: 'Payout Seller' },
              { id: 'refund', label: 'Refund Pembeli' },
              { id: 'adjustment', label: 'Penyesuaian' },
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
              icon={<BookOpen className="w-7 h-7" />}
              title="Belum ada entri buku besar"
              description="Mutasi pembayaran masuk, payout seller, refund, dan penyesuaian tercatat di sini."
            />
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-ink-secondary text-[11px] font-semibold">
                    <tr>
                      <th className="px-4 py-3">Idempotency Key</th>
                      <th className="px-4 py-3">Jenis Mutasi</th>
                      <th className="px-4 py-3">Order / Toko</th>
                      <th className="px-4 py-3">Arah</th>
                      <th className="px-4 py-3 text-right">Nominal</th>
                      <th className="px-4 py-3">Tanggal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLedger.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-[11px] font-bold text-ink-primary">
                          {entry.idempotency_key}
                        </td>
                        <td className="px-4 py-3 font-semibold text-ink-primary">
                          {ENTRY_TYPE_LABELS[entry.entry_type] || entry.entry_type}
                        </td>
                        <td className="px-4 py-3 text-ink-secondary">
                          {entry.order_number || entry.seller_order_number || '-'}
                          {entry.store_name && ` • ${entry.store_name}`}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                              entry.direction === 'credit'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            )}
                          >
                            {entry.direction === 'credit' ? 'Kredit (+)' : 'Debit (-)'}
                          </span>
                        </td>
                        <td
                          className={cn(
                            'px-4 py-3 text-right font-extrabold tabular-nums',
                            entry.direction === 'credit' ? 'text-emerald-700' : 'text-rose-700'
                          )}
                        >
                          {entry.direction === 'credit' ? '+' : '-'}
                          {formatRupiah(entry.amount)}
                        </td>
                        <td className="px-4 py-3 text-[11px] text-ink-secondary whitespace-nowrap">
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
    </div>
  );
};
