import React, { useEffect, useState, useCallback } from 'react';
import {
  Tag,
  Image as ImageIcon,
  Plus,
  Trash2,
  Megaphone,
  CalendarClock,
  Upload,
  Pause,
  Play,
  Ban,
} from 'lucide-react';
import {
  promotionsApi,
  AdminBannerRecord,
  PromoEventItem,
  SellerAdRecord,
} from '../../api/promotions';
import { resolveMediaUrl } from '../../utils/media';
import { Skeleton, useToast, cn } from '../ui';

const PRESET_BANNERS = [
  { label: 'Studio Mega Sale (Biru)', url: '/banners/hero-mega-sale.jpg' },
  { label: 'Home & Tech (Biru Es)', url: '/banners/promo-home-tech.jpg' },
  { label: 'Fashion & Lifestyle (Emas)', url: '/banners/promo-fashion-lifestyle.jpg' },
];

export const AdminPromotionsPanel: React.FC = () => {
  const toast = useToast();
  const [banners, setBanners] = useState<AdminBannerRecord[]>([]);
  const [events, setEvents] = useState<PromoEventItem[]>([]);
  const [sellerAds, setSellerAds] = useState<SellerAdRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<'events' | 'banners' | 'seller_ads'>('events');

  // Event form
  const [evTitle, setEvTitle] = useState('');
  const [evSubtitle, setEvSubtitle] = useState('');
  const [evDiscount, setEvDiscount] = useState(25);
  const [evEndsAt, setEvEndsAt] = useState(() => {
    const d = new Date(Date.now() + 3 * 86400_000);
    return d.toISOString().slice(0, 16);
  });
  const [evBannerUrl, setEvBannerUrl] = useState('/banners/hero-mega-sale.jpg');
  const [uploadingEv, setUploadingEv] = useState(false);
  const [savingEvent, setSavingEvent] = useState(false);

  // Banner form
  const [bnTitle, setBnTitle] = useState('');
  const [bnSubtitle, setBnSubtitle] = useState('');
  const [bnBadge, setBnBadge] = useState('Promo Resmi');
  const [bnPlacement, setBnPlacement] = useState<'hero_main' | 'promo_split' | 'top_bar'>('hero_main');
  const [bnCtaUrl, setBnCtaUrl] = useState('/catalog');
  const [bnImageUrl, setBnImageUrl] = useState('/banners/hero-mega-sale.jpg');
  const [uploadingBn, setUploadingBn] = useState(false);
  const [savingBanner, setSavingBanner] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bnRes, evRes, adsRes] = await Promise.all([
        promotionsApi.adminGetBanners(),
        promotionsApi.adminGetEvents(),
        promotionsApi.adminGetSellerAds(),
      ]);
      setBanners(bnRes.data || []);
      setEvents(evRes.data || []);
      setSellerAds(adsRes.data || []);
    } catch {
      toast.error('Gagal memuat data promo, banner & iklan.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    setSavingEvent(true);
    try {
      await promotionsApi.adminCreateEvent({
        title: evTitle.trim(),
        subtitle: evSubtitle.trim() || null,
        banner_image_url: evBannerUrl.trim() || null,
        discount_percent: evDiscount,
        ends_at: evEndsAt ? new Date(evEndsAt).toISOString() : undefined,
        is_active: true,
        is_featured: true,
      });
      toast.success('Event & Flash Deal berhasil dibuat dan tampil dengan timer di beranda!');
      setEvTitle('');
      setEvSubtitle('');
      loadAll();
    } catch {
      toast.error('Gagal membuat event.');
    } finally {
      setSavingEvent(false);
    }
  };

  const handleUploadBannerImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBn(true);
    try {
      const res = await promotionsApi.adminUploadBannerImage(file);
      setBnImageUrl(res.data.url);
      toast.success('Gambar banner berhasil diunggah.');
    } catch {
      toast.error('Gagal mengunggah gambar banner.');
    } finally {
      setUploadingBn(false);
    }
  };

  const handleCreateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bnTitle.trim()) return;
    setSavingBanner(true);
    try {
      await promotionsApi.adminCreateBanner({
        title: bnTitle.trim(),
        subtitle: bnSubtitle.trim() || null,
        badge_text: bnBadge.trim() || null,
        placement: bnPlacement,
        cta_url: bnCtaUrl.trim() || '/catalog',
        image_url: bnImageUrl.trim() || null,
        is_active: true,
      });
      toast.success('Banner berhasil ditayangkan ke halaman utama.');
      setBnTitle('');
      setBnSubtitle('');
      loadAll();
    } catch {
      toast.error('Gagal menyimpan banner.');
    } finally {
      setSavingBanner(false);
    }
  };

  const handleToggleAdStatus = async (id: number, status: 'active' | 'paused' | 'rejected') => {
    try {
      await promotionsApi.adminUpdateSellerAdStatus(id, status);
      toast.success('Status iklan seller diperbarui.');
      loadAll();
    } catch {
      toast.error('Gagal mengubah status iklan.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-ink-primary flex items-center gap-2">
            <Tag className="w-5 h-5 text-brand-600" />
            <span>Manajemen Event, Banner & Iklan Beranda</span>
          </h2>
          <p className="text-xs text-ink-secondary">
            Atur Flash Deal dengan countdown timer, banner hero/split, serta pantau iklan dari Seller.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          {[
            { id: 'events', label: `Event & Timer (${events.length})` },
            { id: 'banners', label: `Banner Beranda (${banners.length})` },
            { id: 'seller_ads', label: `Iklan Seller (${sellerAds.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as any)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-bold transition-all',
                subTab === tab.id ? 'bg-white text-brand-700 shadow-2xs' : 'text-ink-secondary'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
      ) : subTab === 'events' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleCreateEvent}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 shadow-card h-fit"
          >
            <h3 className="text-sm font-extrabold text-ink-primary flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-brand-600" />
              <span>Buat Event / Flash Deal Baru</span>
            </h3>
            <div>
              <label className="block text-xs font-bold text-ink-secondary mb-1">Judul Event</label>
              <input
                type="text"
                required
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="Contoh: Mega Flash Sale Akhir Tahun"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-secondary mb-1">Subjudul / Info</label>
              <input
                type="text"
                value={evSubtitle}
                onChange={(e) => setEvSubtitle(e.target.value)}
                placeholder="Diskon spesial produk pilihan selama event berlangsung"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-ink-secondary mb-1">Diskon Event (%)</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={evDiscount}
                  onChange={(e) => setEvDiscount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-secondary mb-1">Berakhir Pada (Timer)</label>
                <input
                  type="datetime-local"
                  value={evEndsAt}
                  onChange={(e) => setEvEndsAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink-secondary">Foto / Banner Event</label>
              <select
                value={evBannerUrl}
                onChange={(e) => setEvBannerUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                {PRESET_BANNERS.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-ink-primary cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingEv ? 'Mengunggah...' : 'Upload Foto Banner Event'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadingEv(true);
                    try {
                      const res = await promotionsApi.adminUploadBannerImage(file);
                      setEvBannerUrl(res.data.url);
                      toast.success('Foto banner event berhasil diunggah.');
                    } catch {
                      toast.error('Gagal mengunggah foto banner event.');
                    } finally {
                      setUploadingEv(false);
                    }
                  }}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={savingEvent}
              className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{savingEvent ? 'Menyimpan...' : 'Aktifkan Event & Timer'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {events.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-ink-secondary">
                Belum ada event promo aktif. Buat event di sebelah kiri untuk menampilkan Flash Deal Timer di Beranda.
              </div>
            ) : (
              events.map((ev) => (
                <div
                  key={ev.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3 shadow-2xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold">
                        -{ev.discount_percent}%
                      </span>
                      {ev.is_featured && (
                        <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 text-[10px] font-bold">
                          Featured Timer
                        </span>
                      )}
                      <h4 className="text-sm font-extrabold text-ink-primary">{ev.title}</h4>
                    </div>
                    <p className="text-xs text-ink-secondary">
                      {ev.subtitle || 'Event promo resmi'} • Berakhir:{' '}
                      {ev.ends_at ? new Date(ev.ends_at).toLocaleString('id-ID') : '-'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => promotionsApi.adminDeleteEvent(ev.id).then(loadAll)}
                    className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                    title="Hapus Event"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      ) : subTab === 'banners' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleCreateBanner}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 shadow-card h-fit"
          >
            <h3 className="text-sm font-extrabold text-ink-primary flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-brand-600" />
              <span>Tambah Banner Homepage</span>
            </h3>
            <div>
              <label className="block text-xs font-bold text-ink-secondary mb-1">Penempatan</label>
              <select
                value={bnPlacement}
                onChange={(e) => setBnPlacement(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="hero_main">Hero Carousel Utama</option>
                <option value="promo_split">Split Banner (2 Kolom Tengah)</option>
                <option value="top_bar">Top Promo Announcement Bar</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-secondary mb-1">Judul Banner</label>
              <input
                type="text"
                required
                value={bnTitle}
                onChange={(e) => setBnTitle(e.target.value)}
                placeholder="Contoh: Promo Elektronik Hemat 40%"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-secondary mb-1">Subjudul</label>
              <input
                type="text"
                value={bnSubtitle}
                onChange={(e) => setBnSubtitle(e.target.value)}
                placeholder="Deskripsi singkat promo..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-ink-secondary mb-1">Badge</label>
                <input
                  type="text"
                  value={bnBadge}
                  onChange={(e) => setBnBadge(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-secondary mb-1">Link Tujuan</label>
                <input
                  type="text"
                  value={bnCtaUrl}
                  onChange={(e) => setBnCtaUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink-secondary">Gambar Banner (Preset atau Upload)</label>
              <select
                value={bnImageUrl}
                onChange={(e) => setBnImageUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                {PRESET_BANNERS.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-ink-primary cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingBn ? 'Mengunggah...' : 'Upload Gambar Kustom'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleUploadBannerImage} />
              </label>
            </div>
            <button
              type="submit"
              disabled={savingBanner}
              className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold"
            >
              {savingBanner ? 'Menyimpan...' : 'Simpan & Tayangkan Banner'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {banners.map((bn) => (
              <div
                key={bn.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-4 shadow-2xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {bn.image_url && (
                    <img
                      src={bn.image_url.startsWith('/banners/') ? bn.image_url : resolveMediaUrl(bn.image_url)}
                      alt={bn.title}
                      className="w-20 h-12 rounded-lg object-cover bg-slate-100 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-brand-50 text-brand-700">
                      {bn.placement}
                    </span>
                    <h4 className="text-sm font-extrabold text-ink-primary truncate mt-1">{bn.title}</h4>
                    <p className="text-xs text-ink-secondary truncate">{bn.cta_url}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => promotionsApi.adminDeleteBanner(bn.id).then(loadAll)}
                  className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {sellerAds.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-ink-secondary">
              Belum ada iklan yang dibuat oleh Seller.
            </div>
          ) : (
            sellerAds.map((ad) => (
              <div
                key={ad.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4 shadow-2xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <Megaphone className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-ink-primary">{ad.title}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-ink-secondary">
                        {ad.placement}
                      </span>
                      <span
                        className={cn(
                          'text-[10px] font-bold px-2 py-0.5 rounded-full',
                          ad.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        )}
                      >
                        {ad.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-secondary">
                      Toko: <strong>{ad.store?.name}</strong> • Klik: {ad.clicks_count}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleAdStatus(ad.id, 'active')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Play className="w-3.5 h-3.5" /> Aktifkan
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleAdStatus(ad.id, 'paused')}
                    className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Pause className="w-3.5 h-3.5" /> Jeda
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleAdStatus(ad.id, 'rejected')}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Ban className="w-3.5 h-3.5" /> Tolak
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
