import React from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Store,
  FolderTree,
  Users,
  ShoppingCart,
  ArrowLeft,
  LogOut,
  Search,
  Shield,
  Ticket,
  Activity,
  Truck,
  Scale,
  Coins,
  ExternalLink,
  Tag,
  Megaphone,
} from 'lucide-react';
import { User } from '../../types';
import { BrandLogo } from '../common/BrandLogo';
import { WorkspaceMobileBottomNav } from '../common/WorkspaceMobileBottomNav';
import { cn } from '../ui';

export type AdminSection =
  | 'overview'
  | 'monitoring'
  | 'sellers'
  | 'categories'
  | 'users'
  | 'orders'
  | 'vouchers'
  | 'promotions'
  | 'internal_comms';

interface AdminLayoutProps {
  activeSection: AdminSection;
  onSelectSection: (section: AdminSection) => void;
  user: User | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  pendingSellersCount: number;
  onLogout: () => void;
  children: React.ReactNode;
}

const SECTION_TITLES: Record<AdminSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Ringkasan Marketplace',
    subtitle: 'Pantau GMV, pengajuan toko baru, transaksi, dan aktivitas platform BeliIn',
  },
  monitoring: {
    title: 'Pusat Kontrol Lintas Modul',
    subtitle: 'Supervisi penuh Finance, Logistik AnterIn, Moderasi Retur, & Standar Aplikasi',
  },
  sellers: {
    title: 'Verifikasi Seller',
    subtitle: 'Tinjau dokumen pendaftaran dan setujui atau tolak toko penjual baru',
  },
  categories: {
    title: 'Kategori Produk',
    subtitle: 'Kelola struktur kategori katalog BeliIn agar mudah dicari pembeli',
  },
  users: {
    title: 'Pengguna & Hak Akses Role',
    subtitle: 'Atur role pengguna (Admin, Seller, Buyer, Finance, Moderator, AnterIn) dan status akun',
  },
  orders: {
    title: 'Semua Pesanan Marketplace',
    subtitle: 'Pantau seluruh transaksi pembeli dan status pembayarannya',
  },
  vouchers: {
    title: 'Manajemen Voucher Promo',
    subtitle: 'Buat kode promo potongan harga atau persentase untuk mendorong transaksi pembeli',
  },
  promotions: {
    title: 'Event, Banner & Iklan Beranda',
    subtitle: 'Kelola Flash Deal dengan timer, banner hero/split, serta pantau iklan toko Seller',
  },
  internal_comms: {
    title: 'Pesan & Notifikasi Manajemen',
    subtitle: 'Kirim pesan 2 arah atau pengumuman 1 arah ke Seller, Finance, Moderator, dan Kurir',
  },
};

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  activeSection,
  onSelectSection,
  user,
  searchQuery,
  onSearchChange,
  pendingSellersCount,
  onLogout,
  children,
}) => {
  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'monitoring', label: 'Kontrol Penuh Sistem', icon: Activity },
    {
      id: 'sellers',
      label: 'Verifikasi Seller',
      icon: Store,
      badge: pendingSellersCount > 0 ? pendingSellersCount : undefined,
    },
    { id: 'categories', label: 'Kategori Produk', icon: FolderTree },
    { id: 'users', label: 'Pengguna & Role', icon: Users },
    { id: 'orders', label: 'Semua Pesanan', icon: ShoppingCart },
    { id: 'vouchers', label: 'Voucher Promo', icon: Ticket },
    { id: 'promotions', label: 'Banner, Event & Iklan', icon: Tag },
    { id: 'internal_comms', label: 'Pesan Manajemen', icon: Megaphone },
  ];

  const handleSelect = (section: AdminSection) => {
    onSelectSection(section);
  };

  const renderSidebar = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/90">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
        <Link to="/" className="flex items-center min-w-0">
          <BrandLogo brand="beliin" tone="dark" heightClass="h-8" />
        </Link>
        <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
          Admin
        </span>
      </div>

      <div className="px-4 py-3 border-b border-slate-100">
        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-ink-primary truncate">
              {user?.name || 'Administrator'}
            </p>
            <p className="text-[10px] text-ink-secondary font-semibold">Marketplace Control</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Operasional Platform
        </p>
        {navItems.map((item) => {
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
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-ink-primary'
              )}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className={cn('w-4 h-4 shrink-0', isActive ? 'text-white' : 'text-slate-500')} />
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

        <div className="pt-4 mt-4 border-t border-slate-100 space-y-1">
          <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Masuk Panel Role Lain
          </p>
          {[
            { to: '/finance', label: 'Panel Finance', icon: Coins },
            { to: '/moderation', label: 'Panel Moderasi & Retur', icon: Scale },
            { to: '/logistics', label: 'Panel AnterIn Logistik', icon: Truck },
          ].map((link) => {
            const LIcon = link.icon;
            return (
              <Link
                key={link.to}
                to={link.to}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-ink-primary transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <LIcon className="w-4 h-4 text-slate-500" />
                  <span>{link.label}</span>
                </span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </Link>
            );
          })}
        </div>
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
                <BrandLogo brand="beliin" tone="dark" heightClass="h-7" />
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

            <div className="flex items-center gap-3 shrink-0 w-full sm:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Cari toko, pengguna, atau order..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-slate-800 focus:outline-none transition-colors"
                />
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <WorkspaceMobileBottomNav
        items={navItems}
        activeId={activeSection}
        onSelect={(id) => handleSelect(id as AdminSection)}
        onLogout={onLogout}
        accentClass="text-slate-900"
        accentBgClass="bg-slate-100"
        maxDirectTabs={4}
      />
    </div>
  );
};
