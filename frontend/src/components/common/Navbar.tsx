import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Search,
  ShoppingCart,
  Package,
  Store,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Truck,
  ChevronDown,
  LayoutGrid,
  Home,
  TrendingUp,
  Clock,
  Shield,
  User,
  Bell,
  Scale,
  MessageCircle,
  Headphones,
} from 'lucide-react';
import { notificationsApi, UserNotificationItem } from '../../api/notifications';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import { formatDate } from '../../utils/formatters';
import { cn } from '../ui';

const POPULAR_KEYWORDS = ['Laptop', 'Smartphone', 'Audio', 'Fashion', 'Sneakers', 'Kopi'];
const RECENT_SEARCH_KEY = 'beliin_recent_searches';

function getRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(term: string) {
  const clean = term.trim();
  if (!clean) return;
  const current = getRecentSearches().filter((t) => t.toLowerCase() !== clean.toLowerCase());
  localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify([clean, ...current].slice(0, 5)));
}

export const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuthStore();
  const { itemCount, fetchCart } = useCartStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => getRecentSearches());
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<UserNotificationItem[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [badgePop, setBadgePop] = useState(false);

  const userMenuRef = useRef<HTMLDivElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);
  const searchWrapperRef = useRef<HTMLFormElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const prevItemCountRef = useRef(itemCount);

  const loadNotifications = async () => {
    try {
      const res = await notificationsApi.getAll();
      setNotifications(res.data?.notifications || []);
      setUnreadNotifCount(res.data?.unread_count || 0);
    } catch {
      // Ignore silent failures on background notification check
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchCart();
      loadNotifications();
    } else {
      setNotifications([]);
      setUnreadNotifCount(0);
      setUnreadChatCount(0);
    }
  }, [isAuthenticated, fetchCart]);

  useEffect(() => {
    const onPulse = (e: Event) => {
      const detail = (e as CustomEvent<{ unread_chat_count?: number; unread_notifications_count?: number }>).detail;
      if (!detail) return;
      if (typeof detail.unread_chat_count === 'number') setUnreadChatCount(detail.unread_chat_count);
      if (typeof detail.unread_notifications_count === 'number') {
        setUnreadNotifCount(detail.unread_notifications_count);
      }
    };
    window.addEventListener('beliin:pulse', onPulse);
    return () => window.removeEventListener('beliin:pulse', onPulse);
  }, []);

  useEffect(() => {
    if (itemCount > prevItemCountRef.current) {
      setBadgePop(true);
      const timer = window.setTimeout(() => setBadgePop(false), 350);
      prevItemCountRef.current = itemCount;
      return () => window.clearTimeout(timer);
    }
    prevItemCountRef.current = itemCount;
  }, [itemCount]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get('search');
    if (q !== null) {
      setSearchQuery(q);
    }
  }, [location.search]);

  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsUserMenuOpen(false);
    setIsNotifOpen(false);
    setIsSearchFocused(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(event.target as Node)) {
        setIsNotifOpen(false);
      }
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(event.target as Node)) {
        setIsSearchFocused(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsUserMenuOpen(false);
        setIsNotifOpen(false);
        setIsMobileMenuOpen(false);
        setIsSearchFocused(false);
      }
      if (
        event.key === '/' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes((event.target as HTMLElement)?.tagName || '')
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobileMenuOpen]);

  const executeSearch = (term: string) => {
    setIsMobileMenuOpen(false);
    setIsSearchFocused(false);
    const trimmed = term.trim();
    if (trimmed) {
      saveRecentSearch(trimmed);
      setRecentSearches(getRecentSearches());
      setSearchQuery(trimmed);
      navigate(`/catalog?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/catalog');
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch(searchQuery);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    searchInputRef.current?.focus();
  };

  const handleClearRecent = () => {
    localStorage.removeItem(RECENT_SEARCH_KEY);
    setRecentSearches([]);
  };

  const handleLogout = () => {
    setIsUserMenuOpen(false);
    setIsMobileMenuOpen(false);
    logout();
    navigate('/');
  };

  const isActivePath = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <>
      {/* Header: Top Blue Utility Strip + Clean White Main Navbar */}
      <header className="sticky top-0 z-40 bg-white text-slate-900 border-b border-slate-200/90 shadow-xs">
        {/* Top Row: Seller & Utility Links (Blue accent bar) */}
        <div className="bg-gradient-to-r from-[#1D4ED8] via-[#2563EB] to-[#2563EB] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 hidden md:flex items-center justify-between text-[12px] text-white/95">
          <div className="flex items-center gap-3">
            <Link to="/seller/dashboard" className="hover:text-blue-100 transition-colors font-medium">
              Seller Centre
            </Link>
            <span className="text-white/35">|</span>
            <Link to="/seller/dashboard" className="hover:text-blue-100 transition-colors font-medium">
              Mulai Berjualan
            </Link>
            <span className="text-white/35">|</span>
            <Link to="/catalog" className="hover:text-blue-100 transition-colors font-medium">
              Semua Katalog
            </Link>
            <span className="text-white/35">|</span>
            <Link
              to="/tracking"
              className="inline-flex items-center gap-1 hover:text-cyan-200 transition-colors font-medium"
            >
              <Truck className="w-3.5 h-3.5 text-cyan-200" />
              <span>Lacak Paket AnterIn</span>
            </Link>
          </div>

          <div className="flex items-center gap-3.5">
            <Link
              to="/help"
              className="inline-flex items-center gap-1 hover:text-cyan-200 transition-colors font-medium"
            >
              <Headphones className="w-3.5 h-3.5 text-emerald-300" />
              <span>Help Center</span>
            </Link>
            <Link
              to="/orders"
              className="inline-flex items-center gap-1 hover:text-blue-100 transition-colors font-medium"
            >
              <Package className="w-3.5 h-3.5" />
              <span>Pesanan Saya</span>
            </Link>
            <span className="inline-flex items-center gap-1 text-white/90 font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
              <span>Garansi 100%</span>
            </span>
            <span className="text-white/35">|</span>

            {isAuthenticated && user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  aria-expanded={isUserMenuOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-blue-100 transition-colors"
                >
                  <span className="w-5 h-5 rounded-full bg-white text-[#2563EB] font-extrabold text-[11px] flex items-center justify-center">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="max-w-[110px] truncate">{user.name}</span>
                  <ChevronDown
                    className={cn(
                      'w-3.5 h-3.5 transition-transform duration-150',
                      isUserMenuOpen && 'rotate-180'
                    )}
                  />
                </button>

                {isUserMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 bg-white text-slate-900 rounded-2xl shadow-elevated border border-slate-200 py-2 z-50 animate-fade-in"
                  >
                    <div className="px-4 py-2.5 border-b border-slate-100">
                      <p className="text-xs font-bold text-slate-900 truncate">{user.name}</p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{user.email}</p>
                    </div>

                    <div className="py-1">
                      <Link
                        to="/profile"
                        role="menuitem"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                      >
                        <User className="w-4 h-4 text-brand-600" />
                        Profil &amp; Alamat Saya
                      </Link>

                      <Link
                        to="/orders"
                        role="menuitem"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                      >
                        <Package className="w-4 h-4 text-blue-600" />
                        Pesanan Saya
                      </Link>

                      <Link
                        to="/seller/dashboard"
                        role="menuitem"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                      >
                        <Store className="w-4 h-4 text-emerald-600" />
                        Toko Saya
                      </Link>

                      {user.roles?.includes('admin') && (
                        <Link
                          to="/admin"
                          role="menuitem"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors"
                        >
                          <Shield className="w-4 h-4 text-slate-800" />
                          Admin Panel
                        </Link>
                      )}

                      {(user.roles?.includes('finance') || user.roles?.includes('admin')) && (
                        <Link
                          to="/finance"
                          role="menuitem"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
                        >
                          <ShieldCheck className="w-4 h-4 text-emerald-700" />
                          Dashboard Finance
                        </Link>
                      )}

                      {(user.roles?.includes('moderator') || user.roles?.includes('admin')) && (
                        <Link
                          to="/moderation"
                          role="menuitem"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
                        >
                          <Scale className="w-4 h-4 text-indigo-700" />
                          Panel Moderasi
                        </Link>
                      )}

                      {(user.roles?.includes('anterin_operator') ||
                        user.roles?.includes('courier') ||
                        user.roles?.includes('admin')) && (
                        <Link
                          to="/logistics"
                          role="menuitem"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                        >
                          <Truck className="w-4 h-4 text-rose-600" />
                          Panel AnterIn
                        </Link>
                      )}

                      <Link
                        to="/tracking"
                        role="menuitem"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-cyan-50 hover:text-cyan-700 transition-colors"
                      >
                        <Truck className="w-4 h-4 text-cyan-600" />
                        Lacak Pengiriman AnterIn
                      </Link>
                    </div>

                    <div className="border-t border-slate-100 mt-1 pt-1 px-2">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors text-left"
                      >
                        <LogOut className="w-4 h-4" />
                        Keluar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2.5 font-bold">
                <Link to="/register" className="hover:text-blue-100 transition-colors">
                  Daftar
                </Link>
                <span className="text-white/35">|</span>
                <Link to="/login" className="hover:text-blue-100 transition-colors">
                  Log In
                </Link>
              </div>
            )}
          </div>
          </div>
        </div>

        {/* Main Row: Logo + Search Bar + Quick Keywords + Cart */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3">
          <div className="flex items-center justify-between gap-3 sm:gap-6">
            {/* Mobile Menu + Brand Logo */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-label={isMobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
                aria-expanded={isMobileMenuOpen}
                className="p-2 -ml-1.5 rounded-xl text-slate-700 hover:bg-slate-100 transition-colors md:hidden"
              >
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              <Link
                to="/"
                className="flex items-center shrink-0 group"
                aria-label="Beranda BeliIn"
              >
                <img
                  src="/brand/BeliIn.png"
                  alt="BeliIn - Mitra Belanja Terpercaya Anda"
                  className="h-9 sm:h-11 w-auto object-contain group-hover:opacity-90 transition-opacity"
                />
              </Link>
            </div>

            {/* Center: Clean Search Input + Blue Search Button + Quick Keyword Row */}
            <div className="flex-1 max-w-3xl hidden md:block">
              <form ref={searchWrapperRef} onSubmit={handleSearch} className="relative">
                <div className="flex items-center bg-slate-50 border border-slate-200/90 focus-within:bg-white focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-blue-500/15 rounded-lg p-1 transition-all">
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Cari produk impianmu di BeliIn — Elektronik, Fashion, Audio... (Tekan /)"
                    value={searchQuery}
                    onFocus={() => setIsSearchFocused(true)}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Cari produk di BeliIn"
                    className="w-full px-3 py-1.5 text-sm bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      aria-label="Hapus kata kunci pencarian"
                      className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 mr-1 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="submit"
                    aria-label="Cari"
                    className="px-5 py-2 rounded bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors flex items-center justify-center shrink-0"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                </div>

                {/* Search Suggestions Dropdown */}
                {isSearchFocused && (
                  <div className="absolute left-0 right-0 mt-1.5 bg-white text-slate-900 rounded-xl border border-slate-200 shadow-elevated p-4 z-50 space-y-3.5 animate-fade-in">
                    {recentSearches.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            Pencarian Terakhir
                          </span>
                          <button
                            type="button"
                            onClick={handleClearRecent}
                            className="text-[11px] font-semibold text-rose-600 hover:text-rose-700"
                          >
                            Hapus Riwayat
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {recentSearches.map((item) => (
                            <button
                              key={item}
                              type="button"
                              onClick={() => executeSearch(item)}
                              className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-xs font-medium text-slate-800 hover:text-blue-700 transition-colors"
                            >
                              {item}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
                        Pencarian Populer
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {POPULAR_KEYWORDS.map((kw) => (
                          <button
                            key={kw}
                            type="button"
                            onClick={() => executeSearch(kw)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white text-xs font-semibold transition-colors"
                          >
                            {kw}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </form>

              {/* Keyword Links Row right below Search Box */}
              <div className="mt-1.5 flex items-center gap-3.5 text-[11px] text-slate-500 overflow-x-auto scrollbar-none">
                {POPULAR_KEYWORDS.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => executeSearch(kw)}
                    className="hover:text-[#2563EB] whitespace-nowrap transition-colors"
                  >
                    {kw}
                  </button>
                ))}
                <Link
                  to="/catalog"
                  className="hover:text-[#2563EB] text-slate-700 whitespace-nowrap transition-colors font-semibold"
                >
                  Semua Produk
                </Link>
              </div>
            </div>

            {/* Right: Chat, Notification Bell & Cart Icon */}
            <div className="flex items-center gap-1.5 shrink-0">
              {isAuthenticated && (
                <Link
                  to="/chat"
                  title="Chat Penjual & Help Center"
                  aria-label="Chat"
                  className="relative p-2.5 rounded-xl text-slate-700 hover:text-[#2563EB] hover:bg-slate-100 transition-colors"
                >
                  <MessageCircle className="w-5 h-5" />
                  {unreadChatCount > 0 && (
                    <span className="absolute top-1 right-1 bg-emerald-600 text-white text-[9px] font-extrabold min-w-[17px] h-[17px] px-1 rounded-full flex items-center justify-center shadow-xs">
                      {unreadChatCount > 9 ? '9+' : unreadChatCount}
                    </span>
                  )}
                </Link>
              )}
              {isAuthenticated && (
                <div className="relative" ref={notifMenuRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsNotifOpen((prev) => !prev);
                      loadNotifications();
                    }}
                    title="Notifikasi"
                    aria-label="Notifikasi"
                    className="relative p-2.5 rounded-xl text-slate-700 hover:text-[#2563EB] hover:bg-slate-100 transition-colors"
                  >
                    <Bell className="w-5 h-5" />
                    {unreadNotifCount > 0 && (
                      <span className="absolute top-1 right-1 bg-rose-600 text-white text-[9px] font-extrabold min-w-[17px] h-[17px] px-1 rounded-full flex items-center justify-center shadow-xs">
                        {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                      </span>
                    )}
                  </button>

                  {isNotifOpen && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-elevated border border-slate-200 z-50 overflow-hidden animate-fade-in">
                      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900">
                          Notifikasi ({unreadNotifCount} baru)
                        </span>
                        {unreadNotifCount > 0 && (
                          <button
                            type="button"
                            onClick={async () => {
                              await notificationsApi.markAllRead();
                              await loadNotifications();
                            }}
                            className="text-[11px] font-semibold text-brand-600 hover:underline"
                          >
                            Tandai semua terbaca
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                        {notifications.length === 0 ? (
                          <div className="p-6 text-center text-xs text-slate-500">
                            Belum ada notifikasi.
                          </div>
                        ) : (
                          notifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={async () => {
                                if (!n.is_read) {
                                  await notificationsApi.markRead(n.id);
                                  loadNotifications();
                                }
                                setIsNotifOpen(false);
                                if (n.link) navigate(n.link);
                              }}
                              className={cn(
                                'w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors space-y-0.5',
                                !n.is_read && 'bg-blue-50/40'
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900 line-clamp-1">
                                  {n.title}
                                </span>
                                {!n.is_read && (
                                  <span className="w-2 h-2 rounded-full bg-brand-600 shrink-0" />
                                )}
                              </div>
                              <p className="text-[11px] text-slate-600 line-clamp-2">{n.message}</p>
                              {n.created_at && (
                                <p className="text-[10px] text-slate-400">
                                  {formatDate(n.created_at)}
                                </p>
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <Link
                to="/cart"
                title="Keranjang Belanja"
                aria-label={`Keranjang Belanja${itemCount > 0 ? `, ${itemCount} item` : ''}`}
                className="relative p-2.5 rounded-xl text-slate-700 hover:text-[#2563EB] hover:bg-slate-100 transition-colors"
              >
                <ShoppingCart className="w-6 h-6" />
                {itemCount > 0 && (
                  <span
                    className={cn(
                      'absolute top-0.5 right-0.5 bg-[#2563EB] text-white text-[10px] font-extrabold min-w-[20px] h-5 px-1 rounded-full flex items-center justify-center shadow-xs',
                      badgePop && 'animate-pop'
                    )}
                  >
                    {itemCount > 99 ? '99+' : itemCount}
                  </span>
                )}
              </Link>
            </div>
          </div>

          {/* Mobile Search Input */}
          <div className="pt-2.5 md:hidden">
            <form onSubmit={handleSearch} className="flex items-center bg-slate-50 border border-slate-200 rounded-lg p-1">
              <input
                type="text"
                placeholder="Cari produk di BeliIn..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Cari produk di BeliIn"
                className="w-full px-2.5 py-1 text-xs bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Hapus pencarian"
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="submit"
                aria-label="Cari"
                className="px-3 py-1.5 rounded-md bg-[#2563EB] text-white text-xs font-bold"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs animate-fade-in"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />

          <nav
            aria-label="Menu navigasi mobile"
            className="fixed inset-y-0 left-0 w-[84%] max-w-xs bg-white shadow-elevated border-r border-slate-200 flex flex-col justify-between animate-slide-in-left"
          >
            <div className="flex flex-col overflow-y-auto">
              <div className="px-4 py-3.5 bg-white border-b border-slate-100 text-slate-900 flex items-center justify-between">
                <Link
                  to="/"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center"
                >
                  <img
                    src="/brand/BeliIn.png"
                    alt="BeliIn - Mitra Belanja Terpercaya Anda"
                    className="h-9 w-auto object-contain"
                  />
                </Link>
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Tutup menu"
                  className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 border-b border-slate-100 bg-slate-50">
                {isAuthenticated && user ? (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center text-sm shrink-0">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{user.name}</p>
                      <p className="text-xs text-slate-500 truncate">{user.email}</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-600 font-medium">
                      Masuk untuk mulai berbelanja &amp; melacak pesananmu.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        to="/login"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="py-2.5 px-3 text-center text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
                      >
                        Masuk
                      </Link>
                      <Link
                        to="/register"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="py-2.5 px-3 text-center text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors"
                      >
                        Daftar
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3 space-y-1">
                <Link
                  to="/"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors',
                    isActivePath('/') ? 'bg-blue-50 text-blue-700' : 'text-slate-800 hover:bg-slate-100'
                  )}
                >
                  <Home className="w-4 h-4 text-blue-600" />
                  Beranda
                </Link>

                <Link
                  to="/catalog"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors',
                    isActivePath('/catalog')
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-800 hover:bg-slate-100'
                  )}
                >
                  <LayoutGrid className="w-4 h-4 text-indigo-600" />
                  Semua Produk &amp; Katalog
                </Link>

                <Link
                  to="/cart"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors',
                    isActivePath('/cart')
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-800 hover:bg-slate-100'
                  )}
                >
                  <span className="flex items-center gap-3">
                    <ShoppingCart className="w-4 h-4 text-blue-600" />
                    Keranjang Belanja
                  </span>
                  {itemCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[11px] font-bold">
                      {itemCount > 99 ? '99+' : itemCount}
                    </span>
                  )}
                </Link>

                <Link
                  to="/orders"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors',
                    isActivePath('/orders')
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-800 hover:bg-slate-100'
                  )}
                >
                  <Package className="w-4 h-4 text-blue-600" />
                  Pesanan Saya
                </Link>

                {isAuthenticated && (
                  <Link
                    to="/profile"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors',
                      isActivePath('/profile')
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-800 hover:bg-slate-100'
                    )}
                  >
                    <User className="w-4 h-4 text-blue-600" />
                    Profil &amp; Alamat Saya
                  </Link>
                )}

                <Link
                  to="/tracking"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors',
                    isActivePath('/tracking')
                      ? 'bg-cyan-50 text-cyan-700'
                      : 'text-slate-800 hover:bg-cyan-50/70'
                  )}
                >
                  <Truck className="w-4 h-4 text-cyan-600" />
                  Lacak Resi AnterIn
                </Link>

                <Link
                  to="/seller/dashboard"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors',
                    isActivePath('/seller')
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-slate-800 hover:bg-slate-100'
                  )}
                >
                  <Store className="w-4 h-4 text-emerald-600" />
                  {isAuthenticated ? 'Toko Saya / Seller Center' : 'Seller Center'}
                </Link>

                {isAuthenticated && user?.roles?.includes('admin') && (
                  <Link
                    to="/admin"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors',
                      isActivePath('/admin')
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-800 hover:bg-slate-100'
                    )}
                  >
                    <Shield className="w-4 h-4" />
                    Admin Panel
                  </Link>
                )}

                {isAuthenticated &&
                  (user?.roles?.includes('finance') || user?.roles?.includes('admin')) && (
                    <Link
                      to="/finance"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={cn(
                        'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors',
                        isActivePath('/finance')
                          ? 'bg-emerald-700 text-white'
                          : 'text-slate-800 hover:bg-emerald-50'
                      )}
                    >
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      Dashboard Finance
                    </Link>
                  )}

                {isAuthenticated &&
                  (user?.roles?.includes('moderator') || user?.roles?.includes('admin')) && (
                    <Link
                      to="/moderation"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={cn(
                        'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors',
                        isActivePath('/moderation')
                          ? 'bg-indigo-700 text-white'
                          : 'text-slate-800 hover:bg-indigo-50'
                      )}
                    >
                      <Scale className="w-4 h-4 text-indigo-700" />
                      Panel Moderasi
                    </Link>
                  )}

                {isAuthenticated &&
                  (user?.roles?.includes('anterin_operator') ||
                    user?.roles?.includes('courier') ||
                    user?.roles?.includes('admin')) && (
                    <Link
                      to="/logistics"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={cn(
                        'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors',
                        isActivePath('/logistics')
                          ? 'bg-rose-600 text-white'
                          : 'text-slate-800 hover:bg-rose-50'
                      )}
                    >
                      <Truck className="w-4 h-4 text-rose-600" />
                      Panel AnterIn
                    </Link>
                  )}
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 space-y-3 bg-white">
              {isAuthenticated && (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full py-2.5 px-3 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Keluar dari Akun
                </button>
              )}
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Garansi Pembeli BeliIn 100%</span>
              </div>
            </div>
          </nav>
        </div>
      )}
    </>
  );
};
