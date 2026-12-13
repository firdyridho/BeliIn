import React from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  BarChart3,
  ShoppingBag,
  ShoppingCart,
  Boxes,
  Wallet,
  CreditCard,
  Settings,
  ArrowLeft,
  LogOut,
  Search,
  Plus,
  Store as StoreIcon,
  ExternalLink,
  RotateCcw,
  Star,
  Megaphone,
  MessageCircle,
} from 'lucide-react';
import { Store, User } from '../../types';
import { BrandLogo } from '../common/BrandLogo';
import { WorkspaceMobileBottomNav } from '../common/WorkspaceMobileBottomNav';
import { resolveMediaUrl } from '../../utils/media';
import { cn } from '../ui';

export type SellerSection =
  | 'overview'
  | 'analytics'
  | 'products'
  | 'orders'
  | 'inventory'
  | 'returns'
  | 'reviews'
  | 'promotions'
  | 'chat'
  | 'internal_comms'
  | 'finance'
  | 'cards'
  | 'settings';

interface SellerLayoutProps {
  activeSection: SellerSection;
  onSelectSection: (section: SellerSection) => void;
  store: Store | null;
  user: User | null;
  isVerifiedSeller: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  pendingOrdersCount: number;
  lowStockCount: number;
  pendingReturnsCount?: number;
  unrepliedReviewsCount?: number;
  hasPayoutAccount: boolean;
  onQuickAddProduct: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const SECTION_TITLES: Record<SellerSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Ringkasan Toko',
    subtitle: 'Pantau keuntungan bersih, pesanan masuk, dan saldo siap tarik',
  },
  analytics: {
    title: 'Analitik Penjualan',
    subtitle: 'Tren pendapatan, margin keuntungan, dan performa produk terlaris',
  },
  products: {
    title: 'Produk Toko',
    subtitle: 'Kelola katalog produk, foto, varian harga, dan status publikasi',
  },
  orders: {
    title: 'Pesanan & Pengiriman',
    subtitle: 'Proses pesanan masuk dan serahkan paket ke kurir AnterIn Express',
  },
  inventory: {
    title: 'Inventori & Stok',
    subtitle: 'Kontrol stok tersedia, stok direservasi checkout, dan restock varian',
  },
  returns: {
    title: 'Retur & Komplain Pembeli',
    subtitle: 'Tinjau pengajuan retur barang rusak/tidak sesuai dan berikan tanggapan toko',
  },
  reviews: {
    title: 'Ulasan & Rating Produk',
    subtitle: 'Pantau rating produk toko dan balas komentar dari pembeli',
  },
  finance: {
    title: 'Keuntungan & Saldo',
    subtitle: 'Rincian omzet kotor, biaya layanan 5%, profit bersih, dan pencairan dana',
  },
  cards: {
    title: 'Kartu & Rekening Bank',
    subtitle: 'Kelola kartu debit atau rekening bank untuk penarikan keuntungan toko',
  },
  settings: {
    title: 'Pengaturan Toko',
    subtitle: 'Atur identitas publik dan deskripsi toko Anda di BeliIn',
  },
  promotions: {
    title: 'Diskon Produk & Iklan Toko',
    subtitle: 'Atur promo diskon produk dan tayangkan banner iklan toko Anda di beranda BeliIn',
  },
  chat: {
    title: 'Chat Pembeli Realtime',
    subtitle: 'Balas pesan pembeli secara langsung dengan status baca centang biru & indikator mengetik',
  },
  internal_comms: {
    title: 'Pesan Manajemen & Notifikasi',
    subtitle: 'Komunikasi terpisah dengan Admin, Moderator, dan Finance',
  },
};

export const SellerLayout: React.FC<SellerLayoutProps> = ({
  activeSection,
  onSelectSection,
  store,
  user,
  isVerifiedSeller,
  searchQuery,
  onSearchChange,
  pendingOrdersCount,
  lowStockCount,
  pendingReturnsCount = 0,
  unrepliedReviewsCount = 0,
  hasPayoutAccount,
  onQuickAddProduct,
  onLogout,
  children,
}) => {
  const navGroups: Array<{
    heading: string;
    items: Array<{
      id: SellerSection;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
      alertDot?: boolean;
    }>;
  }> = [
    {
      heading: 'Menu Utama',
      items: [
        { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
        { id: 'analytics', label: 'Analitik', icon: BarChart3 },
        { id: 'products', label: 'Produk', icon: ShoppingBag },
        {
          id: 'orders',
          label: 'Pesanan',
          icon: ShoppingCart,
          badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
        },
        {
          id: 'inventory',
          label: 'Stok & Inventori',
          icon: Boxes,
          alertDot: lowStockCount > 0,
        },
        {
          id: 'returns',
          label: 'Retur & Komplain',
          icon: RotateCcw,
          badge: pendingReturnsCount > 0 ? pendingReturnsCount : undefined,
        },
        {
          id: 'reviews',
          label: 'Ulasan Pembeli',
          icon: Star,
          badge: unrepliedReviewsCount > 0 ? unrepliedReviewsCount : undefined,
        },
        { id: 'promotions', label: 'Diskon & Iklan', icon: Megaphone },
        { id: 'chat', label: 'Chat Pembeli', icon: MessageCircle },
        { id: 'internal_comms', label: 'Pesan Manajemen', icon: StoreIcon },
      ],
    },
    {
      heading: 'Keuangan',
      items: [
        { id: 'finance', label: 'Keuntungan & Saldo', icon: Wallet },
        {
          id: 'cards',
          label: 'Kartu & Rekening',
          icon: CreditCard,
          alertDot: !hasPayoutAccount,
        },
      ],
    },
    {
      heading: 'Pengaturan',
      items: [{ id: 'settings', label: 'Profil Toko', icon: Settings }],
    },
  ];

  const handleNavigate = (section: SellerSection) => {
    onSelectSection(section);
  };

  const mobileNavItems = [
    { id: 'overview', label: 'Ringkasan', shortLabel: 'Ringkas', icon: LayoutDashboard },
    { id: 'products', label: 'Produk', icon: ShoppingBag },
    {
      id: 'orders',
      label: 'Pesanan',
      icon: ShoppingCart,
      badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
    },
    { id: 'finance', label: 'Keuntungan & Saldo', shortLabel: 'Saldo', icon: Wallet },
    { id: 'analytics', label: 'Analitik', icon: BarChart3 },
    { id: 'inventory', label: 'Stok & Inventori', icon: Boxes, alertDot: lowStockCount > 0 },
    {
      id: 'returns',
      label: 'Retur & Komplain',
      icon: RotateCcw,
      badge: pendingReturnsCount > 0 ? pendingReturnsCount : undefined,
    },
    {
      id: 'reviews',
      label: 'Ulasan Pembeli',
      icon: Star,
      badge: unrepliedReviewsCount > 0 ? unrepliedReviewsCount : undefined,
    },
    { id: 'cards', label: 'Kartu & Rekening', icon: CreditCard, alertDot: !hasPayoutAccount },
    { id: 'settings', label: 'Profil Toko', icon: Settings },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/90">
      {/* Brand Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <BrandLogo brand="beliin" tone="original" heightClass="h-8" />
        </Link>
        <span className="px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 text-[10px] font-bold uppercase tracking-wider shrink-0">
          Seller
        </span>
      </div>

      {/* Store Mini Card */}
      {store && (
        <div className="px-4 py-3 border-b border-slate-100">
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-brand-600 text-white flex items-center justify-center shrink-0 overflow-hidden border border-slate-200">
              {store.logo_path ? (
                <img
                  src={resolveMediaUrl(store.logo_path)}
                  alt={store.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <StoreIcon className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-ink-primary truncate">{store.name}</p>
              <p className="text-[10px] text-emerald-700 font-semibold">
                {isVerifiedSeller ? 'Toko Terverifikasi' : store.status}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Groups */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {isVerifiedSeller &&
          navGroups.map((group) => (
            <div key={group.heading} className="space-y-1">
              <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {group.heading}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={cn(
                        'w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left',
                        isActive
                          ? 'bg-brand-600 text-white shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-ink-primary'
                      )}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={cn(
                            'w-4 h-4 shrink-0',
                            isActive ? 'text-white' : 'text-slate-500'
                          )}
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
                      {item.badge === undefined && item.alertDot && (
                        <span
                          title="Perlu perhatian"
                          className={cn(
                            'w-2 h-2 rounded-full shrink-0',
                            isActive ? 'bg-white' : 'bg-rose-500'
                          )}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
      </div>

      {/* Bottom Actions */}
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
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link to="/" className="lg:hidden shrink-0">
                <BrandLogo brand="beliin" tone="original" heightClass="h-7" />
              </Link>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold text-ink-primary truncate">
                  {isVerifiedSeller ? meta.title : 'Seller Centre BeliIn'}
                </h1>
                <p className="text-[11px] text-ink-secondary hidden sm:block truncate">
                  {isVerifiedSeller
                    ? meta.subtitle
                    : 'Aktifkan dan verifikasi toko Anda untuk mulai berjualan'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              {isVerifiedSeller && (
                <>
                  <div className="relative hidden md:block w-56 lg:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => onSearchChange(e.target.value)}
                      placeholder="Cari produk atau resi..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-600 focus:outline-none transition-colors"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={onQuickAddProduct}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-xs transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Tambah Produk</span>
                  </button>
                </>
              )}

              <Link
                to="/catalog"
                title="Lihat Etalase Katalog"
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
              >
                <span>Katalog</span>
                <ExternalLink className="w-3 h-3" />
              </Link>

              {user && (
                <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                  <div className="w-8 h-8 rounded-full bg-brand-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="hidden xl:block leading-tight">
                    <p className="text-xs font-bold text-ink-primary truncate max-w-[120px]">
                      {user.name}
                    </p>
                    <p className="text-[10px] text-ink-secondary">Seller</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <WorkspaceMobileBottomNav
        items={isVerifiedSeller ? mobileNavItems : []}
        activeId={activeSection}
        onSelect={(id) => handleNavigate(id as SellerSection)}
        onLogout={onLogout}
        accentClass="text-brand-600"
        accentBgClass="bg-brand-50"
        maxDirectTabs={4}
      />
    </div>
  );
};
