import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Percent, Megaphone, Plus, Trash2, Upload, Tag, Search, CheckSquare, Square } from 'lucide-react';
import { promotionsApi, SellerAdRecord, PromoEventItem } from '../../api/promotions';
import { Product } from '../../types';
import { formatRupiah } from '../../utils/formatters';
import { resolveMediaUrl } from '../../utils/media';
import { Skeleton, useToast, cn } from '../ui';

interface SellerPromotionsPanelProps {
  products: Product[];
  onRefreshProducts?: () => void;
}

export const SellerPromotionsPanel: React.FC<SellerPromotionsPanelProps> = ({
  products,
  onRefreshProducts,
}) => {
  const toast = useToast();
  const [ads, setAds] = useState<SellerAdRecord[]>([]);
  const [events, setEvents] = useState<PromoEventItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Discount searchable multi-picker state
  const [productSearch, setProductSearch] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState<number[]>([]);
  const [discPercent, setDiscPercent] = useState<number>(15);
  const [discEndsAt, setDiscEndsAt] = useState(() => {
    const d = new Date(Date.now() + 5 * 86400_000);
    return d.toISOString().slice(0, 16);
  });
  const [savingDisc, setSavingDisc] = useState(false);

  // Ad form
  const [adTitle, setAdTitle] = useState('');
  const [adSubtitle, setAdSubtitle] = useState('');
  const [adProductId, setAdProductId] = useState<string>('');
  const [adPlacement, setAdPlacement] = useState<'promo_split' | 'hero_carousel' | 'featured_product'>('promo_split');
  const [adImageUrl, setAdImageUrl] = useState('/banners/promo-fashion-lifestyle.jpg');
  const [uploading, setUploading] = useState(false);
  const [savingAd, setSavingAd] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.slug?.toLowerCase().includes(q) ||
        p.variants?.some((v) => v.sku?.toLowerCase().includes(q))
    );
  }, [products, productSearch]);

  const toggleProductSelect = (id: number) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllFiltered = () => {
    const filteredIds = filteredProducts.map((p) => p.id);
    const allSelected = filteredIds.length > 0 && filteredIds.every((id) => selectedProductIds.includes(id));
    if (allSelected) {
      setSelectedProductIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedProductIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [adsRes, evRes] = await Promise.all([
        promotionsApi.sellerGetAds(),
        promotionsApi.sellerGetEvents(),
      ]);
      setAds(adsRes.data || []);
      setEvents(evRes.data || []);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedProductIds.length === 0) {
      toast.error('Pilih minimal 1 produk dari daftar terlebih dahulu.');
      return;
    }
    setSavingDisc(true);
    try {
      await Promise.all(
        selectedProductIds.map((pid) =>
          promotionsApi.sellerUpdateProductDiscount(pid, {
            discount_percent: discPercent,
            discount_ends_at: discEndsAt ? new Date(discEndsAt).toISOString() : null,
          })
        )
      );
      toast.success(
        discPercent > 0
          ? `Diskon ${discPercent}% berhasil diterapkan ke ${selectedProductIds.length} produk!`
          : `Diskon berhasil dihapus dari ${selectedProductIds.length} produk.`
      );
      setSelectedProductIds([]);
      onRefreshProducts?.();
    } catch {
      toast.error('Gagal mengatur diskon produk.');
    } finally {
      setSavingDisc(false);
    }
  };

  const handleUploadAdImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await promotionsApi.sellerUploadBannerImage(file);
      setAdImageUrl(res.data.url);
      toast.success('Banner iklan berhasil diunggah.');
    } catch {
      toast.error('Gagal mengunggah banner iklan.');
    } finally {
      setUploading(false);
    }
  };

  const handleCreateAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adTitle.trim()) return;
    setSavingAd(true);
    try {
      await promotionsApi.sellerCreateAd({
        title: adTitle.trim(),
        subtitle: adSubtitle.trim() || null,
        product_id: adProductId ? Number(adProductId) : null,
        placement: adPlacement,
        image_url: adImageUrl || null,
      });
      toast.success('Iklan toko berhasil ditayangkan ke halaman utama BeliIn!');
      setAdTitle('');
      setAdSubtitle('');
      loadData();
    } catch {
      toast.error('Gagal menayangkan iklan toko.');
    } finally {
      setSavingAd(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-44 w-full rounded-2xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {events.length > 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-brand-50 to-indigo-50 border border-brand-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center shrink-0">
              <Tag className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-brand-900">
                Event Resmi Berlangsung: {events[0].title}
              </p>
              <p className="text-[11px] text-brand-700">
                Atur diskon produk Anda di bawah ini agar ikut tampil di bagian Flash Deal Beranda!
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Searchable Multi-Product Discount Picker */}
        <form
          onSubmit={handleSaveDiscount}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-card"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-ink-primary flex items-center gap-2">
              <Percent className="w-4 h-4 text-rose-600" />
              <span>Atur Diskon Produk Toko</span>
            </h3>
            <span className="text-[11px] font-bold text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-full">
              {selectedProductIds.length} dipilih
            </span>
          </div>

          {/* Search input + select all */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Cari nama produk atau SKU..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
                />
              </div>
              <button
                type="button"
                onClick={toggleSelectAllFiltered}
                className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-[11px] font-bold text-ink-primary whitespace-nowrap"
              >
                {filteredProducts.length > 0 && filteredProducts.every((p) => selectedProductIds.includes(p.id))
                  ? 'Batal Semua'
                  : 'Pilih Semua'}
              </button>
            </div>

            {/* Scrollable Searchable Product List */}
            <div className="max-h-52 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 bg-slate-50/40">
              {filteredProducts.length === 0 ? (
                <p className="p-4 text-center text-xs text-ink-secondary">
                  Tidak ada produk yang cocok dengan pencarian.
                </p>
              ) : (
                filteredProducts.map((p) => {
                  const checked = selectedProductIds.includes(p.id);
                  const img = resolveMediaUrl((p as any).primary_image || (p.images?.[0] as any)?.file_path || p.images?.[0]?.image_url);
                  const price = p.min_price || p.base_price || 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleProductSelect(p.id)}
                      className={cn(
                        'w-full px-3 py-2.5 flex items-center gap-2.5 text-left transition-colors',
                        checked ? 'bg-brand-50/80' : 'hover:bg-white'
                      )}
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-brand-600 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-300 shrink-0" />
                      )}
                      {img ? (
                        <img
                          src={img}
                          alt={p.name}
                          className="w-8 h-8 rounded-lg object-cover bg-slate-100 shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-lg bg-slate-200 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-ink-primary truncate">{p.name}</p>
                        <p className="text-[11px] text-ink-secondary">
                          {formatRupiah(price)}
                          {(p.discount_percent ?? 0) > 0 && (
                            <span className="ml-1.5 text-rose-600 font-bold">
                              • Diskon aktif -{p.discount_percent}%
                            </span>
                          )}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-secondary mb-1">
                Diskon (%) — 0 untuk hapus
              </label>
              <input
                type="number"
                min={0}
                max={90}
                value={discPercent}
                onChange={(e) => setDiscPercent(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-secondary mb-1">Berakhir Pada</label>
              <input
                type="datetime-local"
                value={discEndsAt}
                onChange={(e) => setDiscEndsAt(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingDisc || selectedProductIds.length === 0}
            className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold"
          >
            {savingDisc
              ? 'Menyimpan...'
              : `Terapkan Diskon ke ${selectedProductIds.length} Produk`}
          </button>
        </form>

        {/* 2. Seller Ad / Banner Creator */}
        <form
          onSubmit={handleCreateAd}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 shadow-card h-fit"
        >
          <h3 className="text-sm font-extrabold text-ink-primary flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-brand-600" />
            <span>Pasang Iklan & Banner Toko di Beranda</span>
          </h3>
          <div>
            <label className="block text-xs font-bold text-ink-secondary mb-1">Judul Iklan</label>
            <input
              type="text"
              required
              value={adTitle}
              onChange={(e) => setAdTitle(e.target.value)}
              placeholder="Contoh: Promo Spesial Toko Kami Diskon 30%"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-secondary mb-1">Subjudul (Opsional)</label>
            <input
              type="text"
              value={adSubtitle}
              onChange={(e) => setAdSubtitle(e.target.value)}
              placeholder="Penawaran singkat..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-secondary mb-1">Penempatan</label>
              <select
                value={adPlacement}
                onChange={(e) => setAdPlacement(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="promo_split">Banner Promo Tengah</option>
                <option value="hero_carousel">Hero Banner Utama</option>
                <option value="featured_product">Sorotan Produk Seller</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-secondary mb-1">Tautkan Produk (Opsional)</label>
              <select
                value={adProductId}
                onChange={(e) => setAdProductId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="">Halaman Toko</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-ink-primary cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'Mengunggah...' : 'Upload Banner Iklan'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleUploadAdImage} />
            </label>
          </div>
          <button
            type="submit"
            disabled={savingAd}
            className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{savingAd ? 'Menayangkan...' : 'Tayangkan Iklan Toko'}</span>
          </button>
        </form>
      </div>

      {/* Seller Ads List */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-card">
        <h3 className="text-sm font-extrabold text-ink-primary">Daftar Iklan Toko Anda</h3>
        {ads.length === 0 ? (
          <p className="text-xs text-ink-secondary">Belum ada iklan toko yang ditayangkan.</p>
        ) : (
          <div className="space-y-2.5">
            {ads.map((ad) => (
              <div
                key={ad.id}
                className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-ink-primary">{ad.title}</span>
                    <span
                      className={cn(
                        'text-[10px] font-bold px-2 py-0.5 rounded-full',
                        ad.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-ink-secondary'
                      )}
                    >
                      {ad.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-secondary">
                    Posisi: {ad.placement} • Total Klik: {ad.clicks_count}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => promotionsApi.sellerDeleteAd(ad.id).then(loadData)}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
