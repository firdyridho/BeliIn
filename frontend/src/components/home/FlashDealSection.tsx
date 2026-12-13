import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Zap, ArrowRight, Flame } from 'lucide-react';
import { Product } from '../../types';
import { PromoEventItem } from '../../api/promotions';
import { formatRupiah } from '../../utils/formatters';
import { resolveMediaUrl } from '../../utils/media';
import { Skeleton } from '../ui';

interface FlashDealSectionProps {
  event: PromoEventItem | null;
  products: Product[];
  loading?: boolean;
}

function getCountdownParts(targetIso?: string | null) {
  const defaultEnd = Date.now() + 2 * 86400_000 + 12 * 3600_000 + 45 * 60_000;
  const targetMs = targetIso ? new Date(targetIso).getTime() : defaultEnd;
  const diff = Math.max(0, targetMs - Date.now());
  const days = Math.floor(diff / 86400_000);
  const hours = Math.floor((diff % 86400_000) / 3600_000);
  const mins = Math.floor((diff % 3600_000) / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
    secs: String(secs).padStart(2, '0'),
    expired: diff <= 0,
  };
}

export const FlashDealSection: React.FC<FlashDealSectionProps> = ({
  event,
  products,
  loading = false,
}) => {
  const targetEnd = event?.ends_at || products.find((p) => p.discount_ends_at)?.discount_ends_at || null;
  const [countdown, setCountdown] = useState(() => getCountdownParts(targetEnd));

  useEffect(() => {
    setCountdown(getCountdownParts(targetEnd));
    const interval = window.setInterval(() => {
      setCountdown(getCountdownParts(targetEnd));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [targetEnd]);

  if (loading) {
    return (
      <section className="rounded-2xl bg-gradient-to-r from-brand-700 to-indigo-700 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Skeleton className="h-8 w-56 bg-white/20 rounded-xl" />
          <Skeleton className="h-10 w-64 bg-white/20 rounded-xl" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-44 bg-white/20 rounded-xl" />
          ))}
        </div>
      </section>
    );
  }

  if (!event && products.length === 0) {
    return null;
  }

  const title = event?.title || 'Flash Deal BeliIn';
  const subtitle = event?.subtitle || 'Penawaran terbatas dari toko pilihan & event resmi BeliIn.';
  const badgeText = event?.badge_text || 'Flash Deal';
  const eventBanner = event?.banner_image_url
    ? event.banner_image_url.startsWith('/banners/')
      ? event.banner_image_url
      : resolveMediaUrl(event.banner_image_url)
    : null;

  return (
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#1D4ED8] via-[#2563EB] to-[#1E3A8A] text-white shadow-soft p-5 sm:p-6">
      {eventBanner && (
        <>
          <img
            src={eventBanner}
            alt={title}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-luminosity pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#1E3A8A]/90 via-[#1D4ED8]/80 to-[#1E3A8A]/90"
          />
        </>
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-16 w-64 h-64 rounded-full bg-cyan-400/20 blur-3xl"
      />
      <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-white/15">
        <div className="space-y-1">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-amber-300 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 fill-amber-300" />
            <span>{badgeText}</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">{title}</h2>
          <p className="text-xs sm:text-sm text-blue-100 max-w-xl">{subtitle}</p>
        </div>

        {/* Live Countdown Timer */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {[
            { label: 'HARI', value: countdown.days },
            { label: 'JAM', value: countdown.hours },
            { label: 'MENIT', value: countdown.mins },
            { label: 'DETIK', value: countdown.secs },
          ].map((box) => (
            <div
              key={box.label}
              className="w-14 sm:w-16 py-2 rounded-xl bg-slate-950/35 border border-white/20 backdrop-blur-xs text-center"
            >
              <p className="text-lg sm:text-xl font-extrabold tabular-nums leading-none">
                {box.value}
              </p>
              <p className="text-[9px] font-bold tracking-widest text-blue-200 mt-1">
                {box.label}
              </p>
            </div>
          ))}
        </div>
      </div>

      {products.length > 0 ? (
        <div className="relative pt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {products.slice(0, 5).map((product) => {
            const p = product as any;
            const img = resolveMediaUrl(
              p.primary_image || p.images?.[0]?.file_path || p.images?.[0]?.image_url
            );
            const price = product.min_price || product.base_price || 0;
            const original = product.original_price || null;
            const pct = product.discount_percent || 0;
            const stock = product.total_stock ?? 10;

            return (
              <Link
                key={product.id}
                to={`/products/${product.slug || product.id}`}
                className="group bg-white text-ink-primary rounded-xl overflow-hidden shadow-sm hover:shadow-elevated hover:-translate-y-0.5 transition-all flex flex-col justify-between"
              >
                <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                  {img ? (
                    <img
                      src={img}
                      alt={product.name}
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-300">
                      <Flame className="w-8 h-8" />
                    </div>
                  )}
                  {pct > 0 && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-extrabold shadow-xs">
                      -{pct}%
                    </span>
                  )}
                </div>

                <div className="p-3 space-y-1.5">
                  <p className="text-xs font-bold line-clamp-1 group-hover:text-brand-600 transition-colors">
                    {product.name}
                  </p>
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-sm font-extrabold text-brand-700">
                      {formatRupiah(price)}
                    </span>
                    {original && original > price && (
                      <span className="text-[10px] text-slate-400 line-through">
                        {formatRupiah(original)}
                      </span>
                    )}
                  </div>
                  <div className="pt-1">
                    <div className="h-1.5 w-full bg-rose-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-rose-500 to-amber-500 rounded-full"
                        style={{ width: `${Math.min(92, Math.max(25, 100 - stock * 4))}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-rose-600 font-semibold mt-1">
                      {stock > 0 ? `Tersisa ${stock} unit` : 'Stok Habis'}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="relative pt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-blue-100">
            Pantau promo diskon dari seller dan event resmi BeliIn di katalog.
          </p>
          <Link
            to="/catalog"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold text-xs transition-colors"
          >
            <span>Lihat Semua Promo</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}
    </section>
  );
};
