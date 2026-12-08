import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  CreditCard,
  TrendingUp,
  Wallet,
  Percent,
} from 'lucide-react';
import { SellerFinanceResponse } from '../../types';
import { sellerApi } from '../../api/seller';
import { formatRupiah, formatDate } from '../../utils/formatters';
import { Button, Modal, useToast, cn } from '../ui';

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
  const { summary, monthly_series, payout_accounts, recent_transactions } = finance;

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

  const handleOpenWithdraw = () => {
    if (!summary.has_payout_account || payout_accounts.length === 0) {
      toast.info('Tambahkan kartu atau rekening bank Anda terlebih dahulu.');
      onGoToCards();
      return;
    }
    setAmount(summary.available_balance >= 10000 ? String(summary.available_balance) : '');
    setNotes('');
    setWithdrawOpen(true);
  };

  const handleSubmitWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount) || 0;
    if (numericAmount < 10000) {
      toast.error('Minimal penarikan adalah Rp 10.000.');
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
      toast.success('Penarikan keuntungan berhasil diproses ke rekening Anda!');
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

  return (
    <div className="space-y-6">
      {/* Top 4 Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-gradient-to-br from-[#1D4ED8] to-[#2563EB] text-white p-5 shadow-soft space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-100">Saldo Siap Tarik</span>
            <Wallet className="w-4 h-4 text-blue-100" />
          </div>
          <p className="text-2xl font-black tracking-tight">
            {formatRupiah(summary.available_balance)}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={handleOpenWithdraw}
              className="w-full py-2 px-3 rounded-xl bg-white text-[#1D4ED8] hover:bg-blue-50 text-xs font-bold transition-colors"
            >
              {summary.has_payout_account ? 'Tarik Keuntungan' : 'Tambah Kartu Dulu'}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-secondary">Total Keuntungan Bersih</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-emerald-700">
            {formatRupiah(summary.net_profit)}
          </p>
          <p className="text-[11px] text-ink-secondary">
            Sudah dipotong komisi {Math.round(summary.commission_rate * 100)}%
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-secondary">Omzet Kotor &amp; Komisi</span>
            <Percent className="w-4 h-4 text-brand-600" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-ink-primary">
            {formatRupiah(summary.gross_revenue)}
          </p>
          <p className="text-[11px] text-ink-secondary">
            Biaya platform: {formatRupiah(summary.platform_commission)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-secondary">Menunggu Selesai</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-amber-600">
            {formatRupiah(summary.pending_balance)}
          </p>
          <p className="text-[11px] text-ink-secondary">
            Total ditarik: {formatRupiah(summary.total_withdrawn)}
          </p>
        </div>
      </div>

      {/* Revenue vs Net Profit Bar Chart */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-4">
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

      {/* Financial Transactions / Ledger Activity */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-ink-primary">
            Riwayat Keuntungan &amp; Pencairan Dana
          </h3>
          <span className="text-xs text-ink-secondary">
            {recent_transactions.length} aktivitas terakhir
          </span>
        </div>

        {recent_transactions.length === 0 ? (
          <div className="p-8 text-center text-xs text-ink-secondary">
            Belum ada transaksi keuangan. Pesanan yang sudah dibayar pembeli akan langsung
            tercatat di sini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-ink-secondary uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="px-4 py-3">Referensi</th>
                  <th className="px-4 py-3">Aktivitas</th>
                  <th className="px-4 py-3 text-right">Omzet / Nominal</th>
                  <th className="px-4 py-3 text-right">Komisi 5%</th>
                  <th className="px-4 py-3 text-right">Keuntungan Bersih</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent_transactions.map((tx) => {
                  const isPayout = tx.type === 'payout';
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 font-mono text-[11px] font-bold text-ink-primary">
                        {tx.reference}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-ink-primary">
                          {isPayout ? (
                            <ArrowUpRight className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          ) : (
                            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          )}
                          {tx.title}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-ink-primary">
                        {formatRupiah(tx.gross_amount)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-500">
                        {isPayout ? '-' : formatRupiah(tx.commission_amount)}
                      </td>
                      <td
                        className={cn(
                          'px-4 py-3 text-right font-extrabold',
                          isPayout ? 'text-rose-600' : 'text-emerald-700'
                        )}
                      >
                        {isPayout
                          ? `-${formatRupiah(Math.abs(tx.net_amount))}`
                          : `+${formatRupiah(tx.net_amount)}`}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                            tx.status === 'settled' || tx.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          )}
                        >
                          {tx.status === 'settled'
                            ? 'Siap Tarik'
                            : tx.status === 'completed'
                            ? 'Berhasil'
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

      {/* Withdraw Modal */}
      <Modal
        isOpen={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        size="sm"
        title="Tarik Keuntungan Toko"
        description="Dana akan dikirim ke kartu atau rekening utama yang Anda pilih."
      >
        <form onSubmit={handleSubmitWithdraw} className="space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs flex items-center justify-between">
            <span className="text-ink-secondary">Saldo Siap Tarik</span>
            <strong className="text-base font-black text-emerald-700">
              {formatRupiah(summary.available_balance)}
            </strong>
          </div>

          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1.5">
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
                    disabled={val < 10000}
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
              min={10000}
              max={summary.available_balance}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Minimal 10000"
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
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

          <div className="pt-2 flex items-center justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setWithdrawOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
              Konfirmasi Penarikan
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
