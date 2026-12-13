import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Truck,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  Search,
  Store,
  RotateCcw,
  Headphones,
  Sparkles,
} from 'lucide-react';
import { HomeBannerItem, promotionsApi } from '../../api/promotions';
import { resolveMediaUrl } from '../../utils/media';
import { Skeleton, cn } from '../ui';

interface HeroBannerProps {
  banners?: HomeBannerItem[];
  loading?: boolean;
}

const DEFAULT_SLIDES: HomeBannerItem[] = [
  {
    id: 'default-1',
    source: 'admin',
    badge_text: 'Kualitas Premium • Promo Pilihan',
    title: 'Semua yang Anda Butuhkan, Dalam Satu Tempat',
    subtitle:
      'Belanja multi-toko lebih praktis dengan stok terjamin, diskon seller & event resmi, serta pembayaran Midtrans & COD.',
    cta_label: 'Belanja Sekarang',
    cta_url: '/catalog',
    image_url: '/banners/hero-mega-sale.jpg',
    bg_gradient: 'from-[#EFF6FF] via-[#DBEAFE] to-[#BFDBFE]',
  },
  {
    id: 'default-2',
    source: 'admin',
    badge_text: 'Pengiriman Resmi AnterIn Express',
    title: 'Lacak Paket Anda Secara Real-Time',
    subtitle:
      'Ongkos kirim otomatis sesuai jarak & berat dari Reguler hingga SameDay dengan transparansi penuh.',
    cta_label: 'Lacak Resi AnterIn',
    cta_url: '/tracking',
    image_url: '/banners/promo-home-tech.jpg',
    bg_gradient: 'from-[#F0F9FF] via-[#E0F2FE] to-[#BAE6FD]',
  },
  {
    id: 'default-3',
    source: 'admin',
    badge_text: 'BeliIn Seller Centre',
    title: 'Buka Toko Gratis & Pasang Iklan Promosi',
    subtitle:
      'Atur diskon produk, pasang banner iklan toko di halaman utama, dan chat langsung dengan pembeli.',
    cta_label: 'Buka Seller Centre',
    cta_url: '/seller/dashboard',
    image_url: '/banners/promo-fashion-lifestyle.jpg',
    bg_gradient: 'from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A]',
  },
];

export const HeroBanner: React.FC<HeroBannerProps> = ({ banners = [], loading = false }) => {
  const navigate = useNavigate();
  const slides = banners.length > 0 ? banners : DEFAULT_SLIDES;
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [quickAwb, setQuickAwb] = useState('');

  useEffect(() => {
    if (activeSlide >= slides.length) setActiveSlide(0);
  }, [slides.length, activeSlide]);

  useEffect(() => {
    if (isPaused || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isPaused, slides.length]);

  const slide = slides[activeSlide] || slides[0];
  const slideImage = slide.image_url?.startsWith('/banners/')
    ? slide.image_url
    : resolveMediaUrl(slide.image_url);

  const handleQuickTrack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickAwb.trim()) return;
    navigate(`/tracking?tracking_number=${encodeURIComponent(quickAwb.trim())}`);
  };

  const handleCtaClick = () => {
    if (slide.source === 'seller_ad' && slide.ad_id) {
      promotionsApi.trackAdClick(slide.ad_id).catch(() => {});
    }
  };

  if (loading) {
    return (
      <section className="space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <Skeleton className="lg:col-span-9 h-[280px] sm:h-[330px] rounded-2xl" />
          <div className="lg:col-span-3 grid grid-cols-2 lg:grid-cols-1 gap-3">
            <Skeleton className="h-[158px] rounded-2xl" />
            <Skeleton className="h-[158px] rounded-2xl" />
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-14 rounded-xl" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Main Hero Studio Carousel */}
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          className={cn(
            'lg:col-span-9 relative overflow-hidden rounded-2xl border border-slate-200/80 shadow-soft min-h-[280px] sm:min-h-[340px] flex flex-col justify-between group bg-gradient-to-br',
            slide.bg_gradient || 'from-[#EFF6FF] via-[#DBEAFE] to-[#BFDBFE]'
          )}
        >
          {/* Studio Product Photo on Right */}
          {slideImage && (
            <img
              src={slideImage}
              alt={slide.title}
              className="absolute inset-0 w-full h-full object-cover object-right opacity-95 transition-transform duration-700 group-hover:scale-[1.02]"
            />
          )}
          {/* Left Readability Scrim (light studio style like Marketly/ShopEase) */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 to-white/10 sm:via-white/70 sm:to-transparent"
          />

          {/* Prev / Next Hover Arrows */}
          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)}
                aria-label="Slide sebelumnya"
                className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-ink-primary shadow-md items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveSlide((prev) => (prev + 1) % slides.length)}
                aria-label="Slide berikutnya"
                className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-ink-primary shadow-md items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {/* Content */}
          <div className="relative z-10 p-6 sm:p-9 lg:p-10 max-w-xl space-y-3 sm:space-y-4 my-auto">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-extrabold uppercase tracking-wider">
                <Sparkles className="w-3 h-3 text-amber-600" />
                {slide.badge_text || 'Promo BeliIn'}
              </span>
              {slide.source === 'seller_ad' && slide.store_name && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-100 text-[11px] font-bold">
                  <Store className="w-3 h-3" />
                  Iklan: {slide.store_name}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight leading-[1.15]">
              {slide.title}
            </h1>

            {slide.subtitle && (
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md">
                {slide.subtitle}
              </p>
            )}

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <Link
                to={slide.cta_url || '/catalog'}
                onClick={handleCtaClick}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs sm:text-sm shadow-sm transition-all"
              >
                <span>{slide.cta_label || 'Belanja Sekarang'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/catalog?promo=flash"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/95 hover:bg-white text-ink-primary border border-slate-200 font-bold text-xs sm:text-sm shadow-2xs transition-colors"
              >
                <span>Lihat Diskon</span>
              </Link>
            </div>
          </div>

          {/* Slide Dots */}
          {slides.length > 1 && (
            <div className="relative z-10 px-6 pb-4 flex items-center gap-1.5">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveSlide(idx)}
                  aria-label={`Pilih slide ${idx + 1}`}
                  className={cn(
                    'h-2 rounded-full transition-all',
                    idx === activeSlide ? 'w-7 bg-brand-600' : 'w-2 bg-slate-300 hover:bg-slate-400'
                  )}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right 3 Cols: Quick Track & Help Center / Seller Cards */}
        <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
          {/* Quick AnterIn Tracking Card */}
          <div className="rounded-2xl bg-gradient-to-br from-[#0F172A] to-[#1E3A8A] text-white p-4 sm:p-5 flex flex-col justify-between shadow-card">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-cyan-300 uppercase tracking-wider">
                <Truck className="w-3.5 h-3.5" />
                <span>AnterIn Express</span>
              </div>
              <h3 className="text-sm font-extrabold">Lacak Paket Instan</h3>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Pantau posisi kurir & status pengiriman resi Anda.
              </p>
            </div>
            <form onSubmit={handleQuickTrack} className="mt-3 flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={quickAwb}
                  onChange={(e) => setQuickAwb(e.target.value)}
                  placeholder="No. Resi (ANT-...)"
                  className="w-full pl-8 pr-2 py-2 rounded-lg bg-white/10 border border-white/20 text-xs text-white placeholder:text-slate-300 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-xs transition-colors shrink-0"
              >
                Cek
              </button>
            </form>
          </div>

          {/* Help Center Moderator & Seller Promo Card */}
          <div className="rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between shadow-card">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-100">
                <Headphones className="w-3 h-3" />
                <span>Bantuan Live Moderator</span>
              </div>
              <h3 className="text-sm font-extrabold text-ink-primary pt-1">
                Butuh Bantuan atau Komplain?
              </h3>
              <p className="text-[11px] text-ink-secondary leading-relaxed">
                Terhubung langsung dengan Moderator BeliIn atau chat penjual kapan saja.
              </p>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <Link
                to="/help"
                className="flex-1 text-center py-2 px-3 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition-colors"
              >
                Help Center
              </Link>
              <Link
                to="/chat"
                className="py-2 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-ink-primary text-xs font-bold transition-colors"
              >
                Buka Chat
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Trust Strip (4 Pillars like Marketly & ShopEase) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {[
          {
            icon: Truck,
            title: 'Pengiriman Terlacak',
            desc: 'AnterIn Express & JNE otomatis',
            color: 'text-brand-600 bg-brand-50',
          },
          {
            icon: RotateCcw,
            title: 'Retur Mudah & Aman',
            desc: 'Diverifikasi langsung oleh Moderator',
            color: 'text-amber-600 bg-amber-50',
          },
          {
            icon: ShieldCheck,
            title: 'Pembayaran Terlindungi',
            desc: 'Midtrans QRIS, VA, E-Wallet & COD',
            color: 'text-emerald-600 bg-emerald-50',
          },
          {
            icon: Headphones,
            title: 'Help Center Realtime',
            desc: 'Live chat langsung ke Moderator',
            color: 'text-indigo-600 bg-indigo-50',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="bg-white rounded-xl border border-slate-200/80 px-3.5 py-3 flex items-center gap-3 shadow-2xs"
            >
              <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center shrink-0', item.color)}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink-primary truncate">{item.title}</p>
                <p className="text-[11px] text-ink-secondary truncate">{item.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
