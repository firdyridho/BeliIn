import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Store as StoreIcon, MapPin, ShieldCheck, Star, ArrowLeft, ShoppingBag, MessageCircle } from 'lucide-react';
import { catalogApi } from '../api/catalog';
import { Product, Store } from '../types';
import { ProductCard } from '../components/catalog/ProductCard';
import { EmptyState, Skeleton } from '../components/ui';
import { resolveMediaUrl } from '../utils/media';

export const StoreDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStore() {
      if (!slug) return;
      setLoading(true);
      try {
        const [storeRes, prodRes] = await Promise.all([
          catalogApi.getStoreBySlug(slug),
          catalogApi.getStoreProducts(slug),
        ]);
        setStore(storeRes.data);
        setProducts(prodRes.data || []);
      } catch (err) {
        console.error(err);
        setStore(null);
      } finally {
        setLoading(false);
      }
    }
    loadStore();
  }, [slug]);

  if (loading) {
    return (
      <div className="space-y-6 py-4">
        <Skeleton className="h-44 w-full rounded-3xl" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-64 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!store) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-4">
        <EmptyState
          icon={<StoreIcon className="w-7 h-7" />}
          title="Toko Tidak Ditemukan"
          description="Toko yang Anda cari mungkin tidak aktif atau alamat tautannya salah."
          action={
            <Link
              to="/catalog"
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold inline-block"
            >
              Jelajahi Katalog BeliIn
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      <div>
        <Link
          to="/catalog"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-secondary hover:text-ink-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Kembali ke Katalog
        </Link>
      </div>

      {/* Store Profile Header & Banner */}
      <section className="bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-card">
        <div className="h-36 sm:h-52 w-full bg-gradient-to-r from-brand-700 via-brand-600 to-anterin-600 relative overflow-hidden">
          {store.banner_path && (
            <img
              src={resolveMediaUrl(store.banner_path)}
              alt={`Banner ${store.name}`}
              className="w-full h-full object-cover"
            />
          )}
        </div>
        <div className="p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 -mt-12 sm:-mt-14 relative z-10 rounded-2xl bg-white border-4 border-white text-brand-600 flex items-center justify-center shrink-0 shadow-md overflow-hidden">
              {store.logo_path ? (
                <img
                  src={resolveMediaUrl(store.logo_path)}
                  alt={store.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <StoreIcon className="w-8 h-8" />
              )}
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-ink-primary">{store.name}</h1>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Toko Resmi Terverifikasi
                </span>
                <Link
                  to={`/chat?store_id=${store.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-2xs transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Chat Toko</span>
                </Link>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-ink-secondary">
                {store.city && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-brand-600" />
                    {store.city}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <strong className="text-ink-primary">
                    {store.rating_summary && store.rating_summary > 0
                      ? `${Number(store.rating_summary).toFixed(1)} / 5.0`
                      : 'Baru'}
                  </strong>
                  <span>({store.total_reviews ?? 0} ulasan overall)</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShoppingBag className="w-3.5 h-3.5 text-slate-400" />
                  <strong className="text-ink-primary">{products.length}</strong> Produk
                </span>
              </div>
              {store.description && (
                <p className="text-xs text-ink-secondary leading-relaxed max-w-2xl pt-1">
                  {store.description}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Store Products Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-extrabold text-ink-primary">
            Etalase Produk {store.name}
          </h2>
          <span className="text-xs text-ink-secondary">{products.length} produk tersedia</span>
        </div>

        {products.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="w-6 h-6" />}
            title="Belum Ada Produk"
            description="Toko ini belum mempublikasikan produk di etalase."
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
