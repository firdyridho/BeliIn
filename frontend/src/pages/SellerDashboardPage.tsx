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
  AlertTriangle,
  BarChart3,
  ArrowRight,
  FileText,
  XCircle,
  TrendingUp,
  Eye,
  LayoutGrid,
  List as ListIcon,
  CreditCard,
  RotateCcw,
  Star,
  MessageSquare,
  MapPin,
  Crosshair,
  ImagePlus,
  Upload,
} from 'lucide-react';
import { sellerApi } from '../api/seller';
import { ordersApi } from '../api/orders';
import { catalogApi } from '../api/catalog';
import { reviewsApi, SellerReviewsResponse } from '../api/reviews';
import { returnsApi, RETURN_REASON_LABELS, RETURN_STATUS_LABELS } from '../api/returns';
import { useAuthStore } from '../store/authStore';
import {
  SellerOrder,
  Store as StoreType,
  Product,
  SellerApplication,
  SellerInventoryItem,
  Category,
  SellerFinanceResponse,
  ReturnRequestItem,
} from '../types';
import { formatRupiah, formatDate } from '../utils/formatters';
import { acquireAccuratePosition } from '../utils/gps';
import { compressImageIfNeeded, resolveMediaUrl } from '../utils/media';
import { StatusBadge } from '../components/common/StatusBadge';
import { SellerLayout, SellerSection } from '../components/seller/SellerLayout';
import { SellerProductEditor } from '../components/seller/SellerProductEditor';
import { SellerStockModal } from '../components/seller/SellerStockModal';
import { SellerCardsSection } from '../components/seller/SellerCardsSection';
import { SellerFinanceSection } from '../components/seller/SellerFinanceSection';
import { SellerPromotionsPanel } from '../components/seller/SellerPromotionsPanel';
import { ChatWorkspace } from '../components/chat/ChatWorkspace';
import { InternalCommsPanel } from '../components/common/InternalCommsPanel';
import { Button, ConfirmDialog, EmptyState, Modal, Skeleton, useToast, cn } from '../components/ui';

const EMPTY_FINANCE: SellerFinanceResponse = {
  summary: {
    gross_revenue: 0,
    platform_commission: 0,
    commission_rate: 0.05,
    net_profit: 0,
    settled_net_profit: 0,
    pending_balance: 0,
    total_withdrawn: 0,
    available_balance: 0,
    has_payout_account: false,
  },
  monthly_series: [],
  payout_accounts: [],
  payouts: [],
  recent_transactions: [],
};

export const SellerDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuthStore();
  const toast = useToast();

  const [activeSection, setActiveSection] = useState<SellerSection>('overview');
  const [searchQuery, setSearchQuery] = useState('');

  const [store, setStore] = useState<StoreType | null>(null);
  const [application, setApplication] = useState<SellerApplication | null>(null);
  const [orders, setOrders] = useState<SellerOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<SellerInventoryItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [finance, setFinance] = useState<SellerFinanceResponse>(EMPTY_FINANCE);
  const [sellerReturns, setSellerReturns] = useState<ReturnRequestItem[]>([]);
  const [sellerReviews, setSellerReviews] = useState<SellerReviewsResponse | null>(null);

  // Return Response Modal
  const [respondingReturn, setRespondingReturn] = useState<ReturnRequestItem | null>(null);
  const [returnDecision, setReturnDecision] = useState<'approve' | 'reject'>('approve');
  const [sellerReturnNote, setSellerReturnNote] = useState('');
  const [submittingReturnResp, setSubmittingReturnResp] = useState(false);

  // Reply Review Modal
  const [replyTargetId, setReplyTargetId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [productStatusFilter, setProductStatusFilter] = useState<string>('all');
  const [productViewMode, setProductViewMode] = useState<'table' | 'grid'>('table');

  // Seller Application Form
  const [appStoreName, setAppStoreName] = useState('');
  const [appStoreDesc, setAppStoreDesc] = useState('');
  const [appDocType, setAppDocType] = useState<'ktp' | 'npwp' | 'nib'>('ktp');
  const [appDocNumber, setAppDocNumber] = useState('');
  const [submittingApp, setSubmittingApp] = useState(false);

  // Store Settings Form
  const [editStoreName, setEditStoreName] = useState('');
  const [editStoreDesc, setEditStoreDesc] = useState('');
  const [editStoreLogo, setEditStoreLogo] = useState('');
  const [editStoreBanner, setEditStoreBanner] = useState('');
  const [uploadingStoreMedia, setUploadingStoreMedia] = useState<'logo' | 'banner' | null>(null);
  const [editStoreCity, setEditStoreCity] = useState('Jakarta Selatan');
  const [editStoreProvince, setEditStoreProvince] = useState('DKI Jakarta');
  const [editStoreAddress, setEditStoreAddress] = useState('');
  const [editStoreLat, setEditStoreLat] = useState<string>('');
  const [editStoreLng, setEditStoreLng] = useState<string>('');
  const [locatingStoreGps, setLocatingStoreGps] = useState(false);
  const [storeGpsAccuracy, setStoreGpsAccuracy] = useState<number | null>(null);
  const [savingStore, setSavingStore] = useState(false);
  const [selectedServiceByOrder, setSelectedServiceByOrder] = useState<Record<number, string>>({});
  const [cancellingOrder, setCancellingOrder] = useState<SellerOrder | null>(null);
  const [cancellingOrderBusy, setCancellingOrderBusy] = useState(false);

  // Product Editor & Modals
  const [isProductEditorOpen, setIsProductEditorOpen] = useState(false);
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
        setEditStoreLogo(storeData.logo_path || '');
        setEditStoreBanner(storeData.banner_path || '');
        setEditStoreCity(storeData.city || 'Jakarta Selatan');
        setEditStoreProvince(storeData.province || 'DKI Jakarta');
        setEditStoreAddress(storeData.address_line || '');
        setEditStoreLat(storeData.latitude !== null && storeData.latitude !== undefined ? String(storeData.latitude) : '');
        setEditStoreLng(storeData.longitude !== null && storeData.longitude !== undefined ? String(storeData.longitude) : '');
      }

      if (storeData && appData?.status !== 'pending' && appData?.status !== 'rejected') {
        const [ordersRes, productsRes, invRes, finRes, retRes, revRes] = await Promise.allSettled([
          ordersApi.getSellerOrders(),
          sellerApi.getMyProducts(),
          sellerApi.getInventory(),
          sellerApi.getFinanceSummary(),
          returnsApi.getSellerReturns(),
          reviewsApi.getSellerReviews(),
        ]);

        setOrders(ordersRes.status === 'fulfilled' ? ordersRes.value.data || [] : []);
        setProducts(productsRes.status === 'fulfilled' ? productsRes.value.data || [] : []);
        setInventory(invRes.status === 'fulfilled' ? invRes.value.data || [] : []);
        setFinance(
          finRes.status === 'fulfilled' && finRes.value.data ? finRes.value.data : EMPTY_FINANCE
        );
        setSellerReturns(retRes.status === 'fulfilled' ? retRes.value.data || [] : []);
        setSellerReviews(revRes.status === 'fulfilled' ? revRes.value.data || null : null);
      } else {
        setOrders([]);
        setProducts([]);
        setInventory([]);
        setFinance(EMPTY_FINANCE);
        setSellerReturns([]);
        setSellerReviews(null);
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
      const parsedLat = editStoreLat.trim() !== '' ? Number(editStoreLat) : null;
      const parsedLng = editStoreLng.trim() !== '' ? Number(editStoreLng) : null;
      const res = await sellerApi.updateStore({
        name: editStoreName.trim(),
        description: editStoreDesc.trim(),
        logo_path: editStoreLogo.trim() || undefined,
        banner_path: editStoreBanner.trim() || undefined,
        city: editStoreCity.trim() || undefined,
        province: editStoreProvince.trim() || undefined,
        address_line: editStoreAddress.trim() || undefined,
        latitude: parsedLat !== null && !Number.isNaN(parsedLat) ? parsedLat : null,
        longitude: parsedLng !== null && !Number.isNaN(parsedLng) ? parsedLng : null,
      });
      setStore(res.data);
      toast.success('Desain, profil & lokasi GPS toko berhasil diperbarui.');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui profil toko.');
    } finally {
      setSavingStore(false);
    }
  };

  const handleUploadStoreMedia = async (kind: 'logo' | 'banner', file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('File harus berupa gambar (JPG, PNG, atau WEBP).');
      return;
    }
    setUploadingStoreMedia(kind);
    try {
      const prepared = await compressImageIfNeeded(file);
      const res = await sellerApi.uploadImage(prepared, 'stores');
      const uploadedUrl = res.data?.url || res.data?.path;
      if (uploadedUrl) {
        if (kind === 'logo') setEditStoreLogo(uploadedUrl);
        else setEditStoreBanner(uploadedUrl);
        toast.success(
          kind === 'logo'
            ? 'Foto profil toko terunggah! Klik Simpan Perubahan untuk menerapkan.'
            : 'Banner toko terunggah! Klik Simpan Perubahan untuk menerapkan.'
        );
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengunggah gambar toko.');
    } finally {
      setUploadingStoreMedia(null);
    }
  };

  const handleUseStoreGps = async () => {
    setLocatingStoreGps(true);
    try {
      const fix = await acquireAccuratePosition({ targetAccuracyMeters: 35, maxWaitMs: 5500 });
      setEditStoreLat(String(fix.lat));
      setEditStoreLng(String(fix.lng));
      setStoreGpsAccuracy(fix.accuracy);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${fix.lat}&lon=${fix.lng}&addressdetails=1&accept-language=id`
        );
        if (res.ok) {
          const data = await res.json();
          const addr = data?.address;
          if (addr) {
            const detectedCity = addr.city || addr.town || addr.municipality || addr.county || addr.state_district;
            if (detectedCity) setEditStoreCity(String(detectedCity).replace(/^(Kota Administrasi|Kota|Kabupaten)\s+/i, ''));
            if (addr.state) setEditStoreProvince(addr.state);
            if (data.display_name && !editStoreAddress.trim()) {
              setEditStoreAddress(data.display_name.split(',').slice(0, 3).join(',').trim());
            }
          }
        }
      } catch {
        // Reverse geocode best-effort; coordinates already captured
      }
      if (fix.isLowAccuracy) {
        toast.warning(`Lokasi GPS toko terbaca ±${fix.accuracy}m (sinyal jaringan). Periksa kota & koordinat sebelum menyimpan.`);
      } else {
        toast.success(`Koordinat GPS toko ditemukan akurat (±${fix.accuracy}m).`);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengambil GPS toko.');
    } finally {
      setLocatingStoreGps(false);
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

  const handleConfirmCancelOrder = async () => {
    if (!cancellingOrder) return;
    setCancellingOrderBusy(true);
    try {
      await ordersApi.updateSellerOrderStatus(cancellingOrder.id, 'cancelled');
      toast.success(`Pesanan ${cancellingOrder.seller_order_number} berhasil dibatalkan.`);
      setCancellingOrder(null);
      await loadDashboardData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal membatalkan pesanan.');
    } finally {
      setCancellingOrderBusy(false);
    }
  };

  const handleShipWithAnterIn = async (so: SellerOrder) => {
    setUpdatingId(so.id);
    try {
      const chosenCode = selectedServiceByOrder[so.id] || so.shipping_service_code || 'reg';
      const res = await ordersApi.shipSellerOrder(so.id, {
        service_code: chosenCode,
      });
      const resi = (res.data as any)?.shipment?.tracking_number || (res.data as any)?.tracking_number || '-';
      toast.success(
        `Paket diserahkan ke AnterIn Express (${chosenCode.toUpperCase()})! Resi: ${resi}`,
        'Pengiriman Dibuat'
      );
      await loadDashboardData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memproses pengiriman dengan AnterIn.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRespondReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!respondingReturn) return;
    setSubmittingReturnResp(true);
    try {
      await returnsApi.respondReturn(respondingReturn.id, {
        decision: returnDecision,
        seller_note: sellerReturnNote.trim() || undefined,
      });
      toast.success(
        returnDecision === 'approve'
          ? 'Retur disetujui dan diteruskan ke Finance.'
          : 'Pengajuan retur ditolak.'
      );
      setRespondingReturn(null);
      setSellerReturnNote('');
      await loadDashboardData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memproses tanggapan retur.');
    } finally {
      setSubmittingReturnResp(false);
    }
  };

  const handleReplyReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTargetId || !replyText.trim()) return;
    setSubmittingReply(true);
    try {
      await reviewsApi.replyReview(replyTargetId, replyText.trim());
      toast.success('Balasan ulasan berhasil disimpan.');
      setReplyTargetId(null);
      setReplyText('');
      await loadDashboardData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengirim balasan.');
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleOpenCreateProduct = () => {
    setEditingProduct(null);
    setActiveSection('products');
    setIsProductEditorOpen(true);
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
    } catch {
      setEditingProduct(prod);
    }
    setActiveSection('products');
    setIsProductEditorOpen(true);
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

  const handleSelectSection = (section: SellerSection) => {
    setActiveSection(section);
    if (section !== 'products') {
      setIsProductEditorOpen(false);
      setEditingProduct(null);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const kpis = useMemo(() => {
    const needPacking = orders.filter(
      (o) => o.status === 'accepted' || o.status === 'processing'
    ).length;
    const shipped = orders.filter((o) => o.status === 'shipped' || o.status === 'ready_to_ship').length;
    const delivered = orders.filter((o) => o.status === 'delivered' || o.status === 'completed').length;
    const totalSoldQty = inventory.reduce((sum, item) => sum + (item.sold_quantity || 0), 0);
    const lowStockCount = inventory.filter(
      (item) => item.available_quantity <= item.low_stock_threshold
    ).length;

    return {
      totalOrders: orders.length,
      needPacking,
      shipped,
      delivered,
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
      .slice(0, 5);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      let matchStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter;
      if (orderStatusFilter === 'pending') {
        matchStatus = ['pending', 'awaiting_payment'].includes(o.status);
      } else if (orderStatusFilter === 'accepted') {
        matchStatus = ['new', 'accepted'].includes(o.status);
      } else if (orderStatusFilter === 'processing') {
        matchStatus = ['processing', 'ready_to_ship'].includes(o.status);
      } else if (orderStatusFilter === 'delivered') {
        matchStatus = ['delivered', 'completed'].includes(o.status);
      } else if (orderStatusFilter === 'cancelled') {
        matchStatus = ['cancelled', 'refunded'].includes(o.status);
      }
      const matchSearch =
        !q ||
        o.seller_order_number.toLowerCase().includes(q) ||
        o.shipment?.tracking_number?.toLowerCase().includes(q) ||
        o.items?.some((it: any) => (it.name || it.product_name || '').toLowerCase().includes(q));
      return matchStatus && matchSearch;
    });
  }, [orders, orderStatusFilter, searchQuery]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((prod: any) => {
      const statusVal = prod.status || 'published';
      const matchStatus = productStatusFilter === 'all' || statusVal === productStatusFilter;
      const matchSearch =
        !q ||
        (prod.name || '').toLowerCase().includes(q) ||
        (prod.category_name || '').toLowerCase().includes(q) ||
        (prod.variants || []).some((v: any) => (v.sku || '').toLowerCase().includes(q));
      return matchStatus && matchSearch;
    });
  }, [products, productStatusFilter, searchQuery]);

  const filteredInventory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return inventory;
    return inventory.filter(
      (inv) =>
        (inv.product_name || '').toLowerCase().includes(q) ||
        (inv.variant_name || '').toLowerCase().includes(q) ||
        (inv.sku || '').toLowerCase().includes(q)
    );
  }, [inventory, searchQuery]);

  const isVerifiedSeller = !!store && (!application || application.status === 'verified');
  const maxChartVal = Math.max(
    1,
    ...finance.monthly_series.map((m) => Math.max(m.gross_revenue, m.net_profit))
  );

  return (
    <SellerLayout
      activeSection={activeSection}
      onSelectSection={handleSelectSection}
      store={store}
      user={user}
      isVerifiedSeller={isVerifiedSeller}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      pendingOrdersCount={kpis.needPacking}
      lowStockCount={kpis.lowStockCount}
      pendingReturnsCount={sellerReturns.filter((r) => r.status === 'requested').length}
      unrepliedReviewsCount={sellerReviews?.summary.unreplied_count || 0}
      hasPayoutAccount={finance.summary.has_payout_account}
      onQuickAddProduct={handleOpenCreateProduct}
      onLogout={handleLogout}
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
      ) : !application && !store ? (
        /* Onboarding Form */
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-card max-w-xl mx-auto space-y-6 mt-6">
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
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600"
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
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600"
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
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600"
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
                className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600"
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
        <div className="bg-white rounded-3xl border border-amber-200 p-8 shadow-card max-w-xl mx-auto text-center space-y-4 mt-8">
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
          <Button
            variant="outline"
            size="sm"
            onClick={loadDashboardData}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Cek Status Verifikasi
          </Button>
        </div>
      ) : application && application.status === 'rejected' ? (
        <div className="bg-white rounded-3xl border border-rose-200 p-8 shadow-card max-w-xl mx-auto text-center space-y-4 mt-8">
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
          {/* ================= OVERVIEW SECTION ================= */}
          {activeSection === 'overview' && (
            <div className="space-y-6">
              {/* Alert if Seller hasn't added a Payout Card yet */}
              {!finance.summary.has_payout_account && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 sm:px-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                      <CreditCard className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-amber-950">
                        Lengkapi Kartu atau Rekening Penarikan Anda
                      </p>
                      <p className="text-[11px] text-amber-800">
                        Tambahkan kartu debit/rekening bank terlebih dahulu agar keuntungan penjualan
                        dapat dicairkan.
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleSelectSection('cards')}
                    className="shrink-0"
                  >
                    Tambah Kartu Sekarang
                  </Button>
                </div>
              )}

              {/* 4 KPI Cards (Finexy + SalesSync style) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-gradient-to-br from-[#1D4ED8] to-[#2563EB] text-white p-5 shadow-soft space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-blue-100">Keuntungan Bersih</span>
                    <TrendingUp className="w-4 h-4 text-blue-100" />
                  </div>
                  <p className="text-2xl font-black tracking-tight">
                    {formatRupiah(finance.summary.net_profit)}
                  </p>
                  <p className="text-[11px] text-blue-100">
                    Setelah komisi {Math.round(finance.summary.commission_rate * 100)}% •{' '}
                    {kpis.totalSoldQty} unit terjual
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">Total Penjualan</span>
                    <Wallet className="w-4 h-4 text-emerald-600" />
                  </div>
                  <p className="text-2xl font-black text-ink-primary">
                    {formatRupiah(finance.summary.gross_revenue)}
                  </p>
                  <p className="text-[11px] text-ink-secondary">
                    Komisi platform: {formatRupiah(finance.summary.platform_commission)}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">Saldo Siap Tarik</span>
                    <CreditCard className="w-4 h-4 text-brand-600" />
                  </div>
                  <p className="text-2xl font-black text-emerald-700">
                    {formatRupiah(finance.summary.available_balance)}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSelectSection('finance')}
                    className="text-[11px] font-bold text-brand-600 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Kelola Penarikan</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">Pesanan &amp; Produk</span>
                    <Package className="w-4 h-4 text-amber-500" />
                  </div>
                  <p className="text-2xl font-black text-ink-primary">{kpis.totalOrders}</p>
                  <p className="text-[11px] text-ink-secondary">
                    <strong className="text-amber-600">{kpis.needPacking}</strong> perlu diproses •{' '}
                    {products.length} produk
                  </p>
                </div>
              </div>

              {/* Middle Grid: Revenue/Profit Chart + My Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-ink-primary">
                        Tren Pendapatan &amp; Keuntungan
                      </h3>
                      <p className="text-xs text-ink-secondary">Performa 6 bulan terakhir</p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-semibold">
                      <span className="inline-flex items-center gap-1.5 text-slate-600">
                        <span className="w-2.5 h-2.5 rounded-sm bg-slate-800" />
                        Omzet
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-brand-700">
                        <span className="w-2.5 h-2.5 rounded-sm bg-brand-600" />
                        Profit Bersih
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-6 gap-2 sm:gap-4 pt-3 h-48 items-end border-b border-slate-100 pb-3">
                    {finance.monthly_series.map((item) => {
                      const gH = Math.max(6, Math.round((item.gross_revenue / maxChartVal) * 100));
                      const nH = Math.max(4, Math.round((item.net_profit / maxChartVal) * 100));
                      return (
                        <div
                          key={item.month}
                          className="flex flex-col items-center h-full justify-end gap-2"
                        >
                          <div className="w-full flex items-end justify-center gap-1 h-32">
                            <div
                              title={`Omzet ${item.month}: ${formatRupiah(item.gross_revenue)}`}
                              className="w-3 sm:w-4 rounded-t-md bg-slate-800"
                              style={{ height: `${item.gross_revenue > 0 ? gH : 6}%` }}
                            />
                            <div
                              title={`Profit ${item.month}: ${formatRupiah(item.net_profit)}`}
                              className="w-3 sm:w-4 rounded-t-md bg-brand-600"
                              style={{ height: `${item.net_profit > 0 ? nH : 4}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-bold text-ink-secondary">
                            {item.month}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card">
                  <SellerCardsSection
                    accounts={finance.payout_accounts}
                    onRefresh={loadDashboardData}
                    compact
                    onManageAll={() => handleSelectSection('cards')}
                  />
                </div>
              </div>

              {/* Recent Activities / Orders Table */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-ink-primary">
                    Aktivitas Pesanan Terbaru
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleSelectSection('orders')}
                    className="text-xs font-bold text-brand-600 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Lihat Semua Pesanan</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {orders.length === 0 ? (
                  <div className="p-8 text-center text-xs text-ink-secondary">
                    Belum ada pesanan masuk ke toko Anda.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-ink-secondary uppercase text-[10px] font-bold tracking-wider">
                        <tr>
                          <th className="px-4 py-3">Order ID</th>
                          <th className="px-4 py-3">Item</th>
                          <th className="px-4 py-3 text-right">Total</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Tanggal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {orders.slice(0, 6).map((so) => (
                          <tr key={so.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="px-4 py-3 font-mono font-bold text-ink-primary">
                              {so.seller_order_number}
                            </td>
                            <td className="px-4 py-3 text-ink-primary">
                              {so.items?.[0]?.name || so.items?.[0]?.product_name || 'Produk'}
                              {(so.items?.length || 0) > 1 && (
                                <span className="text-ink-secondary">
                                  {' '}
                                  +{(so.items?.length || 1) - 1} lainnya
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-extrabold text-brand-700">
                              {formatRupiah(so.total_amount)}
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge type="seller_order" status={so.status} size="sm" />
                            </td>
                            <td className="px-4 py-3 text-[11px] text-ink-secondary whitespace-nowrap">
                              {so.created_at ? formatDate(so.created_at) : '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= ANALYTICS SECTION ================= */}
          {activeSection === 'analytics' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-4">
                  <h3 className="text-sm font-extrabold text-ink-primary inline-flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-brand-600" />
                    Status Pemenuhan Pesanan
                  </h3>
                  <div className="space-y-3 text-xs">
                    {[
                      { label: 'Diterima / Sedang Dikemas', count: kpis.needPacking, bar: 'bg-amber-500' },
                      { label: 'Dikirim via AnterIn', count: kpis.shipped, bar: 'bg-brand-600' },
                      { label: 'Selesai Diterima Pembeli', count: kpis.delivered, bar: 'bg-emerald-500' },
                    ].map((row) => {
                      const pct =
                        kpis.totalOrders > 0 ? Math.round((row.count / kpis.totalOrders) * 100) : 0;
                      return (
                        <div key={row.label} className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-ink-secondary">{row.label}</span>
                            <span className="font-bold text-ink-primary">
                              {row.count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={cn('h-full rounded-full', row.bar)}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-4">
                  <h3 className="text-sm font-extrabold text-ink-primary inline-flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                    Produk Terlaris Berdasarkan Omzet
                  </h3>
                  {topProducts.length === 0 ? (
                    <p className="text-xs text-ink-secondary py-6">
                      Belum ada data penjualan produk.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {topProducts.map((tp, idx) => (
                        <div
                          key={tp.name}
                          className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-7 h-7 rounded-lg bg-brand-50 text-brand-700 text-xs font-extrabold flex items-center justify-center shrink-0">
                              #{idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-ink-primary truncate">{tp.name}</p>
                              <p className="text-[11px] text-ink-secondary">{tp.qty} unit terjual</p>
                            </div>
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
            </div>
          )}

          {/* ================= PRODUCTS SECTION ================= */}
          {activeSection === 'products' &&
            (isProductEditorOpen ? (
              <SellerProductEditor
                categories={categories}
                editingProduct={editingProduct}
                onCancel={() => {
                  setIsProductEditorOpen(false);
                  setEditingProduct(null);
                }}
                onSaved={loadDashboardData}
              />
            ) : (
              <div className="space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-card flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { key: 'all', label: 'Semua' },
                      { key: 'published', label: 'Published' },
                      { key: 'draft', label: 'Draft' },
                      { key: 'archived', label: 'Archived' },
                    ].map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() => setProductStatusFilter(chip.key)}
                        className={cn(
                          'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors',
                          productStatusFilter === chip.key
                            ? 'bg-brand-50 text-brand-700 border-brand-200'
                            : 'bg-slate-50 text-ink-secondary border-slate-200 hover:bg-slate-100'
                        )}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                      <button
                        type="button"
                        onClick={() => setProductViewMode('table')}
                        aria-label="Tampilan tabel"
                        className={cn(
                          'p-1.5 rounded-lg transition-colors',
                          productViewMode === 'table'
                            ? 'bg-white text-brand-600 shadow-2xs'
                            : 'text-slate-500'
                        )}
                      >
                        <ListIcon className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setProductViewMode('grid')}
                        aria-label="Tampilan grid"
                        className={cn(
                          'p-1.5 rounded-lg transition-colors',
                          productViewMode === 'grid'
                            ? 'bg-white text-brand-600 shadow-2xs'
                            : 'text-slate-500'
                        )}
                      >
                        <LayoutGrid className="w-4 h-4" />
                      </button>
                    </div>

                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleOpenCreateProduct}
                      leftIcon={<Plus className="w-4 h-4" />}
                    >
                      Tambah Produk
                    </Button>
                  </div>
                </div>

                {filteredProducts.length === 0 ? (
                  <EmptyState
                    icon={<ShoppingBag className="w-7 h-7 text-brand-600" />}
                    title="Belum ada produk ditemukan"
                    description="Tambahkan produk pertama Anda lengkap dengan foto dan varian stok."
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
                ) : productViewMode === 'table' ? (
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-ink-secondary uppercase text-[10px] font-bold tracking-wider">
                          <tr>
                            <th className="px-4 py-3">Produk</th>
                            <th className="px-4 py-3">Kategori</th>
                            <th className="px-4 py-3 text-right">Harga</th>
                            <th className="px-4 py-3 text-right">Stok</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredProducts.map((prod: any) => {
                            const img = resolveMediaUrl(
                              prod.primary_image || prod.images?.[0]?.file_path
                            );
                            const price = prod.min_price || prod.base_price || 0;
                            const totalStock = prod.total_stock ?? 0;
                            const statusVal = prod.status || 'published';

                            return (
                              <tr key={prod.id} className="hover:bg-slate-50/70 transition-colors">
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-3">
                                    <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0">
                                      {img ? (
                                        <img
                                          src={img}
                                          alt={prod.name}
                                          className="w-full h-full object-cover"
                                        />
                                      ) : (
                                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                                          <ShoppingBag className="w-4 h-4" />
                                        </div>
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-bold text-ink-primary line-clamp-1 max-w-xs">
                                        {prod.name}
                                      </p>
                                      <p className="text-[11px] text-ink-secondary">
                                        {prod.variants?.length || 1} Varian
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-ink-secondary">
                                  {prod.category_name || '-'}
                                </td>
                                <td className="px-4 py-3 text-right font-extrabold text-ink-primary">
                                  {formatRupiah(price)}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <span
                                    className={cn(
                                      'font-bold',
                                      totalStock <= 0 ? 'text-rose-600' : 'text-ink-primary'
                                    )}
                                  >
                                    {totalStock}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={cn(
                                      'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
                                      statusVal === 'published'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : statusVal === 'draft'
                                        ? 'bg-amber-50 text-amber-700'
                                        : 'bg-slate-100 text-slate-600'
                                    )}
                                  >
                                    {statusVal === 'published' ? 'Aktif' : statusVal}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    <Link
                                      to={`/products/${prod.slug || prod.id}`}
                                      title="Lihat di toko"
                                      className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </Link>
                                    <button
                                      type="button"
                                      title="Edit produk"
                                      onClick={() => handleOpenEditProduct(prod)}
                                      className="p-1.5 rounded-lg border border-slate-200 text-brand-600 hover:bg-brand-50"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      title="Hapus produk"
                                      onClick={() => setDeletingProduct(prod)}
                                      className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {filteredProducts.map((prod: any) => {
                      const img = resolveMediaUrl(prod.primary_image || prod.images?.[0]?.file_path);
                      const price = prod.min_price || prod.base_price || 0;
                      const totalStock = prod.total_stock ?? 0;
                      const statusVal = prod.status || 'published';

                      return (
                        <div
                          key={prod.id}
                          className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-card flex flex-col justify-between gap-4"
                        >
                          <div className="flex items-start gap-3.5">
                            <div className="w-18 h-18 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0">
                              {img ? (
                                <img src={img} alt={prod.name} className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-slate-400">
                                  <ShoppingBag className="w-5 h-5" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <span
                                className={cn(
                                  'inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase',
                                  statusVal === 'published'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-700'
                                )}
                              >
                                {statusVal === 'published' ? 'Aktif' : statusVal}
                              </span>
                              <h4 className="text-xs font-bold text-ink-primary line-clamp-2">
                                {prod.name}
                              </h4>
                              <p className="text-sm font-extrabold text-brand-700">
                                {formatRupiah(price)}
                              </p>
                              <p className="text-[11px] text-ink-secondary">
                                Stok: <strong>{totalStock}</strong> • {prod.variants?.length || 1}{' '}
                                Varian
                              </p>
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
            ))}

          {/* ================= ORDERS SECTION ================= */}
          {activeSection === 'orders' && (
            <div className="space-y-4">
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                {[
                  { key: 'all', label: 'Semua' },
                  { key: 'pending', label: 'Menunggu Bayar' },
                  { key: 'accepted', label: 'Perlu Diproses' },
                  { key: 'processing', label: 'Sedang Dikemas / Siap Kirim' },
                  { key: 'shipped', label: 'Dikirim' },
                  { key: 'delivered', label: 'Selesai' },
                  { key: 'cancelled', label: 'Dibatalkan' },
                ].map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setOrderStatusFilter(chip.key)}
                    className={cn(
                      'px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors',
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
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-xs text-ink-primary">
                                {so.seller_order_number}
                              </span>
                              <StatusBadge type="seller_order" status={so.status} size="sm" />
                              {so.shipping_service_code && (
                                <span className="px-2 py-0.5 rounded-md bg-anterin-50 text-anterin-800 border border-anterin-200 text-[10px] font-bold uppercase">
                                  AnterIn {so.shipping_service_code}
                                </span>
                              )}
                            </div>
                            {so.shipping_address && (
                              <p className="text-[11px] text-ink-secondary mt-1.5 flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-brand-600 shrink-0" />
                                <span>
                                  Kirim ke:{' '}
                                  <strong className="text-ink-primary">
                                    {so.shipping_address.recipient_name || 'Pembeli'}
                                  </strong>{' '}
                                  ({so.shipping_address.city}) — {so.shipping_address.address_line}
                                </span>
                              </p>
                            )}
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
                          {['pending', 'awaiting_payment'].includes(so.status) && (
                            <span className="text-xs text-amber-700 font-semibold flex items-center gap-1.5 mr-auto">
                              <Clock className="w-4 h-4 text-amber-500" />
                              Menunggu pembayaran pembeli — tombol Kemas &amp; Kirim aktif otomatis setelah dibayar.
                            </span>
                          )}

                          {['new', 'accepted', 'processing'].includes(so.status) && !so.shipment && (
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={isUpdating}
                              onClick={() => setCancellingOrder(so)}
                              leftIcon={<XCircle className="w-4 h-4" />}
                            >
                              Batalkan Pesanan
                            </Button>
                          )}

                          {(so.status === 'accepted' || so.status === 'new') && (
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
                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                value={selectedServiceByOrder[so.id] || so.shipping_service_code || 'reg'}
                                onChange={(e) =>
                                  setSelectedServiceByOrder((prev) => ({
                                    ...prev,
                                    [so.id]: e.target.value,
                                  }))
                                }
                                aria-label="Pilih layanan AnterIn Express"
                                className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 font-semibold text-ink-primary focus:outline-none focus:border-brand-600"
                              >
                                <option value="reg">AnterIn Regular</option>
                                <option value="sameday">AnterIn Same Day</option>
                                <option value="instant">AnterIn Instant</option>
                                <option value="cargo">AnterIn Cargo</option>
                              </select>
                              <Button
                                variant="anterin"
                                size="sm"
                                isLoading={isUpdating}
                                onClick={() => handleShipWithAnterIn(so)}
                                leftIcon={<Truck className="w-4 h-4" />}
                              >
                                Kirim dengan AnterIn Express (Generate AWB)
                              </Button>
                            </div>
                          )}

                          {so.status === 'ready_to_ship' && (
                            <span className="text-xs text-brand-700 font-semibold flex items-center gap-1.5">
                              <Clock className="w-4 h-4 text-brand-600" />
                              Siap Dijemput Kurir AnterIn
                            </span>
                          )}

                          {so.status === 'shipped' && (
                            <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              Paket Sedang Diantar Kurir AnterIn
                            </span>
                          )}

                          {(so.status === 'delivered' || so.status === 'completed') && (
                            <span className="text-xs text-emerald-700 font-bold flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              Pesanan Selesai &amp; Diterima Pembeli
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

          {/* ================= INVENTORY SECTION ================= */}
          {activeSection === 'inventory' && (
            <div className="space-y-4">
              {filteredInventory.length === 0 ? (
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
                        {filteredInventory.map((inv) => {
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
                                    'inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold',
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

          {/* ================= RETURNS SECTION ================= */}
          {activeSection === 'returns' && (
            <div className="space-y-5">
              {sellerReturns.length === 0 ? (
                <EmptyState
                  icon={<RotateCcw className="w-6 h-6" />}
                  title="Belum Ada Pengajuan Retur"
                  description="Jika ada pembeli mengajukan pengembalian barang atau komplain, daftarnya akan tampil di sini."
                />
              ) : (
                <div className="space-y-3">
                  {sellerReturns.map((ret) => {
                    const meta = RETURN_STATUS_LABELS[ret.status] || {
                      label: ret.status,
                      tone: 'bg-slate-100 text-slate-700 border-slate-200',
                    };
                    return (
                      <div
                        key={ret.id}
                        className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono font-extrabold text-ink-primary">
                                {ret.return_number}
                              </span>
                              <span className="text-xs text-ink-secondary">
                                • Paket {ret.seller_order_number}
                              </span>
                            </div>
                            <p className="text-[11px] text-ink-secondary mt-0.5">
                              Pembeli: <strong className="text-ink-primary">{ret.buyer_name}</strong> •{' '}
                              {ret.created_at ? formatDate(ret.created_at) : '-'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-brand-700">
                              {formatRupiah(ret.refund_amount)}
                            </span>
                            <span
                              className={cn(
                                'px-2.5 py-0.5 rounded-md border text-[11px] font-bold',
                                meta.tone
                              )}
                            >
                              {meta.label}
                            </span>
                          </div>
                        </div>

                        <div className="text-xs space-y-1.5">
                          <p className="text-ink-secondary">
                            Alasan:{' '}
                            <strong className="text-ink-primary">
                              {RETURN_REASON_LABELS[ret.reason_code] || ret.reason_code}
                            </strong>
                          </p>
                          <p className="text-ink-primary leading-relaxed">{ret.reason_detail}</p>
                          {ret.evidence_image && (
                            <a
                              href={resolveMediaUrl(ret.evidence_image)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-block text-[11px] font-bold text-brand-600 underline"
                            >
                              Lihat Foto Bukti Pembeli
                            </a>
                          )}
                          {ret.moderator_note && (
                            <p className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200/80 text-[11px] text-indigo-800">
                              Hasil Verifikasi Moderator ({ret.moderator_name || 'Moderator'}): {ret.moderator_note}
                            </p>
                          )}
                          {ret.seller_note && (
                            <p className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-ink-secondary">
                              Catatan Toko: {ret.seller_note}
                            </p>
                          )}
                          {ret.finance_note && (
                            <p className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-[11px] text-emerald-700">
                              Catatan Finance: {ret.finance_note}
                            </p>
                          )}
                        </div>

                        {ret.status === 'requested' && (
                          <div className="pt-2 border-t border-slate-100 text-[11px] text-indigo-700 font-semibold flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5" />
                            <span>
                              Menunggu verifikasi standar retur oleh Moderator sebelum dapat disetujui atau ditolak toko.
                            </span>
                          </div>
                        )}

                        {ret.status === 'moderator_approved' && (
                          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setRespondingReturn(ret);
                                setReturnDecision('reject');
                                setSellerReturnNote('');
                              }}
                            >
                              Tolak Pengajuan
                            </Button>
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                setRespondingReturn(ret);
                                setReturnDecision('approve');
                                setSellerReturnNote('');
                              }}
                            >
                              Setujui Retur
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ================= REVIEWS SECTION ================= */}
          {activeSection === 'reviews' && (
            <div className="space-y-5">
              {sellerReviews && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card">
                    <span className="text-xs font-semibold text-ink-secondary">Rating Toko</span>
                    <p className="text-2xl font-black text-ink-primary mt-1 flex items-center gap-1.5">
                      <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
                      {sellerReviews.summary.average_rating}
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card">
                    <span className="text-xs font-semibold text-ink-secondary">Total Ulasan</span>
                    <p className="text-2xl font-black text-ink-primary mt-1">
                      {sellerReviews.summary.total_reviews}
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card">
                    <span className="text-xs font-semibold text-ink-secondary">Belum Dibalas</span>
                    <p className="text-2xl font-black text-amber-600 mt-1">
                      {sellerReviews.summary.unreplied_count}
                    </p>
                  </div>
                </div>
              )}

              {!sellerReviews || sellerReviews.reviews.length === 0 ? (
                <EmptyState
                  icon={<Star className="w-6 h-6" />}
                  title="Belum Ada Ulasan Pembeli"
                  description="Ulasan produk akan tampil di sini setelah pembeli menilai pesanan yang sudah diterima."
                />
              ) : (
                <div className="space-y-3">
                  {sellerReviews.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-ink-primary">{rev.product_name}</p>
                          <p className="text-[11px] text-ink-secondary">
                            Oleh <strong>{rev.buyer_name}</strong>
                            {rev.variant_name ? ` • Varian ${rev.variant_name}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={cn(
                                'w-3.5 h-3.5',
                                s <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                              )}
                            />
                          ))}
                        </div>
                      </div>

                      {rev.comment && (
                        <p className="text-xs text-ink-primary leading-relaxed">{rev.comment}</p>
                      )}

                      {rev.images && rev.images.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {rev.images.map((img, i) => (
                            <a
                              key={i}
                              href={resolveMediaUrl(img)}
                              target="_blank"
                              rel="noreferrer"
                              className="w-14 h-14 rounded-xl border border-slate-200 overflow-hidden block"
                            >
                              <img
                                src={resolveMediaUrl(img)}
                                alt="Foto ulasan"
                                className="w-full h-full object-cover"
                              />
                            </a>
                          ))}
                        </div>
                      )}

                      {rev.seller_reply ? (
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1">
                          <span className="font-bold text-brand-700 flex items-center gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5" /> Balasan Anda
                          </span>
                          <p className="text-ink-secondary">{rev.seller_reply}</p>
                        </div>
                      ) : (
                        <div className="flex justify-end">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            leftIcon={<MessageSquare className="w-3.5 h-3.5" />}
                            onClick={() => {
                              setReplyTargetId(rev.id);
                              setReplyText('');
                            }}
                          >
                            Balas Ulasan
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================= PROMOTIONS & ADS SECTION ================= */}
          {activeSection === 'promotions' && (
            <SellerPromotionsPanel products={products} onRefreshProducts={loadDashboardData} />
          )}

          {/* ================= SELLER REALTIME CHAT SECTION ================= */}
          {activeSection === 'chat' && (
            <ChatWorkspace
              scope="seller"
              emptyTitle="Belum Ada Chat Pembeli"
              emptyDescription="Pesan dari pembeli yang bertanya tentang produk atau toko Anda akan muncul secara realtime di sini."
            />
          )}

          {/* ================= INTERNAL MANAGEMENT COMMS ================= */}
          {activeSection === 'internal_comms' && <InternalCommsPanel />}

          {/* ================= FINANCE SECTION ================= */}
          {activeSection === 'finance' && (
            <SellerFinanceSection
              finance={finance}
              onRefresh={loadDashboardData}
              onGoToCards={() => handleSelectSection('cards')}
            />
          )}

          {/* ================= CARDS SECTION ================= */}
          {activeSection === 'cards' && (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-card">
              <SellerCardsSection
                accounts={finance.payout_accounts}
                onRefresh={loadDashboardData}
              />
            </div>
          )}

          {/* ================= SETTINGS SECTION ================= */}
          {activeSection === 'settings' && (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-card max-w-2xl space-y-5">
              <div>
                <h3 className="text-base font-bold text-ink-primary">Desain &amp; Profil Toko</h3>
                <p className="text-xs text-ink-secondary mt-0.5">
                  Kustomisasi foto profil, banner etalase, deskripsi, dan titik pickup GPS toko Anda.
                </p>
              </div>

              {/* Live Storefront Design Preview */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                <div className="relative h-32 sm:h-40 bg-gradient-to-r from-brand-700 via-brand-600 to-anterin-600 overflow-hidden">
                  {editStoreBanner && (
                    <img
                      src={resolveMediaUrl(editStoreBanner)}
                      alt="Preview Banner Toko"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <label className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white text-ink-primary text-[11px] font-bold shadow-sm cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5 text-brand-600" />
                    <span>{uploadingStoreMedia === 'banner' ? 'Mengunggah...' : 'Upload Banner Toko'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploadingStoreMedia !== null}
                      onChange={(e) => handleUploadStoreMedia('banner', e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="px-4 pb-4 -mt-8 relative flex flex-wrap items-end justify-between gap-3">
                  <div className="flex items-end gap-3">
                    <div className="w-16 h-16 rounded-2xl bg-white border-2 border-white shadow-md overflow-hidden flex items-center justify-center shrink-0">
                      {editStoreLogo ? (
                        <img
                          src={resolveMediaUrl(editStoreLogo)}
                          alt="Preview Logo Toko"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Store className="w-7 h-7 text-brand-600" />
                      )}
                    </div>
                    <div className="pt-8">
                      <p className="text-sm font-extrabold text-ink-primary">
                        {editStoreName || 'Nama Toko Anda'}
                      </p>
                      <p className="text-[11px] text-ink-secondary">{editStoreCity || 'Indonesia'}</p>
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-ink-primary text-[11px] font-bold cursor-pointer transition-colors">
                    <ImagePlus className="w-3.5 h-3.5 text-brand-600" />
                    <span>{uploadingStoreMedia === 'logo' ? 'Mengunggah...' : 'Upload Foto Profil'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploadingStoreMedia !== null}
                      onChange={(e) => handleUploadStoreMedia('logo', e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>
                </div>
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
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-ink-primary block mb-1">
                    Deskripsi Toko
                  </label>
                  <textarea
                    rows={3}
                    value={editStoreDesc}
                    onChange={(e) => setEditStoreDesc(e.target.value)}
                    placeholder="Ceritakan keunggulan, jam operasional, dan jaminan toko Anda..."
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
                  />
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-ink-primary block">
                        Lokasi Pickup Toko (Asal Ongkir AnterIn)
                      </span>
                      <span className="text-[11px] text-ink-secondary">
                        Digunakan untuk menghitung jarak pengiriman &amp; titik jemput kurir.
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      isLoading={locatingStoreGps}
                      onClick={handleUseStoreGps}
                      leftIcon={<Crosshair className="w-3.5 h-3.5" />}
                    >
                      Ambil GPS Toko
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-ink-primary block mb-1">
                        Kota / Kabupaten Toko
                      </label>
                      <input
                        type="text"
                        value={editStoreCity}
                        onChange={(e) => setEditStoreCity(e.target.value)}
                        placeholder="Jakarta Selatan"
                        className="w-full p-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-primary block mb-1">
                        Provinsi
                      </label>
                      <input
                        type="text"
                        value={editStoreProvince}
                        onChange={(e) => setEditStoreProvince(e.target.value)}
                        placeholder="DKI Jakarta"
                        className="w-full p-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-ink-primary block mb-1">
                      Alamat Lengkap Penjemputan
                    </label>
                    <input
                      type="text"
                      value={editStoreAddress}
                      onChange={(e) => setEditStoreAddress(e.target.value)}
                      placeholder="Jl. Kemang Raya No. 88..."
                      className="w-full p-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-ink-primary block mb-1">
                        Latitude
                      </label>
                      <input
                        type="number"
                        step="0.000001"
                        value={editStoreLat}
                        onChange={(e) => setEditStoreLat(e.target.value)}
                        placeholder="-6.2615"
                        className="w-full p-2 text-xs font-mono rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-primary block mb-1">
                        Longitude
                      </label>
                      <input
                        type="number"
                        step="0.000001"
                        value={editStoreLng}
                        onChange={(e) => setEditStoreLng(e.target.value)}
                        placeholder="106.8106"
                        className="w-full p-2 text-xs font-mono rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-600"
                      />
                    </div>
                  </div>

                  {storeGpsAccuracy !== null && (
                    <p className="text-[11px] text-emerald-700 font-semibold">
                      Titik GPS terdeteksi dengan akurasi ±{storeGpsAccuracy}m. Jangan lupa klik Simpan Perubahan.
                    </p>
                  )}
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

      <Modal
        isOpen={!!respondingReturn}
        onClose={() => setRespondingReturn(null)}
        title={returnDecision === 'approve' ? 'Setujui Pengajuan Retur' : 'Tolak Pengajuan Retur'}
        description={respondingReturn ? `${respondingReturn.return_number} • ${formatRupiah(respondingReturn.refund_amount)}` : undefined}
        size="md"
      >
        <form onSubmit={handleRespondReturn} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1.5">
              Catatan Toko untuk Pembeli &amp; Tim Finance
            </label>
            <textarea
              rows={3}
              required={returnDecision === 'reject'}
              value={sellerReturnNote}
              onChange={(e) => setSellerReturnNote(e.target.value)}
              placeholder={
                returnDecision === 'approve'
                  ? 'Contoh: Bukti diterima, silakan tim Finance mencairkan dana refund.'
                  : 'Jelaskan alasan penolakan retur secara jelas...'
              }
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="md" onClick={() => setRespondingReturn(null)}>
              Batal
            </Button>
            <Button
              type="submit"
              variant={returnDecision === 'approve' ? 'primary' : 'danger'}
              size="md"
              isLoading={submittingReturnResp}
            >
              {returnDecision === 'approve' ? 'Konfirmasi Setujui' : 'Konfirmasi Tolak'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={!!replyTargetId}
        onClose={() => setReplyTargetId(null)}
        title="Balas Ulasan Pembeli"
        size="md"
      >
        <form onSubmit={handleReplyReview} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1.5">
              Tulis Balasan Toko
            </label>
            <textarea
              rows={3}
              required
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Ucapkan terima kasih atau tanggapi masukan pembeli secara profesional..."
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="md" onClick={() => setReplyTargetId(null)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="md" isLoading={submittingReply}>
              Kirim Balasan
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!cancellingOrder}
        onClose={() => setCancellingOrder(null)}
        onConfirm={handleConfirmCancelOrder}
        title="Batalkan Pesanan Pembeli?"
        description={
          cancellingOrder
            ? `Pesanan ${cancellingOrder.seller_order_number} akan dibatalkan dan pembeli menerima notifikasi pembatalan.`
            : ''
        }
        confirmText="Ya, Batalkan Pesanan"
        cancelText="Kembali"
        tone="danger"
        isLoading={cancellingOrderBusy}
      />
    </SellerLayout>
  );
};
