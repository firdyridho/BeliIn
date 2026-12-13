import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { MobileBottomNav, ScrollToTopButton } from './components/common/MobileBottomNav';
import { ToastProvider } from './components/ui';
import { useAuthStore } from './store/authStore';
import { HomePage } from './pages/HomePage';
import { CatalogPage } from './pages/CatalogPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { PaymentPage } from './pages/PaymentPage';
import { OrdersPage } from './pages/OrdersPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { TrackingPage } from './pages/TrackingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { SellerDashboardPage } from './pages/SellerDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { LogisticsDashboardPage } from './pages/LogisticsDashboardPage';
import { FinanceDashboardPage } from './pages/FinanceDashboardPage';
import { ModerationDashboardPage } from './pages/ModerationDashboardPage';
import { StoreDetailPage } from './pages/StoreDetailPage';
import { ProfilePage } from './pages/ProfilePage';
import { ChatPage } from './pages/ChatPage';
import { HelpCenterPage } from './pages/HelpCenterPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { chatApi } from './api/chat';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const ScrollManager: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
};

const AppShell: React.FC = () => {
  const { pathname } = useLocation();
  const hydrateSession = useAuthStore((s) => s.hydrateSession);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const runPulse = () => {
      if (document.visibilityState === 'visible') {
        chatApi
          .pulse()
          .then((res) => {
            window.dispatchEvent(new CustomEvent('beliin:pulse', { detail: res.data }));
          })
          .catch(() => {});
      }
    };
    runPulse();
    const timer = window.setInterval(runPulse, 8000);
    return () => window.clearInterval(timer);
  }, [isAuthenticated]);
  const isStandaloneRoute =
    pathname.startsWith('/seller') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/logistics') ||
    pathname.startsWith('/finance') ||
    pathname.startsWith('/moderation') ||
    pathname === '/login' ||
    pathname === '/register';

  if (isStandaloneRoute) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/seller/dashboard" element={<SellerDashboardPage />} />
        <Route path="/seller/*" element={<SellerDashboardPage />} />
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/admin/*" element={<AdminDashboardPage />} />
        <Route path="/logistics" element={<LogisticsDashboardPage />} />
        <Route path="/logistics/*" element={<LogisticsDashboardPage />} />
        <Route path="/finance" element={<FinanceDashboardPage />} />
        <Route path="/finance/*" element={<FinanceDashboardPage />} />
        <Route path="/moderation" element={<ModerationDashboardPage />} />
        <Route path="/moderation/*" element={<ModerationDashboardPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-surface-bg text-ink-primary font-sans antialiased selection:bg-brand-600 selection:text-white">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 pb-24 md:pb-8">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/products/:idOrSlug" element={<ProductDetailPage />} />
          <Route path="/stores/:slug" element={<StoreDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/payment/:paymentReference" element={<PaymentPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:id" element={<OrderDetailPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/help" element={<HelpCenterPage />} />
          <Route path="/tracking" element={<TrackingPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
      <MobileBottomNav />
      <ScrollToTopButton />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <ScrollManager />
          <AppShell />
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
};

export default App;
