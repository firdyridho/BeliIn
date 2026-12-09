import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingBag,
  MessageSquareWarning,
  Scale,
  ArrowLeft,
  LogOut,
  Menu,
  X,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { User } from '../../types';
import { cn } from '../ui';

export type ModerationSection = 'overview' | 'products' | 'reviews' | 'disputes';

interface ModerationLayoutProps {
  activeSection: ModerationSection;
  onSelectSection: (section: ModerationSection) => void;
  user: User | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  disputedCount: number;
  onLogout: () => void;
  children: React.ReactNode;
}

const SECTION_TITLES: Record<ModerationSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Ringkasan Moderasi Platform',
    subtitle: 'Pantau kepatuhan katalog produk, ulasan pembeli, dan eskalasi sengketa toko',
  },
  products: {
    title: 'Moderasi Produk Katalog',
    subtitle: 'Tinjau daftar produk aktif dan turunkan sementara (arsipkan) item yang melanggar aturan',
  },
  reviews: {
    title: 'Moderasi Ulasan Pembeli',
    subtitle: 'Sembunyikan ulasan spam atau tidak pantas dan pulihkan ulasan yang valid',
  },
  disputes: {
    title: 'Eskalasi Sengketa Retur',
    subtitle: 'Tinjau pengajuan retur yang ditolak toko dan teruskan ke tim Finance bila valid',
  },
};

export const ModerationLayout: React.FC<ModerationLayoutProps> = ({
  activeSection,
  onSelectSection,
  user,
  searchQuery,
  onSearchChange,
  disputedCount,
  onLogout,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{
    id: ModerationSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'products', label: 'Moderasi Produk', icon: ShoppingBag },
    { id: 'reviews', label: 'Moderasi Ulasan', icon: MessageSquareWarning },
    {
      id: 'disputes',
      label: 'Sengketa Retur',
      icon: Scale,
      badge: disputedCount > 0 ? disputedCount : undefined,
    },
  ];

  const handleSelect = (section: ModerationSection) => {
    onSelectSection(section);
    setMobileOpen(false);
  };

  const renderSidebar = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/90">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
        <Link to="/" className="flex items-center min-w-0">
          <img
            src="/brand/BeliIn.png"
            alt="BeliIn"
            className="h-8 w-auto object-contain shrink-0"
          />
        </Link>
        <span className="px-2 py-0.5 rounded-md bg-indigo-700 text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
          Moderator
        </span>
      </div>

      <div className="px-4 py-3 border-b border-slate-100">
        <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200/70 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-700 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-ink-primary truncate">
              {user?.name || 'Moderator Team'}
            </p>
            <p className="text-[10px] text-indigo-800 font-semibold">Trust &amp; Safety</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Panel Moderasi
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={cn(
                'w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left',
                active
                  ? 'bg-indigo-700 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              )}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={cn('w-4 h-4 shrink-0', active ? 'text-white' : 'text-slate-400')}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={cn(
                    'px-1.5 py-0.5 rounded-md text-[10px] font-bold',
                    active ? 'bg-white text-indigo-800' : 'bg-amber-100 text-amber-800'
                  )}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="p-3 border-t border-slate-100 space-y-1.5">
        <Link
          to="/"
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-slate-400" />
          <span>Kembali ke BeliIn</span>
        </Link>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors text-left"
        >
          <LogOut className="w-4 h-4" />
          <span>Keluar Akun</span>
        </button>
      </div>
    </div>
  );

  const meta = SECTION_TITLES[activeSection];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-ink-primary font-sans flex">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebar()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup menu moderasi"
              className="absolute top-3 right-3 p-1.5 rounded-lg bg-slate-100 text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
            {renderSidebar()}
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90 px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Buka menu moderasi"
                className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold text-ink-primary truncate">
                  {meta.title}
                </h1>
                <p className="text-[11px] text-ink-secondary truncate hidden sm:block">
                  {meta.subtitle}
                </p>
              </div>
            </div>

            <div className="relative w-full sm:w-64">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Cari produk, toko, atau no. retur..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
