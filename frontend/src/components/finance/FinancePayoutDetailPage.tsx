import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import { financeApi, FinancePayoutItem } from '../../api/finance';
import { formatDate, formatRupiah } from '../../utils/formatters';
import { Button, Skeleton, useToast, cn } from '../ui';

interface FinancePayoutDetailPageProps {
  onUpdated: () => Promise<void> | void;
}

export const FinancePayoutDetailPage: React.FC<FinancePayoutDetailPageProps> = ({ onUpdated }) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [payout, setPayout] = useState<FinancePayoutItem | null>(null);
  const [decision, setDecision] = useState<'approve' | 'reject'>('approve');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function load() {
      if (!id) return;
      setLoading(true);
      try {
        const res = await financeApi.getPayoutDetail(Number(id));
        setPayout(res.data);
      } catch (err: any) {
        toast.error(err?.response?.data?.message || 'Data payout tidak ditemukan.');
        navigate('/finance/payouts');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payout) return;
    if (decision === 'reject' && notes.trim().length < 5) {
      toast.error('Masukkan alasan penolakan minimal 5 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      if (decision === 'approve') {
        await financeApi.approvePayout(payout.id, notes.trim() || undefined);
        toast.success('Pencairan dana seller disetujui dan dicatat ke buku besar.');
      } else {
        await financeApi.rejectPayout(payout.id, notes.trim());
        toast.success('Pengajuan payout ditolak dan saldo dikembalikan ke seller.');
      }
      await onUpdated();
      navigate('/finance/payouts');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memproses payout.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Skeleton className="h-80 w-full rounded-2xl" />;
  if (!payout) return null;

  return (
    <div className="max-w-3xl space-y-5">
      <Link
        to="/finance/payouts"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-ink-primary"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke Daftar Payout Seller
      </Link>

      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-extrabold text-ink-primary font-mono">
              {payout.reference_number}
            </h2>
            <p className="text-xs text-ink-secondary mt-1">
              Diajukan: {payout.created_at ? formatDate(payout.created_at) : '-'}
              {payout.processed_at && ` • Diproses: ${formatDate(payout.processed_at)}`}
            </p>
          </div>
          <span
            className={cn(
              'px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase',
              payout.status === 'completed'
                ? 'bg-emerald-50 text-emerald-700'
                : payout.status === 'rejected'
                ? 'bg-rose-50 text-rose-700'
                : 'bg-amber-50 text-amber-800'
            )}
          >
            {payout.status === 'pending'
              ? 'Menunggu Persetujuan'
              : payout.status === 'completed'
              ? 'Selesai Dicairkan'
              : 'Ditolak'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
            <span className="text-[11px] text-ink-secondary block">Nominal Penarikan</span>
            <strong className="text-lg font-black text-ink-primary tabular-nums">
              {formatRupiah(payout.amount)}
            </strong>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
            <span className="text-[11px] text-ink-secondary block">Biaya Admin Platform</span>
            <strong className="text-lg font-black text-slate-700 tabular-nums">
              {formatRupiah(payout.fee_amount)}
            </strong>
          </div>
          <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/60 space-y-1">
            <span className="text-[11px] text-emerald-800 block">Ditransfer Bersih</span>
            <strong className="text-lg font-black text-emerald-800 tabular-nums">
              {formatRupiah(payout.net_amount)}
            </strong>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl border border-slate-200 space-y-1">
            <span className="text-[11px] font-semibold text-ink-secondary block">Toko &amp; Pemilik</span>
            <p className="font-bold text-ink-primary">{payout.store_name}</p>
            <p className="text-ink-secondary">
              {payout.seller_name} ({payout.seller_email || '-'})
            </p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 space-y-1">
            <span className="text-[11px] font-semibold text-ink-secondary block">Rekening Tujuan</span>
            <p className="font-bold text-ink-primary">{payout.account_summary}</p>
            {payout.holder_name && (
              <p className="text-ink-secondary">Atas nama: {payout.holder_name}</p>
            )}
          </div>
        </div>

        {payout.notes && (
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs">
            <strong className="block mb-1 text-ink-primary">Catatan:</strong>
            <p className="text-ink-secondary">{payout.notes}</p>
          </div>
        )}

        {payout.status === 'pending' && (
          <form onSubmit={handleSubmit} className="pt-4 border-t border-slate-200 space-y-4">
            <h3 className="text-sm font-extrabold text-ink-primary">Tindakan Tim Finance</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDecision('approve')}
                className={cn(
                  'p-4 rounded-xl border text-left transition-colors',
                  decision === 'approve'
                    ? 'border-emerald-600 bg-emerald-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                )}
              >
                <div className="flex items-center gap-2 font-bold text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4" />
                  Setujui &amp; Cairkan Dana
                </div>
                <p className="text-[11px] text-ink-secondary mt-1">
                  Catat debit kas sebesar {formatRupiah(payout.net_amount)} ke buku besar.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setDecision('reject')}
                className={cn(
                  'p-4 rounded-xl border text-left transition-colors',
                  decision === 'reject'
                    ? 'border-rose-600 bg-rose-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                )}
              >
                <div className="flex items-center gap-2 font-bold text-xs text-rose-800">
                  <XCircle className="w-4 h-4" />
                  Tolak Pengajuan Payout
                </div>
                <p className="text-[11px] text-ink-secondary mt-1">
                  Saldo seller akan otomatis kembali tersedia untuk ditarik ulang.
                </p>
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-primary mb-1.5">
                {decision === 'reject' ? 'Alasan Penolakan (Wajib)' : 'Catatan Transfer (Opsional)'}
              </label>
              <textarea
                rows={3}
                required={decision === 'reject'}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  decision === 'reject'
                    ? 'Contoh: Nama pemilik rekening tidak sesuai data toko.'
                    : 'Contoh: Referensi transfer bank #99281'
                }
                className="w-full p-3 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <Link
                to="/finance/payouts"
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-ink-primary hover:bg-slate-50"
              >
                Batal
              </Link>
              <Button
                type="submit"
                variant={decision === 'approve' ? 'primary' : 'danger'}
                size="sm"
                isLoading={submitting}
                className={decision === 'approve' ? 'bg-emerald-700 hover:bg-emerald-800' : ''}
              >
                {decision === 'approve' ? 'Setujui Pencairan' : 'Tolak Pengajuan'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
