import React from 'react';
import { Printer, X, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { PayoutInvoiceData } from '../../api/internalComms';
import { formatDate, formatRupiah } from '../../utils/formatters';
import { BrandLogo } from '../common/BrandLogo';

interface PayoutInvoiceModalProps {
  invoice: PayoutInvoiceData | null;
  onClose: () => void;
}

export const PayoutInvoiceModal: React.FC<PayoutInvoiceModalProps> = ({ invoice, onClose }) => {
  if (!invoice) return null;

  const handleDownloadPdfPrint = () => {
    const win = window.open('', '_blank', 'width=900,height=1000');
    if (!win) {
      window.print();
      return;
    }

    const statusText =
      invoice.status === 'completed'
        ? 'LUNAS / DITRANSFER'
        : invoice.status === 'rejected'
          ? 'DITOLAK'
          : 'MENUNGGU PROSES FINANCE';

    const statusBg =
      invoice.status === 'completed'
        ? '#DCFCE7; color: #166534; border: 1px solid #86EFAC;'
        : invoice.status === 'rejected'
          ? '#FFE4E6; color: #9F1239; border: 1px solid #FECDD3;'
          : '#FEF3C7; color: #92400E; border: 1px solid #FDE68A;';

    win.document.write(`
      <!doctype html>
      <html lang="id">
      <head>
        <meta charset="utf-8" />
        <title>${invoice.invoice_number} - Invoice Penarikan Dana BeliIn</title>
        <style>
          * { box-sizing: border-box; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; }
          body { margin: 0; padding: 32px; background: #fff; color: #0F172A; }
          .sheet { max-width: 780px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 12px; padding: 36px; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1E40AF; padding-bottom: 20px; margin-bottom: 24px; }
          .brand { font-size: 26px; font-weight: 900; color: #1D4ED8; letter-spacing: -0.5px; }
          .brand-sub { font-size: 11px; color: #64748B; margin-top: 2px; }
          .doc-title { text-align: right; }
          .doc-title h1 { margin: 0; font-size: 18px; letter-spacing: 1px; color: #0F172A; }
          .doc-title p { margin: 4px 0 0; font-size: 12px; color: #475569; font-family: monospace; }
          .status-pill { display: inline-block; margin-top: 8px; padding: 4px 10px; border-radius: 999px; font-size: 10px; font-weight: 800; ${statusBg} }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 24px; }
          .box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px; }
          .box h4 { margin: 0 0 8px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.8px; color: #64748B; }
          .box p { margin: 3px 0; font-size: 12px; color: #0F172A; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; }
          th { background: #1E40AF; color: #fff; text-align: left; font-size: 11px; padding: 10px 12px; text-transform: uppercase; }
          td { padding: 12px; font-size: 12px; border-bottom: 1px solid #E2E8F0; }
          .num { text-align: right; font-variant-numeric: tabular-nums; }
          .summary { margin-top: 18px; margin-left: auto; width: 320px; }
          .summary-row { display: flex; justify-content: space-between; font-size: 12px; padding: 6px 0; color: #475569; }
          .summary-total { display: flex; justify-content: space-between; font-size: 15px; font-weight: 900; color: #1D4ED8; border-top: 2px solid #CBD5E1; padding-top: 10px; margin-top: 6px; }
          .footer { margin-top: 36px; padding-top: 16px; border-top: 1px dashed #CBD5E1; display: flex; justify-content: space-between; align-items: flex-end; font-size: 11px; color: #64748B; }
          .sign { text-align: right; }
          .sign-box { margin-top: 28px; font-weight: 800; color: #0F172A; }
          @media print { body { padding: 0; } .sheet { border: none; } }
        </style>
      </head>
      <body>
        <div class="sheet">
          <div class="header">
            <div>
              <div class="brand">BeliIn</div>
              <div class="brand-sub">Platform Marketplace Multi-Toko &amp; Logistik AnterIn Express</div>
            </div>
            <div class="doc-title">
              <h1>INVOICE PENCAIRAN DANA</h1>
              <p>${invoice.invoice_number} • Ref: ${invoice.reference_number}</p>
              <span class="status-pill">${statusText}</span>
            </div>
          </div>

          <div class="grid">
            <div class="box">
              <h4>Penerima Dana (Seller)</h4>
              <p><strong>${invoice.store.name}</strong></p>
              <p>Pemilik: ${invoice.store.owner_name}</p>
              <p>Email: ${invoice.store.owner_email}</p>
              <p>Kota: ${invoice.store.city}</p>
            </div>
            <div class="box">
              <h4>Rekening / Kartu Tujuan</h4>
              <p><strong>${invoice.payout_account.provider_name}</strong> (${invoice.payout_account.account_type.toUpperCase()})</p>
              <p>No. Rekening: ${invoice.payout_account.account_number_masked}</p>
              <p>Atas Nama: ${invoice.payout_account.holder_name}</p>
              <p>Tanggal Pengajuan: ${formatDate(invoice.issued_at)}</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Deskripsi Transaksi</th>
                <th class="num">Nominal</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Penarikan Saldo Keuntungan Penjualan Toko</strong><br />
                  <span style="color:#64748B;font-size:11px;">Referensi Transaksi: ${invoice.reference_number}</span>
                </td>
                <td class="num">${formatRupiah(invoice.amount)}</td>
              </tr>
              <tr>
                <td>Biaya Admin / Transfer Pencairan Dana Platform</td>
                <td class="num">- ${formatRupiah(invoice.fee_amount)}</td>
              </tr>
            </tbody>
          </table>

          <div class="summary">
            <div class="summary-row"><span>Total Pengajuan</span><span>${formatRupiah(invoice.amount)}</span></div>
            <div class="summary-row"><span>Biaya Admin</span><span>- ${formatRupiah(invoice.fee_amount)}</span></div>
            <div class="summary-total"><span>Total Dana Diterima</span><span>${formatRupiah(invoice.net_amount)}</span></div>
          </div>

          <div class="footer">
            <div>
              Dokumen ini diterbitkan secara otomatis oleh sistem Keuangan BeliIn.<br />
              Simpan sebagai bukti resmi pencairan saldo toko Anda.
            </div>
            <div class="sign">
              <div>Disetujui Secara Elektronik,</div>
              <div class="sign-box">Divisi Finance BeliIn</div>
            </div>
          </div>
        </div>
        <script>window.onload = function() { window.print(); };</script>
      </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-elevated max-w-2xl w-full overflow-hidden my-auto">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold text-ink-primary">
              Pratinjau Invoice Resmi — {invoice.invoice_number}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdfPrint}
              className="px-3.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Download / Cetak PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Clean A4-style Document Preview */}
        <div className="p-6 sm:p-8 space-y-6 text-xs">
          <div className="flex items-start justify-between border-b-2 border-brand-700 pb-4">
            <div>
              <BrandLogo brand="beliin" tone="original" heightClass="h-8" />
              <p className="text-[11px] text-ink-secondary mt-1">
                Marketplace Multi-Toko &amp; AnterIn Express
              </p>
            </div>
            <div className="text-right space-y-1">
              <p className="text-sm font-black text-ink-primary tracking-wide">
                INVOICE PENCAIRAN DANA
              </p>
              <p className="font-mono text-[11px] text-ink-secondary">
                {invoice.invoice_number} • {invoice.reference_number}
              </p>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-100 text-ink-primary">
                {invoice.status === 'completed' ? (
                  <>
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" /> LUNAS
                  </>
                ) : invoice.status === 'rejected' ? (
                  <>
                    <XCircle className="w-3 h-3 text-rose-600" /> DITOLAK
                  </>
                ) : (
                  <>
                    <Clock className="w-3 h-3 text-amber-600" /> PROSES FINANCE
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Penerima Dana (Seller)
              </p>
              <p className="font-extrabold text-ink-primary">{invoice.store.name}</p>
              <p className="text-ink-secondary">Pemilik: {invoice.store.owner_name}</p>
              <p className="text-ink-secondary">{invoice.store.owner_email}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Rekening Tujuan
              </p>
              <p className="font-extrabold text-ink-primary">
                {invoice.payout_account.provider_name} ({invoice.payout_account.account_type.toUpperCase()})
              </p>
              <p className="text-ink-secondary">No: {invoice.payout_account.account_number_masked}</p>
              <p className="text-ink-secondary">a.n. {invoice.payout_account.holder_name}</p>
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-brand-700 text-white text-[11px]">
                <tr>
                  <th className="px-4 py-2.5">Keterangan</th>
                  <th className="px-4 py-2.5 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-3 font-semibold text-ink-primary">
                    Penarikan Saldo Keuntungan Penjualan
                  </td>
                  <td className="px-4 py-3 text-right font-bold">{formatRupiah(invoice.amount)}</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 text-ink-secondary">Biaya Admin Pencairan Dana</td>
                  <td className="px-4 py-3 text-right text-rose-600 font-semibold">
                    - {formatRupiah(invoice.fee_amount)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200">
            <p className="text-[11px] text-ink-secondary">
              Tanggal Pengajuan: {formatDate(invoice.issued_at)}
            </p>
            <div className="text-right">
              <p className="text-[11px] text-ink-secondary">Total Dana Diterima</p>
              <p className="text-lg font-black text-brand-700">
                {formatRupiah(invoice.net_amount)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
