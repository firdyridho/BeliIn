import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  CreditCard,
  Truck,
  Store,
  ExternalLink,
  Copy,
  Check,
} from 'lucide-react';
import { ordersApi } from '../api/orders';
import { Order } from '../types';
import { formatRupiah, formatDate } from '../utils/formatters';
import { StatusBadge } from '../components/common/StatusBadge';
import { TrackingTimeline } from '../components/tracking/TrackingTimeline';
import { Skeleton, useToast } from '../components/ui';

export const OrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function loadDetail() {
      if (!id) return;
      try {
        const res = await ordersApi.getOrderDetail(id);
        setOrder(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadDetail();
  }, [id]);

  const handleCopyOrderNumber = () => {
    if (!order?.order_number) return;
    navigator.clipboard.writeText(order.order_number);
    setCopied(true);
    toast.success(`Nomor pesanan ${order.order_number} disalin.`);
    window.setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto py-8 space-y-6">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-72 w-full rounded-3xl" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center">
        <h2 className="text-lg font-bold text-ink-primary">Pesanan Tidak Ditemukan</h2>
        <Link to="/orders" className="mt-4 inline-block text-xs font-bold text-brand-600 underline">
          Kembali ke Daftar Pesanan
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto py-4 sm:py-6 space-y-6 pb-20">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/orders')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-secondary hover:text-ink-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Kembali ke Pesanan
        </button>
        <StatusBadge type="order" status={order.status} size="md" />
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-8 shadow-card space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <span className="text-xs text-ink-secondary block">Nomor Pesanan</span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-lg font-mono font-extrabold text-ink-primary">
                {order.order_number}
              </span>
              <button
                type="button"
                onClick={handleCopyOrderNumber}
                aria-label="Salin nomor pesanan"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-ink-secondary transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
          <div>
            <span className="text-xs text-ink-secondary block">Waktu Pemesanan</span>
            <span className="text-xs font-semibold text-ink-primary">
              {formatDate(order.created_at)}
            </span>
          </div>
          <div>
            <span className="text-xs text-ink-secondary block">Total Tagihan</span>
            <span className="text-xl font-black text-brand-700">
              {formatRupiah(order.total_amount)}
            </span>
          </div>
        </div>

        {/* Address & Payment Info Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="p-4 bg-surface-bg rounded-2xl border border-slate-100 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-ink-primary">
              <MapPin className="w-4 h-4 text-brand-600" />
              <span>Alamat Pengiriman</span>
            </div>
            {order.shipping_address ? (
              <div className="text-xs text-ink-secondary space-y-1">
                <p className="font-bold text-ink-primary">
                  {order.shipping_address.receiver_name} ({order.shipping_address.phone_number})
                </p>
                <p>{order.shipping_address.full_address}</p>
                <p className="text-ink-muted">
                  Kota {order.shipping_address.city}, {order.shipping_address.postal_code}
                </p>
              </div>
            ) : (
              <p className="text-xs text-ink-secondary">Informasi alamat tersimpan pada rincian pengiriman.</p>
            )}
          </div>

          <div className="p-4 bg-surface-bg rounded-2xl border border-slate-100 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-ink-primary">
                <CreditCard className="w-4 h-4 text-emerald-600" />
                <span>Informasi Pembayaran</span>
              </div>
              <StatusBadge type="payment" status={order.payment?.status || 'pending'} size="sm" />
            </div>

            {order.payment ? (
              <div className="text-xs text-ink-secondary space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span>Ref Pembayaran:</span>
                  <code className="font-mono font-semibold text-ink-primary">
                    {order.payment.payment_reference}
                  </code>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Metode:</span>
                  <span className="font-semibold text-ink-primary">
                    {order.payment.channel || 'QRIS / Virtual Account'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Biaya Layanan:</span>
                  <span className="font-semibold text-ink-primary">
                    {formatRupiah(order.service_fee)}
                  </span>
                </div>
                {order.payment.status === 'pending' && (
                  <div className="pt-2">
                    <Link
                      to={`/payment/${order.payment.payment_reference}`}
                      className="w-full py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold block text-center transition-colors"
                    >
                      Bayar Tagihan Sekarang
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-ink-secondary">Belum ada record pembayaran.</p>
            )}
          </div>
        </div>

        {/* Multi-Seller Orders Breakdown */}
        <div className="space-y-5 pt-2">
          <h3 className="text-sm font-bold text-ink-primary">Rincian Paket &amp; Pengiriman</h3>

          {order.seller_orders?.map((so) => (
            <div
              key={so.id}
              className="border border-slate-200 rounded-2xl overflow-hidden space-y-4 p-5 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-2">
                  <Store className="w-4 h-4 text-brand-600" />
                  <span className="text-xs font-bold text-ink-primary">{so.store?.name}</span>
                  <span className="text-[11px] text-ink-secondary">({so.store?.city})</span>
                  <span className="text-[11px] font-mono text-ink-muted">
                    • {so.seller_order_number}
                  </span>
                </div>
                <StatusBadge type="seller_order" status={so.status} size="sm" />
              </div>

              <div className="space-y-3">
                {so.items?.map((item: any) => (
                  <div key={item.id} className="flex items-center justify-between text-xs gap-3">
                    <div>
                      <p className="font-bold text-ink-primary">
                        {item.name || item.product_name}
                      </p>
                      <p className="text-[11px] text-ink-secondary">
                        Varian: {item.variant_name} • {item.quantity} ×{' '}
                        {formatRupiah(item.unit_price || item.price)}
                      </p>
                    </div>
                    <span className="font-bold text-ink-primary shrink-0">
                      {formatRupiah(item.line_total || item.subtotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-between text-xs text-ink-secondary">
                <span>Ongkos Kirim Toko:</span>
                <span className="font-bold text-ink-primary">{formatRupiah(so.shipping_cost)}</span>
              </div>

              {so.shipment && (
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink-primary flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-anterin-600" />
                      Status Pengiriman AnterIn Express
                    </span>
                    <Link
                      to={`/tracking?tracking_number=${so.shipment.tracking_number}`}
                      className="text-xs font-bold text-brand-600 hover:underline inline-flex items-center gap-1"
                    >
                      <span>Buka di Halaman Pelacakan</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                  <TrackingTimeline shipment={so.shipment} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
