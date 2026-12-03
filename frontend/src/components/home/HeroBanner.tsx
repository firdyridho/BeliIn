import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Truck,
  ShieldCheck,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Search,
  Store,
  CreditCard,
  Award,
} from 'lucide-react';
import { cn } from '../ui';

interface HeroSlide {
  badge: string;
  titlePrefix: string;
  titleHighlight: string;
  titleSuffix: string;
  description: string;
  ctaLabel: string;
  ctaTo: string;
  bgClass: string;
}

const SLIDES: HeroSlide[] = [
  {
    badge: 'BeliIn Pilih Lokal & Terpercaya',
    titlePrefix: 'Belanja Multi-Toko Lebih Praktis, ',
    titleHighlight: 'Kirim Cepat',
    titleSuffix: ' ke Seluruh Indonesia',
    description:
      'Checkout banyak toko dalam 1 transaksi dengan stok terjamin, pembayaran QRIS & Virtual Account otomatis.',
    ctaLabel: 'Belanja Sekarang',
    ctaTo: '/catalog',
    bgClass: 'from-[#1E40AF] via-[#2563EB] to-[#3B82F6]',
  },
  {
    badge: 'Pengiriman Resmi AnterIn Express',
    titlePrefix: 'Lacak Pergerakan Paket Anda ',
    titleHighlight: 'Secara Real-Time',
    titleSuffix: '',
    description:
      'Nikmati layanan Reguler hingga SameDay dengan ongkos kirim otomatis per toko dan transparansi penuh.',
    ctaLabel: 'Lacak Resi AnterIn',
    ctaTo: '/tracking',
    bgClass: 'from-[#0F172A] via-[#1D4ED8] to-[#0891B2]',
  },
  {
    badge: 'BeliIn Seller Centre',
    titlePrefix: 'Buka Toko Online Gratis & ',
    titleHighlight: 'Jangkau Pembeli',
    titleSuffix: ' Lebih Luas',
    description:
      'Kelola pesanan masuk, kemas barang, dan terbitkan resi AnterIn Express langsung dari satu dashboard.',
    ctaLabel: 'Buka Seller Centre',
    ctaTo: '/seller/dashboard',
    bgClass: 'from-[#1E3A8A] via-[#3730A3] to-[#2563EB]',
  },
];

/**
 * Shopee-inspired asymmetric hero showcase (8-col main carousel + 4-col dual stacked cards) in BeliIn Blue.
 */
export const HeroBanner: React.FC = () => {
  const navigate = useNavigate();
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [quickAwb, setQuickAwb] = useState('');

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  const slide = SLIDES[activeSlide];

  const handleQuickTrack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickAwb.trim()) return;
    navigate(`/tracking?tracking_number=${encodeURIComponent(quickAwb.trim())}`);
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3">
      {/* Left 8 Cols: Main Carousel Banner + Bottom 3-pillar Strip */}
      <div
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        className={cn(
          'lg:col-span-8 relative overflow-hidden rounded-xl bg-gradient-to-br text-white shadow-soft flex flex-col justify-between min-h-[250px] sm:min-h-[290px] group transition-all duration-500',
          slide.bgClass
        )}
      >
        {/* Subtle Decorative Circles */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-white/10 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-10 -left-16 h-48 w-48 rounded-full bg-sky-300/15 blur-2xl"
        />

        {/* Prev / Next Hover Arrows */}
        <button
          type="button"
          onClick={() => setActiveSlide((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)}
          aria-label="Slide sebelumnya"
          className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-10 rounded-lg bg-slate-900/30 hover:bg-slate-900/55 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => setActiveSlide((prev) => (prev + 1) % SLIDES.length)}
          aria-label="Slide berikutnya"
          className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-10 rounded-lg bg-slate-900/30 hover:bg-slate-900/55 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Main Slide Content */}
        <div
          key={activeSlide}
          className="relative z-10 px-6 py-7 sm:px-10 sm:py-8 flex-1 flex flex-col justify-center space-y-3.5 animate-fade-in"
        >
          <div className="inline-flex items-center gap-1.5 self-start px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold text-white">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>{slide.badge}</span>
          </div>

          <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight leading-snug max-w-2xl">
            {slide.titlePrefix}
            <span className="text-amber-300">{slide.titleHighlight}</span>
            {slide.titleSuffix}
          </h1>

          <p className="text-xs sm:text-sm text-blue-50/95 max-w-xl leading-relaxed">
            {slide.description}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to={slide.ctaTo}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white text-[#1D4ED8] hover:bg-blue-50 font-bold text-xs sm:text-sm shadow-sm transition-colors"
            >
              <span>{slide.ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            {/* Dots */}
            <div className="flex items-center gap-1.5 ml-auto sm:ml-2">
              {SLIDES.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveSlide(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={cn(
                    'h-2 rounded-full transition-all duration-300',
                    activeSlide === idx ? 'w-6 bg-white' : 'w-2 bg-white/45 hover:bg-white/75'
                  )}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Bottom 3-Pillar Strip (Matches Shopee Banner Bottom Bar) */}
        <div className="relative z-10 bg-slate-950/25 backdrop-blur-xs border-t border-white/15 px-4 sm:px-6 py-2.5 grid grid-cols-3 gap-2 text-[11px] sm:text-xs font-semibold text-white">
          <div className="flex items-center justify-center sm:justify-start gap-2">
            <Award className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="truncate">Produk 100% Original</span>
          </div>
          <div className="flex items-center justify-center gap-2 border-x border-white/15 px-2">
            <Truck className="w-4 h-4 text-sky-300 shrink-0" />
            <span className="truncate">Pengiriman AnterIn Express</span>
          </div>
          <div className="flex items-center justify-center sm:justify-end gap-2">
            <CreditCard className="w-4 h-4 text-emerald-300 shrink-0" />
            <span className="truncate">QRIS &amp; Virtual Account</span>
          </div>
        </div>
      </div>

      {/* Right 4 Cols: 2 Stacked Promo & Quick-Track Cards (Shopee Right-Side Grid) */}
      <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5 sm:gap-3">
        {/* Top Card: BeliIn Mall / Official Stores */}
        <Link
          to="/catalog"
          className="relative overflow-hidden rounded-xl bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#2563EB] text-white p-5 shadow-card hover:shadow-soft transition-all flex flex-col justify-between group"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/15 text-[10px] font-bold uppercase tracking-wider text-sky-200">
                <ShieldCheck className="w-3 h-3" /> BeliIn Mall
              </span>
              <h2 className="text-base sm:text-lg font-extrabold leading-tight">
                100% ORI &amp; Terjamin
              </h2>
              <p className="text-[11px] text-blue-100">
                Stok diamankan otomatis saat checkout
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Store className="w-6 h-6 text-white" />
            </div>
          </div>
          <div className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-amber-300 group-hover:translate-x-0.5 transition-transform">
            <span>Lihat Katalog</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </Link>

        {/* Bottom Card: Interactive Quick Track AnterIn */}
        <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-[#0E7490] via-[#0284C7] to-[#1D4ED8] text-white p-5 shadow-card flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-cyan-100">
                <Truck className="w-3 h-3" /> AnterIn Express
              </span>
              <h2 className="text-sm sm:text-base font-extrabold leading-tight">
                Lacak Resi Pengiriman
              </h2>
            </div>
            <img
              src="/anterin-logo-dummy.svg"
              alt="AnterIn"
              className="h-6 w-auto bg-white rounded-md p-0.5 shrink-0"
            />
          </div>

          <form onSubmit={handleQuickTrack} className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={quickAwb}
                onChange={(e) => setQuickAwb(e.target.value)}
                placeholder="No. Resi (ANTERIN-...)"
                className="w-full pl-8 pr-2.5 py-2 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 text-xs font-mono focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg bg-cyan-300 hover:bg-cyan-200 text-slate-950 text-xs font-extrabold transition-colors shrink-0 shadow-xs"
            >
              Lacak
            </button>
          </form>
        </div>
      </div>
    </section>
  );
};
