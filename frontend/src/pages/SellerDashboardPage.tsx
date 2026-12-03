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
} from 'lucide-react';
import { sellerApi } from '../api/seller';
import { ordersApi } from '../api/orders';
import { useAuthStore } from '../store/authStore';
import { SellerOrder, Store as StoreType, Product } from '../types';
import { formatRupiah } from '../utils/formatters';
import { StatusBadge } from '../components/common/StatusBadge';
import { Button, EmptyState, Skeleton, useToast, cn } from '../components/ui';

export const SellerDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const toast = useToast();

  const [store, setStore] = useState<StoreType | null>(null);
  const [orders, setOrders] = useState<SellerOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'orders' | 'products'>('orders');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');

  const [storeName, setStoreName] = useState('');
  const [storeCity, setStoreCity] = useState('Jakarta Selatan');
  const [storeDesc, setStoreDesc] = useState('');
  const [creatingStore, setCreatingStore] = useState(false);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      try {
        const storeRes = await sellerApi.getStore();
        setStore(storeRes.data);
      } catch {
        setStore(null);
      }

      try {
        const ordersRes = await ordersApi.getSellerOrders();
        setOrders(ordersRes.data || []);
      } catch {
        setOrders([]);
      }

      try {
        const productsRes = await sellerApi.getMyProducts();
        setProducts(productsRes.data || []);
      } catch {
        setProducts([]);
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

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingStore(true);
    try {
      const res = await sellerApi.createOrUpdateStore({
        name: storeName,
        slug: storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        city: storeCity,
        description: storeDesc,
      });
      setStore(res.data);
      toast.success('Toko Anda berhasil diaktifkan!');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal membuat toko.');
    } finally {
      setCreatingStore(false);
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

  const kpis = useMemo(() => {
    const needPacking = orders.filter(
      (o) => o.status === 'accepted' || o.status === 'processing'
    ).length;
    const shipped = orders.filter((o) => o.status === 'shipped').length;
    const revenue = orders.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
    return {
      totalOrders: orders.length,
      needPacking,
      shipped,
      revenue,
    };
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
                {store ? store.name : 'Buka Toko di BeliIn'}
              </h1>
              {store && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">
                  {store.status.toUpperCase()}
                </span>
              )}
            </div>
            <p className="text-xs text-ink-secondary mt-0.5">
              {store
                ? `Kota Asal: ${store.city} • Mitra Logistik: AnterIn Express`
                : 'Kelola katalog dan pesanan pembeli dengan mudah.'}
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={loadDashboardData}
          leftIcon={<RefreshCw className="w-4 h-4" />}
        >
          Refresh Data
        </Button>
      </div>

      {!store ? (
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-card max-w-xl mx-auto space-y-6">
          <div className="text-center space-y-1">
            <Store className="w-10 h-10 text-emerald-600 mx-auto" />
            <h2 className="text-lg font-bold text-ink-primary">Buka Toko Anda Sekarang</h2>
            <p className="text-xs text-ink-secondary">
              Mulai berjualan di BeliIn dan jangkau pelanggan dengan dukungan kurir AnterIn Express.
            </p>
          </div>

          <form onSubmit={handleCreateStore} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">Nama Toko</label>
              <input
                type="text"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="Contoh: Maju Jaya Elektronik"
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Kota Toko (Asal Pengiriman)
              </label>
              <input
                type="text"
                required
                value={storeCity}
                onChange={(e) => setStoreCity(e.target.value)}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-ink-primary block mb-1">
                Deskripsi Singkat Toko
              </label>
              <textarea
                rows={3}
                value={storeDesc}
                onChange={(e) => setStoreDesc(e.target.value)}
                placeholder="Jelaskan jenis produk yang Anda jual..."
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={creatingStore}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              Aktifkan Toko Saya
            </Button>
          </form>
        </div>
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-card space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-secondary">Total Pesanan</span>
                <Package className="w-4 h-4 text-brand-600" />
              </div>
              <p className="text-2xl font-black text-ink-primary">{kpis.totalOrders}</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-card space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-secondary">Perlu Diproses</span>
                <Clock className="w-4 h-4 text-amber-500" />
              </div>
              <p className="text-2xl font-black text-amber-600">{kpis.needPacking}</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-card space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-secondary">Dalam Pengiriman</span>
                <Truck className="w-4 h-4 text-anterin-500" />
              </div>
              <p className="text-2xl font-black text-anterin-600">{kpis.shipped}</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-card space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-secondary">Total Nilai Pesanan</span>
                <Wallet className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-lg sm:text-xl font-black text-emerald-700 truncate">
                {formatRupiah(kpis.revenue)}
              </p>
            </div>
          </div>

          {/* Main Tabs */}
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={cn(
                'px-4 py-2 rounded-xl text-xs font-bold transition-all',
                activeTab === 'orders'
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'text-ink-secondary hover:bg-slate-100'
              )}
            >
              Pesanan Masuk ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('products')}
              className={cn(
                'px-4 py-2 rounded-xl text-xs font-bold transition-all',
                activeTab === 'products'
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'text-ink-secondary hover:bg-slate-100'
              )}
            >
              Produk Toko ({products.length})
            </button>
          </div>

          {activeTab === 'orders' ? (
            <div className="space-y-4">
              {/* Order Status Chips */}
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
                              className="font-bold text-brand-600 hover:underline"
                            >
                              Lacak Posisi Kurir &rarr;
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
                              Mulai Kemas Paket (Processing)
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
          ) : products.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag className="w-7 h-7 text-brand-600" />}
              title="Belum ada produk di toko ini"
              description="Produk yang terdaftar pada toko Anda akan muncul di daftar ini."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {products.map((prod: any) => {
                const img = prod.primary_image || prod.images?.[0]?.file_path;
                const price = prod.min_price || prod.base_price || 0;
                return (
                  <Link
                    key={prod.id}
                    to={`/products/${prod.slug || prod.id}`}
                    className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-card hover:shadow-soft hover:border-brand-200 transition-all flex items-center gap-4"
                  >
                    <div className="w-16 h-16 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0">
                      {img ? (
                        <img src={img} alt={prod.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <ShoppingBag className="w-6 h-6" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h4 className="text-xs font-bold text-ink-primary truncate">{prod.name}</h4>
                      <p className="text-xs font-extrabold text-brand-700">{formatRupiah(price)}</p>
                      <span className="inline-block text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-ink-secondary font-semibold">
                        {prod.category_name || 'Produk Aktif'}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
