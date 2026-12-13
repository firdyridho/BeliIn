import React, { useEffect, useState } from 'react';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import {
  financeApi,
  FinanceLedgerItem,
  FinanceOverviewResponse,
  FinancePayoutItem,
} from '../api/finance';
import { ReturnRequestItem } from '../types';
import { useAuthStore } from '../store/authStore';
import { FinanceLayout, FinanceSection } from '../components/finance/FinanceLayout';
import { FinanceOverviewSection } from '../components/finance/FinanceOverviewSection';
import { FinancePoliciesSection } from '../components/finance/FinancePoliciesSection';
import { FinanceCommissionFormPage } from '../components/finance/FinanceCommissionFormPage';
import { FinanceReturnsSection } from '../components/finance/FinanceReturnsSection';
import { FinanceReturnDetailPage } from '../components/finance/FinanceReturnDetailPage';
import { FinancePayoutsSection } from '../components/finance/FinancePayoutsSection';
import { FinancePayoutDetailPage } from '../components/finance/FinancePayoutDetailPage';
import { FinanceReconciliationSection } from '../components/finance/FinanceReconciliationSection';
import { FinanceAdjustmentFormPage } from '../components/finance/FinanceAdjustmentFormPage';
import { FinanceReportsSection } from '../components/finance/FinanceReportsSection';
import { InternalCommsPanel } from '../components/common/InternalCommsPanel';
import { Skeleton } from '../components/ui';

const SECTION_ROUTE_MAP: Record<FinanceSection, string> = {
  overview: '/finance',
  policies: '/finance/policies',
  returns: '/finance/returns',
  payouts: '/finance/payouts',
  reconciliation: '/finance/reconciliation',
  reports: '/finance/reports',
  internal_comms: '/finance/internal-comms',
};

function resolveActiveSection(pathname: string): FinanceSection {
  if (pathname.startsWith('/finance/policies')) return 'policies';
  if (pathname.startsWith('/finance/returns')) return 'returns';
  if (pathname.startsWith('/finance/payouts')) return 'payouts';
  if (pathname.startsWith('/finance/reconciliation')) return 'reconciliation';
  if (pathname.startsWith('/finance/reports')) return 'reports';
  if (pathname.startsWith('/finance/internal-comms')) return 'internal_comms';
  return 'overview';
}

export const FinanceDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { isAuthenticated, user, logout } = useAuthStore();

  const hasAccess = !!(
    user?.roles?.includes('finance') || user?.roles?.includes('admin')
  );

  const activeSection = resolveActiveSection(pathname);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState<FinanceOverviewResponse | null>(null);
  const [returnsList, setReturnsList] = useState<ReturnRequestItem[]>([]);
  const [ledgerList, setLedgerList] = useState<FinanceLedgerItem[]>([]);
  const [payoutsList, setPayoutsList] = useState<FinancePayoutItem[]>([]);

  const loadFinanceData = async () => {
    setLoading(true);
    try {
      const [ovRes, retRes, ledRes, payRes] = await Promise.allSettled([
        financeApi.getOverview(),
        financeApi.getReturns(),
        financeApi.getLedger(),
        financeApi.getPayouts(),
      ]);

      if (ovRes.status === 'fulfilled') setOverview(ovRes.value.data);
      if (retRes.status === 'fulfilled') setReturnsList(retRes.value.data || []);
      if (ledRes.status === 'fulfilled') setLedgerList(ledRes.value.data || []);
      if (payRes.status === 'fulfilled') setPayoutsList(payRes.value.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login?redirect=/finance');
      return;
    }
    if (!hasAccess) {
      setLoading(false);
      return;
    }
    loadFinanceData();
  }, [isAuthenticated, hasAccess, navigate]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleSelectSection = (section: FinanceSection) => {
    setSearchQuery('');
    navigate(SECTION_ROUTE_MAP[section]);
  };

  if (!isAuthenticated) return null;

  if (!hasAccess) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-extrabold text-ink-primary">Akses Khusus Tim Finance</h2>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Dashboard Finance Platform hanya dapat diakses oleh akun dengan role{' '}
            <strong>Finance</strong> atau <strong>Admin</strong>.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link
              to="/"
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-ink-primary hover:bg-slate-50"
            >
              Ke Beranda
            </Link>
            <Link
              to="/login"
              className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
            >
              Ganti Akun
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const summary = overview?.summary;
  const hideSearch =
    pathname.includes('/commission/') ||
    pathname.includes('/adjustments/') ||
    pathname.startsWith('/finance/reports') ||
    /\/finance\/(returns|payouts)\/\d+/.test(pathname);

  return (
    <FinanceLayout
      activeSection={activeSection}
      onSelectSection={handleSelectSection}
      user={user}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      pendingReturnsCount={summary?.pending_returns_count || 0}
      pendingPayoutsCount={summary?.pending_payouts_count || 0}
      hideSearch={hideSearch}
      onLogout={handleLogout}
    >
      {loading && pathname === '/finance' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Skeleton key={n} className="h-28 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      ) : (
        <Routes>
          <Route index element={<FinanceOverviewSection overview={overview} />} />
          <Route
            path="policies"
            element={<FinancePoliciesSection searchQuery={searchQuery} />}
          />
          <Route path="policies/commission/new" element={<FinanceCommissionFormPage />} />
          <Route path="policies/commission/:id/edit" element={<FinanceCommissionFormPage />} />
          <Route
            path="returns"
            element={
              <FinanceReturnsSection returnsList={returnsList} searchQuery={searchQuery} />
            }
          />
          <Route
            path="returns/:id"
            element={<FinanceReturnDetailPage onUpdated={loadFinanceData} />}
          />
          <Route
            path="payouts"
            element={
              <FinancePayoutsSection payoutsList={payoutsList} searchQuery={searchQuery} />
            }
          />
          <Route
            path="payouts/:id"
            element={<FinancePayoutDetailPage onUpdated={loadFinanceData} />}
          />
          <Route
            path="reconciliation"
            element={
              <FinanceReconciliationSection
                ledgerList={ledgerList}
                searchQuery={searchQuery}
                onRefreshAll={loadFinanceData}
              />
            }
          />
          <Route
            path="reconciliation/adjustments/new"
            element={<FinanceAdjustmentFormPage onCreated={loadFinanceData} />}
          />
          <Route path="reports" element={<FinanceReportsSection />} />
          <Route path="internal-comms" element={<InternalCommsPanel />} />
          <Route path="*" element={<FinanceOverviewSection overview={overview} />} />
        </Routes>
      )}
    </FinanceLayout>
  );
};
