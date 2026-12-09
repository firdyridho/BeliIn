import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Store,
  Users,
  ShoppingCart,
  Wallet,
  Plus,
  Pencil,
  Trash2,
  ShieldAlert,
  ArrowRight,
  UserCheck,
  UserX,
  KeyRound,
  Ticket,
} from 'lucide-react';
import { adminApi, AdminOverviewResponse, AdminRoleOption, AdminUserItem } from '../api/admin';
import { vouchersApi, VoucherItem } from '../api/vouchers';
import { useAuthStore } from '../store/authStore';
import { formatRupiah, formatDate } from '../utils/formatters';
import { AdminLayout, AdminSection } from '../components/admin/AdminLayout';
import { StatusBadge } from '../components/common/StatusBadge';
import { Button, ConfirmDialog, EmptyState, Modal, Skeleton, useToast, cn } from '../components/ui';

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuthStore();
  const toast = useToast();

  const isAdmin = !!user?.roles?.includes('admin');

  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [sellers, setSellers] = useState<any[]>([]);
  const [sellerFilter, setSellerFilter] = useState<'all' | 'pending' | 'verified' | 'rejected'>('all');
  const [categories, setCategories] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<AdminUserItem[]>([]);
  const [availableRoles, setAvailableRoles] = useState<AdminRoleOption[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [ordersList, setOrdersList] = useState<any[]>([]);

  // Seller reject modal
  const [rejectTarget, setRejectTarget] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('Dokumen identitas belum lengkap atau tidak terbaca.');
  const [actionBusy, setActionBusy] = useState(false);

  // Category modal & delete confirm
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<any | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catStatus, setCatStatus] = useState<'active' | 'inactive'>('active');
  const [catOrder, setCatOrder] = useState('0');
  const [savingCat, setSavingCat] = useState(false);
  const [deletingCat, setDeletingCat] = useState<any | null>(null);

  // User Role edit modal
  const [editingUserRoles, setEditingUserRoles] = useState<AdminUserItem | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [savingRoles, setSavingRoles] = useState(false);

  // Vouchers state & modal
  const [vouchersList, setVouchersList] = useState<VoucherItem[]>([]);
  const [voucherModalOpen, setVoucherModalOpen] = useState(false);
  const [vCode, setVCode] = useState('');
  const [vTitle, setVTitle] = useState('');
  const [vType, setVType] = useState<'fixed' | 'percent'>('fixed');
  const [vValue, setVValue] = useState('15000');
  const [vMinSubtotal, setVMinSubtotal] = useState('100000');
  const [vMaxDiscount, setVMaxDiscount] = useState('');
  const [savingVoucher, setSavingVoucher] = useState(false);

  const loadAllAdminData = async () => {
    setLoading(true);
    try {
      const [ovRes, selRes, catRes, usrRes, ordRes, vchRes] = await Promise.allSettled([
        adminApi.getOverview(),
        adminApi.getSellerApplications(),
        adminApi.getCategories(),
        adminApi.getUsers(),
        adminApi.getOrders(),
        vouchersApi.adminGetVouchers(),
      ]);

      if (ovRes.status === 'fulfilled') setOverview(ovRes.value.data);
      if (selRes.status === 'fulfilled') setSellers(selRes.value.data || []);
      if (catRes.status === 'fulfilled') setCategories(catRes.value.data || []);
      if (usrRes.status === 'fulfilled' && usrRes.value.data) {
        setUsersList(usrRes.value.data.users || []);
        setAvailableRoles(usrRes.value.data.available_roles || []);
      }
      if (ordRes.status === 'fulfilled') setOrdersList(ordRes.value.data || []);
      if (vchRes.status === 'fulfilled') setVouchersList(vchRes.value.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login?redirect=/admin');
      return;
    }
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    loadAllAdminData();
  }, [isAuthenticated, isAdmin, navigate]);

  const handleApproveSeller = async (sellerId: number, storeName?: string) => {
    setActionBusy(true);
    try {
      await adminApi.approveSeller(sellerId);
      toast.success(`Toko "${storeName || sellerId}" berhasil disetujui!`);
      await loadAllAdminData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menyetujui pengajuan toko.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmRejectSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setActionBusy(true);
    try {
      await adminApi.rejectSeller(rejectTarget.id, rejectReason.trim() || 'Ditolak oleh Admin');
      toast.success('Pengajuan toko telah ditolak.');
      setRejectTarget(null);
      await loadAllAdminData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menolak pengajuan toko.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleOpenCreateCategory = () => {
    setEditingCat(null);
    setCatName('');
    setCatDesc('');
    setCatStatus('active');
    setCatOrder(String(categories.length + 1));
    setCatModalOpen(true);
  };

  const handleOpenEditCategory = (cat: any) => {
    setEditingCat(cat);
    setCatName(cat.name || '');
    setCatDesc(cat.description || '');
    setCatStatus(cat.status === 'inactive' ? 'inactive' : 'active');
    setCatOrder(String(cat.sort_order ?? 0));
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCat(true);
    try {
      const payload = {
        name: catName.trim(),
        description: catDesc.trim() || undefined,
        status: catStatus,
        sort_order: Number(catOrder) || 0,
      };
      if (editingCat) {
        await adminApi.updateCategory(editingCat.id, payload);
        toast.success('Kategori berhasil diperbarui.');
      } else {
        await adminApi.createCategory(payload);
        toast.success('Kategori baru berhasil ditambahkan.');
      }
      setCatModalOpen(false);
      await loadAllAdminData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan kategori.');
    } finally {
      setSavingCat(false);
    }
  };

  const handleConfirmDeleteCategory = async () => {
    if (!deletingCat) return;
    setActionBusy(true);
    try {
      await adminApi.deleteCategory(deletingCat.id);
      toast.success(`Kategori "${deletingCat.name}" dihapus.`);
      setDeletingCat(null);
      await loadAllAdminData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menghapus kategori.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleUserStatus = async (u: AdminUserItem) => {
    const nextStatus = u.status === 'active' ? 'suspended' : 'active';
    try {
      await adminApi.updateUserStatus(u.id, nextStatus);
      toast.success(`Akun ${u.name} diubah ke ${nextStatus}.`);
      await loadAllAdminData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mengubah status akun.');
    }
  };

  const handleOpenRoleEditor = (u: AdminUserItem) => {
    setEditingUserRoles(u);
    setSelectedRoles(u.roles || []);
  };

  const handleToggleRoleCheckbox = (slug: string) => {
    setSelectedRoles((prev) =>
      prev.includes(slug) ? prev.filter((r) => r !== slug) : [...prev, slug]
    );
  };

  const handleSaveUserRoles = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUserRoles) return;
    if (selectedRoles.length === 0) {
      toast.error('Pilih minimal satu role untuk pengguna.');
      return;
    }
    setSavingRoles(true);
    try {
      await adminApi.updateUserRoles(editingUserRoles.id, selectedRoles);
      toast.success(`Role untuk ${editingUserRoles.name} berhasil diperbarui.`);
      setEditingUserRoles(null);
      await loadAllAdminData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui role pengguna.');
    } finally {
      setSavingRoles(false);
    }
  };

  const filteredSellers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sellers.filter((s) => {
      const matchStatus = sellerFilter === 'all' || s.status === sellerFilter;
      const matchSearch =
        !q ||
        (s.store?.name || '').toLowerCase().includes(q) ||
        (s.user?.name || '').toLowerCase().includes(q) ||
        (s.user?.email || '').toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [sellers, sellerFilter, searchQuery]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return usersList.filter((u) => {
      const matchRole = roleFilter === 'all' || u.roles.includes(roleFilter);
      const matchSearch =
        !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
      return matchRole && matchSearch;
    });
  }, [usersList, roleFilter, searchQuery]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ordersList;
    return ordersList.filter(
      (o) =>
        (o.order_number || '').toLowerCase().includes(q) ||
        (o.buyer_name || '').toLowerCase().includes(q)
    );
  }, [ordersList, searchQuery]);

  if (!isAdmin && !loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 text-center shadow-card space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-extrabold text-ink-primary">Akses Khusus Administrator</h1>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Akun Anda tidak memiliki role <strong>admin</strong> untuk mengakses Admin Panel BeliIn.
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <Link to="/">
              <Button variant="primary" size="sm">
                Kembali ke Beranda
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const summary = overview?.summary;

  return (
    <AdminLayout
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      user={user}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      pendingSellersCount={summary?.pending_sellers || 0}
      onLogout={() => {
        logout();
        navigate('/login');
      }}
    >
      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-28 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      ) : (
        <>
          {/* ================= OVERVIEW ================= */}
          {activeSection === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-slate-900 text-white p-5 shadow-soft space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">Total GMV Marketplace</span>
                    <Wallet className="w-4 h-4 text-emerald-400" />
                  </div>
                  <p className="text-2xl font-black">{formatRupiah(summary?.total_gmv || 0)}</p>
                  <p className="text-[11px] text-slate-400">
                    Estimasi komisi 5%: {formatRupiah(summary?.estimated_commission || 0)}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">Toko &amp; Pengajuan</span>
                    <Store className="w-4 h-4 text-emerald-600" />
                  </div>
                  <p className="text-2xl font-black text-ink-primary">{summary?.active_stores || 0}</p>
                  <p className="text-[11px] text-amber-700 font-semibold">
                    {summary?.pending_sellers || 0} menunggu verifikasi
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">Pengguna Terdaftar</span>
                    <Users className="w-4 h-4 text-brand-600" />
                  </div>
                  <p className="text-2xl font-black text-ink-primary">{summary?.total_users || 0}</p>
                  <p className="text-[11px] text-ink-secondary">
                    {summary?.total_products || 0} produk • {summary?.total_categories || 0} kategori
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">Total Transaksi</span>
                    <ShoppingCart className="w-4 h-4 text-brand-600" />
                  </div>
                  <p className="text-2xl font-black text-ink-primary">{summary?.total_orders || 0}</p>
                  <button
                    type="button"
                    onClick={() => setActiveSection('orders')}
                    className="text-[11px] font-bold text-brand-600 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Lihat Semua Order</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Pending Seller Applications Widget */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-ink-primary inline-flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-500" />
                    Pengajuan Seller Menunggu Persetujuan
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveSection('sellers')}
                    className="text-xs font-bold text-brand-600 hover:underline"
                  >
                    Kelola Semua
                  </button>
                </div>

                {(overview?.pending_applications || []).length === 0 ? (
                  <div className="p-6 text-center text-xs text-ink-secondary">
                    Tidak ada pengajuan seller yang menunggu verifikasi saat ini.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {(overview?.pending_applications || []).map((app: any) => (
                      <div
                        key={app.id}
                        className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <p className="text-xs font-bold text-ink-primary">
                            {app.store?.name || 'Toko Baru'}
                          </p>
                          <p className="text-[11px] text-ink-secondary">
                            Pemohon: {app.user?.name} ({app.user?.email})
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={actionBusy}
                            onClick={() => setRejectTarget(app)}
                            className="text-rose-600 border-rose-200 hover:bg-rose-50"
                          >
                            Tolak
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={actionBusy}
                            onClick={() => handleApproveSeller(app.id, app.store?.name)}
                            className="bg-emerald-600 hover:bg-emerald-700"
                          >
                            Setujui Toko
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Orders */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-ink-primary">Pesanan Terbaru</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-ink-secondary uppercase text-[10px] font-bold tracking-wider">
                      <tr>
                        <th className="px-4 py-3">Order Number</th>
                        <th className="px-4 py-3">Pembeli</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Pembayaran</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(overview?.recent_orders || []).map((ord: any) => (
                        <tr key={ord.id}>
                          <td className="px-4 py-3 font-mono font-bold">{ord.order_number}</td>
                          <td className="px-4 py-3">{ord.buyer_name}</td>
                          <td className="px-4 py-3 text-right font-bold">
                            {formatRupiah(ord.total_amount)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge type="order" status={ord.order_status} size="sm" />
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge type="payment" status={ord.payment_status} size="sm" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= SELLERS VERIFICATION ================= */}
          {activeSection === 'sellers' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { key: 'all', label: 'Semua' },
                  { key: 'pending', label: 'Menunggu Verifikasi' },
                  { key: 'verified', label: 'Disetujui' },
                  { key: 'rejected', label: 'Ditolak' },
                ].map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setSellerFilter(chip.key as any)}
                    className={cn(
                      'px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors',
                      sellerFilter === chip.key
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-ink-secondary border-slate-200 hover:bg-slate-50'
                    )}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {filteredSellers.length === 0 ? (
                <EmptyState
                  icon={<Store className="w-7 h-7 text-slate-600" />}
                  title="Belum ada data seller di filter ini"
                  description="Pengajuan buka toko dari user akan muncul di sini untuk diverifikasi."
                />
              ) : (
                <div className="space-y-3">
                  {filteredSellers.map((s) => (
                    <div
                      key={s.id}
                      className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-extrabold text-ink-primary">
                            {s.store?.name || 'Toko Tanpa Nama'}
                          </h4>
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                              s.status === 'verified'
                                ? 'bg-emerald-50 text-emerald-700'
                                : s.status === 'pending'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-rose-50 text-rose-700'
                            )}
                          >
                            {s.status}
                          </span>
                        </div>
                        <p className="text-xs text-ink-secondary">
                          Pemilik: <strong>{s.user?.name}</strong> ({s.user?.email}
                          {s.user?.phone ? ` • ${s.user.phone}` : ''})
                        </p>
                        {s.store?.description && (
                          <p className="text-xs text-slate-500 max-w-2xl">{s.store.description}</p>
                        )}
                        {s.verifications?.[0] && (
                          <p className="text-[11px] font-mono text-slate-600 bg-slate-50 inline-block px-2 py-0.5 rounded border border-slate-200">
                            Dokumen {s.verifications[0].document_type?.toUpperCase()}:{' '}
                            {s.verifications[0].document_number || '-'}
                          </p>
                        )}
                      </div>

                      {s.status === 'pending' ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={actionBusy}
                            onClick={() => setRejectTarget(s)}
                            leftIcon={<XCircle className="w-3.5 h-3.5" />}
                            className="text-rose-600 border-rose-200 hover:bg-rose-50"
                          >
                            Tolak
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={actionBusy}
                            onClick={() => handleApproveSeller(s.id, s.store?.name)}
                            leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                            className="bg-emerald-600 hover:bg-emerald-700"
                          >
                            Setujui Toko
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-ink-secondary shrink-0">
                          {s.verified_at
                            ? `Diverifikasi ${formatDate(s.verified_at)}`
                            : `Diperbarui ${s.updated_at ? formatDate(s.updated_at) : '-'}`}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================= CATEGORIES ================= */}
          {activeSection === 'categories' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-ink-secondary">
                  Total {categories.length} kategori katalog di marketplace.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleOpenCreateCategory}
                  leftIcon={<Plus className="w-4 h-4" />}
                >
                  Tambah Kategori
                </Button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-ink-secondary uppercase text-[10px] font-bold tracking-wider">
                      <tr>
                        <th className="px-4 py-3">Urutan</th>
                        <th className="px-4 py-3">Nama Kategori</th>
                        <th className="px-4 py-3">Slug</th>
                        <th className="px-4 py-3 text-right">Produk</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {categories.map((cat) => (
                        <tr key={cat.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono">{cat.sort_order}</td>
                          <td className="px-4 py-3 font-bold text-ink-primary">{cat.name}</td>
                          <td className="px-4 py-3 font-mono text-slate-500">{cat.slug}</td>
                          <td className="px-4 py-3 text-right font-semibold">
                            {cat.products_count ?? 0}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={cn(
                                'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                                cat.status === 'active'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-600'
                              )}
                            >
                              {cat.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEditCategory(cat)}
                                className="p-1.5 rounded-lg border border-slate-200 text-brand-600 hover:bg-brand-50"
                                title="Edit kategori"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingCat(cat)}
                                className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                                title="Hapus kategori"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= USERS & ROLES ================= */}
          {activeSection === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRoleFilter('all')}
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-xs font-semibold border',
                    roleFilter === 'all'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-ink-secondary border-slate-200'
                  )}
                >
                  Semua Role
                </button>
                {availableRoles.map((r) => (
                  <button
                    key={r.slug}
                    type="button"
                    onClick={() => setRoleFilter(r.slug)}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-semibold border',
                      roleFilter === r.slug
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-ink-secondary border-slate-200'
                    )}
                  >
                    {r.name}
                  </button>
                ))}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-ink-secondary uppercase text-[10px] font-bold tracking-wider">
                      <tr>
                        <th className="px-4 py-3">Pengguna</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-bold text-ink-primary">{u.name}</p>
                            <p className="text-[11px] text-ink-secondary">{u.email}</p>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {u.roles.map((r) => (
                                <span
                                  key={r}
                                  className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold"
                                >
                                  {r}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={cn(
                                'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                                u.status === 'active'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              )}
                            >
                              {u.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleOpenRoleEditor(u)}
                                leftIcon={<KeyRound className="w-3 h-3" />}
                              >
                                Atur Role
                              </Button>
                              {u.id !== user?.id && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleToggleUserStatus(u)}
                                  leftIcon={
                                    u.status === 'active' ? (
                                      <UserX className="w-3 h-3 text-rose-600" />
                                    ) : (
                                      <UserCheck className="w-3 h-3 text-emerald-600" />
                                    )
                                  }
                                >
                                  {u.status === 'active' ? 'Suspend' : 'Aktifkan'}
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= ORDERS ================= */}
          {activeSection === 'orders' && (
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-ink-secondary uppercase text-[10px] font-bold tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Order Number</th>
                      <th className="px-4 py-3">Pembeli</th>
                      <th className="px-4 py-3 text-right">Toko</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3">Status Order</th>
                      <th className="px-4 py-3">Pembayaran</th>
                      <th className="px-4 py-3">Tanggal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredOrders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono font-bold text-ink-primary">
                          {ord.order_number}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ink-primary">{ord.buyer_name}</p>
                          <p className="text-[11px] text-ink-secondary">{ord.buyer_email}</p>
                        </td>
                        <td className="px-4 py-3 text-right">{ord.seller_orders_count}</td>
                        <td className="px-4 py-3 text-right font-extrabold text-brand-700">
                          {formatRupiah(ord.total_amount)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge type="order" status={ord.order_status} size="sm" />
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge type="payment" status={ord.payment_status} size="sm" />
                        </td>
                        <td className="px-4 py-3 text-[11px] text-ink-secondary whitespace-nowrap">
                          {ord.created_at ? formatDate(ord.created_at) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= VOUCHERS SECTION ================= */}
          {activeSection === 'vouchers' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-ink-secondary">
                  Total <strong className="text-ink-primary">{vouchersList.length}</strong> voucher promo
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => {
                    setVCode('');
                    setVTitle('');
                    setVType('fixed');
                    setVValue('15000');
                    setVMinSubtotal('100000');
                    setVMaxDiscount('');
                    setVoucherModalOpen(true);
                  }}
                >
                  Buat Voucher Baru
                </Button>
              </div>

              {vouchersList.length === 0 ? (
                <EmptyState
                  icon={<Ticket className="w-6 h-6" />}
                  title="Belum Ada Voucher Promo"
                  description="Tambahkan kode promo agar pembeli dapat menikmati potongan saat checkout."
                />
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-ink-secondary uppercase text-[10px] font-bold tracking-wider">
                        <tr>
                          <th className="px-4 py-3">Kode</th>
                          <th className="px-4 py-3">Nama Promo</th>
                          <th className="px-4 py-3">Diskon</th>
                          <th className="px-4 py-3 text-right">Min. Belanja</th>
                          <th className="px-4 py-3 text-right">Terpakai</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {vouchersList.map((v) => (
                          <tr key={v.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-mono font-extrabold text-brand-700">
                              {v.code}
                            </td>
                            <td className="px-4 py-3 font-semibold text-ink-primary">{v.title}</td>
                            <td className="px-4 py-3 text-emerald-700 font-bold">
                              {v.discount_type === 'percent'
                                ? `${v.discount_value}%`
                                : formatRupiah(v.discount_value)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {formatRupiah(v.min_subtotal)}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold">
                              {v.used_count ?? 0}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={cn(
                                  'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                                  v.is_active
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-slate-100 text-slate-600'
                                )}
                              >
                                {v.is_active ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="xs"
                                  onClick={async () => {
                                    try {
                                      await vouchersApi.adminToggleVoucher(v.id);
                                      toast.success('Status voucher diperbarui.');
                                      await loadAllAdminData();
                                    } catch {
                                      toast.error('Gagal mengubah status voucher.');
                                    }
                                  }}
                                >
                                  {v.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                </Button>
                                <button
                                  type="button"
                                  title="Hapus voucher"
                                  onClick={async () => {
                                    try {
                                      await vouchersApi.adminDeleteVoucher(v.id);
                                      toast.success('Voucher dihapus.');
                                      await loadAllAdminData();
                                    } catch {
                                      toast.error('Gagal menghapus voucher.');
                                    }
                                  }}
                                  className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Reject Seller Modal */}
      <Modal
        isOpen={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        size="sm"
        title="Tolak Pengajuan Toko"
        description={`Berikan alasan penolakan untuk toko "${rejectTarget?.store?.name || ''}".`}
      >
        <form onSubmit={handleConfirmRejectSeller} className="space-y-4">
          <textarea
            rows={3}
            required
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-rose-500"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setRejectTarget(null)}>
              Batal
            </Button>
            <Button type="submit" variant="danger" size="sm" isLoading={actionBusy}>
              Konfirmasi Tolak
            </Button>
          </div>
        </form>
      </Modal>

      {/* Category Create/Edit Modal */}
      <Modal
        isOpen={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        size="sm"
        title={editingCat ? 'Edit Kategori' : 'Tambah Kategori Baru'}
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">
              Nama Kategori <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Contoh: Hobi & Koleksi"
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">Deskripsi</label>
            <textarea
              rows={2}
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">Status</label>
              <select
                value={catStatus}
                onChange={(e) =>
                  setCatStatus(e.target.value === 'inactive' ? 'inactive' : 'active')
                }
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">Urutan</label>
              <input
                type="number"
                min={0}
                value={catOrder}
                onChange={(e) => setCatOrder(e.target.value)}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setCatModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={savingCat}>
              Simpan Kategori
            </Button>
          </div>
        </form>
      </Modal>

      {/* User Roles Modal */}
      <Modal
        isOpen={!!editingUserRoles}
        onClose={() => setEditingUserRoles(null)}
        size="sm"
        title="Atur Role Pengguna"
        description={`Pilih hak akses role untuk ${editingUserRoles?.name || ''}.`}
      >
        <form onSubmit={handleSaveUserRoles} className="space-y-4">
          <div className="space-y-2">
            {availableRoles.map((r) => (
              <label
                key={r.slug}
                className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs"
              >
                <input
                  type="checkbox"
                  checked={selectedRoles.includes(r.slug)}
                  onChange={() => handleToggleRoleCheckbox(r.slug)}
                  className="mt-0.5 rounded text-brand-600"
                />
                <div>
                  <p className="font-bold text-ink-primary">
                    {r.name} <span className="font-mono text-[10px] text-slate-400">({r.slug})</span>
                  </p>
                  {r.description && <p className="text-[11px] text-ink-secondary">{r.description}</p>}
                </div>
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditingUserRoles(null)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={savingRoles}>
              Simpan Role
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deletingCat}
        onClose={() => setDeletingCat(null)}
        onConfirm={handleConfirmDeleteCategory}
        title="Hapus Kategori?"
        description={`Kategori "${deletingCat?.name}" akan dihapus permanen jika belum memiliki produk.`}
        confirmText="Ya, Hapus"
        tone="danger"
        isLoading={actionBusy}
      />

      <Modal
        isOpen={voucherModalOpen}
        onClose={() => setVoucherModalOpen(false)}
        size="sm"
        title="Buat Voucher Promo Baru"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSavingVoucher(true);
            try {
              await vouchersApi.adminCreateVoucher({
                code: vCode.trim().toUpperCase(),
                title: vTitle.trim(),
                discount_type: vType,
                discount_value: Number(vValue) || 0,
                min_subtotal: Number(vMinSubtotal) || 0,
                max_discount: vMaxDiscount ? Number(vMaxDiscount) : null,
              });
              toast.success('Voucher promo berhasil dibuat.');
              setVoucherModalOpen(false);
              await loadAllAdminData();
            } catch (err: any) {
              toast.error(err?.response?.data?.message || 'Gagal membuat voucher.');
            } finally {
              setSavingVoucher(false);
            }
          }}
          className="space-y-3"
        >
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">Kode Voucher</label>
            <input
              type="text"
              required
              value={vCode}
              onChange={(e) => setVCode(e.target.value.toUpperCase())}
              placeholder="CONTOH: BELIIN25"
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 uppercase font-mono"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1">Judul Promo</label>
            <input
              type="text"
              required
              value={vTitle}
              onChange={(e) => setVTitle(e.target.value)}
              placeholder="Potongan Spesial Akhir Pekan"
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">Tipe Diskon</label>
              <select
                value={vType}
                onChange={(e) => setVType(e.target.value === 'percent' ? 'percent' : 'fixed')}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50"
              >
                <option value="fixed">Nominal (Rp)</option>
                <option value="percent">Persentase (%)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                {vType === 'percent' ? 'Nilai (%)' : 'Nominal (Rp)'}
              </label>
              <input
                type="number"
                required
                min={1}
                value={vValue}
                onChange={(e) => setVValue(e.target.value)}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">Min. Belanja (Rp)</label>
              <input
                type="number"
                min={0}
                value={vMinSubtotal}
                onChange={(e) => setVMinSubtotal(e.target.value)}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">Maks. Diskon (Opsional)</label>
              <input
                type="number"
                min={0}
                value={vMaxDiscount}
                onChange={(e) => setVMaxDiscount(e.target.value)}
                placeholder="50000"
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setVoucherModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={savingVoucher}>
              Simpan Voucher
            </Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
};
