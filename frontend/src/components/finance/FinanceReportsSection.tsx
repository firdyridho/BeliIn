import React, { useEffect, useState } from 'react';
import { Download, Printer, Filter } from 'lucide-react';
import { financeApi, FinanceReportResponse } from '../../api/finance';
import { formatDate, formatRupiah } from '../../utils/formatters';
import { Button, Skeleton, useToast } from '../ui';

export const FinanceReportsSection: React.FC = () => {
  const toast = useToast();
  const today = new Date().toISOString().slice(0, 10);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

  const [dateFrom, setDateFrom] = useState(thirtyDaysAgo);
  const [dateTo, setDateTo] = useState(today);
  const [storeId, setStoreId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [report, setReport] = useState<FinanceReportResponse | null>(null);

  const loadReport = async () => {
    setLoading(true);
    try {
      const res = await financeApi.getReports({
        date_from: dateFrom,
        date_to: dateTo,
        store_id: storeId || undefined,
        category_id: categoryId || undefined,
      });
      setReport(res.data);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat laporan keuangan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, []);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await financeApi.downloadReportCsv({
        date_from: dateFrom,
        date_to: dateTo,
        store_id: storeId || undefined,
        category_id: categoryId || undefined,
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `beliin-laporan-keuangan-${dateFrom}-sd-${dateTo}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Laporan CSV berhasil diunduh.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengunduh CSV.');
    } finally {
      setExporting(false);
    }
  };

  const totals = report?.totals;

  return (
    <div className="space-y-6">
      {/* Filter & Export Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold text-ink-primary">
            <Filter className="w-4 h-4 text-emerald-700" />
            Filter Laporan Keuangan
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={exporting}
              onClick={handleExportCsv}
              leftIcon={<Download className="w-3.5 h-3.5" />}
            >
              Unduh CSV
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => window.print()}
              leftIcon={<Printer className="w-3.5 h-3.5" />}
              className="bg-emerald-700 hover:bg-emerald-800"
            >
              Cetak / Simpan PDF
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">Toko</label>
            <select
              value={storeId}
              onChange={(e) => setStoreId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
            >
              <option value="">Semua Toko</option>
              {(report?.options.stores || []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Kategori Produk
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
            >
              <option value="">Semua Kategori</option>
              {(report?.options.categories || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={loadReport}
            className="bg-slate-900 hover:bg-slate-800 h-[34px]"
          >
            Terapkan Filter
          </Button>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block pb-3 border-b border-slate-300">
        <h2 className="text-lg font-bold">Laporan Keuangan Platform BeliIn</h2>
        <p className="text-xs text-slate-600">
          Periode: {dateFrom} s/d {dateTo}
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-80 w-full rounded-2xl" />
      ) : (
        <>
          {/* Summary Totals */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
              <span className="text-[11px] font-semibold text-ink-secondary block">
                Total Penjualan Produk ({totals?.orders_count || 0} Sub-Order)
              </span>
              <strong className="text-lg font-black text-ink-primary tabular-nums">
                {formatRupiah(totals?.gross_sales_total || 0)}
              </strong>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
              <span className="text-[11px] font-semibold text-ink-secondary block">
                Pendapatan Platform (Komisi + Layanan)
              </span>
              <strong className="text-lg font-black text-emerald-700 tabular-nums">
                {formatRupiah(totals?.platform_revenue_total || 0)}
              </strong>
              <span className="text-[10px] text-ink-secondary block tabular-nums">
                Komisi: {formatRupiah(totals?.commission_total || 0)} • Layanan:{' '}
                {formatRupiah(totals?.service_fee_total || 0)}
              </span>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
              <span className="text-[11px] font-semibold text-ink-secondary block">
                Hak Bersih Seller
              </span>
              <strong className="text-lg font-black text-ink-primary tabular-nums">
                {formatRupiah(totals?.seller_net_total || 0)}
              </strong>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
              <span className="text-[11px] font-semibold text-ink-secondary block">
                Payout &amp; Refund Periode
              </span>
              <strong className="text-lg font-black text-rose-700 tabular-nums">
                {formatRupiah(totals?.refund_total || 0)}
              </strong>
              <span className="text-[10px] text-ink-secondary block tabular-nums">
                Payout cair: {formatRupiah(totals?.payout_total || 0)}
              </span>
            </div>
          </div>

          {/* Detail Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-ink-primary">Rincian Transaksi Sub-Order</h3>
              <span className="text-xs text-ink-secondary tabular-nums">
                {report?.rows.length || 0} baris
              </span>
            </div>
            {!report?.rows || report.rows.length === 0 ? (
              <div className="p-8 text-center text-xs text-ink-secondary">
                Tidak ada transaksi yang sesuai filter periode/toko/kategori ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-ink-secondary text-[11px] font-semibold">
                    <tr>
                      <th className="px-4 py-3">Sub-Order</th>
                      <th className="px-4 py-3">Toko</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Penjualan</th>
                      <th className="px-4 py-3 text-right">Komisi</th>
                      <th className="px-4 py-3 text-right">Layanan</th>
                      <th className="px-4 py-3 text-right">Bersih Seller</th>
                      <th className="px-4 py-3">Tanggal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.rows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-mono font-bold text-ink-primary">
                            {row.seller_order_number}
                          </p>
                          <p className="text-[10px] text-ink-secondary">{row.order_number}</p>
                        </td>
                        <td className="px-4 py-3 font-semibold text-ink-primary">
                          {row.store_name}
                        </td>
                        <td className="px-4 py-3 text-[11px] uppercase font-bold text-slate-600">
                          {row.seller_status}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatRupiah(row.gross_amount)}
                        </td>
                        <td className="px-4 py-3 text-right text-emerald-700 font-semibold tabular-nums">
                          {formatRupiah(row.commission_amount)}
                        </td>
                        <td className="px-4 py-3 text-right text-ink-secondary tabular-nums">
                          {formatRupiah(row.order_service_fee_amount)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-ink-primary tabular-nums">
                          {formatRupiah(row.seller_net_amount)}
                        </td>
                        <td className="px-4 py-3 text-[11px] text-ink-secondary whitespace-nowrap">
                          {row.created_at ? formatDate(row.created_at) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
