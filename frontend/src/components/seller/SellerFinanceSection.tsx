import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  CreditCard,
  TrendingUp,
  Wallet,
  Percent,
  SlidersHorizontal,
  X,
  Search,
  CheckCircle2,
  XCircle,
  FileText,
} from 'lucide-react';
import { SellerFinanceResponse } from '../../types';
import { sellerApi } from '../../api/seller';
import { internalCommsApi, PayoutInvoiceData } from '../../api/internalComms';
import { PayoutInvoiceModal } from './PayoutInvoiceModal';
import { formatRupiah, formatDate } from '../../utils/formatters';
import { Button, useToast, cn } from '../ui';

interface SellerFinanceSectionProps {
  finance: SellerFinanceResponse;
  onRefresh: () => Promise<void> | void;
  onGoToCards: () => void;
}

export const SellerFinanceSection: React.FC<SellerFinanceSectionProps> = ({
  finance,
  onRefresh,
  onGoToCards,
}) => {
  const toast = useToast();
  const { summary, monthly_series, payout_accounts, payouts = [], recent_transactions } = finance;

  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'sale' | 'payout' | 'adjustment'>('all');
  const [invoiceData, setInvoiceData] = useState<PayoutInvoiceData | null>(null);
  const [loadingInvoiceId, setLoadingInvoiceId] = useState<number | null>(null);

  const handleOpenInvoice = async (payoutId: number) => {
    setLoadingInvoiceId(payoutId);
    try {
      const res = await internalCommsApi.getSellerPayoutInvoice(payoutId);
      setInvoiceData(res.data);
    } catch {
      toast.error('Gagal memuat invoice penarikan dana.');
    } finally {
      setLoadingInvoiceId(null);
    }
  };
  const [txSearch, setTxSearch] = useState('');

  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return recent_transactions.filter((tx) => {
      if (txTypeFilter !== 'all' && tx.type !== txTypeFilter) return false;
      if (!q) return true;
      return (
        tx.reference.toLowerCase().includes(q) ||
        tx.title.toLowerCase().includes(q)
      );
    });
  }, [recent_transactions, txTypeFilter, txSearch]);

  const policy = summary.policy ?? {
    commission_mode: 'global' as const,
    min_payout_amount: 10000,
    seller_payout_fee_type: 'flat' as const,
    seller_payout_fee_value: 0,
    payout_auto_approve: true,
  };

  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState<number>(
    payout_accounts.find((a) => a.is_default)?.id || payout_accounts[0]?.id || 0
  );
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const def = payout_accounts.find((a) => a.is_default) || payout_accounts[0];
    if (def) setSelectedAccountId(def.id);
  }, [payout_accounts]);

  const computePayoutFee = (grossAmount: number) => {
    if (grossAmount <= 0 || policy.seller_payout_fee_value <= 0) return 0;
    const raw =
      policy.seller_payout_fee_type === 'percent'
        ? Math.round((grossAmount * policy.seller_payout_fee_value) / 10000)
        : policy.seller_payout_fee_value;
    return Math.min(grossAmount, Math.max(0, raw));
  };

  const numericAmount = Number(amount) || 0;
  const estimatedFee = computePayoutFee(numericAmount);
  const estimatedNet = Math.max(0, numericAmount - estimatedFee);

  const handleOpenWithdraw = () => {
    if (!summary.has_payout_account || payout_accounts.length === 0) {
      toast.info('Tambahkan kartu atau rekening bank Anda terlebih dahulu.');
      onGoToCards();
      return;
    }
    setAmount(
      summary.available_balance >= policy.min_payout_amount ? String(summary.available_balance) : ''
    );
    setNotes('');
    setWithdrawOpen((prev) => !prev);
  };

  const handleSubmitWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount < policy.min_payout_amount) {
      toast.error(`Minimal penarikan adalah ${formatRupiah(policy.min_payout_amount)}.`);
      return;
    }
    if (numericAmount > summary.available_balance) {
      toast.error('Jumlah penarikan melebihi saldo siap tarik.');
      return;
    }

    setSubmitting(true);
    try {
      await sellerApi.requestPayout({
        payout_account_id: selectedAccountId,
        amount: numericAmount,
        notes: notes.trim() || undefined,
      });
      toast.success(
        policy.payout_auto_approve
          ? 'Penarikan keuntungan berhasil diproses ke rekening Anda!'
          : 'Pengajuan penarikan dikirim dan menunggu persetujuan tim Finance.'
      );
      setWithdrawOpen(false);
      await onRefresh();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memproses penarikan dana.');
    } finally {
      setSubmitting(false);
    }
  };

  const maxChartValue = Math.max(
    1,
    ...monthly_series.map((m) => Math.max(m.gross_revenue, m.net_profit))
  );

  const effectivePercent = Number((summary.commission_rate * 100).toFixed(2));

  return (
    <div className="space-y-6">
      {/* Top 4 Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#1D4ED8] text-white p-5 space-y-2 border border-blue-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-100">Saldo Siap Tarik</span>
            <Wallet className="w-4 h-4 text-blue-100" />
          </div>
          <p className="text-2xl font-black tracking-tight tabular-nums">
            {formatRupiah(summary.available_balance)}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={handleOpenWithdraw}
              className="w-full py-2 px-3 rounded-xl bg-white text-[#1D4ED8] hover:bg-blue-50 text-xs font-bold transition-colors"
            >
              {!summary.has_payout_account
                ? 'Tambah Kartu Dulu'
                : withdrawOpen
                ? 'Tutup Form Penarikan'
                : 'Tarik Keuntungan'}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-secondary">Total Keuntungan Bersih</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-emerald-700 tabular-nums">
            {formatRupiah(summary.net_profit)}
          </p>
          <p className="text-[11px] text-ink-secondary">
            Rata-rata potongan komisi {effectivePercent}%
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-secondary">Omzet Kotor &amp; Komisi</span>
            <Percent className="w-4 h-4 text-brand-600" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-ink-primary tabular-nums">
            {formatRupiah(summary.gross_revenue)}
          </p>
          <p className="text-[11px] text-ink-secondary tabular-nums">
            Biaya platform: {formatRupiah(summary.platform_commission)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-secondary">Menunggu Selesai</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-amber-600 tabular-nums">
            {formatRupiah(summary.pending_balance)}
          </p>
          <p className="text-[11px] text-ink-secondary tabular-nums">
            Total ditarik: {formatRupiah(summary.total_withdrawn)}
          </p>
        </div>
      </div>

      {/* Inline Withdraw Panel (No Popup Modal) */}
      {withdrawOpen && (
        <div className="bg-white rounded-2xl border border-brand-200 p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-extrabold text-ink-primary">Tarik Keuntungan Toko</h3>
              <p className="text-xs text-ink-secondary mt-0.5">
                Minimal penarikan {formatRupiah(policy.min_payout_amount)} •{' '}
                {policy.payout_auto_approve
                  ? 'Pencairan otomatis langsung diproses.'
                  : 'Pengajuan membutuhkan persetujuan tim Finance.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWithdrawOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              aria-label="Tutup form penarikan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmitWithdraw} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-3">
              <label className="text-xs font-semibold text-ink-primary block">
                Kartu / Rekening Tujuan
              </label>
              <div className="space-y-2">
                {payout_accounts.map((acc) => (
                  <label
                    key={acc.id}
                    className={cn(
                      'flex items-center justify-between p-3 rounded-xl border cursor-pointer text-xs transition-all',
                      selectedAccountId === acc.id
                        ? 'border-brand-600 bg-brand-50/50'
                        : 'border-slate-200 bg-white'
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="payout_account"
                        checked={selectedAccountId === acc.id}
                        onChange={() => setSelectedAccountId(acc.id)}
                        className="text-brand-600"
                      />
                      <CreditCard className="w-4 h-4 text-brand-600" />
                      <span>
                        <strong className="block">{acc.provider_name}</strong>
                        <span className="text-[11px] font-mono text-ink-secondary">
                          {acc.account_number_masked} • {acc.holder_name}
                        </span>
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1.5">
                  Nominal Penarikan (Rp) <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-1.5 mb-2">
                  {[0.25, 0.5, 1].map((pct) => {
                    const val = Math.floor(summary.available_balance * pct);
                    return (
                      <button
                        key={pct}
                        type="button"
                        disabled={val < policy.min_payout_amount}
                        onClick={() => setAmount(String(val))}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-brand-50 text-[11px] font-bold text-ink-primary disabled:opacity-40"
                      >
                        {pct === 1 ? 'Semua' : `${pct * 100}%`}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="number"
                  required
                  min={policy.min_payout_amount}
                  max={summary.available_balance}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={`Minimal ${policy.min_payout_amount}`}
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600 tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Penarikan keuntungan mingguan"
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="flex justify-between text-ink-secondary">
                  <span>Biaya Admin Penarikan</span>
                  <span className="font-semibold text-ink-primary tabular-nums">
                    {formatRupiah(estimatedFee)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-emerald-700 pt-1 border-t border-slate-200">
                  <span>Dana Diterima Bersih</span>
                  <span className="tabular-nums">{formatRupiah(estimatedNet)}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setWithdrawOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
                  Konfirmasi Penarikan
                </Button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Revenue vs Net Profit Bar Chart */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-ink-primary">
              Grafik Omzet &amp; Keuntungan Bersih (6 Bulan Terakhir)
            </h3>
            <p className="text-xs text-ink-secondary">
              Perbandingan omzet kotor terhadap keuntungan bersih setelah komisi marketplace.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-800" />
              Omzet Kotor
            </span>
            <span className="inline-flex items-center gap-1.5 text-brand-700">
              <span className="w-2.5 h-2.5 rounded-sm bg-brand-600" />
              Keuntungan Bersih
            </span>
          </div>
        </div>

        <div className="grid grid-cols-6 gap-3 sm:gap-5 pt-4 h-52 items-end border-b border-slate-100 pb-3">
          {monthly_series.map((item) => {
            const grossHeight = Math.max(6, Math.round((item.gross_revenue / maxChartValue) * 100));
            const netHeight = Math.max(4, Math.round((item.net_profit / maxChartValue) * 100));
            return (
              <div key={item.month} className="flex flex-col items-center h-full justify-end gap-2">
                <div className="w-full flex items-end justify-center gap-1.5 h-36">
                  <div
                    title={`Omzet ${item.month}: ${formatRupiah(item.gross_revenue)}`}
                    className="w-3.5 sm:w-5 rounded-t-md bg-slate-800 transition-all"
                    style={{ height: `${item.gross_revenue > 0 ? grossHeight : 6}%` }}
                  />
                  <div
                    title={`Profit ${item.month}: ${formatRupiah(item.net_profit)}`}
                    className="w-3.5 sm:w-5 rounded-t-md bg-brand-600 transition-all"
                    style={{ height: `${item.net_profit > 0 ? netHeight : 4}%` }}
                  />
                </div>
                <span className="text-[11px] font-bold text-ink-secondary">{item.month}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Payout History Panel */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-ink-primary">
              Riwayat Penarikan Dana (Payout)
            </h3>
            <p className="text-[11px] text-ink-secondary">
              Pantau status transfer dana ke kartu atau rekening toko beserta catatan tim Finance.
            </p>
          </div>
          <span className="text-xs text-ink-secondary">{payouts.length} pengajuan</span>
        </div>

        {payouts.length === 0 ? (
          <div className="p-6 text-center text-xs text-ink-secondary">
            Belum ada riwayat penarikan dana. Klik tombol <strong>Tarik Keuntungan</strong> di atas untuk mengajukan pencairan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-ink-secondary uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="px-4 py-3">Referensi</th>
                  <th className="px-4 py-3">Rekening Tujuan</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3 text-right">Biaya Admin</th>
                  <th className="px-4 py-3 text-right">Dana Diterima</th>
                  <th className="px-4 py-3">Status &amp; Catatan</th>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3 text-right">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payouts.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 font-mono text-[11px] font-bold text-ink-primary">
                      {p.reference_number}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink-primary">
                        {p.payout_account?.provider_name || 'Rekening Terdaftar'}
                      </p>
                      <p className="text-[11px] font-mono text-ink-secondary">
                        {p.payout_account?.account_number_masked || '-'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatRupiah(p.amount)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-500 tabular-nums">
                      {p.fee_amount > 0 ? formatRupiah(p.fee_amount) : 'Gratis'}
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold text-brand-700 tabular-nums">
                      {formatRupiah(p.net_amount)}
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                          p.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700'
                            : p.status === 'rejected'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-700'
                        )}
                      >
                        {p.status === 'completed' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : p.status === 'rejected' ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        <span>
                          {p.status === 'completed'
                            ? 'Cair / Berhasil'
                            : p.status === 'rejected'
                            ? 'Ditolak'
                            : 'Menunggu Finance'}
                        </span>
                      </span>
                      {p.notes && (
                        <p className="text-[11px] text-ink-secondary max-w-xs leading-snug">
                          {p.notes}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-ink-secondary whitespace-nowrap">
                      {p.processed_at ? formatDate(p.processed_at) : p.created_at ? formatDate(p.created_at) : '-'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenInvoice(p.id)}
                        disabled={loadingInvoiceId === p.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 font-bold text-[11px] transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>{loadingInvoiceId === p.id ? '...' : 'Invoice'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Financial Transactions / Ledger Activity */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-ink-primary">
              Riwayat Keuntungan &amp; Pencairan Dana
            </h3>
            <span className="text-[11px] text-ink-secondary">
              {filteredTransactions.length} dari {recent_transactions.length} aktivitas tercatat
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              {[
                { key: 'all' as const, label: 'Semua' },
                { key: 'sale' as const, label: 'Penjualan' },
                { key: 'payout' as const, label: 'Penarikan' },
                { key: 'adjustment' as const, label: 'Penyesuaian' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTxTypeFilter(t.key)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors',
                    txTypeFilter === t.key
                      ? 'bg-brand-50 text-brand-700 border-brand-200'
                      : 'bg-white text-ink-secondary border-slate-200 hover:bg-slate-50'
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                placeholder="Cari referensi..."
                className="pl-8 pr-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
              />
            </div>
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="p-8 text-center text-xs text-ink-secondary">
            Tidak ada transaksi keuangan yang cocok dengan filter ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-ink-secondary uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="px-4 py-3">Referensi</th>
                  <th className="px-4 py-3">Aktivitas</th>
                  <th className="px-4 py-3 text-right">Omzet / Nominal</th>
                  <th className="px-4 py-3 text-right">Komisi / Admin</th>
                  <th className="px-4 py-3 text-right">Bersih</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((tx) => {
                  const isPayout = tx.type === 'payout';
                  const isAdjustment = tx.type === 'adjustment';
                  const isNegative = tx.net_amount < 0;

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 font-mono text-[11px] font-bold text-ink-primary">
                        {tx.reference}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-ink-primary">
                          {isAdjustment ? (
                            <SlidersHorizontal className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                          ) : isPayout ? (
                            <ArrowUpRight className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          ) : (
                            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          )}
                          {tx.title}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-ink-primary tabular-nums">
                        {formatRupiah(tx.gross_amount)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-500 tabular-nums">
                        {isAdjustment
                          ? '-'
                          : tx.commission_amount > 0
                          ? formatRupiah(tx.commission_amount)
                          : '-'}
                      </td>
                      <td
                        className={cn(
                          'px-4 py-3 text-right font-extrabold tabular-nums',
                          isNegative ? 'text-rose-600' : 'text-emerald-700'
                        )}
                      >
                        {isNegative
                          ? `-${formatRupiah(Math.abs(tx.net_amount))}`
                          : `+${formatRupiah(tx.net_amount)}`}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                            tx.status === 'settled' || tx.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : tx.status === 'rejected'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                          )}
                        >
                          {tx.status === 'settled'
                            ? 'Siap Tarik'
                            : tx.status === 'completed'
                            ? 'Berhasil'
                            : tx.status === 'pending'
                            ? 'Menunggu Finance'
                            : tx.status === 'rejected'
                            ? 'Ditolak'
                            : 'Tertahan'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-ink-secondary whitespace-nowrap">
                        {tx.created_at ? formatDate(tx.created_at) : '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PayoutInvoiceModal invoice={invoiceData} onClose={() => setInvoiceData(null)} />
    </div>
  );
};
