import React from 'react';
import { Link } from 'react-router-dom';
import { FinanceOverviewResponse } from '../../api/finance';
import { formatRupiah } from '../../utils/formatters';

interface FinanceOverviewSectionProps {
  overview: FinanceOverviewResponse | null;
}

export const FinanceOverviewSection: React.FC<FinanceOverviewSectionProps> = ({ overview }) => {
  const summary = overview?.summary;
  const globalRatePct = Number(((summary?.global_commission_rate ?? 0.05) * 100).toFixed(2));
  const modeLabel = summary?.commission_mode === 'custom' ? 'Mode Dibedakan Aktif' : 'Mode Global (Default)';

  return (
    <div className="space-y-6">
      {/* Top Policy Context Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
            {modeLabel}
          </span>
          <span className="text-ink-secondary">
            Tarif Komisi Global Saat Ini:{' '}
            <strong className="text-ink-primary tabular-nums">{globalRatePct}%</strong>
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold">
          <Link to="/finance/policies" className="text-emerald-700 hover:underline">
            Atur Kebijakan &amp; Komisi →
          </Link>
          <Link to="/finance/reports" className="text-slate-600 hover:text-ink-primary hover:underline">
            Buka Laporan →
          </Link>
        </div>
      </div>

      {/* KPI Grid (Flat surfaces, 1px rules, tabular numerals) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
          <span className="text-xs font-semibold text-ink-secondary block">Total Dana Masuk</span>
          <p className="text-2xl font-black text-ink-primary tabular-nums">
            {formatRupiah(summary?.total_payment_received || 0)}
          </p>
          <p className="text-[11px] text-ink-secondary tabular-nums">
            GMV Produk: {formatRupiah(summary?.gross_merchant_sales || 0)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
          <span className="text-xs font-semibold text-ink-secondary block">
            Pendapatan Komisi &amp; Layanan
          </span>
          <p className="text-2xl font-black text-emerald-700 tabular-nums">
            {formatRupiah(summary?.total_platform_revenue || 0)}
          </p>
          <p className="text-[11px] text-ink-secondary tabular-nums">
            Komisi: {formatRupiah(summary?.commission_from_sales || 0)} • Layanan:{' '}
            {formatRupiah(summary?.service_fees_collected || 0)}
            {(summary?.payout_fees_collected || 0) > 0 &&
              ` • Fee Payout: ${formatRupiah(summary?.payout_fees_collected || 0)}`}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
          <span className="text-xs font-semibold text-ink-secondary block">
            Estimasi Kas Bersih Platform
          </span>
          <p className="text-2xl font-black text-ink-primary tabular-nums">
            {formatRupiah(summary?.net_platform_cash || 0)}
          </p>
          <p className="text-[11px] text-ink-secondary">
            Dana Masuk − Payout Seller − Refund
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
          <span className="text-xs font-semibold text-ink-secondary block">
            Total Payout ke Seller
          </span>
          <p className="text-2xl font-black text-ink-primary tabular-nums">
            {formatRupiah(summary?.total_seller_payouts || 0)}
          </p>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-ink-secondary">
              {summary?.pending_payouts_count || 0} pengajuan pending
            </span>
            <Link to="/finance/payouts" className="font-bold text-emerald-700 hover:underline">
              Kelola Payout →
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
          <span className="text-xs font-semibold text-ink-secondary block">
            Total Refund Dicairkan
          </span>
          <p className="text-2xl font-black text-rose-700 tabular-nums">
            {formatRupiah(summary?.total_refunded || 0)}
          </p>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-ink-secondary tabular-nums">
              Pending: {formatRupiah(summary?.pending_refund_amount || 0)} (
              {summary?.pending_returns_count || 0})
            </span>
            <Link to="/finance/returns" className="font-bold text-emerald-700 hover:underline">
              Tinjau Retur →
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
          <span className="text-xs font-semibold text-ink-secondary block">
            Catatan Buku Besar (Ledger)
          </span>
          <p className="text-2xl font-black text-ink-primary tabular-nums">
            {summary?.ledger_entries_count || 0}
          </p>
          <Link
            to="/finance/reconciliation"
            className="text-[11px] font-bold text-emerald-700 hover:underline inline-block"
          >
            Rekonsiliasi &amp; Audit Ledger →
          </Link>
        </div>
      </div>

      {/* 6-Month Cashflow Breakdown */}
      {overview?.monthly_series && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-ink-primary">
                Arus Kas Bulanan (6 Bulan Terakhir)
              </h2>
              <p className="text-[11px] text-ink-secondary">
                Perbandingan dana pembayaran masuk, pencairan seller bersih, dan refund pembeli
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-y border-slate-200 text-ink-secondary text-[11px] font-semibold">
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
                    <td className="px-4 py-2.5 text-right font-semibold text-emerald-700 tabular-nums">
                      {formatRupiah(row.received)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-slate-800 tabular-nums">
                      {formatRupiah(row.payouts)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-rose-700 tabular-nums">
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
  );
};
