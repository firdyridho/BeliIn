import React from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  SlidersHorizontal,
  RotateCcw,
  Banknote,
  Scale,
  FileSpreadsheet,
  ArrowLeft,
  LogOut,
  Search,
  Wallet,
  Megaphone,
} from 'lucide-react';
import { User } from '../../types';
import { BrandLogo } from '../common/BrandLogo';
import { WorkspaceMobileBottomNav } from '../common/WorkspaceMobileBottomNav';
import { cn } from '../ui';

export type FinanceSection =
  | 'overview'
  | 'policies'
  | 'returns'
  | 'payouts'
  | 'reconciliation'
  | 'reports'
  | 'internal_comms';

interface FinanceLayoutProps {
  activeSection: FinanceSection;
  onSelectSection: (section: FinanceSection) => void;
  user: User | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  pendingReturnsCount: number;
  pendingPayoutsCount?: number;
  pageTitle?: string;
  pageSubtitle?: string;
  hideSearch?: boolean;
  onLogout: () => void;
  children: React.ReactNode;
}

const SECTION_TITLES: Record<FinanceSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Ringkasan Keuangan Platform',
    subtitle: 'Pantau arus dana masuk, komisi aktual, pencairan seller, refund, dan kas bersih BeliIn',
  },
  policies: {
    title: 'Kebijakan Keuangan & Aturan Komisi',
    subtitle: 'Atur potongan biaya layanan aplikasi, biaya payout, serta mode komisi Global atau Dibedakan',
  },
  returns: {
    title: 'Resolusi Retur & Pencairan Refund',
    subtitle: 'Tinjau klaim retur pembeli pada halaman detail dan cairkan dana refund ke pembeli',
  },
  payouts: {
    title: 'Pencairan Dana Seller (Payout)',
    subtitle: 'Monitor penarikan saldo keuntungan toko dan tinjau pengajuan yang menunggu persetujuan',
  },
  reconciliation: {
    title: 'Rekonsiliasi & Buku Besar (Ledger)',
    subtitle: 'Cocokkan mutasi payment vs ledger, catat penyesuaian append-only, dan audit histori',
  },
  reports: {
    title: 'Laporan Keuangan & Ekspor',
    subtitle: 'Filter kinerja keuangan per periode, toko, atau kategori dan unduh CSV atau cetak PDF',
  },
  internal_comms: {
    title: 'Pesan Manajemen & Seller',
    subtitle: 'Kirim pesan atau pemberitahuan ke Seller, Moderator, dan Admin',
  },
};

export const FinanceLayout: React.FC<FinanceLayoutProps> = ({
  activeSection,
  onSelectSection,
  user,
  searchQuery,
  onSearchChange,
  pendingReturnsCount,
  pendingPayoutsCount = 0,
  pageTitle,
  pageSubtitle,
  hideSearch = false,
  onLogout,
  children,
}) => {
  const navItems: Array<{
    id: FinanceSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'policies', label: 'Kebijakan & Komisi', icon: SlidersHorizontal },
    {
      id: 'returns',
      label: 'Retur & Refund',
      icon: RotateCcw,
      badge: pendingReturnsCount > 0 ? pendingReturnsCount : undefined,
    },
    {
      id: 'payouts',
      label: 'Payout Seller',
      icon: Banknote,
      badge: pendingPayoutsCount > 0 ? pendingPayoutsCount : undefined,
    },
    { id: 'reconciliation', label: 'Rekonsiliasi & Ledger', icon: Scale },
    { id: 'reports', label: 'Laporan Keuangan', icon: FileSpreadsheet },
    { id: 'internal_comms', label: 'Pesan Manajemen', icon: Megaphone },
  ];

  const handleSelect = (section: FinanceSection) => {
    onSelectSection(section);
  };

  const renderSidebar = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
        <Link to="/" className="flex items-center min-w-0">
          <BrandLogo brand="beliin" tone="emerald" heightClass="h-8" />
        </Link>
        <span className="px-2 py-0.5 rounded-md bg-emerald-700 text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
          Finance
        </span>
      </div>

      <div className="px-4 py-3 border-b border-slate-100">
        <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-ink-primary truncate">
              {user?.name || 'Finance Team'}
            </p>
            <p className="text-[10px] text-emerald-800 font-semibold">Platform Treasury</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Navigasi Panel Finance">
        <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Panel Keuangan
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
                'w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors text-left',
                active
                  ? 'bg-emerald-700 text-white'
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
                    'px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums',
                    active ? 'bg-white text-emerald-800' : 'bg-amber-100 text-amber-800'
                  )}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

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
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen print:hidden">
        {renderSidebar()}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3.5 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link to="/" className="lg:hidden shrink-0">
                <BrandLogo brand="beliin" tone="emerald" heightClass="h-7" />
              </Link>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold text-ink-primary truncate">
                  {pageTitle || meta.title}
                </h1>
                <p className="text-[11px] text-ink-secondary truncate hidden sm:block">
                  {pageSubtitle || meta.subtitle}
                </p>
              </div>
            </div>

            {!hideSearch && (
              <div className="relative w-full sm:w-64">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Cari no. retur, order, atau referensi..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      <div className="print:hidden">
        <WorkspaceMobileBottomNav
          items={navItems}
          activeId={activeSection}
          onSelect={(id) => handleSelect(id as FinanceSection)}
          onLogout={onLogout}
          accentClass="text-emerald-700"
          accentBgClass="bg-emerald-50"
          maxDirectTabs={4}
        />
      </div>
    </div>
  );
};
