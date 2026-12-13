import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ShoppingCart,
  Store,
  ShieldCheck,
  ChevronRight,
  ShoppingBag,
  Heart,
  Share2,
  Truck,
  ZoomIn,
  Minus,
  Plus,
  MapPin,
  Crosshair,
  Star,
  MessageSquare,
  FileText,
  Package,
  MessageCircle,
} from 'lucide-react';
import { catalogApi } from '../api/catalog';
import { cartApi } from '../api/cart';
import { checkoutApi } from '../api/checkout';
import { reviewsApi, ProductReviewsResponse } from '../api/reviews';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { Product, ProductVariant, ShippingServiceOption } from '../types';
import { formatRupiah, formatDate } from '../utils/formatters';
import { acquireAccuratePosition } from '../utils/gps';
import { resolveMediaUrl } from '../utils/media';
import { useWishlist } from '../utils/wishlist';
import { BrandLogo } from '../components/common/BrandLogo';
import { Button, Modal, Skeleton, useToast, cn } from '../components/ui';

const ESTIMATOR_CITIES = [
  'Jakarta Selatan',
  'Jakarta Pusat',
  'Jakarta Barat',
  'Jakarta Timur',
  'Jakarta Utara',
  'Bogor',
  'Depok',
  'Tangerang',
  'Bekasi',
  'Bandung',
  'Semarang',
  'Yogyakarta',
  'Solo',
  'Surabaya',
  'Malang',
  'Denpasar',
  'Palembang',
  'Pekanbaru',
  'Medan',
  'Makassar',
  'Balikpapan',
];

export const ProductDetailPage: React.FC = () => {
  const { idOrSlug } = useParams<{ idOrSlug: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const { fetchCart } = useCartStore();
  const toast = useToast();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const [product, setProduct] = useState<Product | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [addingToCart, setAddingToCart] = useState(false);

  // Interactive Shipping Estimator
  const [estCity, setEstCity] = useState('Bandung');
  const [estCoords, setEstCoords] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [estGpsBusy, setEstGpsBusy] = useState(false);
  const [estRates, setEstRates] = useState<ShippingServiceOption[]>([]);
  const [loadingRates, setLoadingRates] = useState(false);
  const [reviewsData, setReviewsData] = useState<ProductReviewsResponse | null>(null);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [detailTab, setDetailTab] = useState<'description' | 'specs' | 'shipping'>('description');

  useEffect(() => {
    async function loadProduct() {
      if (!idOrSlug) return;
      setLoading(true);
      setLoadingReviews(true);
      try {
        const [res, revRes] = await Promise.allSettled([
          catalogApi.getProduct(idOrSlug),
          reviewsApi.getProductReviews(idOrSlug),
        ]);
        const prod = res.status === 'fulfilled' ? (res.value.data as any) : null;
        if (prod) {
          setProduct(prod);

          const firstImg =
            resolveMediaUrl(
              prod?.primary_image ||
                prod?.images?.[0]?.file_path ||
                prod?.images?.[0]?.image_url ||
                null
            ) || null;
          setActiveImage(firstImg);

          if (prod?.variants && prod.variants.length > 0) {
            const initial =
              prod.variants.find((v: any) => (v.available_quantity ?? v.stock ?? 10) > 0) ||
              prod.variants[0];
            setSelectedVariant(initial);
          }
        }
        if (revRes.status === 'fulfilled') {
          setReviewsData(revRes.value.data);
        } else {
          setReviewsData(null);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
        setLoadingReviews(false);
      }
    }
    loadProduct();
  }, [idOrSlug]);

  const estWeightGram = Math.max(
    100,
    ((selectedVariant as any)?.weight_grams || (product as any)?.weight_gram || 500) * quantity
  );

  // Fetch shipping preview when store, city, weight, or GPS coords change
  useEffect(() => {
    const storeId = product?.store?.id || (product as any)?.store_id;
    if (!storeId) return;

    let active = true;
    setLoadingRates(true);
    checkoutApi
      .getRates({
        store_id: storeId,
        destination_city: estCity,
        destination_lat: estCoords?.lat,
        destination_lng: estCoords?.lng,
        total_weight: estWeightGram,
      })
      .then((res) => {
        if (active) setEstRates(res.data || []);
      })
      .catch(() => {
        if (active) setEstRates([]);
      })
      .finally(() => {
        if (active) setLoadingRates(false);
      });

    return () => {
      active = false;
    };
  }, [product, estCity, estCoords, estWeightGram]);

  const handleUseEstimatorGps = async () => {
    setEstGpsBusy(true);
    try {
      const fix = await acquireAccuratePosition({ targetAccuracyMeters: 50, maxWaitMs: 4500 });
      setEstCoords({ lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy });
      toast.success(`Ongkir dihitung akurat dari titik GPS Anda (±${fix.accuracy}m).`);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal membaca lokasi GPS Anda.');
    } finally {
      setEstGpsBusy(false);
    }
  };

  const handleAddToCart = async (goToCart = false) => {
    if (!isAuthenticated) {
      navigate('/login?redirect=' + encodeURIComponent(window.location.pathname));
      return;
    }

    if (!selectedVariant) {
      toast.warning('Silakan pilih varian produk terlebih dahulu.');
      return;
    }

    const vStock = (selectedVariant as any).available_quantity ?? selectedVariant.stock ?? 10;
    if (vStock <= 0) {
      toast.error('Maaf, stok varian ini sedang habis.');
      return;
    }

    setAddingToCart(true);

    try {
      await cartApi.addItem({
        product_variant_id: selectedVariant.id,
        quantity,
      });
      await fetchCart();

      if (goToCart) {
        navigate('/cart');
      } else {
        toast.success(`Berhasil menambahkan ${quantity} barang ke keranjang!`, 'Masuk Keranjang');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menambahkan ke keranjang.');
    } finally {
      setAddingToCart(false);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share && product) {
        await navigator.share({ title: product.name, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success('Tautan produk disalin ke clipboard.');
      }
    } catch {
      await navigator.clipboard.writeText(url);
      toast.success('Tautan produk disalin ke clipboard.');
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto py-8 space-y-8">
        <Skeleton className="h-5 w-56" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <Skeleton className="lg:col-span-5 aspect-square rounded-3xl" />
          <div className="lg:col-span-7 space-y-4">
            <Skeleton className="h-9 w-3/4" />
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="text-center py-20 bg-white rounded-3xl border border-slate-200 my-8">
        <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto mb-2" />
        <h2 className="text-lg font-bold text-ink-primary">Produk Tidak Ditemukan</h2>
        <p className="text-xs text-ink-secondary mt-1">
          Produk mungkin telah dihapus atau tidak aktif.
        </p>
        <Link
          to="/catalog"
          className="mt-4 inline-block px-5 py-2.5 bg-brand-600 text-white text-xs font-semibold rounded-xl"
        >
          Kembali ke Katalog
        </Link>
      </div>
    );
  }

  const p = product as any;
  const galleryImages: { id?: number; url: string }[] = (p.images || [])
    .map((img: any) => ({
      id: img.id,
      url: resolveMediaUrl(img.file_path || img.image_url) || '',
    }))
    .filter((img: { url?: string }) => !!img.url);

  const mainImage = activeImage || galleryImages[0]?.url || resolveMediaUrl(p.primary_image);
  const currentPrice = selectedVariant
    ? (selectedVariant as any).price_amount ?? selectedVariant.price ?? 0
    : p.base_price || p.min_price || 0;
  const currentStock = selectedVariant
    ? (selectedVariant as any).available_quantity ?? selectedVariant.stock ?? 10
    : product.total_stock || 10;
  const weightGrams = selectedVariant?.weight_grams || p.weight_gram || 500;
  const wished = isWishlisted(product.id);

  return (
    <div className="max-w-7xl mx-auto py-4 sm:py-6 space-y-8 pb-28 md:pb-20">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-ink-secondary overflow-x-auto whitespace-nowrap scrollbar-none">
        <Link to="/" className="hover:text-brand-600 transition-colors">
          Beranda
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        <Link to="/catalog" className="hover:text-brand-600 transition-colors">
          Katalog
        </Link>
        {product.category && (
          <>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            <Link
              to={`/catalog?category_id=${product.category.id}`}
              className="hover:text-brand-600 transition-colors"
            >
              {product.category.name}
            </Link>
          </>
        )}
        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        <span className="text-ink-primary font-semibold truncate max-w-xs">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
        {/* Product Images (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="aspect-square bg-slate-100 rounded-3xl border border-slate-200 overflow-hidden relative shadow-card group">
            {mainImage ? (
              <>
                <img
                  src={mainImage}
                  alt={product.name}
                  onClick={() => setZoomOpen(true)}
                  className="w-full h-full object-cover cursor-zoom-in group-hover:scale-[1.03] transition-transform duration-300"
                />
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Perbesar gambar"
                  className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-slate-900/75 text-white text-[11px] font-semibold backdrop-blur-xs inline-flex items-center gap-1.5 opacity-90 hover:opacity-100 transition-opacity"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>Perbesar</span>
                </button>
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                <ShoppingBag className="w-16 h-16 stroke-[1.2] text-slate-300" />
                <span className="text-xs mt-2 font-medium">BeliIn Product Media</span>
              </div>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-none">
              {galleryImages.map((img, idx) => (
                <button
                  key={img.id || idx}
                  type="button"
                  onClick={() => setActiveImage(img.url)}
                  className={cn(
                    'w-18 h-18 rounded-xl border overflow-hidden shrink-0 transition-all',
                    mainImage === img.url
                      ? 'border-brand-600 ring-2 ring-brand-500/25 scale-[1.02]'
                      : 'border-slate-200 opacity-75 hover:opacity-100'
                  )}
                >
                  <img src={img.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Store Card */}
          {product.store && (
            <Link
              to={`/stores/${product.store.slug}`}
              className="p-4 bg-white rounded-2xl border border-slate-200/80 hover:border-brand-300 shadow-card flex items-center justify-between gap-3 transition-colors group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0 overflow-hidden border border-slate-200">
                  {product.store.logo_path ? (
                    <img
                      src={resolveMediaUrl(product.store.logo_path)}
                      alt={product.store.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Store className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-ink-primary group-hover:text-brand-700 truncate">
                    {product.store.name}
                  </h4>
                  <p className="text-[11px] text-ink-secondary">
                    Kota {product.store.city || 'Indonesia'} • Kunjungi Toko
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={`/chat?store_id=${product.store.id}&product_id=${product.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-bold shadow-2xs transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Chat Penjual</span>
                </Link>
                <span className="hidden sm:inline-flex items-center gap-1 text-emerald-700 text-[11px] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Terverifikasi
                </span>
              </div>
            </Link>
          )}
        </div>

        {/* Product Details (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary leading-tight tracking-tight">
                {product.name}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
                {(reviewsData?.summary?.reviews_count || product.reviews_count || 0) > 0 && (
                  <>
                    <span className="inline-flex items-center gap-1 font-bold text-ink-primary">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                      {reviewsData?.summary?.average_rating ?? product.average_rating}
                      <span className="font-normal text-ink-secondary">
                        ({reviewsData?.summary?.reviews_count ?? product.reviews_count} ulasan)
                      </span>
                    </span>
                    <span>•</span>
                  </>
                )}
                <span>
                  Kategori: <strong className="text-ink-primary">{product.category?.name || 'Umum'}</strong>
                </span>
                <span>•</span>
                <span className="text-emerald-600 font-semibold inline-flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4" /> 100% Produk Original
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const added = toggleWishlist(product.id);
                  toast.info(added ? 'Disimpan ke wishlist.' : 'Dihapus dari wishlist.');
                }}
                aria-label="Simpan ke wishlist"
                className={cn(
                  'p-2.5 rounded-xl border transition-colors',
                  wished
                    ? 'bg-rose-50 border-rose-200 text-rose-600'
                    : 'bg-white border-slate-200 text-ink-secondary hover:text-rose-600'
                )}
              >
                <Heart className={cn('w-4 h-4', wished && 'fill-current')} />
              </button>
              <button
                type="button"
                onClick={handleShare}
                aria-label="Bagikan produk"
                className="p-2.5 rounded-xl border border-slate-200 bg-white text-ink-secondary hover:text-brand-600 transition-colors"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Price Box */}
          <div className="p-5 bg-gradient-to-r from-brand-50 to-anterin-50/50 rounded-2xl border border-brand-200/70 flex flex-wrap items-baseline justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-black text-brand-600">
                {formatRupiah(currentPrice)}
              </span>
              {selectedVariant && (
                <span className="text-xs font-medium text-ink-secondary">
                  (SKU: <code className="font-mono">{selectedVariant.sku}</code> • {weightGrams}g)
                </span>
              )}
            </div>
            <span
              className={cn(
                'px-2.5 py-1 rounded-full text-[11px] font-bold',
                currentStock > 0
                  ? 'bg-emerald-100/80 text-emerald-800'
                  : 'bg-rose-100 text-rose-800'
              )}
            >
              {currentStock > 0 ? `Tersedia ${currentStock} unit` : 'Stok Habis'}
            </span>
          </div>

          {/* Variants Selector */}
          {product.variants && product.variants.length > 0 && (
            <div className="space-y-3">
              <label className="text-xs font-bold text-ink-primary uppercase tracking-wider block">
                Pilih Varian Produk:
              </label>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((v: any) => {
                  const isSelected = selectedVariant?.id === v.id;
                  const vName = v.variant_name || v.name;
                  const vPrice = v.price_amount ?? v.price ?? 0;
                  const vStock = v.available_quantity ?? v.stock ?? 10;
                  const isOut = vStock <= 0;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={isOut}
                      onClick={() => {
                        setSelectedVariant(v);
                        setQuantity(1);
                      }}
                      className={cn(
                        'px-4 py-2.5 rounded-xl text-xs font-semibold transition-all border text-left',
                        isSelected
                          ? 'bg-brand-600 text-white border-brand-600 shadow-sm ring-2 ring-brand-300 ring-offset-1'
                          : isOut
                            ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed line-through'
                            : 'bg-white text-ink-primary border-slate-200 hover:border-brand-400'
                      )}
                    >
                      <span>{vName}</span>
                      <span
                        className={cn(
                          'ml-1.5 font-bold',
                          isSelected ? 'text-amber-200' : 'text-brand-700'
                        )}
                      >
                        {formatRupiah(vPrice)}
                      </span>
                      {isOut && ' (Habis)'}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity & Subtotal */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-slate-200/80 shadow-card">
            <div className="space-y-1">
              <span className="text-xs font-bold text-ink-primary block">Jumlah Pembelian</span>
              <span className="text-[11px] text-ink-secondary">
                Stok varian: <strong>{currentStock}</strong> unit
              </span>
            </div>

            <div className="flex items-center gap-4">
              <div className="inline-flex items-center border border-slate-200 rounded-xl bg-surface-bg">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  disabled={quantity <= 1}
                  aria-label="Kurangi jumlah"
                  className="p-2.5 text-ink-primary hover:bg-white rounded-l-xl disabled:opacity-40 transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-4 py-2 text-xs font-bold text-ink-primary w-12 text-center">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(Math.min(currentStock, quantity + 1))}
                  disabled={quantity >= currentStock}
                  aria-label="Tambah jumlah"
                  className="p-2.5 text-ink-primary hover:bg-white rounded-r-xl disabled:opacity-40 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="text-right">
                <span className="text-[10px] text-ink-secondary block">Subtotal</span>
                <span className="text-sm font-extrabold text-brand-700">
                  {formatRupiah(currentPrice * quantity)}
                </span>
              </div>
            </div>
          </div>

          {/* Desktop Action Buttons */}
          <div className="hidden md:flex gap-3">
            <Button
              variant="outline"
              size="lg"
              fullWidth
              isLoading={addingToCart}
              disabled={currentStock <= 0}
              onClick={() => handleAddToCart(false)}
              leftIcon={<ShoppingCart className="w-4 h-4" />}
              className="border-2 border-brand-600 text-brand-700 hover:bg-brand-50"
            >
              Tambah ke Keranjang
            </Button>
            <Button
              variant="primary"
              size="lg"
              fullWidth
              isLoading={addingToCart}
              disabled={currentStock <= 0}
              onClick={() => handleAddToCart(true)}
              leftIcon={<ShoppingBag className="w-4 h-4" />}
            >
              Beli Langsung
            </Button>
          </div>

          {/* Interactive AnterIn Shipping Estimator */}
          <div className="p-4 sm:p-5 bg-anterin-50/60 border border-anterin-200/80 rounded-2xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <BrandLogo brand="anterin" heightClass="h-5" />
                <div>
                  <span className="text-xs font-bold text-anterin-900 block">
                    Simulasi Ongkos Kirim AnterIn Express
                  </span>
                  <span className="text-[10px] text-anterin-800">
                    Asal:{' '}
                    <strong>{estRates[0]?.origin_city || product.store?.city || 'Jakarta Selatan'}</strong>
                    {estRates[0]?.distance_km !== undefined && (
                      <> • Jarak: <strong>±{estRates[0].distance_km} km</strong></>
                    )}
                    {' '}• Berat: <strong>{estWeightGram.toLocaleString('id-ID')}g</strong>
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-anterin-200 text-[11px]">
                  <MapPin className="w-3 h-3 text-anterin-600" />
                  <select
                    value={estCity}
                    onChange={(e) => {
                      setEstCity(e.target.value);
                      setEstCoords(null);
                    }}
                    aria-label="Kota tujuan estimasi ongkir"
                    className="bg-transparent font-semibold text-ink-primary focus:outline-none cursor-pointer"
                  >
                    {ESTIMATOR_CITIES.map((city) => (
                      <option key={city} value={city}>
                        Ke {city}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleUseEstimatorGps}
                  disabled={estGpsBusy}
                  className="inline-flex items-center gap-1 bg-white hover:bg-anterin-100/70 px-2.5 py-1 rounded-lg border border-anterin-200 text-[11px] font-semibold text-anterin-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Crosshair className="w-3 h-3 text-anterin-600" />
                  <span>{estGpsBusy ? 'Mencari GPS...' : estCoords ? `GPS ±${estCoords.accuracy}m` : 'GPS Saya'}</span>
                </button>
              </div>
            </div>

            {loadingRates ? (
              <div className="grid grid-cols-2 gap-2">
                <Skeleton className="h-12 rounded-xl" />
                <Skeleton className="h-12 rounded-xl" />
              </div>
            ) : estRates.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {estRates.slice(0, 4).map((rate) => (
                  <div
                    key={rate.service_code}
                    className="bg-white rounded-xl px-3 py-2 border border-anterin-100 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-ink-primary">{rate.service_name}</p>
                      <p className="text-[10px] text-ink-secondary">
                        Estimasi {rate.etd}
                        {rate.distance_km !== undefined ? ` • ${rate.distance_km} km` : ''}
                      </p>
                    </div>
                    <span className="font-extrabold text-anterin-700">
                      {formatRupiah(rate.rate)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-anterin-900 leading-relaxed flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-anterin-600 shrink-0" />
                Tersedia layanan <strong>AnterIn SameDay</strong> dan <strong>AnterIn Reguler</strong> dengan pelacakan real-time.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Product Description & Specifications Card */}
      <section className="bg-white rounded-3xl border border-slate-200/90 shadow-card overflow-hidden">
        <div className="px-5 sm:px-8 pt-4 border-b border-slate-100 flex items-center gap-2 overflow-x-auto scrollbar-none">
          {[
            { id: 'description' as const, label: 'Deskripsi Produk', icon: FileText },
            { id: 'specs' as const, label: 'Spesifikasi & Dimensi', icon: Package },
            { id: 'shipping' as const, label: 'Garansi & Pengiriman', icon: ShieldCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = detailTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDetailTab(tab.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-4 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition-colors',
                  active
                    ? 'border-brand-600 text-brand-700'
                    : 'border-transparent text-ink-secondary hover:text-ink-primary'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-5 sm:p-8">
          {detailTab === 'description' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-3">
                <h2 className="text-sm sm:text-base font-extrabold text-ink-primary">
                  Tentang {product.name}
                </h2>
                <div className="text-xs sm:text-sm text-ink-secondary whitespace-pre-line leading-relaxed space-y-3">
                  {product.description ||
                    'Belum ada deskripsi rinci yang ditulis penjual untuk produk ini.'}
                </div>
              </div>

              <div className="lg:col-span-4 p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                <h3 className="text-xs font-extrabold text-ink-primary uppercase tracking-wider">
                  Ringkasan Cepat
                </h3>
                <dl className="divide-y divide-slate-200/70 text-xs">
                  <div className="py-2 flex justify-between gap-2">
                    <dt className="text-ink-secondary">Kondisi</dt>
                    <dd className="font-bold text-ink-primary">
                      {(product as any).condition === 'used' ? 'Bekas / Preloved' : 'Baru (Original)'}
                    </dd>
                  </div>
                  <div className="py-2 flex justify-between gap-2">
                    <dt className="text-ink-secondary">Kategori</dt>
                    <dd className="font-bold text-ink-primary">
                      {product.category?.name || 'Umum'}
                    </dd>
                  </div>
                  <div className="py-2 flex justify-between gap-2">
                    <dt className="text-ink-secondary">Berat Kemasan</dt>
                    <dd className="font-bold text-ink-primary">{weightGrams} gram</dd>
                  </div>
                  <div className="py-2 flex justify-between gap-2">
                    <dt className="text-ink-secondary">Dikirim Dari</dt>
                    <dd className="font-bold text-ink-primary">
                      {product.store?.city || 'Indonesia'}
                    </dd>
                  </div>
                  <div className="py-2 flex justify-between gap-2">
                    <dt className="text-ink-secondary">Garansi Retur</dt>
                    <dd className="font-bold text-emerald-700 text-right">
                      {product.effective_return_window_days || product.platform_return_policy?.min_return_window_days || 3} Hari (Terverifikasi Moderator)
                    </dd>
                  </div>
                  {product.return_policy_note && (
                    <div className="py-2 space-y-1">
                      <dt className="text-ink-secondary">Standar Retur Produk</dt>
                      <dd className="text-[11px] text-ink-primary bg-white p-2 rounded-lg border border-slate-200">
                        {product.return_policy_note}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>
          )}

          {detailTab === 'specs' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                <span className="text-ink-secondary block">SKU Varian Aktif</span>
                <p className="font-mono font-bold text-ink-primary mt-1">
                  {selectedVariant?.sku || '-'}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                <span className="text-ink-secondary block">Nama Varian</span>
                <p className="font-bold text-ink-primary mt-1">
                  {(selectedVariant as any)?.variant_name || selectedVariant?.name || 'Standar'}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                <span className="text-ink-secondary block">Berat Pengiriman</span>
                <p className="font-bold text-ink-primary mt-1">{weightGrams} gram</p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                <span className="text-ink-secondary block">Dimensi (P × L × T)</span>
                <p className="font-bold text-ink-primary mt-1">
                  {p.dimensions?.length_mm || p.dimensions?.width_mm || p.dimensions?.height_mm
                    ? `${p.dimensions?.length_mm || 0} × ${p.dimensions?.width_mm || 0} × ${p.dimensions?.height_mm || 0} mm`
                    : 'Kemasan standar kurir'}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                <span className="text-ink-secondary block">Jumlah Varian Tersedia</span>
                <p className="font-bold text-ink-primary mt-1">
                  {product.variants?.length || 1} opsi varian
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                <span className="text-ink-secondary block">Stok Siap Kirim</span>
                <p className="font-bold text-emerald-700 mt-1">{currentStock} unit</p>
              </div>
            </div>
          )}

          {detailTab === 'shipping' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2">
                <p className="font-bold text-ink-primary flex items-center gap-2">
                  <Truck className="w-4 h-4 text-anterin-600" />
                  <span>Pengiriman Resmi AnterIn Express</span>
                </p>
                <p className="text-ink-secondary leading-relaxed">
                  Pesanan diproses oleh toko {product.store?.name || 'Merchant BeliIn'} dari{' '}
                  <strong>{product.store?.city || 'Indonesia'}</strong> dan dijemput langsung oleh kurir AnterIn dengan nomor resi dan foto bukti pengantaran.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/70 space-y-2">
                <p className="font-bold text-emerald-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Proteksi Pembeli &amp; Retur BeliIn</span>
                </p>
                <p className="text-emerald-800 leading-relaxed">
                  Dana ditahan di sistem platform sampai pesanan tiba. Jika barang rusak atau tidak sesuai deskripsi, Anda dapat mengajukan retur &amp; pengembalian dana langsung dari halaman detail pesanan.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Product Reviews Section */}
      <section className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-8 shadow-card space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-ink-primary">
              Ulasan Pembeli
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Penilaian terverifikasi dari pembeli yang sudah menerima produk ini
            </p>
          </div>
          {reviewsData && reviewsData.summary.reviews_count > 0 && (
            <div className="flex items-center gap-2 text-sm font-extrabold text-ink-primary">
              <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
              <span>{reviewsData.summary.average_rating}</span>
              <span className="text-xs font-medium text-ink-secondary">
                / 5.0 ({reviewsData.summary.reviews_count} ulasan)
              </span>
            </div>
          )}
        </div>

        {loadingReviews ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
          </div>
        ) : !reviewsData || reviewsData.summary.reviews_count === 0 ? (
          <div className="py-8 text-center text-xs text-ink-secondary">
            Belum ada ulasan untuk produk ini. Jadilah yang pertama memberi ulasan setelah pesanan tiba.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Rating Breakdown */}
            <div className="lg:col-span-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-3 h-fit">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-ink-primary">
                  {reviewsData.summary.average_rating}
                </span>
                <span className="text-xs text-ink-secondary">dari 5 bintang</span>
              </div>
              <div className="space-y-1.5">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = reviewsData.summary.distribution[String(star)] || 0;
                  const pct =
                    reviewsData.summary.reviews_count > 0
                      ? Math.round((count / reviewsData.summary.reviews_count) * 100)
                      : 0;
                  return (
                    <div key={star} className="flex items-center gap-2 text-xs">
                      <span className="w-8 inline-flex items-center gap-1 font-semibold text-ink-secondary">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {star}
                      </span>
                      <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full bg-amber-400 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-7 text-right text-[11px] font-semibold text-ink-secondary">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Review Cards */}
            <div className="lg:col-span-8 space-y-4">
              {reviewsData.reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 rounded-2xl border border-slate-200/80 bg-white space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-ink-primary">{rev.buyer_name}</p>
                      {rev.variant_name && (
                        <p className="text-[11px] text-ink-secondary">Varian: {rev.variant_name}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={cn(
                              'w-3.5 h-3.5',
                              s <= rev.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-200'
                            )}
                          />
                        ))}
                      </div>
                      {rev.created_at && (
                        <span className="text-[11px] text-ink-muted">
                          {formatDate(rev.created_at)}
                        </span>
                      )}
                    </div>
                  </div>

                  {rev.comment && (
                    <p className="text-xs sm:text-sm text-ink-primary leading-relaxed">
                      {rev.comment}
                    </p>
                  )}

                  {rev.images && rev.images.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {rev.images.map((imgPath, idx) => {
                        const url = resolveMediaUrl(imgPath);
                        if (!url) return null;
                        return (
                          <a
                            key={idx}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="w-16 h-16 rounded-xl border border-slate-200 overflow-hidden block hover:opacity-90"
                          >
                            <img src={url} alt="Foto ulasan" className="w-full h-full object-cover" />
                          </a>
                        );
                      })}
                    </div>
                  )}

                  {rev.seller_reply && (
                    <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1">
                      <p className="text-[11px] font-bold text-brand-700 flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5" />
                        Balasan Penjual
                      </p>
                      <p className="text-xs text-ink-secondary leading-relaxed">
                        {rev.seller_reply}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Sticky Mobile CTA Bar */}
      <div className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-3 shadow-elevated flex items-center gap-2.5">
        <Button
          variant="outline"
          size="md"
          isLoading={addingToCart}
          disabled={currentStock <= 0}
          onClick={() => handleAddToCart(false)}
          leftIcon={<ShoppingCart className="w-4 h-4" />}
          className="flex-1 border-brand-600 text-brand-700"
        >
          + Keranjang
        </Button>
        <Button
          variant="primary"
          size="md"
          isLoading={addingToCart}
          disabled={currentStock <= 0}
          onClick={() => handleAddToCart(true)}
          leftIcon={<ShoppingBag className="w-4 h-4" />}
          className="flex-1"
        >
          Beli Langsung
        </Button>
      </div>

      {/* Image Zoom Lightbox Modal */}
      <Modal
        isOpen={zoomOpen}
        onClose={() => setZoomOpen(false)}
        title={product.name}
        size="xl"
      >
        {mainImage && (
          <div className="rounded-2xl overflow-hidden bg-slate-100">
            <img src={mainImage} alt={product.name} className="w-full max-h-[70vh] object-contain mx-auto" />
          </div>
        )}
      </Modal>
    </div>
  );
};
