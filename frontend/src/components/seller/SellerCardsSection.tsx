import React, { useState } from 'react';
import { CreditCard, Landmark, Plus, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { SellerPayoutAccount } from '../../types';
import { sellerApi } from '../../api/seller';
import { Button, ConfirmDialog, Modal, useToast, cn } from '../ui';

interface SellerCardsSectionProps {
  accounts: SellerPayoutAccount[];
  onRefresh: () => Promise<void> | void;
  compact?: boolean;
  onManageAll?: () => void;
}

const CARD_THEMES: Record<
  SellerPayoutAccount['card_theme'],
  { label: string; bgClass: string }
> = {
  dark: {
    label: 'Hitam Elegan',
    bgClass: 'bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 text-white',
  },
  blue: {
    label: 'Biru BeliIn',
    bgClass: 'bg-gradient-to-br from-[#1D4ED8] via-[#2563EB] to-[#1E3A8A] text-white',
  },
  emerald: {
    label: 'Hijau Emerald',
    bgClass: 'bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-800 text-white',
  },
  amber: {
    label: 'Oranye Hangat',
    bgClass: 'bg-gradient-to-br from-orange-600 via-amber-600 to-rose-600 text-white',
  },
};

export const SellerCardsSection: React.FC<SellerCardsSectionProps> = ({
  accounts,
  onRefresh,
  compact = false,
  onManageAll,
}) => {
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [accountType, setAccountType] = useState<'card' | 'bank'>('card');
  const [providerName, setProviderName] = useState('BCA');
  const [holderName, setHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [expiryMonth, setExpiryMonth] = useState('09');
  const [expiryYear, setExpiryYear] = useState('29');
  const [cardTheme, setCardTheme] = useState<'dark' | 'blue' | 'emerald' | 'amber'>('dark');
  const [submitting, setSubmitting] = useState(false);
  const [deletingTarget, setDeletingTarget] = useState<SellerPayoutAccount | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const handleAddCard = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await sellerApi.addPayoutAccount({
        account_type: accountType,
        provider_name: providerName,
        holder_name: holderName,
        account_number: accountNumber,
        expiry_month: accountType === 'card' ? expiryMonth : undefined,
        expiry_year: accountType === 'card' ? expiryYear : undefined,
        card_theme: cardTheme,
      });
      toast.success('Kartu / rekening berhasil ditambahkan!');
      setModalOpen(false);
      setHolderName('');
      setAccountNumber('');
      await onRefresh();
    } catch (err: any) {
      const apiErrors = err.response?.data?.errors;
      const firstError = apiErrors ? Object.values(apiErrors).flat()[0] : null;
      toast.error(String(firstError || err.response?.data?.message || 'Gagal menambah kartu.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetDefault = async (acc: SellerPayoutAccount) => {
    try {
      await sellerApi.setDefaultPayoutAccount(acc.id);
      toast.success(`${acc.provider_name} dijadikan rekening utama.`);
      await onRefresh();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui kartu utama.');
    }
  };

  const handleDelete = async () => {
    if (!deletingTarget) return;
    setDeletingBusy(true);
    try {
      await sellerApi.deletePayoutAccount(deletingTarget.id);
      toast.success('Kartu / rekening dihapus.');
      setDeletingTarget(null);
      await onRefresh();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menghapus kartu.');
    } finally {
      setDeletingBusy(false);
    }
  };

  const cleanDigits = accountNumber.replace(/\D/g, '');
  const liveLast4 = cleanDigits.length >= 4 ? cleanDigits.slice(-4) : '0000';
  const liveMasked =
    accountType === 'card' ? `**** **** **** ${liveLast4}` : `**** ${liveLast4}`;

  const displayedAccounts = compact ? accounts.slice(0, 2) : accounts;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-brand-600" />
          <h3 className="text-sm font-extrabold text-ink-primary">
            {compact ? 'Kartu & Rekening Saya' : 'Kartu & Rekening Penarikan'}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {compact && onManageAll && accounts.length > 2 && (
            <button
              type="button"
              onClick={onManageAll}
              className="text-xs font-semibold text-brand-600 hover:underline"
            >
              Lihat Semua
            </button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setModalOpen(true)}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
          >
            Tambah Baru
          </Button>
        </div>
      </div>

      {accounts.length === 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-amber-950">
                Belum Ada Kartu / Rekening Bank Terdaftar
              </p>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                Anda wajib menambahkan minimal satu kartu debit atau rekening bank terlebih dahulu
                sebelum dapat menarik saldo keuntungan penjualan.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setModalOpen(true)}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            className="shrink-0"
          >
            Tambah Kartu / Rekening
          </Button>
        </div>
      ) : (
        <div
          className={cn(
            'grid gap-4',
            compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
          )}
        >
          {displayedAccounts.map((acc) => {
            const theme = CARD_THEMES[acc.card_theme] || CARD_THEMES.dark;
            return (
              <div key={acc.id} className="space-y-2">
                <div
                  className={cn(
                    'rounded-2xl p-5 shadow-soft relative overflow-hidden flex flex-col justify-between min-h-[168px]',
                    theme.bgClass
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider',
                        acc.is_default
                          ? 'bg-white text-slate-900'
                          : 'bg-white/15 text-white'
                      )}
                    >
                      {acc.is_default ? 'Utama' : 'Aktif'}
                    </span>
                    <span className="text-sm font-extrabold tracking-wide">
                      {acc.provider_name}
                    </span>
                  </div>

                  <div className="py-3">
                    <p className="text-[10px] uppercase tracking-wider text-white/70">
                      {acc.account_type === 'card' ? 'Nomor Kartu' : 'Nomor Rekening'}
                    </p>
                    <p className="text-base sm:text-lg font-mono font-bold tracking-wider mt-0.5">
                      {acc.account_number_masked}
                    </p>
                  </div>

                  <div className="flex items-end justify-between text-xs pt-1 border-t border-white/15">
                    <div className="min-w-0">
                      <p className="text-[10px] text-white/70">Pemilik</p>
                      <p className="font-bold truncate">{acc.holder_name}</p>
                    </div>
                    {acc.account_type === 'card' && acc.expiry_month && acc.expiry_year ? (
                      <div className="text-right shrink-0">
                        <p className="text-[10px] text-white/70">EXP</p>
                        <p className="font-mono font-bold">
                          {acc.expiry_month}/{acc.expiry_year}
                        </p>
                      </div>
                    ) : (
                      <Landmark className="w-4 h-4 text-white/80 shrink-0" />
                    )}
                  </div>
                </div>

                {!compact && (
                  <div className="flex items-center justify-between px-1">
                    {acc.is_default ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Rekening Penarikan Utama
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSetDefault(acc)}
                        className="text-[11px] font-semibold text-brand-600 hover:underline"
                      >
                        Jadikan Utama
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeletingTarget(acc)}
                      className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Card / Bank Modal with Live Preview */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        size="md"
        title="Tambah Kartu atau Rekening Bank"
        description="Rekening ini digunakan sebagai tujuan pencairan keuntungan penjualan toko Anda."
      >
        <form onSubmit={handleAddCard} className="space-y-4">
          {/* Live Card Preview */}
          <div
            className={cn(
              'rounded-2xl p-4 shadow-sm flex flex-col justify-between min-h-[140px]',
              CARD_THEMES[cardTheme].bgClass
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded">
                {accountType === 'card' ? 'Kartu Debit / Kredit' : 'Rekening Bank'}
              </span>
              <span className="text-sm font-extrabold">{providerName || 'BANK'}</span>
            </div>
            <p className="text-base font-mono font-bold tracking-wider py-2">{liveMasked}</p>
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold truncate">
                {holderName.trim().toUpperCase() || 'NAMA PEMILIK'}
              </span>
              {accountType === 'card' && (
                <span className="font-mono font-semibold">
                  {expiryMonth || '09'}/{expiryYear || '29'}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              { value: 'card', label: 'Kartu Debit / Visa / MC', icon: CreditCard },
              { value: 'bank', label: 'Rekening Bank Lokal', icon: Landmark },
            ].map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setAccountType(opt.value as 'card' | 'bank')}
                  className={cn(
                    'p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all',
                    accountType === opt.value
                      ? 'bg-brand-50 border-brand-600 text-brand-700'
                      : 'bg-slate-50 border-slate-200 text-ink-secondary'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Bank / Penerbit <span className="text-rose-500">*</span>
              </label>
              <select
                value={providerName}
                onChange={(e) => setProviderName(e.target.value)}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
              >
                <option value="BCA">BCA</option>
                <option value="Mandiri">Bank Mandiri</option>
                <option value="BRI">BRI</option>
                <option value="BNI">BNI</option>
                <option value="SeaBank">SeaBank</option>
                <option value="Bank Jago">Bank Jago</option>
                <option value="Visa">Visa</option>
                <option value="Mastercard">Mastercard</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Warna Kartu
              </label>
              <select
                value={cardTheme}
                onChange={(e) => setCardTheme(e.target.value as SellerPayoutAccount['card_theme'])}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
              >
                {Object.entries(CARD_THEMES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              Nama Pemilik Sesuai Rekening / Kartu <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              placeholder="Contoh: HENDRO WIJAYA"
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600 uppercase"
            />
          </div>

          <div className={cn('grid gap-3', accountType === 'card' ? 'grid-cols-3' : 'grid-cols-1')}>
            <div className={accountType === 'card' ? 'col-span-2' : ''}>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                {accountType === 'card' ? 'Nomor Kartu' : 'Nomor Rekening'}{' '}
                <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                minLength={8}
                maxLength={24}
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder={accountType === 'card' ? '4532 0199 8877 4356' : '1234567890'}
                className="w-full p-2.5 text-xs font-mono rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
              />
            </div>

            {accountType === 'card' && (
              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1">
                  Exp (MM/YY)
                </label>
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    maxLength={2}
                    value={expiryMonth}
                    onChange={(e) => setExpiryMonth(e.target.value.replace(/\D/g, ''))}
                    placeholder="09"
                    className="w-full p-2.5 text-xs font-mono text-center rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
                  />
                  <span className="text-slate-400 font-bold">/</span>
                  <input
                    type="text"
                    maxLength={2}
                    value={expiryYear}
                    onChange={(e) => setExpiryYear(e.target.value.replace(/\D/g, ''))}
                    placeholder="29"
                    className="w-full p-2.5 text-xs font-mono text-center rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
              Simpan Kartu / Rekening
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deletingTarget}
        onClose={() => setDeletingTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Kartu / Rekening?"
        description={`Rekening ${deletingTarget?.provider_name} (${deletingTarget?.account_number_masked}) akan dihapus dari daftar penarikan Anda.`}
        confirmText="Ya, Hapus"
        tone="danger"
        isLoading={deletingBusy}
      />
    </div>
  );
};
