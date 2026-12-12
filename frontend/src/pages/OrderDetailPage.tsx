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
  Star,
  RotateCcw,
  Upload,
  MessageSquare,
  XCircle,
} from 'lucide-react';
import { ordersApi } from '../api/orders';
import { reviewsApi } from '../api/reviews';
import { returnsApi, RETURN_REASON_LABELS, RETURN_STATUS_LABELS } from '../api/returns';
import { Order, OrderItem, SellerOrder } from '../types';
import { formatRupiah, formatDate } from '../utils/formatters';
import { compressImageIfNeeded, resolveMediaUrl } from '../utils/media';
import { StatusBadge } from '../components/common/StatusBadge';
import { TrackingTimeline } from '../components/tracking/TrackingTimeline';
import { Button, ConfirmDialog, Modal, Skeleton, useToast, cn } from '../components/ui';

export const OrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Review Modal
  const [reviewItemTarget, setReviewItemTarget] = useState<OrderItem | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewImagePath, setReviewImagePath] = useState<string | null>(null);
  const [uploadingReviewImg, setUploadingReviewImg] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);

  // Return Modal
  const [returnOrderTarget, setReturnOrderTarget] = useState<SellerOrder | null>(null);
  const [returnReasonCode, setReturnReasonCode] = useState('damaged');
  const [returnReasonDetail, setReturnReasonDetail] = useState('');
  const [returnEvidencePath, setReturnEvidencePath] = useState<string | null>(null);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancellingOrder, setCancellingOrder] = useState(false);

  const handleConfirmCancelOrder = async () => {
    if (!order) return;
    setCancellingOrder(true);
    try {
      await ordersApi.cancelOrder(order.id);
      toast.success('Pesanan dibatalkan dan stok produk telah dilepaskan.');
      setCancelConfirmOpen(false);
      await loadDetail();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal membatalkan pesanan.');
    } finally {
      setCancellingOrder(false);
    }
  };

  const loadDetail = async () => {
    if (!id) return;
    try {
      const res = await ordersApi.getOrderDetail(id);
      setOrder(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [id]);

  const handleUploadReviewImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.files?.[0];
    if (!raw) return;
    setUploadingReviewImg(true);
    try {
      const file = await compressImageIfNeeded(raw);
      const res = await reviewsApi.uploadImage(file);
      setReviewImagePath(res.data.path);
      toast.success('Foto ulasan berhasil diunggah.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengunggah foto ulasan.');
    } finally {
      setUploadingReviewImg(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewItemTarget) return;
    setSubmittingReview(true);
    try {
      await reviewsApi.submitReview({
        order_item_id: reviewItemTarget.id,
        rating: reviewRating,
        comment: reviewComment.trim() || undefined,
        images: reviewImagePath ? [reviewImagePath] : [],
      });
      toast.success('Terima kasih! Ulasan produk berhasil dikirim.');
      setReviewItemTarget(null);
      setReviewRating(5);
      setReviewComment('');
      setReviewImagePath(null);
      await loadDetail();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengirim ulasan.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleUploadEvidence = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.files?.[0];
    if (!raw) return;
    setUploadingEvidence(true);
    try {
      const file = await compressImageIfNeeded(raw);
      const res = await returnsApi.uploadEvidence(file);
      setReturnEvidencePath(res.data.path);
      toast.success('Foto bukti retur berhasil diunggah.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengunggah bukti retur.');
    } finally {
      setUploadingEvidence(false);
    }
  };

  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnOrderTarget) return;
    setSubmittingReturn(true);
    try {
      await returnsApi.createReturn({
        seller_order_id: returnOrderTarget.id,
        reason_code: returnReasonCode,
        reason_detail: returnReasonDetail.trim(),
        evidence_image: returnEvidencePath || undefined,
      });
      toast.success('Pengajuan retur & refund berhasil dikirim.');
      setReturnOrderTarget(null);
      setReturnReasonCode('damaged');
      setReturnReasonDetail('');
      setReturnEvidencePath(null);
      await loadDetail();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengajukan retur.');
    } finally {
      setSubmittingReturn(false);
    }
  };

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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate('/orders')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-secondary hover:text-ink-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Kembali ke Pesanan
        </button>
        <div className="flex items-center gap-2">
          {(order.status === 'pending_payment' || order.status === 'pending') && (
            <Button
              type="button"
              variant="danger"
              size="xs"
              leftIcon={<XCircle className="w-3.5 h-3.5" />}
              onClick={() => setCancelConfirmOpen(true)}
            >
              Batalkan Pesanan
            </Button>
          )}
          <StatusBadge type="order" status={order.status} size="md" />
        </div>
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
                  {order.shipping_address.recipient_name ||
                    order.shipping_address.receiver_name ||
                    'Penerima'}
                  {(order.shipping_address.phone || order.shipping_address.phone_number) &&
                    ` (${order.shipping_address.phone || order.shipping_address.phone_number})`}
                </p>
                <p className="text-ink-primary leading-relaxed">
                  {order.shipping_address.address_line ||
                    order.shipping_address.full_address ||
                    '-'}
                </p>
                <p className="text-ink-muted">
                  {[
                    order.shipping_address.village,
                    order.shipping_address.district,
                    order.shipping_address.city,
                    order.shipping_address.province,
                    order.shipping_address.postal_code,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </p>
                {order.shipping_address.latitude !== null &&
                  order.shipping_address.latitude !== undefined &&
                  order.shipping_address.longitude !== null &&
                  order.shipping_address.longitude !== undefined && (
                    <p className="text-[10px] font-mono text-emerald-700 pt-0.5">
                      Titik Peta: {Number(order.shipping_address.latitude).toFixed(5)},{' '}
                      {Number(order.shipping_address.longitude).toFixed(5)}
                    </p>
                  )}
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
                    {formatRupiah(order.service_fee ?? (order as any).service_fee_amount ?? 0)}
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

          {order.seller_orders?.map((so) => {
            const isDelivered =
              so.status === 'delivered' ||
              so.status === 'completed' ||
              so.shipment?.status === 'delivered' ||
              order.status === 'completed' ||
              order.status === 'delivered';
            const returnReq = so.return_request;
            const returnStatusMeta = returnReq
              ? RETURN_STATUS_LABELS[returnReq.status] || {
                  label: returnReq.status,
                  tone: 'bg-slate-100 text-slate-700 border-slate-200',
                }
              : null;

            return (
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
                  <div className="flex items-center gap-2">
                    {isDelivered && !returnReq && (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                        onClick={() => {
                          setReturnOrderTarget(so);
                          setReturnReasonCode('damaged');
                          setReturnReasonDetail('');
                          setReturnEvidencePath(null);
                        }}
                      >
                        Ajukan Retur
                      </Button>
                    )}
                    <StatusBadge type="seller_order" status={so.status} size="sm" />
                  </div>
                </div>

                <div className="space-y-3">
                  {so.items?.map((item: any) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-slate-50/70 border border-slate-100 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs gap-3">
                        <div>
                          <p className="font-bold text-ink-primary">
                            {item.name || item.product_name}
                          </p>
                          <p className="text-[11px] text-ink-secondary">
                            Varian: {item.variant_name} • {item.quantity} ×{' '}
                            {formatRupiah(item.unit_price || item.price)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-bold text-ink-primary">
                            {formatRupiah(item.line_total || item.subtotal)}
                          </span>
                          {isDelivered && !item.review && (
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              leftIcon={<Star className="w-3.5 h-3.5 text-amber-500" />}
                              onClick={() => {
                                setReviewItemTarget(item);
                                setReviewRating(5);
                                setReviewComment('');
                                setReviewImagePath(null);
                              }}
                            >
                              Beri Ulasan
                            </Button>
                          )}
                        </div>
                      </div>

                      {item.review && (
                        <div className="pt-2 border-t border-slate-200/70 space-y-1 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-ink-secondary">
                              Ulasan Anda:
                            </span>
                            <div className="flex items-center gap-0.5">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className={cn(
                                    'w-3 h-3',
                                    s <= item.review.rating
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'text-slate-200'
                                  )}
                                />
                              ))}
                            </div>
                          </div>
                          {item.review.comment && (
                            <p className="text-ink-primary">{item.review.comment}</p>
                          )}
                          {item.review.seller_reply && (
                            <p className="text-[11px] text-brand-700 flex items-center gap-1">
                              <MessageSquare className="w-3 h-3 shrink-0" />
                              Balasan toko: {item.review.seller_reply}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {returnReq && returnStatusMeta && (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-ink-primary flex items-center gap-1.5">
                        <RotateCcw className="w-4 h-4 text-brand-600" />
                        Pengajuan Retur {returnReq.return_number}
                      </span>
                      <span
                        className={cn(
                          'px-2.5 py-0.5 rounded-md border text-[11px] font-bold',
                          returnStatusMeta.tone
                        )}
                      >
                        {returnStatusMeta.label}
                      </span>
                    </div>
                    <p className="text-ink-secondary">
                      Alasan:{' '}
                      <strong className="text-ink-primary">
                        {RETURN_REASON_LABELS[returnReq.reason_code] || returnReq.reason_code}
                      </strong>{' '}
                      — Nominal Refund:{' '}
                      <strong className="text-ink-primary">
                        {formatRupiah(returnReq.refund_amount)}
                      </strong>
                    </p>
                    <p className="text-ink-primary">{returnReq.reason_detail}</p>
                    {returnReq.evidence_image && (
                      <a
                        href={resolveMediaUrl(returnReq.evidence_image)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block text-[11px] font-bold text-brand-600 underline"
                      >
                        Lihat Foto Bukti Retur
                      </a>
                    )}
                    {returnReq.moderator_note && (
                      <p className="text-[11px] text-indigo-800 bg-indigo-50 p-2 rounded-lg border border-indigo-200/80">
                        Verifikasi Moderator: {returnReq.moderator_note}
                      </p>
                    )}
                    {returnReq.seller_note && (
                      <p className="text-[11px] text-ink-secondary bg-white p-2 rounded-lg border border-slate-200/80">
                        Catatan Toko: {returnReq.seller_note}
                      </p>
                    )}
                    {returnReq.finance_note && (
                      <p className="text-[11px] text-emerald-700 bg-emerald-50 p-2 rounded-lg border border-emerald-200/80">
                        Catatan Finance: {returnReq.finance_note}
                      </p>
                    )}
                  </div>
                )}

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
            );
          })}
        </div>
      </div>

      {/* Review Modal */}
      <Modal
        isOpen={!!reviewItemTarget}
        onClose={() => setReviewItemTarget(null)}
        title="Beri Ulasan Produk"
        description={reviewItemTarget?.name || reviewItemTarget?.product_name}
        size="md"
      >
        <form onSubmit={handleSubmitReview} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-primary block">
              Rating Kepuasan
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  className="p-1.5 rounded-lg hover:bg-amber-50 transition-colors"
                  aria-label={`${star} bintang`}
                >
                  <Star
                    className={cn(
                      'w-6 h-6 transition-colors',
                      star <= reviewRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                    )}
                  />
                </button>
              ))}
              <span className="text-xs font-bold text-ink-secondary ml-1">
                {reviewRating} / 5
              </span>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1.5">
              Ulasan Anda
            </label>
            <textarea
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Ceritakan kualitas produk, kesesuaian deskripsi, dan pengemasan..."
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-ink-primary block">
              Foto Produk (Opsional)
            </label>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-ink-primary cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-brand-600" />
                <span>{uploadingReviewImg ? 'Mengunggah...' : 'Pilih Foto'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadReviewImage}
                  disabled={uploadingReviewImg}
                  className="hidden"
                />
              </label>
              {reviewImagePath && (
                <img
                  src={resolveMediaUrl(reviewImagePath)}
                  alt="Preview"
                  className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                />
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="md" onClick={() => setReviewItemTarget(null)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="md" isLoading={submittingReview}>
              Kirim Ulasan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Return / Refund Request Modal */}
      <Modal
        isOpen={!!returnOrderTarget}
        onClose={() => setReturnOrderTarget(null)}
        title="Ajukan Retur & Pengembalian Dana"
        description={`Paket ${returnOrderTarget?.seller_order_number || ''}`}
        size="md"
      >
        <form onSubmit={handleSubmitReturn} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1.5">
              Alasan Pengajuan Retur
            </label>
            <select
              value={returnReasonCode}
              onChange={(e) => setReturnReasonCode(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none"
            >
              {Object.entries(RETURN_REASON_LABELS).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-ink-primary block mb-1.5">
              Detail Kendala (Min. 10 karakter)
            </label>
            <textarea
              rows={3}
              required
              minLength={10}
              value={returnReasonDetail}
              onChange={(e) => setReturnReasonDetail(e.target.value)}
              placeholder="Jelaskan kondisi barang atau kendala yang ditemukan..."
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-ink-primary block">
              Foto Bukti Kendala <span className="text-rose-500">*</span>
            </label>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-ink-primary cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-brand-600" />
                <span>{uploadingEvidence ? 'Mengunggah...' : 'Unggah Bukti'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadEvidence}
                  disabled={uploadingEvidence}
                  className="hidden"
                />
              </label>
              {returnEvidencePath && (
                <img
                  src={resolveMediaUrl(returnEvidencePath)}
                  alt="Bukti retur"
                  className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                />
              )}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-[11px] text-amber-900">
            Alur Retur BeliIn: <strong>Moderator cek standar</strong> → <strong>Persetujuan Toko/Seller</strong> → <strong>Pencairan dana oleh Finance</strong>.
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="md" onClick={() => setReturnOrderTarget(null)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="md" isLoading={submittingReturn}>
              Kirim Pengajuan Retur
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={cancelConfirmOpen}
        onClose={() => setCancelConfirmOpen(false)}
        onConfirm={handleConfirmCancelOrder}
        title="Batalkan Pesanan Ini?"
        description={`Pesanan ${order.order_number} akan dibatalkan dan tagihan pembayaran tidak perlu dibayar.`}
        confirmText="Ya, Batalkan Pesanan"
        tone="danger"
        isLoading={cancellingOrder}
      />
    </div>
  );
};
