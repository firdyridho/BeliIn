import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Trash2,
  ArrowRight,
  Store,
  ShieldCheck,
  Minus,
  Plus,
  Loader2,
} from 'lucide-react';
import { cartApi } from '../api/cart';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { CartItem } from '../types';
import { formatRupiah } from '../utils/formatters';
import { resolveMediaUrl } from '../utils/media';
import { Button, ConfirmDialog, EmptyState, Skeleton, useToast } from '../components/ui';

export const CartPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const { cart, setCart, fetchCart, isLoading } = useCartStore();
  const toast = useToast();

  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [confirmRemoveItem, setConfirmRemoveItem] = useState<CartItem | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login?redirect=/cart');
      return;
    }
    fetchCart();
  }, [isAuthenticated, fetchCart, navigate]);

  const handleUpdateQuantity = async (item: CartItem, newQty: number) => {
    if (newQty < 1) return;
    setUpdatingId(item.id);
    try {
      const res = await cartApi.updateItem(
        item.id,
        { quantity: newQty },
        {
          productVariantId: item.product_variant_id,
          currentQuantity: item.quantity,
        }
      );
      setCart(res.data);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui jumlah produk.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmRemove = async () => {
    if (!confirmRemoveItem) return;
    const itemId = confirmRemoveItem.id;
    setUpdatingId(itemId);
    try {
      await cartApi.removeItem(itemId);
      await fetchCart();
      toast.success('Produk dihapus dari keranjang.');
      setConfirmRemoveItem(null);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menghapus produk.');
    } finally {
      setUpdatingId(null);
    }
  };

  const items = cart?.items || [];

  const storeGroups = items.reduce((acc, item) => {
    const store = item.product?.store;
    const storeId = store?.id || (item as any).store_id || 0;
    if (!acc[storeId]) {
      acc[storeId] = {
        store: store || { name: (item as any).store_name || 'Toko BeliIn', city: 'Indonesia' },
        items: [],
      };
    }
    acc[storeId].items.push(item);
    return acc;
  }, {} as Record<number, { store: any; items: CartItem[] }>);

  const subtotal = items.reduce((sum, item) => {
    const price = item.variant?.price || (item as any).price_amount || item.product?.base_price || 0;
    return sum + price * item.quantity;
  }, 0);

  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);

  if (isLoading && !cart) {
    return (
      <div className="max-w-7xl mx-auto py-8 space-y-6">
        <Skeleton className="h-8 w-52" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <Skeleton className="lg:col-span-8 h-64 rounded-2xl" />
          <Skeleton className="lg:col-span-4 h-56 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto py-12">
        <EmptyState
          icon={<ShoppingBag className="w-8 h-8 text-brand-600" />}
          title="Keranjang Belanjamu Kosong"
          description="Wah, keranjang belanjamu masih kosong nih. Yuk jelajahi katalog dan temukan produk terbaik!"
          action={
            <Link
              to="/catalog"
              className="inline-flex items-center gap-2 px-6 py-3 bg-brand-600 hover:bg-brand-700 text-white rounded-2xl font-bold text-xs shadow-md transition-all"
            >
              <span>Mulai Belanja Sekarang</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto py-4 sm:py-6 space-y-6 pb-28 md:pb-20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-primary tracking-tight">
            Keranjang Belanja
          </h1>
          <p className="text-xs text-ink-secondary mt-0.5">
            {items.length} jenis produk ({totalUnits} total barang) dari{' '}
            {Object.keys(storeGroups).length} toko
          </p>
        </div>
        <Link
          to="/catalog"
          className="text-xs font-bold text-brand-600 hover:text-brand-700 transition-colors"
        >
          + Tambah Produk Lain
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Cart Items Grouped by Store (8 Cols) */}
        <div className="lg:col-span-8 space-y-5">
          {Object.entries(storeGroups).map(([storeId, group]) => {
            const storeSubtotal = group.items.reduce((s, it) => {
              const p = it.variant?.price || (it as any).price_amount || it.product?.base_price || 0;
              return s + p * it.quantity;
            }, 0);

            return (
              <div
                key={storeId}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden"
              >
                {/* Store Header */}
                <div className="bg-surface-bg px-5 py-3.5 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center">
                      <Store className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-ink-primary">
                      {group.store?.name || 'Toko'}
                    </span>
                    <span className="text-[11px] text-ink-secondary">
                      • {group.store?.city || 'Indonesia'}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-brand-700">
                    Subtotal: {formatRupiah(storeSubtotal)}
                  </span>
                </div>

                {/* Items List */}
                <div className="divide-y divide-slate-100 px-5">
                  {group.items.map((item) => {
                    const price =
                      item.variant?.price ||
                      (item as any).price_amount ||
                      item.product?.base_price ||
                      0;
                    const stock = item.variant?.stock || 20;
                    const isUpdating = updatingId === item.id;
                    const primaryImg = resolveMediaUrl(
                      (item as any).image_url ||
                        (item as any).product?.images?.[0]?.file_path ||
                        item.product?.images?.[0]?.image_url
                    );
                    const pName = (item as any).product_name || item.product?.name;
                    const vName = (item as any).variant_name || item.variant?.name || 'Standard';
                    const pSlug = (item as any).product_slug || item.product?.slug || item.product_id;

                    return (
                      <div
                        key={item.id}
                        className="py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                          <Link
                            to={`/products/${pSlug}`}
                            className="w-18 h-18 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0"
                          >
                            {primaryImg ? (
                              <img src={primaryImg} alt={pName} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-400">
                                <ShoppingBag className="w-6 h-6 stroke-[1.2]" />
                              </div>
                            )}
                          </Link>
                          <div className="min-w-0 space-y-1">
                            <Link
                              to={`/products/${pSlug}`}
                              className="text-xs sm:text-sm font-bold text-ink-primary hover:text-brand-600 line-clamp-1 transition-colors"
                            >
                              {pName}
                            </Link>
                            <p className="text-[11px] text-ink-secondary">
                              Varian: <strong className="text-ink-primary">{vName}</strong>
                            </p>
                            <p className="text-xs font-extrabold text-brand-700">
                              {formatRupiah(price)}
                              <span className="text-[11px] font-normal text-ink-secondary ml-1.5">
                                (Total: {formatRupiah(price * item.quantity)})
                              </span>
                            </p>
                          </div>
                        </div>

                        {/* Quantity & Delete */}
                        <div className="flex items-center gap-3 self-end sm:self-center">
                          <div className="inline-flex items-center border border-slate-200 rounded-xl bg-surface-bg">
                            <button
                              type="button"
                              onClick={() => handleUpdateQuantity(item, item.quantity - 1)}
                              disabled={isUpdating || item.quantity <= 1}
                              aria-label="Kurangi jumlah"
                              className="p-2 text-ink-primary hover:bg-white rounded-l-xl disabled:opacity-40 transition-colors"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-3 py-1.5 text-xs font-bold text-ink-primary w-10 text-center">
                              {isUpdating ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin mx-auto text-brand-600" />
                              ) : (
                                item.quantity
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateQuantity(item, item.quantity + 1)}
                              disabled={isUpdating || item.quantity >= stock}
                              aria-label="Tambah jumlah"
                              className="p-2 text-ink-primary hover:bg-white rounded-r-xl disabled:opacity-40 transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => setConfirmRemoveItem(item)}
                            disabled={isUpdating}
                            aria-label="Hapus Produk"
                            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Order Summary Sidebar (4 Cols) */}
        <div className="lg:col-span-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-card space-y-4 sticky top-28">
            <h3 className="text-sm font-bold text-ink-primary pb-3 border-b border-slate-100">
              Ringkasan Belanja
            </h3>

            <div className="space-y-2.5 text-xs text-ink-secondary">
              <div className="flex items-center justify-between">
                <span>Total Harga ({totalUnits} Barang)</span>
                <span className="font-semibold text-ink-primary">{formatRupiah(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Ongkos Kirim</span>
                <span>Dihitung saat checkout</span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs font-bold text-ink-primary">Total Estimasi</span>
              <span className="text-xl font-black text-brand-700">{formatRupiah(subtotal)}</span>
            </div>

            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => navigate('/checkout')}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Lanjut ke Checkout
            </Button>

            <div className="pt-1 flex items-center justify-center gap-1.5 text-[11px] text-ink-secondary">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Stok otomatis dicadangkan 15 menit saat checkout</span>
            </div>
          </div>
        </div>
      </div>

      {/* Confirm Remove Dialog */}
      <ConfirmDialog
        isOpen={!!confirmRemoveItem}
        onClose={() => setConfirmRemoveItem(null)}
        onConfirm={handleConfirmRemove}
        title="Hapus Produk dari Keranjang?"
        description={`Produk "${(confirmRemoveItem as any)?.product_name ||
          confirmRemoveItem?.product?.name ||
          'ini'
          }" akan dikeluarkan dari daftar belanjamu.`}
        confirmText="Ya, Hapus"
        cancelText="Batal"
        tone="danger"
        isLoading={!!updatingId}
      />
    </div>
  );
};
