import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User as UserIcon,
  MapPin,
  Lock,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  Phone,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import { authApi } from '../api/auth';
import { useAuthStore } from '../store/authStore';
import { UserAddress } from '../types';
import { Button, ConfirmDialog, EmptyState, Modal, Skeleton, useToast, cn } from '../components/ui';

type ProfileTab = 'profile' | 'addresses';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user, setUser } = useAuthStore();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState<ProfileTab>('profile');
  const [loading, setLoading] = useState(true);

  // Profile form
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Addresses state
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<UserAddress | null>(null);
  const [deletingAddress, setDeletingAddress] = useState<UserAddress | null>(null);
  const [savingAddress, setSavingAddress] = useState(false);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const [recipientName, setRecipientName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [province, setProvince] = useState('DKI Jakarta');
  const [city, setCity] = useState('Jakarta Selatan');
  const [district, setDistrict] = useState('Kebayoran Baru');
  const [village, setVillage] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [isDefault, setIsDefault] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [meRes, addrRes] = await Promise.allSettled([
        authApi.getMe(),
        authApi.getAddresses(),
      ]);

      if (meRes.status === 'fulfilled' && meRes.value.data) {
        setUser(meRes.value.data);
        setName(meRes.value.data.name || '');
        setPhone(meRes.value.data.phone || '');
      }

      if (addrRes.status === 'fulfilled') {
        setAddresses(addrRes.value.data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login?redirect=/profile');
      return;
    }
    loadData();
  }, [isAuthenticated, navigate]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authApi.updateProfile({
        name: name.trim(),
        phone: phone.trim() || undefined,
      });
      setUser(res.data);
      toast.success('Profil akun berhasil diperbarui.');
    } catch (err: any) {
      const apiErrors = err.response?.data?.errors;
      const firstErr = apiErrors ? Object.values(apiErrors).flat()[0] : null;
      toast.error(String(firstErr || err.response?.data?.message || 'Gagal memperbarui profil.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    setSavingPassword(true);
    try {
      await authApi.updatePassword({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      });
      toast.success('Kata sandi berhasil diperbarui.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      const apiErrors = err.response?.data?.errors;
      const firstErr = apiErrors ? Object.values(apiErrors).flat()[0] : null;
      toast.error(String(firstErr || err.response?.data?.message || 'Gagal mengganti kata sandi.'));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleOpenCreateAddress = () => {
    setEditingAddress(null);
    setRecipientName(user?.name || '');
    setAddrPhone(user?.phone || '');
    setProvince('DKI Jakarta');
    setCity('Jakarta Selatan');
    setDistrict('');
    setVillage('');
    setPostalCode('');
    setAddressLine('');
    setIsDefault(addresses.length === 0);
    setAddressModalOpen(true);
  };

  const handleOpenEditAddress = (addr: UserAddress) => {
    setEditingAddress(addr);
    setRecipientName(addr.recipient_name || addr.receiver_name || '');
    setAddrPhone(addr.phone || addr.phone_number || '');
    setProvince(addr.province || 'DKI Jakarta');
    setCity(addr.city || '');
    setDistrict(addr.district || '');
    setVillage(addr.village || '');
    setPostalCode(addr.postal_code || '');
    setAddressLine(addr.address_line || addr.full_address || '');
    setIsDefault(!!addr.is_default);
    setAddressModalOpen(true);
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAddress(true);
    try {
      const payload = {
        recipient_name: recipientName.trim(),
        phone: addrPhone.trim(),
        province: province.trim(),
        city: city.trim(),
        district: district.trim() || '-',
        village: village.trim() || undefined,
        postal_code: postalCode.trim(),
        address_line: addressLine.trim(),
        is_default: isDefault,
      };
      if (editingAddress) {
        await authApi.updateAddress(editingAddress.id, payload);
        toast.success('Alamat berhasil diperbarui.');
      } else {
        await authApi.createAddress(payload);
        toast.success('Alamat baru berhasil disimpan.');
      }
      setAddressModalOpen(false);
      await loadData();
    } catch (err: any) {
      const apiErrors = err.response?.data?.errors;
      const firstErr = apiErrors ? Object.values(apiErrors).flat()[0] : null;
      toast.error(String(firstErr || err.response?.data?.message || 'Gagal menyimpan alamat.'));
    } finally {
      setSavingAddress(false);
    }
  };

  const handleSetDefault = async (addr: UserAddress) => {
    try {
      await authApi.setDefaultAddress(addr.id);
      toast.success('Alamat utama diperbarui.');
      await loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mengatur alamat utama.');
    }
  };

  const handleDeleteAddress = async () => {
    if (!deletingAddress) return;
    setDeletingBusy(true);
    try {
      await authApi.deleteAddress(deletingAddress.id);
      toast.success('Alamat telah dihapus.');
      setDeletingAddress(null);
      await loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menghapus alamat.');
    } finally {
      setDeletingBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto py-6 space-y-5">
        <Skeleton className="h-28 w-full rounded-3xl" />
        <Skeleton className="h-72 w-full rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-2 sm:py-4 space-y-6 pb-20">
      {/* User Header Card */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-7 shadow-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-brand-600 text-white font-black text-xl flex items-center justify-center shrink-0">
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="space-y-1">
            <h1 className="text-lg sm:text-xl font-extrabold text-ink-primary">{user?.name}</h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" />
                {user?.email}
              </span>
              {user?.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" />
                  {user.phone}
                </span>
              )}
            </div>
            {user?.roles && user.roles.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {user.roles.map((r) => (
                  <span
                    key={r}
                    className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold uppercase"
                  >
                    {r}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={cn(
            'px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all',
            activeTab === 'profile'
              ? 'bg-brand-600 text-white shadow-xs'
              : 'text-ink-secondary hover:bg-slate-100'
          )}
        >
          <UserIcon className="w-3.5 h-3.5" />
          <span>Profil &amp; Keamanan</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('addresses')}
          className={cn(
            'px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all',
            activeTab === 'addresses'
              ? 'bg-brand-600 text-white shadow-xs'
              : 'text-ink-secondary hover:bg-slate-100'
          )}
        >
          <MapPin className="w-3.5 h-3.5" />
          <span>Buku Alamat ({addresses.length})</span>
        </button>
      </div>

      {activeTab === 'profile' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Edit Profile */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-4">
            <h2 className="text-sm font-extrabold text-ink-primary inline-flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-brand-600" />
              Informasi Akun
            </h2>

            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1">
                  Alamat Email
                </label>
                <input
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1">
                  Nomor Handphone
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="08123456789"
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
                />
              </div>

              <Button type="submit" variant="primary" size="sm" isLoading={savingProfile}>
                Simpan Profil
              </Button>
            </form>
          </div>

          {/* Change Password */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-ink-primary inline-flex items-center gap-2">
                <Lock className="w-4 h-4 text-brand-600" />
                Ubah Kata Sandi
              </h2>
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="text-xs text-ink-secondary hover:text-brand-600 inline-flex items-center gap-1"
              >
                {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showPass ? 'Sembunyikan' : 'Lihat'}</span>
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1">
                  Kata Sandi Saat Ini
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1">
                  Kata Sandi Baru (Min. 8 karakter)
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1">
                  Konfirmasi Kata Sandi Baru
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
                />
              </div>

              <Button
                type="submit"
                variant="outline"
                size="sm"
                isLoading={savingPassword}
                leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}
              >
                Perbarui Kata Sandi
              </Button>
            </form>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-secondary">
              Kelola daftar alamat pengiriman untuk mempermudah proses checkout.
            </p>
            <Button
              variant="primary"
              size="sm"
              onClick={handleOpenCreateAddress}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              Tambah Alamat Baru
            </Button>
          </div>

          {addresses.length === 0 ? (
            <EmptyState
              icon={<MapPin className="w-7 h-7 text-brand-600" />}
              title="Belum ada alamat tersimpan"
              description="Tambahkan alamat rumah atau kantor Anda untuk mempercepat checkout belanja."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleOpenCreateAddress}
                  leftIcon={<Plus className="w-4 h-4" />}
                >
                  Tambah Alamat Pertama
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className={cn(
                    'bg-white rounded-2xl border p-5 shadow-card flex flex-col justify-between gap-4',
                    addr.is_default ? 'border-brand-600 ring-2 ring-brand-500/15' : 'border-slate-200/90'
                  )}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-ink-primary">
                        {addr.recipient_name || addr.receiver_name}
                      </h3>
                      {addr.is_default && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          Utama
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-ink-secondary">
                      {addr.phone || addr.phone_number}
                    </p>
                    <p className="text-xs text-ink-primary leading-relaxed">
                      {addr.address_line || addr.full_address}
                    </p>
                    <p className="text-[11px] text-ink-secondary">
                      {[addr.village, addr.district, addr.city, addr.province, addr.postal_code]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    {!addr.is_default ? (
                      <button
                        type="button"
                        onClick={() => handleSetDefault(addr)}
                        className="text-xs font-bold text-brand-600 hover:underline"
                      >
                        Jadikan Utama
                      </button>
                    ) : (
                      <span className="text-[11px] text-emerald-700 font-semibold">
                        Alamat pengiriman default
                      </span>
                    )}

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEditAddress(addr)}
                        className="p-1.5 rounded-lg border border-slate-200 text-brand-600 hover:bg-brand-50"
                        title="Edit alamat"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingAddress(addr)}
                        className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                        title="Hapus alamat"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Address Modal */}
      <Modal
        isOpen={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        size="lg"
        title={editingAddress ? 'Edit Alamat Pengiriman' : 'Tambah Alamat Baru'}
      >
        <form onSubmit={handleSaveAddress} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Nama Penerima <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                No. Handphone Penerima <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                required
                value={addrPhone}
                onChange={(e) => setAddrPhone(e.target.value)}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Provinsi <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Kota / Kabupaten <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Kecamatan <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Kelurahan (Opsional)
              </label>
              <input
                type="text"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Kode Pos <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="12190"
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              Alamat Lengkap (Jalan, No. Rumah, Patokan) <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              required
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-primary cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="rounded text-brand-600"
            />
            <span>Jadikan sebagai alamat utama pengiriman</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setAddressModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={savingAddress}>
              Simpan Alamat
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deletingAddress}
        onClose={() => setDeletingAddress(null)}
        onConfirm={handleDeleteAddress}
        title="Hapus Alamat?"
        description={`Alamat atas nama ${deletingAddress?.recipient_name || deletingAddress?.receiver_name} akan dihapus dari daftar alamat Anda.`}
        confirmText="Ya, Hapus"
        tone="danger"
        isLoading={deletingBusy}
      />
    </div>
  );
};
