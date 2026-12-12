import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle, ExternalLink } from 'lucide-react';
import { financeApi } from '../../api/finance';
import { RETURN_REASON_LABELS, RETURN_STATUS_LABELS } from '../../api/returns';
import { ReturnRequestItem } from '../../types';
import { formatDate, formatRupiah } from '../../utils/formatters';
import { resolveMediaUrl } from '../../utils/media';
import { Button, Skeleton, useToast, cn } from '../ui';

interface FinanceReturnDetailPageProps {
  onUpdated: () => Promise<void> | void;
}

export const FinanceReturnDetailPage: React.FC<FinanceReturnDetailPageProps> = ({ onUpdated }) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [item, setItem] = useState<ReturnRequestItem | null>(null);
  const [action, setAction] = useState<'refund' | 'reject'>('refund');
  const [financeNote, setFinanceNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function load() {
      if (!id) return;
      setLoading(true);
      try {
        const res = await financeApi.getReturnDetail(Number(id));
        setItem(res.data);
        setFinanceNote(res.data.finance_note || '');
      } catch (err: any) {
        toast.error(err?.response?.data?.message || 'Detail retur tidak ditemukan.');
        navigate('/finance/returns');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    setSubmitting(true);
    try {
      await financeApi.resolveReturn(item.id, {
        action,
        finance_note: financeNote.trim() || undefined,
      });
      toast.success(
        action === 'refund'
          ? 'Dana refund berhasil dicairkan dan dicatat ke buku besar.'
          : 'Pengajuan retur ditutup.'
      );
      await onUpdated();
      navigate('/finance/returns');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memproses keputusan retur.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Skeleton className="h-96 w-full rounded-2xl" />;
  if (!item) return null;

  const st = RETURN_STATUS_LABELS[item.status] || {
    label: item.status,
    tone: 'bg-slate-100 text-slate-700',
  };
  const canResolve = item.status === 'seller_approved';

  return (
    <div className="max-w-4xl space-y-5">
      <Link
        to="/finance/returns"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-ink-primary"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke Daftar Retur &amp; Refund
      </Link>

      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-extrabold text-ink-primary font-mono">
                {item.return_number}
              </h2>
              <span className={cn('px-2.5 py-0.5 rounded-md text-[11px] font-bold', st.tone)}>
                {st.label}
              </span>
            </div>
            <p className="text-xs text-ink-secondary mt-1">
              Order: {item.order_number || '-'} • Sub-Order: {item.seller_order_number || '-'} •
              Diajukan: {formatDate(item.created_at)}
            </p>
          </div>
          <div className="text-right">
            <span className="text-[11px] text-ink-secondary block">Nominal Refund</span>
            <strong className="text-xl font-black text-rose-700 tabular-nums">
              {formatRupiah(item.refund_amount)}
            </strong>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
            <span className="text-[11px] font-semibold text-ink-secondary block">Pembeli</span>
            <p className="font-bold text-ink-primary">{item.buyer_name || '-'}</p>
            <p className="text-ink-secondary">{item.buyer_email || '-'}</p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
            <span className="text-[11px] font-semibold text-ink-secondary block">Toko Terkait</span>
            <p className="font-bold text-ink-primary">{item.store_name || '-'}</p>
            <p className="text-ink-secondary">
              Alasan: {RETURN_REASON_LABELS[item.reason_code] || item.reason_code}
            </p>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <h3 className="font-bold text-ink-primary">Detail Keluhan Pembeli</h3>
          <p className="p-4 rounded-xl border border-slate-200 bg-white text-ink-primary leading-relaxed">
            {item.reason_detail}
          </p>
        </div>

        {item.moderator_note && (
          <div className="space-y-1.5 text-xs">
            <h3 className="font-bold text-ink-primary">Verifikasi Standar Moderator</h3>
            <p className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/70 text-indigo-900">
              {item.moderator_note}
            </p>
          </div>
        )}

        {item.seller_note && (
          <div className="space-y-1.5 text-xs">
            <h3 className="font-bold text-ink-primary">Catatan Tanggapan Seller</h3>
            <p className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-ink-primary">
              {item.seller_note}
            </p>
          </div>
        )}

        {item.evidence_image && (
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-ink-primary">Bukti Foto Retur</h3>
              <a
                href={resolveMediaUrl(item.evidence_image)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
              >
                Buka ukuran penuh <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <img
              src={resolveMediaUrl(item.evidence_image)}
              alt={`Bukti retur ${item.return_number}`}
              className="max-h-72 rounded-xl border border-slate-200 object-contain bg-slate-50"
            />
          </div>
        )}

        {canResolve ? (
          <form onSubmit={handleSubmit} className="pt-4 border-t border-slate-200 space-y-4">
            <h3 className="text-sm font-extrabold text-ink-primary">Keputusan Tim Finance</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAction('refund')}
                className={cn(
                  'p-4 rounded-xl border text-left transition-colors',
                  action === 'refund'
                    ? 'border-emerald-600 bg-emerald-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                )}
              >
                <div className="flex items-center gap-2 font-bold text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4" />
                  Cairkan Refund ke Pembeli
                </div>
                <p className="text-[11px] text-ink-secondary mt-1">
                  Catat entri debit refund sebesar {formatRupiah(item.refund_amount)} di ledger.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setAction('reject')}
                className={cn(
                  'p-4 rounded-xl border text-left transition-colors',
                  action === 'reject'
                    ? 'border-rose-600 bg-rose-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                )}
              >
                <div className="flex items-center gap-2 font-bold text-xs text-rose-800">
                  <XCircle className="w-4 h-4" />
                  Tolak &amp; Tutup Klaim Retur
                </div>
                <p className="text-[11px] text-ink-secondary mt-1">
                  Tidak ada pencairan dana; pengajuan retur ditandai selesai/ditutup.
                </p>
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-primary mb-1.5">
                Catatan Audit Finance
              </label>
              <textarea
                rows={3}
                value={financeNote}
                onChange={(e) => setFinanceNote(e.target.value)}
                placeholder="Contoh: Dana refund ditransfer ke saldo pembeli sesuai bukti video unboxing."
                className="w-full p-3 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <Link
                to="/finance/returns"
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-ink-primary hover:bg-slate-50"
              >
                Batal
              </Link>
              <Button
                type="submit"
                variant={action === 'refund' ? 'primary' : 'danger'}
                size="sm"
                isLoading={submitting}
                className={action === 'refund' ? 'bg-emerald-700 hover:bg-emerald-800' : ''}
              >
                {action === 'refund' ? 'Konfirmasi Pencairan Refund' : 'Tolak & Tutup Klaim'}
              </Button>
            </div>
          </form>
        ) : (
          <div className="pt-4 border-t border-slate-200">
            <p className="text-xs bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-emerald-900">
              <strong>Keputusan ({item.resolved_by_name || 'Finance'}):</strong>{' '}
              {item.finance_note || 'Sudah diselesaikan.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
