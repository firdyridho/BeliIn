import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Store,
  Package,
  Truck,
  CheckCircle2,
  RefreshCw,
  ShoppingBag,
  Wallet,
  Clock,
  Plus,
  Pencil,
  Trash2,
  Boxes,
  Settings,
  AlertTriangle,
  BarChart3,
  ArrowRight,
  FileText,
  XCircle,
  TrendingUp,
} from 'lucide-react';
import { sellerApi } from '../api/seller';
import { ordersApi } from '../api/orders';
import { catalogApi } from '../api/catalog';
import { useAuthStore } from '../store/authStore';
import {
  SellerOrder,
  Store as StoreType,
  Product,
  SellerApplication,
  SellerInventoryItem,
  Category,
} from '../types';
import { formatRupiah } from '../utils/formatters';
import { resolveMediaUrl } from '../utils/media';
import { StatusBadge } from '../components/common/StatusBadge';
import { SellerProductModal } from '../components/seller/SellerProductModal';
import { SellerStockModal } from '../components/seller/SellerStockModal';
import { Button, ConfirmDialog, EmptyState, Skeleton, useToast, cn } from '../components/ui';

type DashboardTab = 'orders' | 'products' | 'inventory' | 'settings';

export const SellerDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const toast = useToast();

  const [store, setStore] = useState<StoreType | null>(null);
  const [application, setApplication] = useState<SellerApplication | null>(null);
  const [orders, setOrders] = useState<SellerOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<SellerInventoryItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>('orders');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');

  // Seller Application Form (for new sellers)
  const [appStoreName, setAppStoreName] = useState('');
  const [appStoreDesc, setAppStoreDesc] = useState('');
  const [appDocType, setAppDocType] = useState<'ktp' | 'npwp' | 'nib'>('ktp');
  const [appDocNumber, setAppDocNumber] = useState('');
  const [submittingApp, setSubmittingApp] = useState(false);

  // Store Settings Form
  const [editStoreName, setEditStoreName] = useState('');
  const [editStoreDesc, setEditStoreDesc] = useState('');
  const [savingStore, setSavingStore] = useState(false);

  // Product & Stock Modals
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<any | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [adjustingStockItem, setAdjustingStockItem] = useState<SellerInventoryItem | null>(null);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const [appRes, storeRes, catRes] = await Promise.allSettled([
        sellerApi.getApplication(),
        sellerApi.getStore(),
        catalogApi.getCategories(),
      ]);

      if (catRes.status === 'fulfilled') {
        setCategories(catRes.value.data || []);
      }

      const appData = appRes.status === 'fulfilled' ? appRes.value.data : null;
      setApplication(appData);

      const storeData = storeRes.status === 'fulfilled' ? storeRes.value.data : null;
      setStore(storeData);

      if (storeData) {
        setEditStoreName(storeData.name || '');
        setEditStoreDesc(storeData.description || '');
      }

      if (storeData && appData?.status !== 'pending' && appData?.status !== 'rejected') {
        const [ordersRes, productsRes, invRes] = await Promise.allSettled([
          ordersApi.getSellerOrders(),
          sellerApi.getMyProducts(),
          sellerApi.getInventory(),
        ]);

        setOrders(ordersRes.status === 'fulfilled' ? ordersRes.value.data || [] : []);
        setProducts(productsRes.status === 'fulfilled' ? productsRes.value.data || [] : []);
        setInventory(invRes.status === 'fulfilled' ? invRes.value.data || [] : []);
      } else {
        setOrders([]);
        setProducts([]);
        setInventory([]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login?redirect=/seller/dashboard');
      return;
    }

    loadDashboardData();
  }, [isAuthenticated, navigate]);

  const handleApplySeller = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingApp(true);
    try {
      await sellerApi.applySeller({
        store_name: appStoreName.trim(),
        store_description: appStoreDesc.trim() || undefined,
        document_type: appDocType,
        document_number: appDocNumber.trim() || undefined,
      });
      toast.success('Pengajuan toko berhasil dikirim! Menunggu verifikasi Admin.');
      await loadDashboardData();
    } catch (err: any) {
      const apiErrors = err.response?.data?.errors;
      const firstError = apiErrors ? Object.values(apiErrors).flat()[0] : null;
      toast.error(String(firstError || err.response?.data?.message || 'Gagal mengirim pengajuan toko.'));
    } finally {
      setSubmittingApp(false);
    }
  };

  const handleSaveStoreSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStore(true);
    try {
      const res = await sellerApi.updateStore({
        name: editStoreName.trim(),
        description: editStoreDesc.trim(),
      });
      setStore(res.data);
      toast.success('Profil toko berhasil diperbarui.');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui profil toko.');
    } finally {
      setSavingStore(false);
    }
  };

  const handleUpdateStatus = async (orderId: number, nextStatus: string) => {
    setUpdatingId(orderId);
    try {
      await ordersApi.updateSellerOrderStatus(orderId, nextStatus);
      toast.success(`Status pesanan diperbarui ke "${nextStatus}".`);
      await loadDashboardData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mengubah status pesanan.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleShipWithAnterIn = async (orderId: number) => {
    setUpdatingId(orderId);
    try {
      const res = await ordersApi.shipSellerOrder(orderId, {
        shipping_service_id: 1,
      });
      toast.success(
        `Paket diserahkan ke AnterIn Express! Resi: ${res.data.tracking_number}`,
        'Pengiriman Dibuat'
      );
      await loadDashboardData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memproses pengiriman dengan AnterIn.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleOpenCreateProduct = () => {
    setEditingProduct(null);
    setProductModalOpen(true);
  };

  const handleOpenEditProduct = async (prod: any) => {
    try {
      const detail = await sellerApi.getProduct(prod.id);
      setEditingProduct({
        ...prod,
        ...detail.data,
        category_id: detail.data?.category?.id || prod.category_id,
        primary_image: detail.data?.images?.[0]?.file_path || prod.primary_image || '',
      });
      setProductModalOpen(true);
    } catch {
      setEditingProduct(prod);
      setProductModalOpen(true);
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!deletingProduct) return;
    setDeletingBusy(true);
    try {
      await sellerApi.deleteProduct(deletingProduct.id);
      toast.success(`Produk "${deletingProduct.name}" berhasil dihapus.`);
      setDeletingProduct(null);
      await loadDashboardData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menghapus produk.');
    } finally {
      setDeletingBusy(false);
    }
  };

  const kpis = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const needPacking = orders.filter(
      (o) => o.status === 'accepted' || o.status === 'processing'
    ).length;
    const shipped = orders.filter((o) => o.status === 'shipped').length;
    const delivered = orders.filter((o) => o.status === 'delivered').length;
    const revenue = validOrders.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
    const totalSoldQty = inventory.reduce((sum, item) => sum + (item.sold_quantity || 0), 0);
    const lowStockCount = inventory.filter(
      (item) => item.available_quantity <= item.low_stock_threshold
    ).length;

    return {
      totalOrders: orders.length,
      needPacking,
      shipped,
      delivered,
      revenue,
      totalSoldQty,
      lowStockCount,
    };
  }, [orders, inventory]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    orders
      .filter((o) => o.status !== 'cancelled')
      .forEach((order) => {
        order.items?.forEach((it: any) => {
          const name = it.product_name || it.name || 'Produk';
          const prev = map.get(name) || { name, qty: 0, revenue: 0 };
          prev.qty += Number(it.quantity) || 0;
          prev.revenue += Number(it.line_total || it.subtotal) || 0;
          map.set(name, prev);
        });
      });
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 4);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return orders;
    return orders.filter((o) => o.status === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto py-8 space-y-6">
        <Skeleton className="h-28 w-full rounded-3xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-64 w-full rounded-3xl" />
      </div>
    );
  }

  const isVerifiedSeller = !!store && (!application || application.status === 'verified');

  return (
    <div className="max-w-6xl mx-auto py-4 sm:py-6 space-y-6 pb-20">
      {/* Top Banner */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-7 shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <Store className="w-7 h-7" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold text-ink-primary">
                {store ? store.name : 'Seller Centre BeliIn'}
              </h1>
              {store && (
                <span
                  className={cn(
                    'px-2.5 py-0.5 rounded-full text-[11px] font-bold border',
                    isVerifiedSeller
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  )}
                >
                  {isVerifiedSeller ? 'TERVERIFIKASI' : (application?.status || store.status).toUpperCase()}
                </span>
              )}
            </div>
            <p className="text-xs text-ink-secondary mt-0.5">
              {isVerifiedSeller
                ? 'Kelola penjualan, katalog produk, stok varian, dan pengiriman AnterIn Express.'
                : 'Ajukan pembukaan toko Anda dan mulai menjangkau pembeli di seluruh Indonesia.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          {isVerifiedSeller && (
            <Button
              variant="primary"
              size="sm"
              onClick={handleOpenCreateProduct}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              Tambah Produk
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={loadDashboardData}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Onboarding / Verification Gate */}
      {!application && !store ? (
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-card max-w-xl mx-auto space-y-6">
          <div className="text-center space-y-1.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <Store className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-ink-primary">Ajukan Pembukaan Toko</h2>
            <p className="text-xs text-ink-secondary">
              Lengkapi data toko dan dokumen identitas untuk verifikasi penjual di BeliIn.
            </p>
          </div>

          <form onSubmit={handleApplySeller} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Nama Toko <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={appStoreName}
                onChange={(e) => setAppStoreName(e.target.value)}
                placeholder="Contoh: Maju Jaya Elektronik"
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1">
                  Jenis Dokumen
                </label>
                <select
                  value={appDocType}
                  onChange={(e) => setAppDocType(e.target.value as 'ktp' | 'npwp' | 'nib')}
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                >
                  <option value="ktp">KTP</option>
                  <option value="npwp">NPWP</option>
                  <option value="nib">NIB</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-ink-primary block mb-1">
                  Nomor Dokumen
                </label>
                <input
                  type="text"
                  value={appDocNumber}
                  onChange={(e) => setAppDocNumber(e.target.value)}
                  placeholder="Contoh: 3201234567890001"
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Deskripsi Singkat Toko
              </label>
              <textarea
                rows={3}
                value={appStoreDesc}
                onChange={(e) => setAppStoreDesc(e.target.value)}
                placeholder="Jelaskan produk unggulan dan layanan toko Anda..."
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={submittingApp}
              leftIcon={<FileText className="w-4 h-4" />}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              Kirim Pengajuan Buka Toko
            </Button>
          </form>
        </div>
      ) : application && application.status === 'pending' ? (
        <div className="bg-white rounded-3xl border border-amber-200 p-8 shadow-card max-w-xl mx-auto text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <Clock className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-ink-primary">
              Pengajuan Toko Sedang Diverifikasi
            </h2>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Toko <strong>{application.store?.name || store?.name}</strong> sudah kami terima dan
              sedang menunggu persetujuan Admin BeliIn. Setelah disetujui, Anda dapat langsung
              menambah produk dan menerima pesanan.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadDashboardData} leftIcon={<RefreshCw className="w-4 h-4" />}>
            Cek Status Verifikasi
          </Button>
        </div>
      ) : application && application.status === 'rejected' ? (
        <div className="bg-white rounded-3xl border border-rose-200 p-8 shadow-card max-w-xl mx-auto text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <XCircle className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-ink-primary">Pengajuan Toko Ditolak</h2>
            <p className="text-xs text-ink-secondary">
              Mohon hubungi tim Admin BeliIn untuk informasi kelengkapan dokumen verifikasi.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Sales Dashboard KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-card space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-secondary">Total Penjualan</span>
                <Wallet className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-lg sm:text-xl font-black text-emerald-700 truncate">
                {formatRupiah(kpis.revenue)}
              </p>
              <p className="text-[11px] text-ink-secondary">
                {kpis.totalSoldQty} unit terjual
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-card space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-secondary">Total Pesanan</span>
                <Package className="w-4 h-4 text-brand-600" />
              </div>
              <p className="text-2xl font-black text-ink-primary">{kpis.totalOrders}</p>
              <p className="text-[11px] text-ink-secondary">
                {kpis.delivered} pesanan selesai
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-card space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-secondary">Perlu Diproses</span>
                <Clock className="w-4 h-4 text-amber-500" />
              </div>
              <p className="text-2xl font-black text-amber-600">{kpis.needPacking}</p>
              <p className="text-[11px] text-ink-secondary">
                {kpis.shipped} dalam pengiriman
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-card space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-secondary">Katalog &amp; Stok</span>
                <Boxes className="w-4 h-4 text-brand-600" />
              </div>
              <p className="text-2xl font-black text-ink-primary">{products.length}</p>
              <p
                className={cn(
                  'text-[11px] font-semibold',
                  kpis.lowStockCount > 0 ? 'text-rose-600' : 'text-emerald-600'
                )}
              >
                {kpis.lowStockCount > 0
                  ? `${kpis.lowStockCount} varian stok menipis`
                  : 'Semua stok aman'}
              </p>
            </div>
          </div>

          {/* Mini Sales Breakdown & Top Products */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-card space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-ink-primary inline-flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-brand-600" />
                  Ringkasan Alur Pesanan
                </h3>
              </div>
              <div className="space-y-2 text-xs">
                {[
                  {
                    label: 'Diterima / Dikemas',
                    count: kpis.needPacking,
                    barClass: 'bg-amber-500',
                  },
                  {
                    label: 'Dikirim AnterIn',
                    count: kpis.shipped,
                    barClass: 'bg-anterin-500',
                  },
                  {
                    label: 'Selesai Diterima',
                    count: kpis.delivered,
                    barClass: 'bg-emerald-500',
                  },
                ].map((row) => {
                  const pct =
                    kpis.totalOrders > 0 ? Math.round((row.count / kpis.totalOrders) * 100) : 0;
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-ink-secondary">{row.label}</span>
                        <span className="font-bold text-ink-primary">
                          {row.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={cn('h-full rounded-full transition-all', row.barClass)}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-card space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-ink-primary inline-flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  Performa Produk Terlaris
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('products')}
                  className="text-[11px] font-bold text-brand-600 hover:underline inline-flex items-center gap-1"
                >
                  Kelola Produk <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              {topProducts.length === 0 ? (
                <p className="text-xs text-ink-secondary py-4">
                  Belum ada data penjualan produk. Tambahkan produk atau tunggu pesanan pertama Anda.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {topProducts.map((tp) => (
                    <div
                      key={tp.name}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-ink-primary truncate">{tp.name}</p>
                        <p className="text-[11px] text-ink-secondary">{tp.qty} item dipesan</p>
                      </div>
                      <span className="text-xs font-extrabold text-emerald-700 shrink-0">
                        {formatRupiah(tp.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Main Tabs */}
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto scrollbar-none">
            {[
              { key: 'orders', label: `Pesanan Masuk (${orders.length})`, icon: Package },
              { key: 'products', label: `Produk Toko (${products.length})`, icon: ShoppingBag },
              {
                key: 'inventory',
                label: `Kelola Stok (${inventory.length})`,
                icon: Boxes,
                alert: kpis.lowStockCount > 0,
              },
              { key: 'settings', label: 'Pengaturan Toko', icon: Settings },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key as DashboardTab)}
                  className={cn(
                    'px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap inline-flex items-center gap-1.5',
                    activeTab === tab.key
                      ? 'bg-brand-600 text-white shadow-xs'
                      : 'text-ink-secondary hover:bg-slate-100'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.alert && activeTab !== tab.key && (
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                  )}
                </button>
              );
            })}
          </div>

          {/* TAB 1: ORDERS */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                {[
                  { key: 'all', label: 'Semua' },
                  { key: 'accepted', label: 'Diterima Toko' },
                  { key: 'processing', label: 'Sedang Dikemas' },
                  { key: 'shipped', label: 'Dikirim' },
                  { key: 'delivered', label: 'Selesai' },
                ].map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setOrderStatusFilter(chip.key)}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors',
                      orderStatusFilter === chip.key
                        ? 'bg-brand-50 text-brand-700 border-brand-200'
                        : 'bg-white text-ink-secondary border-slate-200 hover:bg-slate-50'
                    )}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {filteredOrders.length === 0 ? (
                <EmptyState
                  icon={<Package className="w-7 h-7 text-brand-600" />}
                  title="Belum ada pesanan di filter ini"
                  description="Pesanan pembeli yang dialokasikan ke toko Anda akan muncul di sini."
                />
              ) : (
                <div className="space-y-4">
                  {filteredOrders.map((so) => {
                    const isUpdating = updatingId === so.id;

                    return (
                      <div
                        key={so.id}
                        className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-xs text-ink-primary">
                                {so.seller_order_number}
                              </span>
                              <StatusBadge type="seller_order" status={so.status} size="sm" />
                            </div>
                            {so.buyer_notes && (
                              <p className="text-[11px] text-amber-800 mt-1.5 bg-amber-50 border border-amber-200/70 px-2.5 py-1 rounded-lg inline-block">
                                Catatan Pembeli: {so.buyer_notes}
                              </p>
                            )}
                          </div>

                          <div className="text-right">
                            <span className="text-[11px] text-ink-secondary block">
                              Total Pesanan Toko
                            </span>
                            <span className="text-sm font-extrabold text-brand-700">
                              {formatRupiah(so.total_amount)}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-2">
                          {so.items?.map((it: any) => (
                            <div
                              key={it.id}
                              className="flex items-center justify-between text-xs text-ink-primary"
                            >
                              <span>
                                {it.name || it.product_name} ({it.variant_name}) × {it.quantity}
                              </span>
                              <span className="font-bold">
                                {formatRupiah(it.line_total || it.subtotal)}
                              </span>
                            </div>
                          ))}
                        </div>

                        {so.shipment && (
                          <div className="p-3 bg-anterin-50/70 border border-anterin-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 text-anterin-900">
                              <Truck className="w-4 h-4 text-anterin-600" />
                              <span>
                                Resi AnterIn Express:{' '}
                                <strong className="font-mono">{so.shipment.tracking_number}</strong>
                              </span>
                            </div>
                            <Link
                              to={`/tracking?tracking_number=${so.shipment.tracking_number}`}
                              className="font-bold text-brand-600 hover:underline inline-flex items-center gap-1"
                            >
                              <span>Lacak Posisi Kurir</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        )}

                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                          {so.status === 'accepted' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              isLoading={isUpdating}
                              onClick={() => handleUpdateStatus(so.id, 'processing')}
                            >
                              Mulai Kemas Paket
                            </Button>
                          )}

                          {so.status === 'processing' && !so.shipment && (
                            <Button
                              variant="anterin"
                              size="sm"
                              isLoading={isUpdating}
                              onClick={() => handleShipWithAnterIn(so.id)}
                              leftIcon={<Truck className="w-4 h-4" />}
                            >
                              Kirim dengan AnterIn Express (Generate AWB)
                            </Button>
                          )}

                          {so.status === 'shipped' && (
                            <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              Paket Sedang Ditangani AnterIn
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PRODUCTS */}
          {activeTab === 'products' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-ink-secondary">
                  Tambah, ubah detail, atur status publikasi, atau hapus produk toko Anda.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleOpenCreateProduct}
                  leftIcon={<Plus className="w-4 h-4" />}
                >
                  Tambah Produk Baru
                </Button>
              </div>

              {products.length === 0 ? (
                <EmptyState
                  icon={<ShoppingBag className="w-7 h-7 text-brand-600" />}
                  title="Belum ada produk di toko ini"
                  description="Klik tombol Tambah Produk Baru untuk mulai menjual barang di BeliIn."
                  action={
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleOpenCreateProduct}
                      leftIcon={<Plus className="w-4 h-4" />}
                    >
                      Tambah Produk Pertama
                    </Button>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {products.map((prod: any) => {
                    const img = resolveMediaUrl(prod.primary_image || prod.images?.[0]?.file_path);
                    const price = prod.min_price || prod.base_price || 0;
                    const totalStock = prod.total_stock ?? 0;
                    const statusBadge = prod.status || 'published';

                    return (
                      <div
                        key={prod.id}
                        className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-card hover:shadow-soft transition-all flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-start gap-4">
                          <Link
                            to={`/products/${prod.slug || prod.id}`}
                            className="w-20 h-20 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0"
                          >
                            {img ? (
                              <img
                                src={img}
                                alt={prod.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-400">
                                <ShoppingBag className="w-6 h-6" />
                              </div>
                            )}
                          </Link>

                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                to={`/products/${prod.slug || prod.id}`}
                                className="text-sm font-bold text-ink-primary hover:text-brand-600 line-clamp-2"
                              >
                                {prod.name}
                              </Link>
                              <span
                                className={cn(
                                  'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0',
                                  statusBadge === 'published'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : statusBadge === 'draft'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-slate-100 text-slate-600'
                                )}
                              >
                                {statusBadge}
                              </span>
                            </div>

                            <p className="text-sm font-extrabold text-brand-700">
                              {formatRupiah(price)}
                            </p>

                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-secondary">
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 font-semibold">
                                {prod.category_name || 'Kategori'}
                              </span>
                              <span>•</span>
                              <span
                                className={cn(
                                  'font-semibold',
                                  totalStock <= 0 ? 'text-rose-600' : 'text-ink-primary'
                                )}
                              >
                                Stok: {totalStock}
                              </span>
                              <span>•</span>
                              <span>{prod.variants?.length || 1} Varian</span>
                            </div>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenEditProduct(prod)}
                            leftIcon={<Pencil className="w-3.5 h-3.5" />}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setDeletingProduct(prod)}
                            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                          >
                            Hapus
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: INVENTORY / STOCK MANAGEMENT */}
          {activeTab === 'inventory' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-ink-secondary">
                  Pantau stok tersedia, stok yang sedang direservasi checkout, dan lakukan restock per varian.
                </p>
              </div>

              {inventory.length === 0 ? (
                <EmptyState
                  icon={<Boxes className="w-7 h-7 text-brand-600" />}
                  title="Belum ada data inventori"
                  description="Tambahkan produk beserta variannya terlebih dahulu untuk mengelola stok."
                />
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-ink-secondary uppercase text-[10px] font-bold tracking-wider">
                        <tr>
                          <th className="px-4 py-3">Produk &amp; Varian</th>
                          <th className="px-4 py-3">SKU</th>
                          <th className="px-4 py-3 text-right">Tersedia</th>
                          <th className="px-4 py-3 text-right">Direservasi</th>
                          <th className="px-4 py-3 text-right">Terjual</th>
                          <th className="px-4 py-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {inventory.map((inv) => {
                          const isLow = inv.available_quantity <= inv.low_stock_threshold;
                          return (
                            <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="px-4 py-3.5">
                                <p className="font-bold text-ink-primary">
                                  {inv.product_name || 'Produk Toko'}
                                </p>
                                <p className="text-[11px] text-ink-secondary">
                                  Varian: {inv.variant_name || '-'}
                                </p>
                              </td>
                              <td className="px-4 py-3.5 font-mono text-[11px] text-ink-secondary">
                                {inv.sku || '-'}
                              </td>
                              <td className="px-4 py-3.5 text-right">
                                <span
                                  className={cn(
                                    'inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold',
                                    isLow
                                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                      : 'bg-emerald-50 text-emerald-700'
                                  )}
                                >
                                  {isLow && <AlertTriangle className="w-3 h-3" />}
                                  {inv.available_quantity}
                                </span>
                              </td>
                              <td className="px-4 py-3.5 text-right font-semibold text-amber-700">
                                {inv.reserved_quantity}
                              </td>
                              <td className="px-4 py-3.5 text-right font-semibold text-ink-primary">
                                {inv.sold_quantity}
                              </td>
                              <td className="px-4 py-3.5 text-right">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setAdjustingStockItem(inv)}
                                >
                                  Sesuaikan Stok
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: STORE SETTINGS */}
          {activeTab === 'settings' && (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-card max-w-xl space-y-5">
              <div>
                <h3 className="text-base font-bold text-ink-primary">Pengaturan Profil Toko</h3>
                <p className="text-xs text-ink-secondary mt-0.5">
                  Perbarui identitas toko yang tampil kepada pembeli di halaman produk &amp; katalog.
                </p>
              </div>

              <form onSubmit={handleSaveStoreSettings} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-ink-primary block mb-1">
                    Nama Toko <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editStoreName}
                    onChange={(e) => setEditStoreName(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-ink-primary block mb-1">
                    Deskripsi Toko
                  </label>
                  <textarea
                    rows={4}
                    value={editStoreDesc}
                    onChange={(e) => setEditStoreDesc(e.target.value)}
                    placeholder="Ceritakan keunggulan, jam operasional, dan jaminan toko Anda..."
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                  />
                </div>

                <Button type="submit" variant="primary" size="sm" isLoading={savingStore}>
                  Simpan Profil Toko
                </Button>
              </form>
            </div>
          )}
        </>
      )}

      {/* Modals */}
      <SellerProductModal
        isOpen={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        onSaved={loadDashboardData}
        categories={categories}
        editingProduct={editingProduct}
      />

      <SellerStockModal
        item={adjustingStockItem}
        onClose={() => setAdjustingStockItem(null)}
        onAdjusted={loadDashboardData}
      />

      <ConfirmDialog
        isOpen={!!deletingProduct}
        onClose={() => setDeletingProduct(null)}
        onConfirm={handleConfirmDeleteProduct}
        title="Hapus Produk Ini?"
        description={`Produk "${deletingProduct?.name}" beserta variannya akan dihapus dari toko Anda. Tindakan ini tidak dapat dibatalkan.`}
        confirmText="Ya, Hapus Produk"
        tone="danger"
        isLoading={deletingBusy}
      />
    </div>
  );
};
