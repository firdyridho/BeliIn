import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { CommissionRulePayload, financeApi } from '../../api/finance';
import { Button, Skeleton, useToast } from '../ui';

export const FinanceCommissionFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [categories, setCategories] = useState<Array<{ id: number; name: string }>>([]);
  const [stores, setStores] = useState<Array<{ id: number; name: string }>>([]);

  const [form, setForm] = useState<CommissionRulePayload>({
    name: '',
    scope_type: 'global',
    category_id: null,
    store_id: null,
    rate_basis_points: 500,
    fixed_amount: 0,
    priority: 0,
    effective_from: '',
    effective_until: '',
    status: 'active',
  });

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await financeApi.getCommissionRules();
        setCategories(res.data.options.categories || []);
        setStores(res.data.options.stores || []);

        if (isEdit && id) {
          const existing = res.data.rules.find((r) => r.id === Number(id));
          if (!existing) {
            toast.error('Aturan komisi tidak ditemukan.');
            navigate('/finance/policies');
            return;
          }
          setForm({
            name: existing.name,
            scope_type: existing.scope_type,
            category_id: existing.category_id,
            store_id: existing.store_id,
            rate_basis_points: existing.rate_basis_points,
            fixed_amount: existing.fixed_amount,
            priority: existing.priority,
            effective_from: existing.effective_from ? existing.effective_from.slice(0, 10) : '',
            effective_until: existing.effective_until ? existing.effective_until.slice(0, 10) : '',
            status: existing.status,
          });
        }
      } catch (err: any) {
        toast.error(err?.response?.data?.message || 'Gagal memuat form aturan komisi.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, isEdit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload: CommissionRulePayload = {
        ...form,
        category_id: form.scope_type === 'category' ? form.category_id : null,
        store_id: form.scope_type === 'store' ? form.store_id : null,
        effective_from: form.effective_from || null,
        effective_until: form.effective_until || null,
      };
      if (isEdit && id) {
        await financeApi.updateCommissionRule(Number(id), payload);
        toast.success('Aturan komisi berhasil diperbarui.');
      } else {
        await financeApi.createCommissionRule(payload);
        toast.success('Aturan komisi baru berhasil dibuat.');
      }
      navigate('/finance/policies');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menyimpan aturan komisi.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <Skeleton className="h-96 w-full rounded-2xl" />;
  }

  return (
    <div className="max-w-3xl space-y-5">
      <Link
        to="/finance/policies"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-ink-primary"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke Kebijakan &amp; Komisi
      </Link>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5"
      >
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-base font-extrabold text-ink-primary">
            {isEdit ? 'Ubah Aturan Komisi' : 'Buat Aturan Komisi Baru'}
          </h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Aturan baru berlaku untuk transaksi checkout berikutnya dan tidak mengubah histori pesanan lama.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink-primary mb-1">
              Nama Aturan <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Contoh: Komisi Kategori Elektronik 3.5%"
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-primary mb-1">
              Cakupan Aturan
            </label>
            <select
              value={form.scope_type}
              onChange={(e) =>
                setForm({
                  ...form,
                  scope_type: e.target.value as 'global' | 'category' | 'store',
                })
              }
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="global">Global (Default Platform)</option>
              <option value="category">Khusus Kategori</option>
              <option value="store">Khusus Toko</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-primary mb-1">Status</label>
            <select
              value={form.status}
              onChange={(e) =>
                setForm({ ...form, status: e.target.value as 'active' | 'inactive' })
              }
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </div>

          {form.scope_type === 'category' && (
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-ink-primary mb-1">
                Pilih Kategori <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={form.category_id ?? ''}
                onChange={(e) =>
                  setForm({ ...form, category_id: e.target.value ? Number(e.target.value) : null })
                }
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600"
              >
                <option value="">-- Pilih Kategori --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {form.scope_type === 'store' && (
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-ink-primary mb-1">
                Pilih Toko <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={form.store_id ?? ''}
                onChange={(e) =>
                  setForm({ ...form, store_id: e.target.value ? Number(e.target.value) : null })
                }
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600"
              >
                <option value="">-- Pilih Toko --</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-ink-primary mb-1">
              Tarif Komisi dalam Basis Points ({(form.rate_basis_points / 100).toFixed(2)}%)
            </label>
            <input
              type="number"
              required
              min={0}
              max={5000}
              value={form.rate_basis_points}
              onChange={(e) =>
                setForm({ ...form, rate_basis_points: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
            />
            <p className="text-[10px] text-ink-secondary mt-1">
              100 bps = 1%, 500 bps = 5%, 250 bps = 2.5%.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-primary mb-1">
              Tambahan Tetap per Unit (Rp, Opsional)
            </label>
            <input
              type="number"
              min={0}
              value={form.fixed_amount ?? 0}
              onChange={(e) => setForm({ ...form, fixed_amount: Number(e.target.value) || 0 })}
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-primary mb-1">
              Prioritas (Angka lebih besar menang)
            </label>
            <input
              type="number"
              value={form.priority ?? 0}
              onChange={(e) => setForm({ ...form, priority: Number(e.target.value) || 0 })}
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink-primary mb-1">
                Berlaku Mulai
              </label>
              <input
                type="date"
                value={form.effective_from || ''}
                onChange={(e) => setForm({ ...form, effective_from: e.target.value })}
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-primary mb-1">
                Berlaku Sampai
              </label>
              <input
                type="date"
                value={form.effective_until || ''}
                onChange={(e) => setForm({ ...form, effective_until: e.target.value })}
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
          <Link
            to="/finance/policies"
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
            {isEdit ? 'Simpan Perubahan' : 'Buat Aturan Komisi'}
          </Button>
        </div>
      </form>
    </div>
  );
};
