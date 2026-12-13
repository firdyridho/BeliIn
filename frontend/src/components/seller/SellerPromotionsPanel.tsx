import React, { useEffect, useState, useCallback } from 'react';
import { Percent, Megaphone, Plus, Trash2, Upload, Sparkles } from 'lucide-react';
import { promotionsApi, SellerAdRecord, PromoEventItem } from '../../api/promotions';
import { Product } from '../../types';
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

  // Discount form
  const [discProductId, setDiscProductId] = useState<number>(products[0]?.id || 0);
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

  useEffect(() => {
    if (!discProductId && products.length > 0) {
      setDiscProductId(products[0].id);
    }
  }, [products, discProductId]);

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
    if (!discProductId) return;
    setSavingDisc(true);
    try {
      await promotionsApi.sellerUpdateProductDiscount(discProductId, {
        discount_percent: discPercent,
        discount_ends_at: discEndsAt ? new Date(discEndsAt).toISOString() : null,
      });
      toast.success('Diskon produk berhasil diaktifkan!');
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
      {/* Active Admin Events Banner */}
      {events.length > 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-brand-50 to-indigo-50 border border-brand-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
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
        {/* 1. Product Discount Manager */}
        <form
          onSubmit={handleSaveDiscount}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-card"
        >
          <h3 className="text-sm font-extrabold text-ink-primary flex items-center gap-2">
            <Percent className="w-4 h-4 text-rose-600" />
            <span>Atur Diskon Produk Toko</span>
          </h3>
          <div>
            <label className="block text-xs font-bold text-ink-secondary mb-1">Pilih Produk</label>
            <select
              value={discProductId}
              onChange={(e) => setDiscProductId(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.discount_percent ? `(Diskon aktif: -${p.discount_percent}%)` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-secondary mb-1">Diskon (%)</label>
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
            disabled={savingDisc || !discProductId}
            className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
          >
            {savingDisc ? 'Menyimpan...' : 'Terapkan Diskon Produk'}
          </button>
        </form>

        {/* 2. Seller Ad / Banner Creator */}
        <form
          onSubmit={handleCreateAd}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 shadow-card"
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
