import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShoppingBag, RefreshCw, AlertCircle, Heart, SlidersHorizontal } from 'lucide-react';
import { catalogApi } from '../api/catalog';
import { Category, Product } from '../types';
import { ProductCard } from '../components/catalog/ProductCard';
import { Button, EmptyState, ProductCardSkeleton, Skeleton, cn } from '../components/ui';
import { HeroBanner } from '../components/home/HeroBanner';
import { CategorySection } from '../components/home/CategorySection';
import { MarketplaceFeaturesSection } from '../components/home/MarketplaceFeaturesSection';
import { useWishlist } from '../utils/wishlist';

export const HomePage: React.FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc'>('default');

  const { wishlistIds } = useWishlist();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [catsRes, prodsRes] = await Promise.all([
        catalogApi.getCategories(),
        catalogApi.getProducts({ per_page: 12 }),
      ]);
      setCategories(catsRes.data || []);
      setProducts(prodsRes.data || []);
    } catch (err) {
      console.error('Failed to load home data', err);
      setError('Gagal memuat data produk dan kategori. Periksa koneksi Anda lalu coba lagi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    let list = [...products];

    if (selectedTab === 'wishlist') {
      list = list.filter((p) => wishlistIds.includes(p.id));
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

  const featuredProducts = filteredProducts.slice(0, 5);
  const latestProducts = filteredProducts.length > 5 ? filteredProducts.slice(5) : [];

  return (
    <div className="space-y-6 sm:space-y-8 pb-12">
      {/* 1. Interactive Hero Carousel */}
      <HeroBanner />

      {/* 2. Categories Section */}
      <CategorySection categories={categories} loading={loading} />

      {/* 3. Interactive Products Showcase */}
      {loading ? (
        <section className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-6 w-44 rounded-lg" />
              <Skeleton className="h-4 w-64 rounded-md" />
            </div>
            <Skeleton className="h-4 w-24 rounded-md" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {[1, 2, 3, 4].map((n) => (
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
                onClick={loadData}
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
                <Link
                  to="/catalog"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
                >
                  <span>Buka Katalog</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/seller/dashboard"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-ink-primary border border-slate-200 text-xs sm:text-sm font-semibold transition-colors"
                >
                  <span>Buka Toko Gratis</span>
                </Link>
              </div>
            }
          />
        </section>
      ) : (
        <>
          {/* Interactive Filter Bar + Featured Products */}
          <section className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-lg sm:text-xl font-extrabold text-ink-primary tracking-tight">
                  Produk Pilihan &amp; Unggulan
                </h2>
                <p className="text-xs sm:text-sm text-ink-secondary">
                  Filter cepat berdasarkan kategori atau urutkan sesuai kebutuhanmu
                </p>
              </div>

              <div className="flex items-center gap-2.5 self-start md:self-auto">
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-ink-secondary">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-brand-600" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    aria-label="Urutkan produk"
                    className="bg-transparent font-semibold text-ink-primary focus:outline-none cursor-pointer"
                  >
                    <option value="default">Paling Relevan</option>
                    <option value="price_asc">Harga Terendah</option>
                    <option value="price_desc">Harga Tertinggi</option>
                  </select>
                </div>

                <Link
                  to="/catalog"
                  className="text-xs sm:text-sm font-semibold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1 shrink-0 transition-colors"
                >
                  <span>Semua</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Category Quick Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              <button
                type="button"
                onClick={() => setSelectedTab('all')}
                className={cn(
                  'px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all',
                  selectedTab === 'all'
                    ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
                    : 'bg-white text-ink-secondary border-slate-200 hover:border-brand-300 hover:text-brand-700'
                )}
              >
                Semua Produk
              </button>

              {categories.slice(0, 6).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedTab(String(cat.id))}
                  className={cn(
                    'px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all',
                    selectedTab === String(cat.id)
                      ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
                      : 'bg-white text-ink-secondary border-slate-200 hover:border-brand-300 hover:text-brand-700'
                  )}
                >
                  {cat.name}
                </button>
              ))}

              {wishlistIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedTab('wishlist')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all',
                    selectedTab === 'wishlist'
                      ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                      : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                  )}
                >
                  <Heart className="w-3.5 h-3.5 fill-current" />
                  <span>Wishlist ({wishlistIds.length})</span>
                </button>
              )}
            </div>

            {filteredProducts.length === 0 ? (
              <EmptyState
                icon={<ShoppingBag className="w-6 h-6 text-brand-600" />}
                title="Tidak Ada Produk di Filter Ini"
                description="Coba pilih tab kategori lain atau tampilkan semua produk."
                action={
                  <Button variant="outline" size="sm" onClick={() => setSelectedTab('all')}>
                    Tampilkan Semua Produk
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                {featuredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </section>

          {/* Latest / Recommended Products */}
          {latestProducts.length > 0 && (
            <section className="space-y-5">
              <div className="flex items-end justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-lg sm:text-xl font-extrabold text-ink-primary tracking-tight">
                    Produk Terbaru &amp; Rekomendasi
                  </h2>
                  <p className="text-xs sm:text-sm text-ink-secondary">
                    Temukan produk lain yang siap dikirim melalui AnterIn Express
                  </p>
                </div>
                <Link
                  to="/catalog"
                  className="text-xs sm:text-sm font-semibold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1 shrink-0 transition-colors"
                >
                  <span>Jelajahi Katalog</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                {latestProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* 4. Marketplace Promo Banner & BeliIn + AnterIn Advantages */}
      <MarketplaceFeaturesSection />
    </div>
  );
};
