import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Globe, Layers, Plus, Pencil, Trash2, Power, Save, Truck, CheckCircle2, XCircle, Clock } from 'lucide-react';
import {
  CommissionRuleItem,
  financeApi,
  FinancialPolicyData,
  FinanceAnterinTariffRule,
  FinanceAnterinTariffProposal,
} from '../../api/finance';
import { formatRupiah, formatDate } from '../../utils/formatters';
import { Button, Skeleton, useToast, cn } from '../ui';

interface FinancePoliciesSectionProps {
  searchQuery: string;
}

export const FinancePoliciesSection: React.FC<FinancePoliciesSectionProps> = ({ searchQuery }) => {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [switchingMode, setSwitchingMode] = useState(false);

  const [policy, setPolicy] = useState<FinancialPolicyData>({
    commission_mode: 'global',
    buyer_service_fee_type: 'flat',
    buyer_service_fee_value: 1000,
    buyer_service_fee_max: null,
    seller_payout_fee_type: 'flat',
    seller_payout_fee_value: 0,
    min_payout_amount: 10000,
    payout_auto_approve: true,
    reservation_ttl_minutes: 15,
    notes: '',
  });
  const [rules, setRules] = useState<CommissionRuleItem[]>([]);
  const [anterinRules, setAnterinRules] = useState<FinanceAnterinTariffRule[]>([]);
  const [tariffProposals, setTariffProposals] = useState<FinanceAnterinTariffProposal[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});
  const [processingProposalId, setProcessingProposalId] = useState<number | null>(null);
  const [simSubtotal, setSimSubtotal] = useState(250000);
  const [simPayout, setSimPayout] = useState(500000);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [polRes, rulesRes, tariffRes] = await Promise.all([
        financeApi.getPolicies(),
        financeApi.getCommissionRules(),
        financeApi.getAnterinTariffs(),
      ]);
      if (polRes.data?.policy) {
        setPolicy({
          ...polRes.data.policy,
          notes: polRes.data.policy.notes || '',
        });
      }
      setRules(rulesRes.data?.rules || []);
      setAnterinRules(tariffRes.data?.rules || []);
      setTariffProposals(tariffRes.data?.proposals || []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat kebijakan keuangan.');
    } finally {
      setLoading(false);
    }
  };

  const handleApproveTariff = async (proposalId: number) => {
    setProcessingProposalId(proposalId);
    try {
      await financeApi.approveAnterinTariff(
        proposalId,
        reviewNotes[proposalId]?.trim() || 'Disetujui oleh Finance'
      );
      toast.success('Usulan tarif AnterIn Express disetujui dan langsung diterapkan.');
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menyetujui usulan tarif.');
    } finally {
      setProcessingProposalId(null);
    }
  };

  const handleRejectTariff = async (proposalId: number) => {
    const note = (reviewNotes[proposalId] || '').trim();
    if (!note) {
      toast.error('Tuliskan alasan penolakan pada kolom catatan Finance terlebih dahulu.');
      return;
    }
    setProcessingProposalId(proposalId);
    try {
      await financeApi.rejectAnterinTariff(proposalId, note);
      toast.success('Usulan tarif AnterIn Express ditolak.');
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menolak usulan tarif.');
    } finally {
      setProcessingProposalId(null);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicy(true);
    try {
      const res = await financeApi.updatePolicies({
        commission_mode: policy.commission_mode,
        buyer_service_fee_type: policy.buyer_service_fee_type,
        buyer_service_fee_value: Number(policy.buyer_service_fee_value) || 0,
        buyer_service_fee_max: policy.buyer_service_fee_max
          ? Number(policy.buyer_service_fee_max)
          : null,
        seller_payout_fee_type: policy.seller_payout_fee_type,
        seller_payout_fee_value: Number(policy.seller_payout_fee_value) || 0,
        min_payout_amount: Number(policy.min_payout_amount) || 10000,
        payout_auto_approve: policy.payout_auto_approve,
        reservation_ttl_minutes: Number(policy.reservation_ttl_minutes) || 15,
        notes: policy.notes || null,
      });
      if (res.data?.policy) {
        setPolicy({ ...res.data.policy, notes: res.data.policy.notes || '' });
      }
      toast.success('Kebijakan potongan aplikasi & payout berhasil disimpan.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menyimpan kebijakan keuangan.');
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleSwitchCommissionMode = async (mode: 'global' | 'custom') => {
    if (policy.commission_mode === mode) return;
    setSwitchingMode(true);
    try {
      const res = await financeApi.updatePolicies({ commission_mode: mode });
      if (res.data?.policy) {
        setPolicy({ ...res.data.policy, notes: res.data.policy.notes || '' });
      }
      toast.success(
        mode === 'global'
          ? 'Mode Komisi diubah ke Global (Default). Aturan khusus sementara tidak diterapkan.'
          : 'Mode Komisi diubah ke Dibedakan. Aturan per Toko & Kategori kini aktif.'
      );
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengubah mode komisi.');
    } finally {
      setSwitchingMode(false);
    }
  };

  const handleToggleRule = async (id: number) => {
    try {
      await financeApi.toggleCommissionRule(id);
      toast.success('Status aturan komisi diperbarui.');
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengubah status aturan.');
    }
  };

  const handleDeleteRule = async (id: number) => {
    try {
      await financeApi.deleteCommissionRule(id);
      setConfirmDeleteId(null);
      toast.success('Aturan komisi dihapus.');
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menghapus aturan.');
    }
  };

  const previewBuyerFee = (() => {
    if (policy.buyer_service_fee_value <= 0) return 0;
    let fee =
      policy.buyer_service_fee_type === 'percent'
        ? Math.round((simSubtotal * policy.buyer_service_fee_value) / 10000)
        : policy.buyer_service_fee_value;
    if (policy.buyer_service_fee_type === 'percent' && policy.buyer_service_fee_max) {
      fee = Math.min(fee, policy.buyer_service_fee_max);
    }
    return Math.max(0, fee);
  })();

  const previewPayoutFee = (() => {
    if (policy.seller_payout_fee_value <= 0) return 0;
    const fee =
      policy.seller_payout_fee_type === 'percent'
        ? Math.round((simPayout * policy.seller_payout_fee_value) / 10000)
        : policy.seller_payout_fee_value;
    return Math.min(simPayout, Math.max(0, fee));
  })();

  const displayedRules = rules.filter((r) => {
    if (policy.commission_mode === 'global' && r.scope_type !== 'global') return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        r.name.toLowerCase().includes(q) ||
        (r.category_name || '').toLowerCase().includes(q) ||
        (r.store_name || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Section 1: Platform Fee & Payout Policies */}
      <form
        onSubmit={handleSavePolicy}
        className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-extrabold text-ink-primary">
              Potongan Aplikasi &amp; Kebijakan Pencairan Dana
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Nilai yang disimpan langsung diterapkan ke halaman checkout pembeli dan penarikan saldo seller.
            </p>
          </div>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={savingPolicy}
            leftIcon={<Save className="w-3.5 h-3.5" />}
            className="bg-emerald-700 hover:bg-emerald-800"
          >
            Simpan Kebijakan
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Buyer Service Fee */}
          <div className="space-y-3 p-4 rounded-xl border border-slate-200 bg-slate-50/50">
            <h3 className="text-xs font-bold text-ink-primary">Biaya Layanan Pembeli (Checkout)</h3>

            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
                Tipe Potongan
              </label>
              <select
                value={policy.buyer_service_fee_type}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    buyer_service_fee_type: e.target.value as 'flat' | 'percent',
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600"
              >
                <option value="flat">Nominal Tetap (Rupiah)</option>
                <option value="percent">Persentase (Basis Points, 100 = 1%)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
                {policy.buyer_service_fee_type === 'percent'
                  ? `Nilai Persen dalam Basis Points (${(policy.buyer_service_fee_value / 100).toFixed(2)}%)`
                  : 'Nominal Biaya Layanan (Rp)'}
              </label>
              <input
                type="number"
                min={0}
                value={policy.buyer_service_fee_value}
                onChange={(e) =>
                  setPolicy({ ...policy, buyer_service_fee_value: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
              />
            </div>

            {policy.buyer_service_fee_type === 'percent' && (
              <div>
                <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
                  Batas Maksimum Biaya (Rp, Opsional)
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="Kosongkan jika tanpa batas"
                  value={policy.buyer_service_fee_max ?? ''}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      buyer_service_fee_max: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                />
              </div>
            )}
          </div>

          {/* Seller Payout Fee & Limits */}
          <div className="space-y-3 p-4 rounded-xl border border-slate-200 bg-slate-50/50">
            <h3 className="text-xs font-bold text-ink-primary">Biaya Admin &amp; Batas Payout Seller</h3>

            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
                Tipe Biaya Admin Payout
              </label>
              <select
                value={policy.seller_payout_fee_type}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    seller_payout_fee_type: e.target.value as 'flat' | 'percent',
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600"
              >
                <option value="flat">Nominal Tetap (Rupiah)</option>
                <option value="percent">Persentase (Basis Points, 100 = 1%)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
                {policy.seller_payout_fee_type === 'percent'
                  ? `Nilai Admin Payout (${(policy.seller_payout_fee_value / 100).toFixed(2)}%)`
                  : 'Nominal Biaya Admin Payout (Rp)'}
              </label>
              <input
                type="number"
                min={0}
                value={policy.seller_payout_fee_value}
                onChange={(e) =>
                  setPolicy({ ...policy, seller_payout_fee_value: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
                Minimal Penarikan Seller (Rp)
              </label>
              <input
                type="number"
                min={1000}
                value={policy.min_payout_amount}
                onChange={(e) =>
                  setPolicy({ ...policy, min_payout_amount: Number(e.target.value) || 10000 })
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
              />
            </div>
          </div>

          {/* Operational Mode & Live Simulator */}
          <div className="space-y-3 p-4 rounded-xl border border-slate-200 bg-slate-50/50">
            <h3 className="text-xs font-bold text-ink-primary">Mode Persetujuan &amp; Simulasi</h3>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={policy.payout_auto_approve}
                onChange={(e) => setPolicy({ ...policy, payout_auto_approve: e.target.checked })}
                className="mt-0.5 text-emerald-700 rounded"
              />
              <span className="text-xs">
                <strong className="block text-ink-primary">Payout Seller Otomatis</strong>
                <span className="text-[11px] text-ink-secondary">
                  Jika dimatikan, penarikan seller masuk antrean persetujuan Finance terlebih dahulu.
                </span>
              </span>
            </label>

            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
                Durasi Reservasi Stok Checkout (Menit)
              </label>
              <input
                type="number"
                min={5}
                max={1440}
                value={policy.reservation_ttl_minutes}
                onChange={(e) =>
                  setPolicy({ ...policy, reservation_ttl_minutes: Number(e.target.value) || 15 })
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
              />
            </div>

            <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2 text-[11px]">
              <p className="font-bold text-ink-primary">Simulasi Langsung</p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-secondary">Belanja {formatRupiah(simSubtotal)}:</span>
                <strong className="text-emerald-700 tabular-nums">
                  Layanan {formatRupiah(previewBuyerFee)}
                </strong>
              </div>
              <input
                type="number"
                value={simSubtotal}
                onChange={(e) => setSimSubtotal(Number(e.target.value) || 0)}
                className="w-full px-2.5 py-1 text-[11px] rounded-lg border border-slate-200 tabular-nums"
                aria-label="Simulasi subtotal checkout"
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-ink-secondary">Tarik {formatRupiah(simPayout)}:</span>
                <strong className="text-slate-900 tabular-nums">
                  Admin {formatRupiah(previewPayoutFee)}
                </strong>
              </div>
              <input
                type="number"
                value={simPayout}
                onChange={(e) => setSimPayout(Number(e.target.value) || 0)}
                className="w-full px-2.5 py-1 text-[11px] rounded-lg border border-slate-200 tabular-nums"
                aria-label="Simulasi nominal penarikan seller"
              />
            </div>
          </div>
        </div>
      </form>

      {/* Section 2: Commission Rules with Global vs Custom Mode Toggle */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-extrabold text-ink-primary">Aturan Komisi Penjualan</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                {policy.commission_mode === 'global'
                  ? 'Mode Global (Default) aktif: seluruh toko memakai tarif Global tanpa menerapkan pengecualian.'
                  : 'Mode Dibedakan aktif: aturan khusus dievaluasi dengan prioritas Toko > Kategori > Global.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Prominent Global vs Dibedakan Switcher */}
              <div
                className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
                role="group"
                aria-label="Pilih mode aturan komisi"
              >
                <button
                  type="button"
                  disabled={switchingMode}
                  onClick={() => handleSwitchCommissionMode('global')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors',
                    policy.commission_mode === 'global'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:text-ink-primary'
                  )}
                >
                  <Globe className="w-3.5 h-3.5" />
                  Global (Default)
                </button>
                <button
                  type="button"
                  disabled={switchingMode}
                  onClick={() => handleSwitchCommissionMode('custom')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors',
                    policy.commission_mode === 'custom'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:text-ink-primary'
                  )}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Dibedakan (Per Kategori / Toko)
                </button>
              </div>

              <Link
                to="/finance/policies/commission/new"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Aturan
              </Link>
            </div>
          </div>
        </div>

        {displayedRules.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-xs font-semibold text-ink-primary">
              Belum ada aturan komisi pada mode ini.
            </p>
            <p className="text-[11px] text-ink-secondary">
              Sistem otomatis memakai komisi default 5% (500 bps) hingga Anda menambahkan aturan khusus.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-ink-secondary text-[11px] font-semibold">
                <tr>
                  <th className="px-4 py-3">Nama Aturan</th>
                  <th className="px-4 py-3">Cakupan</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3 text-right">Tarif (%)</th>
                  <th className="px-4 py-3 text-right">Tambahan Tetap</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedRules.map((rule) => (
                  <tr key={rule.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-ink-primary">{rule.name}</p>
                      <p className="text-[10px] text-ink-secondary">Prioritas: {rule.priority}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                          rule.scope_type === 'store'
                            ? 'bg-blue-50 text-blue-700'
                            : rule.scope_type === 'category'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-emerald-50 text-emerald-800'
                        )}
                      >
                        {rule.scope_type === 'store'
                          ? 'Khusus Toko'
                          : rule.scope_type === 'category'
                          ? 'Khusus Kategori'
                          : 'Global'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-primary">
                      {rule.scope_type === 'store'
                        ? rule.store_name || '-'
                        : rule.scope_type === 'category'
                        ? rule.category_name || '-'
                        : 'Semua Toko & Kategori'}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-ink-primary tabular-nums">
                      {rule.rate_percent}% ({rule.rate_basis_points} bps)
                    </td>
                    <td className="px-4 py-3 text-right text-ink-secondary tabular-nums">
                      {rule.fixed_amount > 0 ? formatRupiah(rule.fixed_amount) : '-'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                          rule.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        )}
                      >
                        {rule.status === 'active' ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleRule(rule.id)}
                          title="Aktifkan / Nonaktifkan"
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <Link
                          to={`/finance/policies/commission/${rule.id}/edit`}
                          title="Ubah Aturan"
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Link>
                        {confirmDeleteId === rule.id ? (
                          <span className="inline-flex items-center gap-1 ml-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteRule(rule.id)}
                              className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold"
                            >
                              Ya, Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-lg border border-slate-200 text-[10px] font-semibold"
                            >
                              Batal
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rule.id)}
                            title="Hapus Aturan"
                            className="p-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 3: AnterIn Express Tariff Governance (Operator Proposes -> Finance Approves) */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-ink-primary flex items-center gap-2">
              <Truck className="w-4 h-4 text-rose-600" />
              <span>Tarif Ongkos Kirim AnterIn Express &amp; Persetujuan Operator</span>
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Perubahan tarif simulasi dan ongkos kirim yang diajukan Operator AnterIn baru berlaku setelah disetujui tim Finance.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">
            {tariffProposals.filter((p) => p.status === 'pending').length} Usulan Menunggu
          </span>
        </div>

        {/* Active Tariff Rules Snapshot */}
        <div className="p-5 sm:p-6 bg-slate-50/70 border-b border-slate-100">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">
            Tarif Aktif Saat Ini
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {anterinRules.map((rule) => (
              <div
                key={rule.service_code}
                className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-ink-primary">{rule.service_name}</span>
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-bold">
                    {rule.service_code}
                  </span>
                </div>
                <div className="text-[11px] text-ink-secondary space-y-0.5 tabular-nums">
                  <p>Biaya Dasar: <strong className="text-ink-primary">{formatRupiah(rule.base_fee)}</strong></p>
                  <p>Per km: <strong className="text-ink-primary">{formatRupiah(rule.per_km_rate)}/km</strong></p>
                  <p>Tambahan berat: <strong className="text-ink-primary">{formatRupiah(rule.per_kg_rate)}/kg</strong></p>
                  <p>Min. Ongkir: <strong className="text-emerald-700">{formatRupiah(rule.min_fee)}</strong></p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Proposals Queue & History */}
        {tariffProposals.length === 0 ? (
          <div className="p-8 text-center text-xs text-ink-secondary">
            Belum ada usulan perubahan tarif dari Operator AnterIn Express.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {tariffProposals.map((prop) => {
              const isPending = prop.status === 'pending';
              const isBusy = processingProposalId === prop.id;
              return (
                <div
                  key={prop.id}
                  className={cn(
                    'p-5 space-y-3',
                    isPending ? 'bg-amber-50/30' : 'bg-white'
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-xs text-ink-primary">
                          {prop.service_name}
                        </span>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                            prop.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700'
                              : prop.status === 'rejected'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-100 text-amber-800'
                          )}
                        >
                          {prop.status === 'approved' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : prop.status === 'rejected' ? (
                            <XCircle className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          <span>
                            {prop.status === 'approved'
                              ? 'Disetujui & Aktif'
                              : prop.status === 'rejected'
                              ? 'Ditolak'
                              : 'Menunggu Persetujuan Finance'}
                          </span>
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-secondary">
                        Diusulkan oleh <strong>{prop.proposed_by_name || 'Operator AnterIn'}</strong>
                        {prop.created_at ? ` • ${formatDate(prop.created_at)}` : ''}
                      </p>
                      <p className="text-xs text-ink-primary bg-white border border-slate-200/80 px-3 py-1.5 rounded-lg inline-block">
                        Alasan: {prop.reason}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums">
                      <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200">
                        <span className="text-ink-secondary block">Base</span>
                        <strong>{formatRupiah(prop.base_fee)}</strong>
                      </div>
                      <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200">
                        <span className="text-ink-secondary block">/km</span>
                        <strong>{formatRupiah(prop.per_km_rate)}</strong>
                      </div>
                      <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200">
                        <span className="text-ink-secondary block">/kg</span>
                        <strong>{formatRupiah(prop.per_kg_rate)}</strong>
                      </div>
                      <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200">
                        <span className="text-ink-secondary block">Min</span>
                        <strong>{formatRupiah(prop.min_fee)}</strong>
                      </div>
                    </div>
                  </div>

                  {isPending ? (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2">
                      <input
                        type="text"
                        value={reviewNotes[prop.id] || ''}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({ ...prev, [prop.id]: e.target.value }))
                        }
                        placeholder="Catatan Finance (wajib diisi jika menolak)..."
                        className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          isLoading={isBusy}
                          onClick={() => handleRejectTariff(prop.id)}
                        >
                          Tolak Usulan
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          isLoading={isBusy}
                          onClick={() => handleApproveTariff(prop.id)}
                          className="bg-emerald-700 hover:bg-emerald-800"
                        >
                          Setujui &amp; Terapkan
                        </Button>
                      </div>
                    </div>
                  ) : (
                    prop.review_note && (
                      <p className="text-[11px] text-ink-secondary">
                        Catatan {prop.reviewed_by_name || 'Finance'}:{' '}
                        <strong className="text-ink-primary">{prop.review_note}</strong>
                      </p>
                    )
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
