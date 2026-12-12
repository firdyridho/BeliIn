import React from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Truck,
  Users,
  ArrowLeft,
  LogOut,
  Search,
  MapPin,
  Map as MapIcon,
  PackagePlus,
  SlidersHorizontal,
} from 'lucide-react';
import { User } from '../../types';
import { BrandLogo } from '../common/BrandLogo';
import { WorkspaceMobileBottomNav } from '../common/WorkspaceMobileBottomNav';
import { cn } from '../ui';

export type LogisticsSection = 'overview' | 'shipments' | 'walkin' | 'tariffs' | 'map' | 'couriers';

interface LogisticsLayoutProps {
  activeSection: LogisticsSection;
  onSelectSection: (section: LogisticsSection) => void;
  user: User | null;
  isOperator: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  pendingPickupCount: number;
  onLogout: () => void;
  children: React.ReactNode;
}

const SECTION_TITLES: Record<LogisticsSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Operasional AnterIn Express',
    subtitle: 'Pantau pickup paket, penugasan kurir, dan status pengiriman real-time',
  },
  shipments: {
    title: 'Daftar Pengiriman',
    subtitle: 'Kelola perjalanan resi, tugaskan kurir, dan unggah bukti pengantaran',
  },
  walkin: {
    title: 'Loket Kirim Paket Walk-In',
    subtitle: 'Terima titipan pengiriman paket langsung di kantor/hub AnterIn di luar transaksi BeliIn',
  },
  tariffs: {
    title: 'Tarif AnterIn Express',
    subtitle: 'Lihat tarif jarak + berat aktif dan ajukan perubahan tarif untuk disetujui tim Finance',
  },
  map: {
    title: 'Peta Rute & Navigasi Kurir',
    subtitle: 'Pantau posisi rute toko → kurir → penerima dan buka navigasi Google Maps',
  },
  couriers: {
    title: 'Armada Kurir AnterIn',
    subtitle: 'Daftar kurir lapangan beserta beban pengiriman aktif saat ini',
  },
};

export const LogisticsLayout: React.FC<LogisticsLayoutProps> = ({
  activeSection,
  onSelectSection,
  user,
  isOperator,
  searchQuery,
  onSearchChange,
  pendingPickupCount,
  onLogout,
  children,
}) => {
  const navItems: Array<{
    id: LogisticsSection;
    label: string;
    shortLabel?: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    hidden?: boolean;
  }> = [
    { id: 'overview', label: 'Ringkasan', shortLabel: 'Ringkas', icon: LayoutDashboard },
    {
      id: 'shipments',
      label: isOperator ? 'Semua Pengiriman' : 'Tugas Kurir Saya',
      shortLabel: 'Paket',
      icon: Truck,
      badge: pendingPickupCount > 0 ? pendingPickupCount : undefined,
    },
    { id: 'walkin', label: 'Loket Kirim Paket', shortLabel: 'Kirim', icon: PackagePlus, hidden: !isOperator },
    { id: 'tariffs', label: 'Tarif & Usulan Finance', shortLabel: 'Tarif', icon: SlidersHorizontal, hidden: !isOperator },
    { id: 'map', label: 'Peta Rute', shortLabel: 'Peta', icon: MapIcon },
    { id: 'couriers', label: 'Armada Kurir', shortLabel: 'Kurir', icon: Users, hidden: !isOperator },
  ];

  const handleSelect = (section: LogisticsSection) => {
    onSelectSection(section);
  };

  const renderSidebar = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/90">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
        <Link to="/" className="flex items-center min-w-0">
          <BrandLogo brand="anterin" tone="original" heightClass="h-8" />
        </Link>
        <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
          {isOperator ? 'Operator' : 'Kurir'}
        </span>
      </div>

      <div className="px-4 py-3 border-b border-slate-100">
        <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200/70 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-ink-primary truncate">
              {user?.name || 'Tim AnterIn'}
            </p>
            <p className="text-[10px] text-rose-700 font-semibold">
              {isOperator ? 'AnterIn Dispatch Hub' : 'AnterIn Field Courier'}
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Logistik &amp; Kurir
        </p>
        {navItems
          .filter((i) => !i.hidden)
          .map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={cn(
                  'w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left',
                  isActive
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-ink-primary'
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={cn('w-4 h-4 shrink-0', isActive ? 'text-white' : 'text-slate-500')}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      'px-1.5 py-0.5 rounded-md text-[10px] font-bold',
                      isActive ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
      </div>

      <div className="p-3 border-t border-slate-100 space-y-1">
        <Link
          to="/"
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-ink-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-slate-500" />
          <span>Kembali ke BeliIn</span>
        </Link>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors text-left"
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

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link to="/" className="lg:hidden shrink-0">
                <BrandLogo brand="anterin" tone="original" heightClass="h-7" />
              </Link>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold text-ink-primary truncate">
                  {meta.title}
                </h1>
                <p className="text-[11px] text-ink-secondary hidden sm:block truncate">
                  {meta.subtitle}
                </p>
              </div>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Cari nomor resi atau order..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-rose-600 focus:outline-none transition-colors"
              />
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <WorkspaceMobileBottomNav
        items={navItems.filter((i) => !i.hidden)}
        activeId={activeSection}
        onSelect={(id) => handleSelect(id as LogisticsSection)}
        onLogout={onLogout}
        accentClass="text-rose-600"
        accentBgClass="bg-rose-50"
        maxDirectTabs={4}
      />
    </div>
  );
};
