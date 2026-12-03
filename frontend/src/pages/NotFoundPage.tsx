import React from 'react';
import { Link } from 'react-router-dom';
import { Home, AlertCircle, LayoutGrid } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="max-w-md mx-auto py-16 px-4 text-center space-y-5">
      <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center mx-auto">
        <AlertCircle className="w-8 h-8" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-extrabold text-ink-primary tracking-tight">
          404 — Halaman Tidak Ditemukan
        </h1>
        <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
          Halaman yang Anda tuju mungkin telah dipindahkan atau sudah tidak tersedia.
        </p>
      </div>
      <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl font-bold text-xs shadow-sm transition-colors"
        >
          <Home className="w-4 h-4" />
          <span>Kembali ke Beranda</span>
        </Link>
        <Link
          to="/catalog"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-white hover:bg-slate-50 text-ink-primary border border-slate-200 rounded-xl font-bold text-xs transition-colors"
        >
          <LayoutGrid className="w-4 h-4 text-brand-600" />
          <span>Lihat Katalog</span>
        </Link>
      </div>
    </div>
  );
};
