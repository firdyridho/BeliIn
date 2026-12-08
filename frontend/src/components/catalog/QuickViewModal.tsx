import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Store,
  ShieldCheck,
  ShoppingBag,
  ArrowRight,
  Minus,
  Plus,
  Heart,
} from 'lucide-react';
import { catalogApi } from '../../api/catalog';
import { cartApi } from '../../api/cart';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import { Product } from '../../types';
import { formatRupiah } from '../../utils/formatters';
import { resolveMediaUrl } from '../../utils/media';
import { useWishlist } from '../../utils/wishlist';
import { Modal, Button, Skeleton, useToast, cn } from '../ui';

interface QuickViewModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Interactive Quick-View modal allowing variant selection and instant add-to-cart from listing cards.
 */
export const QuickViewModal: React.FC<QuickViewModalProps> = ({ product, isOpen, onClose }) => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const { fetchCart } = useCartStore();
  const toast = useToast();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const [detail, setDetail] = useState<Product | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!isOpen || !product) return;

    let active = true;
    setLoading(true);
    setQuantity(1);
    setDetail(product);

    const pAny = product as any;
    const fallbackImg = resolveMediaUrl(
      pAny.primary_image ||
        pAny.images?.[0]?.file_path ||
        pAny.images?.[0]?.image_url ||
        null
    ) || null;
    setActiveImage(fallbackImg);

    catalogApi
      .getProduct(product.slug || product.id)
      .then((res) => {
        if (!active || !res.data) return;
        const full = res.data as any;
        setDetail(full);
        const firstImg =
          resolveMediaUrl(
            full.primary_image ||
              full.images?.[0]?.file_path ||
              full.images?.[0]?.image_url ||
              null
          ) || fallbackImg;
        setActiveImage(firstImg);

        if (full.variants && full.variants.length > 0) {
          const available =
            full.variants.find((v: any) => (v.available_quantity ?? v.stock ?? 10) > 0) ||
            full.variants[0];
          setSelectedVariantId(available.id);
        }
      })
      .catch(() => {
        // Keep base product preview if detail fetch fails
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, product]);

  if (!product) return null;

  const p = (detail || product) as any;
  const variants: any[] = p.variants || [];
  const selectedVariant = variants.find((v) => v.id === selectedVariantId) || variants[0] || null;
  const images: { id?: number; url: string }[] = (p.images || [])
    .map((img: any) => ({
      id: img.id,
      url: resolveMediaUrl(img.file_path || img.image_url) || '',
    }))
    .filter((img: { url?: string }) => !!img.url);

  const currentPrice = selectedVariant
    ? selectedVariant.price_amount ?? selectedVariant.price ?? 0
    : p.min_price ?? p.base_price ?? 0;
  const currentStock = selectedVariant
    ? selectedVariant.available_quantity ?? selectedVariant.stock ?? 10
    : p.total_stock ?? 10;
  const storeName = p.store?.name || p.store_name || 'BeliIn Merchant';
  const wished = isWishlisted(product.id);

  const handleAdd = async () => {
    if (!isAuthenticated) {
      onClose();
      navigate(`/login?redirect=${encodeURIComponent(`/products/${product.slug || product.id}`)}`);
      return;
    }

    if (!selectedVariant) {
      toast.warning('Silakan buka halaman detail untuk memilih varian.');
      return;
    }

    if (currentStock <= 0) {
      toast.error('Maaf, stok varian ini sedang habis.');
      return;
    }

    setAdding(true);
    try {
      await cartApi.addItem({
        product_variant_id: selectedVariant.id,
        quantity,
      });
      await fetchCart();
      toast.success(`${quantity}x ${p.name} ditambahkan ke keranjang.`, 'Masuk Keranjang');
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menambahkan produk ke keranjang.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Pratinjau Cepat Produk"
      description={storeName}
      size="xl"
    >
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-6">
        {/* Gallery */}
        <div className="sm:col-span-5 space-y-3">
          <div className="aspect-square rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden relative">
            {activeImage ? (
              <img src={activeImage} alt={p.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                <ShoppingBag className="w-12 h-12 stroke-[1.3] text-slate-300" />
                <span className="text-[11px] mt-1.5">BeliIn Product</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                const next = toggleWishlist(product.id);
                toast.info(next ? 'Disimpan ke wishlist.' : 'Dihapus dari wishlist.');
              }}
              aria-label="Simpan ke wishlist"
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 backdrop-blur-xs border border-slate-200 shadow-sm flex items-center justify-center hover:scale-105 transition-transform"
            >
              <Heart
                className={cn(
                  'w-4 h-4 transition-colors',
                  wished ? 'fill-rose-500 text-rose-500' : 'text-slate-500'
                )}
              />
            </button>
          </div>

          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
              {images.map((img, i) => (
                <button
                  key={img.id || i}
                  type="button"
                  onClick={() => setActiveImage(img.url)}
                  className={cn(
                    'w-14 h-14 rounded-xl border overflow-hidden shrink-0 transition-all',
                    activeImage === img.url
                      ? 'border-brand-600 ring-2 ring-brand-500/25'
                      : 'border-slate-200 opacity-75 hover:opacity-100'
                  )}
                >
                  <img src={img.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info & Controls */}
        <div className="sm:col-span-7 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
              <span className="inline-flex items-center gap-1 text-brand-700 font-semibold">
                <Store className="w-3.5 h-3.5" />
                {storeName}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Original
              </span>
            </div>

            <h3 className="text-lg font-extrabold text-ink-primary leading-snug">{p.name}</h3>

            <div className="p-3.5 rounded-xl bg-gradient-to-r from-brand-50 to-secondary-50/60 border border-brand-100 flex items-baseline justify-between gap-2">
              <span className="text-xl font-black text-brand-700">{formatRupiah(currentPrice)}</span>
              <span className="text-[11px] font-semibold text-ink-secondary">
                Stok: <strong className="text-ink-primary">{currentStock}</strong>
              </span>
            </div>

            {loading && variants.length === 0 ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-28" />
                <div className="flex gap-2">
                  <Skeleton className="h-9 w-24" />
                  <Skeleton className="h-9 w-24" />
                </div>
              </div>
            ) : variants.length > 0 ? (
              <div className="space-y-2">
                <span className="text-xs font-bold text-ink-primary block">Pilih Varian:</span>
                <div className="flex flex-wrap gap-2">
                  {variants.map((v: any) => {
                    const isSelected = selectedVariant?.id === v.id;
                    const vName = v.variant_name || v.name;
                    const vStock = v.available_quantity ?? v.stock ?? 10;
                    const isOut = vStock <= 0;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={isOut}
                        onClick={() => {
                          setSelectedVariantId(v.id);
                          setQuantity(1);
                        }}
                        className={cn(
                          'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all',
                          isSelected
                            ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
                            : isOut
                            ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed'
                            : 'bg-white text-ink-primary border-slate-200 hover:border-brand-400'
                        )}
                      >
                        {vName}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {p.description && (
              <p className="text-xs text-ink-secondary line-clamp-3 leading-relaxed">
                {p.description}
              </p>
            )}
          </div>

          {/* Quantity + Actions */}
          <div className="pt-3 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-ink-primary">Jumlah</span>
              <div className="inline-flex items-center border border-slate-200 rounded-xl bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  className="p-2 text-ink-secondary hover:text-ink-primary disabled:opacity-40"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-3 text-xs font-bold w-10 text-center">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, currentStock), q + 1))}
                  disabled={quantity >= currentStock}
                  className="p-2 text-ink-secondary hover:text-ink-primary disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Button
                variant="primary"
                size="md"
                fullWidth
                isLoading={adding}
                disabled={currentStock <= 0}
                onClick={handleAdd}
                leftIcon={<ShoppingCart className="w-4 h-4" />}
              >
                + Keranjang ({formatRupiah(currentPrice * quantity)})
              </Button>
              <Link
                to={`/products/${product.slug || product.id}`}
                onClick={onClose}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 hover:border-brand-300 hover:bg-brand-50/40 text-xs font-bold text-ink-primary whitespace-nowrap transition-colors"
              >
                <span>Detail</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
