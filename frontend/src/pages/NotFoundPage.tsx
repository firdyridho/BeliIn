import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Home, LayoutGrid, Search, ArrowLeft, Headphones, Compass } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      navigate('/catalog');
      return;
    }
    navigate(`/catalog?search=${encodeURIComponent(query.trim())}`);
  };

  return (
    <div className="min-h-[72vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-xl w-full bg-white rounded-3xl border border-slate-200/80 shadow-soft p-6 sm:p-10 text-center space-y-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full bg-brand-50 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -left-20 w-56 h-56 rounded-full bg-sky-50 blur-3xl"
        />

        {/* Clean SVG 404 Illustration */}
        <div className="relative mx-auto w-44 h-32 flex items-center justify-center">
          <svg viewBox="0 0 220 140" className="w-full h-full" fill="none" aria-hidden="true">
            <rect x="24" y="20" width="172" height="100" rx="20" fill="#EFF6FF" stroke="#BFDBFE" strokeWidth="2" />
            <circle cx="110" cy="68" r="34" fill="#DBEAFE" />
            <path
              d="M64 84V52L46 76H70M156 84V52L138 76H162"
              stroke="#2563EB"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="110" cy="68" r="14" stroke="#1D4ED8" strokeWidth="5" fill="#FFFFFF" />
            <path d="M120 78L130 88" stroke="#1D4ED8" strokeWidth="5" strokeLinecap="round" />
          </svg>
        </div>

        <div className="relative space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-[11px] font-bold uppercase tracking-wider border border-brand-100">
            <Compass className="w-3.5 h-3.5" />
            Error 404
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary tracking-tight">
            Halaman Tidak Ditemukan
          </h1>
          <p className="text-xs sm:text-sm text-ink-secondary max-w-md mx-auto leading-relaxed">
            Maaf, tautan yang Anda buka mungkin salah ketik, sudah dipindahkan, atau produknya telah berakhir.
          </p>
        </div>

        {/* Quick Search */}
        <form onSubmit={handleSearch} className="relative max-w-md mx-auto">
          <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl p-1.5 focus-within:ring-2 focus-within:ring-brand-500/20 focus-within:border-brand-500 transition-all">
            <Search className="w-4 h-4 text-slate-400 ml-2.5 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari produk atau kategori di BeliIn..."
              className="flex-1 bg-transparent px-3 py-1.5 text-sm text-ink-primary placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold rounded-lg transition-colors"
            >
              Cari
            </button>
          </div>
        </form>

        {/* Actions */}
        <div className="relative flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-slate-50 text-ink-secondary border border-slate-200 rounded-xl font-semibold text-xs transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali</span>
          </button>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl font-bold text-xs shadow-sm transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Ke Beranda</span>
          </Link>
          <Link
            to="/catalog"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 hover:bg-slate-200/80 text-ink-primary rounded-xl font-bold text-xs transition-colors"
          >
            <LayoutGrid className="w-4 h-4 text-brand-600" />
            <span>Semua Produk</span>
          </Link>
          <Link
            to="/help"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl font-bold text-xs transition-colors"
          >
            <Headphones className="w-4 h-4" />
            <span>Help Center</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
