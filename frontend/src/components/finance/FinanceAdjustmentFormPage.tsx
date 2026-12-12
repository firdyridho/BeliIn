import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { financeApi } from '../../api/finance';
import { Button, Skeleton, useToast } from '../ui';

interface FinanceAdjustmentFormPageProps {
  onCreated: () => Promise<void> | void;
}

export const FinanceAdjustmentFormPage: React.FC<FinanceAdjustmentFormPageProps> = ({
  onCreated,
}) => {
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [sellers, setSellers] = useState<Array<{ id: number; name: string; owner_name: string }>>([]);
  const [reconciliations, setReconciliations] = useState<
    Array<{ id: number; reference_number: string; status: string }>
  >([]);

  const [accountOwnerType, setAccountOwnerType] = useState<'platform' | 'seller'>('platform');
  const [accountOwnerId, setAccountOwnerId] = useState<string>('');
  const [reconciliationId, setReconciliationId] = useState<string>('');
  const [adjustmentType, setAdjustmentType] = useState<
    'correction' | 'reversal' | 'manual_credit' | 'manual_debit'
  >('correction');
  const [direction, setDirection] = useState<'credit' | 'debit'>('credit');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [resolveReconciliation, setResolveReconciliation] = useState(false);

  useEffect(() => {
    async function loadOptions() {
      setLoading(true);
      try {
        const res = await financeApi.getAdjustments();
        setSellers(res.data.options.sellers || []);
        setReconciliations(res.data.options.reconciliations || []);
      } catch (err: any) {
        toast.error(err?.response?.data?.message || 'Gagal memuat opsi penyesuaian.');
      } finally {
        setLoading(false);
      }
    }
    loadOptions();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (accountOwnerType === 'seller' && !accountOwnerId) {
      toast.error('Pilih toko/seller tujuan penyesuaian.');
      return;
    }

    setSubmitting(true);
    try {
      await financeApi.createAdjustment({
        reconciliation_id: reconciliationId ? Number(reconciliationId) : null,
        account_owner_type: accountOwnerType,
        account_owner_id: accountOwnerType === 'seller' ? Number(accountOwnerId) : 1,
        adjustment_type: adjustmentType,
        direction,
        amount: Number(amount),
        reason: reason.trim(),
        resolve_reconciliation: resolveReconciliation,
      });
      toast.success('Penyesuaian buku besar append-only berhasil dicatat.');
      await onCreated();
      navigate('/finance/reconciliation');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mencatat penyesuaian.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Skeleton className="h-96 w-full rounded-2xl" />;

  return (
    <div className="max-w-3xl space-y-5">
      <Link
        to="/finance/reconciliation"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-ink-primary"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke Rekonsiliasi &amp; Ledger
      </Link>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5"
      >
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-base font-extrabold text-ink-primary">
            Catat Penyesuaian Buku Besar (Append-Only)
          </h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Entri historis tidak pernah diubah/dihapus. Setiap koreksi membuat entri baru dengan audit trail lengkap.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ink-primary mb-1">
              Target Akun
            </label>
            <select
              value={accountOwnerType}
              onChange={(e) => setAccountOwnerType(e.target.value as 'platform' | 'seller')}
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="platform">Kas Platform BeliIn</option>
              <option value="seller">Saldo Toko / Seller (Memengaruhi Saldo Siap Tarik)</option>
            </select>
          </div>

          {accountOwnerType === 'seller' && (
            <div>
              <label className="block text-xs font-semibold text-ink-primary mb-1">
                Pilih Seller / Toko <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={accountOwnerId}
                onChange={(e) => setAccountOwnerId(e.target.value)}
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600"
              >
                <option value="">-- Pilih Seller --</option>
                {sellers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.owner_name})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-ink-primary mb-1">
              Jenis Penyesuaian
            </label>
            <select
              value={adjustmentType}
              onChange={(e) => setAdjustmentType(e.target.value as any)}
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="correction">Koreksi Selisih</option>
              <option value="reversal">Reversal / Pembatalan</option>
              <option value="manual_credit">Kredit Manual</option>
              <option value="manual_debit">Debit Manual</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-primary mb-1">
              Arah Mutasi
            </label>
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as 'credit' | 'debit')}
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="credit">Kredit (+) — Menambah Kas / Saldo</option>
              <option value="debit">Debit (-) — Mengurangi Kas / Saldo</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-primary mb-1">
              Nominal (Rp) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              required
              min={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Contoh: 15000"
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-primary mb-1">
              Tautkan ke Rekonsiliasi (Opsional)
            </label>
            <select
              value={reconciliationId}
              onChange={(e) => setReconciliationId(e.target.value)}
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="">-- Tidak Ditautkan --</option>
              {reconciliations.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.reference_number} ({r.status})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink-primary mb-1">
              Alasan / Berita Acara Audit <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              required
              minLength={5}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Jelaskan sumber selisih dan dasar koreksi..."
              className="w-full p-3 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600"
            />
          </div>

          {reconciliationId && (
            <label className="sm:col-span-2 flex items-center gap-2 text-xs font-semibold text-ink-primary cursor-pointer">
              <input
                type="checkbox"
                checked={resolveReconciliation}
                onChange={(e) => setResolveReconciliation(e.target.checked)}
                className="text-emerald-700 rounded"
              />
              Tandai rekonsiliasi terkait sebagai Selesai (Resolved)
            </label>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
          <Link
            to="/finance/reconciliation"
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-ink-primary hover:bg-slate-50"
          >
            Batal
          </Link>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={submitting}
            leftIcon={<Save className="w-3.5 h-3.5" />}
            className="bg-emerald-700 hover:bg-emerald-800"
          >
            Simpan Penyesuaian
          </Button>
        </div>
      </form>
    </div>
  );
};
