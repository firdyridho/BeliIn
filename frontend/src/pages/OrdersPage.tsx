import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Package, Truck, ChevronRight, CreditCard, Search, Star } from 'lucide-react';
import { ordersApi } from '../api/orders';
import { useAuthStore } from '../store/authStore';
import { Order } from '../types';
import { formatRupiah, formatDate } from '../utils/formatters';
import { StatusBadge } from '../components/common/StatusBadge';
import { EmptyState, OrderCardSkeleton, cn } from '../components/ui';

const ORDER_TABS = [
  { key: 'all', label: 'Semua' },
  { key: 'pending_payment', label: 'Menunggu Bayar' },
  { key: 'processing', label: 'Diproses' },
  { key: 'shipped', label: 'Dikirim' },
  { key: 'completed', label: 'Selesai' },
  { key: 'cancelled', label: 'Dibatalkan' },
];

function matchesOrderTab(order: Order, tabKey: string): boolean {
  if (tabKey === 'all') return true;
  const sellerOrders = order.seller_orders || [];
  const allCompleted =
    sellerOrders.length > 0 &&
    sellerOrders.every((so) => ['delivered', 'completed'].includes(so.status));
  const isCompleted = ['completed', 'delivered'].includes(order.status) || allCompleted;
  const hasShipped = sellerOrders.some((so) => ['shipped', 'delivered', 'completed'].includes(so.status));

  switch (tabKey) {
    case 'pending_payment':
      return ['pending', 'pending_payment'].includes(order.status);
    case 'processing':
      return (order.status === 'processing' || order.status === 'paid') && !isCompleted && !hasShipped;
    case 'shipped':
      return !isCompleted && (order.status === 'shipped' || hasShipped);
    case 'completed':
      return isCompleted;
    case 'cancelled':
      return ['cancelled', 'refunded'].includes(order.status);
    default:
      return order.status === tabKey;
  }
}

export const OrdersPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login?redirect=/orders');
      return;
    }

    async function loadOrders() {
      setLoading(true);
      try {
        const res = await ordersApi.getMyOrders();
        setOrders(res.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadOrders();
  }, [isAuthenticated, navigate]);

  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const tab of ORDER_TABS) {
      counts[tab.key] = orders.filter((o) => matchesOrderTab(o, tab.key)).length;
    }
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (!matchesOrderTab(o, activeTab)) return false;
      if (!q) return true;
      const matchOrderNum = o.order_number.toLowerCase().includes(q);
      const matchSeller = o.seller_orders?.some(
        (so) =>
          so.store?.name?.toLowerCase().includes(q) ||
          so.items?.some((it: any) =>
            (it.product_name || it.name || '').toLowerCase().includes(q)
          )
      );
      return matchOrderNum || matchSeller;
    });
  }, [orders, activeTab, searchQuery]);

  return (
    <div className="max-w-5xl mx-auto py-4 sm:py-6 space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-primary tracking-tight">
            Daftar Pesanan Saya
          </h1>
          <p className="text-xs sm:text-sm text-ink-secondary mt-1">
            Pantau progres pesanan dan pengiriman logistik AnterIn Express secara real-time
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari no. pesanan, toko, atau produk..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 transition-all"
          />
        </div>
      </div>

      {/* Tabs Filter with Count Badges */}
      <div className="flex gap-2 overflow-x-auto pb-2 border-b border-slate-200 scrollbar-none">
        {ORDER_TABS.map((tab) => {
          const count = tabCounts[tab.key] || 0;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all',
                isActive
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'text-ink-secondary hover:bg-slate-100 hover:text-ink-primary'
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'px-1.5 py-0.5 rounded-full text-[10px] font-bold',
                  isActive ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-slate-600'
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <OrderCardSkeleton key={n} />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          icon={<Package className="w-7 h-7 text-brand-600" />}
          title="Tidak ada pesanan yang sesuai"
          description={
            searchQuery
              ? 'Coba ubah kata kunci pencarian atau pilih tab status pesanan lain.'
              : 'Pesanan yang kamu buat akan otomatis tercatat di sini.'
          }
          action={
            <Link
              to="/catalog"
              className="px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-semibold transition-colors"
            >
              Mulai Belanja
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const isPendingPayment = order.status === 'pending';

            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-card space-y-4 p-5 hover:border-brand-200 hover:shadow-soft transition-all"
              >
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                      <Package className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-ink-primary font-mono">
                          {order.order_number}
                        </span>
                        <StatusBadge type="order" status={order.status} />
                      </div>
                      <span className="text-[11px] text-ink-secondary">
                        {formatDate(order.created_at)}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-[11px] text-ink-secondary block">Total Tagihan</span>
                    <span className="text-sm font-extrabold text-brand-700">
                      {formatRupiah(order.total_amount)}
                    </span>
                  </div>
                </div>

                {/* Seller Orders Breakdown */}
                <div className="space-y-3 pl-2 sm:pl-4 border-l-2 border-slate-100">
                  {order.seller_orders?.map((so) => (
                    <div
                      key={so.id}
                      className="bg-surface-bg p-3.5 rounded-xl border border-slate-100 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-ink-primary">
                            {so.store?.name}
                          </span>
                          <StatusBadge type="seller_order" status={so.status} size="sm" />
                        </div>
                        <span className="text-xs font-bold text-ink-primary">
                          {formatRupiah(so.total_amount)}
                        </span>
                      </div>

                      <div className="text-xs text-ink-secondary space-y-1">
                        {so.items?.map((item: any) => (
                          <div key={item.id} className="flex justify-between text-[11px] gap-2">
                            <span className="truncate">
                              {item.product_name || item.name} ({item.variant_name}) × {item.quantity}
                            </span>
                            <span className="font-semibold text-ink-primary shrink-0">
                              {formatRupiah(item.subtotal || item.line_total)}
                            </span>
                          </div>
                        ))}
                      </div>

                      {so.shipment && (
                        <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex flex-wrap items-center gap-1.5 text-anterin-700 font-medium">
                            <Truck className="w-3.5 h-3.5 text-anterin-500" />
                            <span>
                              Resi AnterIn: <strong className="font-mono">{so.shipment.tracking_number}</strong>
                            </span>
                            <StatusBadge type="shipment" status={so.shipment.status} size="sm" />
                          </div>
                          <Link
                            to={`/tracking?tracking_number=${so.shipment.tracking_number}`}
                            className="font-bold text-brand-600 hover:underline flex items-center gap-0.5"
                          >
                            Lacak Resi &rarr;
                          </Link>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Actions Footer */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-ink-secondary">Pembayaran:</span>
                    <StatusBadge
                      type="payment"
                      status={order.payment?.status || 'pending'}
                      size="sm"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    {isPendingPayment && order.payment?.payment_reference && (
                      <Link
                        to={`/payment/${order.payment.payment_reference}`}
                        className="px-4 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Bayar Sekarang</span>
                      </Link>
                    )}
                    {matchesOrderTab(order, 'completed') &&
                      order.seller_orders?.some((so) =>
                        so.items?.some((it: any) => !it.review)
                      ) && (
                        <Link
                          to={`/orders/${order.id}`}
                          className="px-3.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                          <span>Beri Rating &amp; Ulasan</span>
                        </Link>
                      )}
                    <Link
                      to={`/orders/${order.id}`}
                      className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-ink-primary rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors"
                    >
                      <span>Detail Pesanan</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
