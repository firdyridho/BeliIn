import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Store, ShoppingBag, Heart, Eye, ArrowUpRight, Truck, Star } from 'lucide-react';
import { Product } from '../../types';
import { formatRupiah } from '../../utils/formatters';
import { resolveMediaUrl } from '../../utils/media';
import { useWishlist } from '../../utils/wishlist';
import { useToast, cn } from '../ui';
import { QuickViewModal } from './QuickViewModal';

interface ProductCardProps {
  product: Product;
  layout?: 'grid' | 'list';
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, layout = 'grid' }) => {
  const p = product as any;
  const primaryImage = resolveMediaUrl(
    p.primary_image ||
      p.images?.find((img: any) => img.is_primary)?.image_url ||
      p.images?.[0]?.file_path ||
      p.images?.[0]?.image_url
  );
  const displayPrice = product.min_price || product.base_price || p.min_price_amount || 0;
  const maxPrice = product.max_price || 0;
  const originalPrice = product.original_price || null;
  const discountPercent = product.discount_percent || 0;
  const hasDiscount = discountPercent > 0 && originalPrice && originalPrice > displayPrice;
  const storeName = product.store?.name || p.store_name || 'BeliIn Merchant';
  const storeSlug = product.store?.slug || p.store_slug;
  const categoryName = product.category?.name || p.category_name;
  const isOutOfStock = product.total_stock !== undefined && product.total_stock <= 0;
  const isLowStock =
    product.total_stock !== undefined && product.total_stock > 0 && product.total_stock <= 5;

  const { isWishlisted, toggleWishlist } = useWishlist();
  const toast = useToast();
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [heartAnimating, setHeartAnimating] = useState(false);

  const wished = isWishlisted(product.id);

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const added = toggleWishlist(product.id);
    setHeartAnimating(true);
    window.setTimeout(() => setHeartAnimating(false), 320);
    toast.info(
      added ? `"${product.name}" disimpan ke wishlist.` : `"${product.name}" dihapus dari wishlist.`
    );
  };

  const handleOpenQuickView = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setQuickViewOpen(true);
  };

  if (layout === 'list') {
    return (
      <>
        <div className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-card hover:shadow-soft hover:border-brand-200 transition-all duration-200 flex flex-col sm:flex-row">
          <Link
            to={`/products/${product.slug || product.id}`}
            className="relative sm:w-48 aspect-[4/3] sm:aspect-square bg-slate-100 shrink-0 overflow-hidden"
          >
            {primaryImage ? (
              <img
                src={primaryImage}
                alt={product.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 bg-gradient-to-br from-slate-100 to-slate-200">
                <ShoppingBag className="w-10 h-10 stroke-[1.4] text-slate-300" />
              </div>
            )}
            {isOutOfStock && (
              <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center backdrop-blur-xs">
                <span className="bg-rose-600 text-white text-xs font-bold px-3 py-1 rounded-md uppercase">
                  Habis
                </span>
              </div>
            )}
          </Link>

          <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-ink-secondary">
                  {storeSlug ? (
                    <Link
                      to={`/stores/${storeSlug}`}
                      className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"
                    >
                      <Store className="w-3.5 h-3.5" />
                      {storeName}
                    </Link>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-brand-700">
                      <Store className="w-3.5 h-3.5" />
                      {storeName}
                    </span>
                  )}
                  {categoryName && (
                    <span className="text-[11px] text-ink-secondary">
                      • {categoryName}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleToggleWishlist}
                  aria-label="Simpan ke wishlist"
                  className="p-1.5 rounded-full hover:bg-rose-50 transition-colors"
                >
                  <Heart
                    className={cn(
                      'w-4 h-4 transition-colors',
                      wished ? 'fill-rose-500 text-rose-500' : 'text-slate-400',
                      heartAnimating && 'animate-pop'
                    )}
                  />
                </button>
              </div>

              <Link to={`/products/${product.slug || product.id}`} className="block">
                <h3 className="text-sm sm:text-base font-bold text-ink-primary group-hover:text-brand-600 transition-colors line-clamp-2">
                  {product.name}
                </h3>
              </Link>

              {(product.reviews_count ?? 0) > 0 && (
                <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span className="font-bold text-ink-primary">{product.average_rating}</span>
                  <span>({product.reviews_count} ulasan)</span>
                </div>
              )}

              <div className="flex items-center gap-2 text-[11px] text-anterin-700 font-medium">
                <Truck className="w-3.5 h-3.5 text-anterin-500" />
                <span>Mendukung AnterIn Express</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <div>
                <p className="text-lg font-extrabold text-brand-700">
                  {formatRupiah(displayPrice)}
                </p>
                {maxPrice > displayPrice && (
                  <p className="text-[11px] text-ink-secondary">
                    s/d {formatRupiah(maxPrice)}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenQuickView}
                  className="px-3 py-2 rounded-xl border border-slate-200 hover:border-brand-300 text-xs font-semibold text-ink-primary hover:text-brand-700 inline-flex items-center gap-1.5 transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Lihat Cepat</span>
                </button>
                <Link
                  to={`/products/${product.slug || product.id}`}
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors shadow-xs"
                >
                  <span>Pilih</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        <QuickViewModal
          product={product}
          isOpen={quickViewOpen}
          onClose={() => setQuickViewOpen(false)}
        />
      </>
    );
  }

  return (
    <>
      <div className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-card hover:shadow-elevated hover:-translate-y-1 hover:border-brand-200 transition-all duration-300 flex flex-col justify-between">
        <Link
          to={`/products/${product.slug || product.id}`}
          className="block relative aspect-square overflow-hidden bg-slate-100"
        >
          {primaryImage ? (
            <img
              src={primaryImage}
              alt={product.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 bg-gradient-to-br from-slate-100 to-slate-200">
              <ShoppingBag className="w-12 h-12 stroke-[1.4] text-slate-300" />
              <span className="text-[11px] mt-2 font-medium">BeliIn Product</span>
            </div>
          )}

          {/* Top Actions & Stock / Discount Indicator */}
          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-start justify-between gap-2 pointer-events-none">
            <div className="flex flex-col gap-1">
              {hasDiscount && (
                <span className="inline-block px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-extrabold shadow-xs">
                  -{discountPercent}%
                </span>
              )}
              {isLowStock && (
                <span className="inline-block px-2 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold shadow-2xs">
                  Sisa {product.total_stock}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleWishlist}
              aria-label="Simpan ke wishlist"
              className="pointer-events-auto w-8 h-8 rounded-full bg-white/90 backdrop-blur-xs border border-slate-200/80 shadow-xs flex items-center justify-center hover:scale-110 transition-transform"
            >
              <Heart
                className={cn(
                  'w-4 h-4 transition-colors',
                  wished ? 'fill-rose-500 text-rose-500' : 'text-slate-500 hover:text-rose-500',
                  heartAnimating && 'animate-pop'
                )}
              />
            </button>
          </div>

          {/* Hover Quick View Pill */}
          {!isOutOfStock && (
            <div className="absolute inset-x-3 bottom-3 flex justify-center opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
              <button
                type="button"
                onClick={handleOpenQuickView}
                className="w-full py-2 px-3 rounded-xl bg-slate-900/85 hover:bg-slate-900 text-white backdrop-blur-xs text-xs font-semibold flex items-center justify-center gap-1.5 shadow-md transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Lihat Cepat</span>
              </button>
            </div>
          )}

          {isOutOfStock && (
            <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center backdrop-blur-xs">
              <span className="bg-rose-600 text-white text-xs font-bold px-3 py-1 rounded-md uppercase tracking-wider">
                Habis
              </span>
            </div>
          )}
        </Link>

        <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between">
          <div>
            {/* Store Info */}
            <div className="flex items-center justify-between gap-1.5 text-[11px] text-ink-secondary mb-1.5">
              {storeSlug ? (
                <Link
                  to={`/stores/${storeSlug}`}
                  className="inline-flex items-center gap-1 min-w-0 hover:text-brand-700 transition-colors"
                >
                  <Store className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                  <span className="font-medium truncate">{storeName}</span>
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1 min-w-0">
                  <Store className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                  <span className="font-medium truncate">{storeName}</span>
                </span>
              )}
              <button
                type="button"
                onClick={handleOpenQuickView}
                aria-label="Pratinjau cepat"
                className="sm:hidden p-1 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Product Title */}
            <Link to={`/products/${product.slug || product.id}`} className="block">
              <h3 className="text-xs sm:text-sm font-bold text-ink-primary line-clamp-2 group-hover:text-brand-600 transition-colors leading-snug">
                {product.name}
              </h3>
            </Link>
            {(product.reviews_count ?? 0) > 0 && (
              <div className="mt-1.5 flex items-center gap-1 text-[11px] text-ink-secondary">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                <span className="font-bold text-ink-primary">{product.average_rating}</span>
                <span>({product.reviews_count})</span>
              </div>
            )}
          </div>

          {/* Pricing & CTA */}
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <p className="text-sm sm:text-base font-extrabold text-brand-700 truncate">
                  {formatRupiah(displayPrice)}
                </p>
                {hasDiscount && originalPrice && (
                  <p className="text-[11px] text-slate-400 line-through">
                    {formatRupiah(originalPrice)}
                  </p>
                )}
              </div>
              {product.total_stock !== undefined ? (
                <p className="text-[10px] text-ink-secondary mt-0.5">
                  {product.total_stock > 0 ? `Stok: ${product.total_stock}` : 'Stok Kosong'}
                </p>
              ) : (
                <p className="text-[10px] text-emerald-600 font-semibold mt-0.5 flex items-center gap-1">
                  <Truck className="w-3 h-3 text-anterin-500" /> Siap Kirim
                </p>
              )}
            </div>

            <Link
              to={`/products/${product.slug || product.id}`}
              className="px-3 py-1.5 bg-brand-50 text-brand-700 group-hover:bg-brand-600 group-hover:text-white rounded-xl text-xs font-bold transition-colors shrink-0 inline-flex items-center gap-1"
            >
              <span>Pilih</span>
            </Link>
          </div>
        </div>
      </div>

      <QuickViewModal
        product={product}
        isOpen={quickViewOpen}
        onClose={() => setQuickViewOpen(false)}
      />
    </>
  );
};
