import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, LayoutGrid, ShoppingCart, Package, Truck, ArrowUp } from 'lucide-react';
import { useCartStore } from '../../store/cartStore';
import { cn } from '../ui';

/**
 * Sticky bottom navigation bar on mobile screens for quick marketplace navigation.
 */
export const MobileBottomNav: React.FC = () => {
  const location = useLocation();
  const { itemCount } = useCartStore();

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  // Hide bottom bar on ProductDetailPage where sticky Buy Now CTA sits, or Auth pages
  const hideOnRoutes = ['/login', '/register'];
  const isProductDetail = location.pathname.startsWith('/products/');
  if (hideOnRoutes.includes(location.pathname) || isProductDetail) {
    return null;
  }

  const navItems = [
    { to: '/', label: 'Beranda', icon: Home },
    { to: '/catalog', label: 'Katalog', icon: LayoutGrid },
    { to: '/cart', label: 'Keranjang', icon: ShoppingCart, badge: itemCount },
    { to: '/orders', label: 'Pesanan', icon: Package },
    { to: '/tracking', label: 'Lacak', icon: Truck, accent: 'anterin' as const },
  ];

  return (
    <nav
      aria-label="Navigasi cepat mobile"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-elevated px-2 py-1.5"
    >
      <div className="grid grid-cols-5 gap-1">
        {navItems.map((item) => {
          const active = isActive(item.to);
          const Icon = item.icon;
          const activeText =
            item.accent === 'anterin' ? 'text-anterin-600' : 'text-brand-600';
          const activeBg =
            item.accent === 'anterin' ? 'bg-anterin-50' : 'bg-brand-50';

          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                'relative flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-semibold transition-colors',
                active ? activeText : 'text-ink-secondary hover:text-ink-primary'
              )}
            >
              <span
                className={cn(
                  'relative flex items-center justify-center w-8 h-6 rounded-lg transition-colors',
                  active && activeBg
                )}
              >
                <Icon className="w-4 h-4" />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center border border-white">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>
              <span className="mt-0.5 truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

/**
 * Floating back-to-top button appearing after scrolling down.
 */
export const ScrollToTopButton: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 360);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Kembali ke atas"
      className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-30 w-10 h-10 rounded-full bg-white/95 backdrop-blur-md border border-slate-200 shadow-elevated text-ink-primary hover:text-brand-600 hover:border-brand-300 hover:-translate-y-0.5 transition-all flex items-center justify-center animate-scale-in"
    >
      <ArrowUp className="w-4 h-4" />
    </button>
  );
};
