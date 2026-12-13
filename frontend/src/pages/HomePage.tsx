import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ShoppingBag,
  RefreshCw,
  AlertCircle,
  Heart,
  SlidersHorizontal,
  Sparkles,
  Megaphone,
  Star,
  Store,
  CheckCircle2,
} from 'lucide-react';
import { catalogApi } from '../api/catalog';
import { promotionsApi, HomeShowcasePayload, HomeBannerItem } from '../api/promotions';
import { Category, Product } from '../types';
import { ProductCard } from '../components/catalog/ProductCard';
import { Button, EmptyState, ProductCardSkeleton, Skeleton, cn } from '../components/ui';
import { HeroBanner } from '../components/home/HeroBanner';
import { CategorySection } from '../components/home/CategorySection';
import { FlashDealSection } from '../components/home/FlashDealSection';
import { MarketplaceFeaturesSection } from '../components/home/MarketplaceFeaturesSection';
import { useWishlist } from '../utils/wishlist';
import { resolveMediaUrl } from '../utils/media';

const DEFAULT_PROMO_SPLITS: HomeBannerItem[] = [
  {
    id: 'split-fashion',
    source: 'admin',
    badge_text: 'Koleksi Pilihan',
    title: 'Gaya & Aksesoris Diskon hingga 50%',
    subtitle: 'Temukan sneakers, tas, dan skincare favorit dari toko terverifikasi.',
    cta_label: 'Belanja Sekarang',
    cta_url: '/catalog',
    image_url: '/banners/promo-fashion-lifestyle.jpg',
    bg_gradient: 'from-amber-100 via-amber-50 to-orange-100',
  },
  {
    id: 'split-hometech',
    source: 'admin',
    badge_text: 'Rumah & Teknologi',
    title: 'Perangkat Pintar & Elektronik Terbaik',
    subtitle: 'Upgrade perlengkapan rumah & kerja dengan pengiriman AnterIn Express.',
    cta_label: 'Jelajahi Promo',
    cta_url: '/catalog',
    image_url: '/banners/promo-home-tech.jpg',
    bg_gradient: 'from-sky-100 via-blue-50 to-indigo-100',
  },
];

export const HomePage: React.FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [showcase, setShowcase] = useState<HomeShowcasePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc'>('default');

  const { wishlistIds } = useWishlist();

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [catsRes, prodsRes, promoRes] = await Promise.all([
        catalogApi.getCategories(),
        catalogApi.getProducts({ per_page: 16 }),
        promotionsApi.getHomeShowcase().catch(() => ({ data: null })),
      ]);
      setCategories(catsRes.data || []);
      setProducts(prodsRes.data || []);
      if (promoRes.data) setShowcase(promoRes.data);
    } catch (err) {
      console.error('Failed to load home data', err);
      if (!silent) {
        setError('Gagal memuat data produk dan kategori. Periksa koneksi Anda lalu coba lagi.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const syncTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadData(true);
      }
    }, 30000);
    return () => window.clearInterval(syncTimer);
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    let list = [...products];

    if (selectedTab === 'wishlist') {
      list = list.filter((p) => wishlistIds.includes(p.id));
    } else if (selectedTab === 'discounted') {
      list = list.filter((p) => (p.discount_percent ?? 0) > 0);
    } else if (selectedTab !== 'all') {
      const catId = Number(selectedTab);
      list = list.filter((p) => p.category_id === catId || p.category?.id === catId);
    }

    if (sortBy === 'price_asc') {
      list.sort(
        (a, b) => (a.min_price || a.base_price || 0) - (b.min_price || b.base_price || 0)
      );
    } else if (sortBy === 'price_desc') {
      list.sort(
        (a, b) => (b.min_price || b.base_price || 0) - (a.min_price || a.base_price || 0)
      );
    }

    return list;
  }, [products, selectedTab, sortBy, wishlistIds]);

  const featuredProducts = filteredProducts.slice(0, 8);
  const latestProducts = filteredProducts.length > 8 ? filteredProducts.slice(8) : [];
  const promoSplits =
    showcase?.promo_splits && showcase.promo_splits.length > 0
      ? showcase.promo_splits.slice(0, 2)
      : DEFAULT_PROMO_SPLITS;
  const flashProducts =
    showcase?.discounted_products && showcase.discounted_products.length > 0
      ? showcase.discounted_products
      : products.filter((p) => (p.discount_percent ?? 0) > 0);

  return (
    <div className="space-y-7 sm:space-y-9 pb-12">
      {/* 0. Top Announcement / Event Promo Bar */}
      {showcase?.top_bar ? (
        <Link
          to={showcase.top_bar.cta_url || '/catalog'}
          className="block rounded-xl bg-gradient-to-r from-brand-700 via-brand-600 to-indigo-600 text-white px-4 py-2.5 text-center shadow-xs hover:brightness-105 transition-all"
        >
          <p className="text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <span>{showcase.top_bar.title}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </p>
        </Link>
      ) : (
        <Link
          to="/catalog"
          className="block rounded-xl bg-gradient-to-r from-brand-700 via-brand-600 to-indigo-600 text-white px-4 py-2.5 text-center shadow-xs hover:brightness-105 transition-all"
        >
          <p className="text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <span>Promo BeliIn Live! Nikmati Diskon Seller, Event Resmi & Pembayaran Midtrans / COD</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </p>
        </Link>
      )}

      {/* 1. Studio Hero Carousel + Quick Track + Help Center + 4-Pillar Trust Strip */}
      <HeroBanner banners={showcase?.hero_banners} loading={loading} />

      {/* 2. Flash Deal / Admin Event with Live Countdown Timer */}
      <FlashDealSection
        event={showcase?.featured_event || null}
        products={flashProducts}
        loading={loading}
      />

      {/* 3. Popular Categories */}
      <CategorySection categories={categories} loading={loading} />

      {/* 4. Iklan Pilihan Seller (Promoted Seller Ads) */}
      {!loading && showcase?.promoted_products && showcase.promoted_products.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200 mb-1">
                <Megaphone className="w-3 h-3" />
                <span>Iklan Pilihan Seller</span>
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-ink-primary tracking-tight">
                Produk Sorotan Toko
              </h2>
            </div>
            <Link
              to="/catalog"
              className="text-xs font-bold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {showcase.promoted_products.slice(0, 4).map((prod) => (
              <ProductCard key={`ad-${prod.id}`} product={prod} />
            ))}
          </div>
        </section>
      )}

      {/* 5. Split Promo Banners (Admin & Seller Ads) */}
      {loading ? (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </section>
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-extrabold text-ink-primary tracking-tight">
              Promo & Koleksi Pilihan
            </h2>
            <Link
              to="/catalog"
              className="text-xs font-bold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1"
            >
              <span>Jelajahi Katalog</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {promoSplits.map((split) => {
              const splitImg = split.image_url?.startsWith('/banners/')
                ? split.image_url
                : resolveMediaUrl(split.image_url);
              return (
                <Link
                  key={split.id}
                  to={split.cta_url || '/catalog'}
                  onClick={() => {
                    if (split.source === 'seller_ad' && split.ad_id) {
                      promotionsApi.trackAdClick(split.ad_id).catch(() => {});
                    }
                  }}
                  className={cn(
                    'group relative overflow-hidden rounded-2xl border border-slate-200/80 shadow-card hover:shadow-elevated transition-all min-h-[190px] sm:min-h-[210px] flex items-center bg-gradient-to-br',
                    split.bg_gradient || 'from-sky-100 to-blue-100'
                  )}
                >
                  {splitImg && (
                    <img
                      src={splitImg}
                      alt={split.title}
                      className="absolute inset-0 w-full h-full object-cover object-right group-hover:scale-105 transition-transform duration-500"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 to-transparent"
                  />
                  <div className="relative z-10 p-6 max-w-xs space-y-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider">
                      {split.source === 'seller_ad' && <Store className="w-3 h-3" />}
                      {split.badge_text || 'Promo'}
                    </span>
                    <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
                      {split.title}
                    </h3>
                    {split.subtitle && (
                      <p className="text-xs text-slate-600 line-clamp-2">{split.subtitle}</p>
                    )}
                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-brand-600 group-hover:bg-brand-700 text-white text-xs font-bold transition-colors">
                        <span>{split.cta_label || 'Belanja Sekarang'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 6. Featured & Best Sellers Showcase */}
      {loading ? (
        <section className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-6 w-44 rounded-lg" />
              <Skeleton className="h-4 w-64 rounded-md" />
            </div>
            <Skeleton className="h-4 w-24 rounded-md" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <ProductCardSkeleton key={n} />
            ))}
          </div>
        </section>
      ) : error && products.length === 0 ? (
        <section>
          <EmptyState
            icon={<AlertCircle className="w-7 h-7 text-rose-600" />}
            title="Gagal Memuat Katalog"
            description={error}
            action={
              <Button
                variant="primary"
                size="md"
                onClick={() => loadData()}
                leftIcon={<RefreshCw className="w-4 h-4" />}
              >
                Coba Lagi
              </Button>
            }
          />
        </section>
      ) : products.length === 0 ? (
        <section>
          <EmptyState
            icon={<ShoppingBag className="w-7 h-7 text-brand-600" />}
            title="Belum Ada Produk yang Ditampilkan"
            description="Saat ini katalog belum memiliki produk aktif. Jelajahi halaman katalog atau buka toko untuk mulai menambahkan produk pertama Anda."
            action={
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link to="/catalog">
                  <Button variant="primary">Buka Katalog</Button>
                </Link>
                <Link to="/seller/dashboard">
                  <Button variant="secondary">Daftar Jadi Penjual</Button>
                </Link>
              </div>
            }
          />
        </section>
      ) : (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-ink-primary tracking-tight">
                Produk Unggulan & Terlaris
              </h2>
              <p className="text-xs sm:text-sm text-ink-secondary">
                Produk pilihan dari berbagai toko terpercaya di BeliIn
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 py-1.5 shadow-2xs">
                <SlidersHorizontal className="w-3.5 h-3.5 text-ink-secondary" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="text-xs font-semibold text-ink-primary bg-transparent focus:outline-none"
                >
                  <option value="default">Urutan: Rekomendasi</option>
                  <option value="price_asc">Harga Terendah</option>
                  <option value="price_desc">Harga Tertinggi</option>
                </select>
              </div>

              <Link
                to="/catalog"
                className="text-xs font-bold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1 px-2 py-1.5"
              >
                <span>Lihat Semua</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {[
              { key: 'all', label: 'Semua Produk' },
              { key: 'discounted', label: 'Sedang Diskon' },
              ...categories.slice(0, 6).map((c) => ({ key: String(c.id), label: c.name })),
              { key: 'wishlist', label: `Wishlist (${wishlistIds.length})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSelectedTab(tab.key)}
                className={cn(
                  'px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all border',
                  selectedTab === tab.key
                    ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
                    : 'bg-white text-ink-secondary border-slate-200 hover:border-brand-300 hover:text-brand-700'
                )}
              >
                {tab.key === 'wishlist' && <Heart className="w-3 h-3 inline mr-1 -mt-0.5" />}
                {tab.label}
              </button>
            ))}
          </div>

          {filteredProducts.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag className="w-7 h-7 text-slate-400" />}
              title="Tidak ada produk di filter ini"
              description="Coba pilih tab kategori lain atau jelajahi seluruh katalog."
              action={
                <Button variant="secondary" onClick={() => setSelectedTab('all')}>
                  Tampilkan Semua Produk
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                {featuredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {latestProducts.length > 0 && (
                <div className="pt-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base sm:text-lg font-extrabold text-ink-primary">
                      Produk Terbaru Lainnya
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                    {latestProducts.map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* 7. Customer Testimonials (inspired by ShopEase & Marketly) */}
      <section className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-7 shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-ink-primary">Apa Kata Pembeli BeliIn</h2>
            <p className="text-xs text-ink-secondary">
              Pengalaman belanja terverifikasi dengan pengiriman AnterIn Express
            </p>
          </div>
          <Link
            to="/help"
            className="text-xs font-bold text-brand-600 hover:underline inline-flex items-center gap-1"
          >
            <span>Butuh Bantuan? Hubungi Help Center</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              name: 'Budi Santoso',
              role: 'Pembeli Terverifikasi',
              quote:
                'Checkout multi-toko langsung jadi satu pembayaran Midtrans, dan kurir AnterIn Express cepat sampai!',
            },
            {
              name: 'Siti Rahmawati',
              role: 'Pembeli Terverifikasi',
              quote:
                'Fitur chat langsung ke penjual dan bantuan moderator Help Center bikin transaksi makin tenang.',
            },
            {
              name: 'Andi Pratama',
              role: 'Seller Mitra BeliIn',
              quote:
                'Bisa atur diskon toko dan pasang banner iklan di beranda langsung dari Seller Centre.',
            },
          ].map((item) => (
            <div
              key={item.name}
              className="rounded-xl bg-slate-50/80 border border-slate-200/70 p-4 space-y-2.5"
            >
              <div className="flex items-center gap-0.5 text-amber-400">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className="w-3.5 h-3.5 fill-amber-400" />
                ))}
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">"{item.quote}"</p>
              <div className="flex items-center gap-2 pt-1">
                <div className="w-7 h-7 rounded-full bg-brand-600 text-white text-xs font-bold flex items-center justify-center">
                  {item.name.charAt(0)}
                </div>
                <div>
                  <p className="text-xs font-bold text-ink-primary flex items-center gap-1">
                    {item.name}
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  </p>
                  <p className="text-[10px] text-ink-secondary">{item.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 8. Marketplace Platform Features */}
      <MarketplaceFeaturesSection />
    </div>
  );
};
