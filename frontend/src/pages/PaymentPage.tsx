import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  CreditCard,
  QrCode,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { paymentApi } from '../api/payment';
import { Payment } from '../types';
import { formatRupiah, formatDate } from '../utils/formatters';
import { Button, Skeleton, useToast, cn } from '../components/ui';

export const PaymentPage: React.FC = () => {
  const { paymentReference } = useParams<{ paymentReference: string }>();
  const toast = useToast();

  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [settled, setSettled] = useState(false);
  const [timeLeft, setTimeLeft] = useState<string>('--:--');
  const [activeTab, setActiveTab] = useState<'qris' | 'va'>('qris');
  const [snapReady, setSnapReady] = useState(false);
  const [snapEmbedded, setSnapEmbedded] = useState(false);

  const computeTimeLeft = (expiresAt?: string | null): string => {
    if (!expiresAt) return '--:--';
    const diff = new Date(expiresAt).getTime() - Date.now();
    if (diff <= 0) return '00:00 (Kedaluwarsa)';
    const totalSecs = Math.floor(diff / 1000);
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  useEffect(() => {
    if (payment?.provider !== 'midtrans' || !payment.midtrans_snap_url || !payment.midtrans_client_key) {
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>('script[data-midtrans-snap="true"]');
    if (existing) {
      setSnapReady(true);
      return;
    }
    const script = document.createElement('script');
    script.src = payment.midtrans_snap_url;
    script.setAttribute('data-client-key', payment.midtrans_client_key);
    script.setAttribute('data-midtrans-snap', 'true');
    script.onload = () => setSnapReady(true);
    document.body.appendChild(script);
  }, [payment?.provider, payment?.midtrans_snap_url, payment?.midtrans_client_key]);

  useEffect(() => {
    async function loadPayment() {
      if (!paymentReference) return;
      try {
        const res = await paymentApi.getPayment(paymentReference);
        setPayment(res.data);
        setTimeLeft(computeTimeLeft(res.data?.expires_at));
        if (res.data?.status === 'settled' || (res.data?.status as string) === 'paid') {
          setSettled(true);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadPayment();
  }, [paymentReference]);

  useEffect(() => {
    if (!payment?.expires_at || settled) return;

    setTimeLeft(computeTimeLeft(payment.expires_at));
    const interval = setInterval(() => {
      const next = computeTimeLeft(payment.expires_at);
      setTimeLeft(next);
      if (next.includes('Kedaluwarsa')) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [payment?.expires_at, settled]);

  useEffect(() => {
    if (
      !snapReady ||
      settled ||
      snapEmbedded ||
      payment?.provider !== 'midtrans' ||
      !payment?.snap_token
    ) {
      return;
    }

    const snap = (window as any).snap;
    const container = document.getElementById('midtrans-snap-embed');
    if (snap && typeof snap.embed === 'function' && container) {
      container.innerHTML = '';
      setSnapEmbedded(true);
      try {
        snap.embed(payment.snap_token, {
          embedId: 'midtrans-snap-embed',
          onSuccess: () => handleSyncMidtrans(),
          onPending: () => handleSyncMidtrans(),
          onError: () => toast.error('Pembayaran Midtrans gagal atau dibatalkan.'),
          onClose: () => handleSyncMidtrans(),
        });
      } catch {
        setSnapEmbedded(false);
      }
    }
  }, [snapReady, settled, snapEmbedded, payment?.provider, payment?.snap_token]);

  useEffect(() => {
    if (settled || payment?.provider !== 'midtrans' || !paymentReference) return;
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        paymentApi
          .syncStatus(paymentReference)
          .then((res) => {
            if (res.data?.status === 'settled' || (res.data?.status as string) === 'paid') {
              setPayment(res.data);
              setSettled(true);
              toast.success('Pembayaran Midtrans telah terkonfirmasi lunas!', 'Pembayaran Lunas');
            }
          })
          .catch(() => {});
      }
    }, 5000);
    return () => window.clearInterval(poll);
  }, [settled, payment?.provider, paymentReference, toast]);

  const handleSyncMidtrans = async () => {
    if (!paymentReference) return;
    setProcessing(true);
    try {
      const res = await paymentApi.syncStatus(paymentReference);
      setPayment(res.data);
      if (res.data?.status === 'settled') {
        setSettled(true);
        toast.success('Pembayaran Midtrans telah terkonfirmasi lunas!', 'Pembayaran Lunas');
      } else {
        toast.info('Status pembayaran masih menunggu pelunasan di Midtrans.');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menyinkronkan status Midtrans.');
    } finally {
      setProcessing(false);
    }
  };

  const handleOpenMidtransSnap = () => {
    const snap = (window as any).snap;
    if (snap && payment?.snap_token) {
      snap.pay(payment.snap_token, {
        onSuccess: () => {
          handleSyncMidtrans();
        },
        onPending: () => {
          toast.info('Silakan selesaikan pembayaran sesuai instruksi Midtrans.');
          handleSyncMidtrans();
        },
        onError: () => {
          toast.error('Pembayaran Midtrans gagal atau dibatalkan.');
        },
        onClose: () => {
          handleSyncMidtrans();
        },
      });
      return;
    }
    if (payment?.checkout_url) {
      window.open(payment.checkout_url, '_blank', 'noopener,noreferrer');
    } else {
      toast.error('Popup Midtrans Snap belum siap, coba beberapa detik lagi.');
    }
  };

  const handleSimulatePayment = async () => {
    if (!paymentReference) return;
    setProcessing(true);
    try {
      await paymentApi.simulateWebhook({
        payment_reference: paymentReference,
        action: 'settle',
      });
      setSettled(true);
      const res = await paymentApi.getPayment(paymentReference);
      setPayment(res.data);
      toast.success('Pembayaran berhasil dikonfirmasi!', 'Pembayaran Lunas');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memproses simulasi pembayaran.');
    } finally {
      setProcessing(false);
    }
  };

  const handleCopyVa = () => {
    if (payment?.va_number) {
      navigator.clipboard.writeText(payment.va_number);
      setCopied(true);
      toast.success('Nomor Virtual Account disalin.');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) {
    return (
      <div className="max-w-xl mx-auto py-12 px-4 space-y-4">
        <Skeleton className="h-8 w-56 mx-auto" />
        <Skeleton className="h-80 w-full rounded-3xl" />
      </div>
    );
  }

  if (!payment) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center">
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-2" />
        <h2 className="text-lg font-bold text-ink-primary">Tagihan Pembayaran Tidak Ditemukan</h2>
        <Link to="/" className="mt-4 inline-block text-xs font-bold text-brand-600 underline">
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto py-6 sm:py-8 px-4 space-y-6 pb-20">
      <div className="text-center space-y-1.5">
        <h1 className="text-2xl font-extrabold text-ink-primary tracking-tight">
          {settled ? 'Pembayaran Berhasil!' : 'Selesaikan Pembayaran'}
        </h1>
        <p className="text-xs text-ink-secondary">
          Ref:{' '}
          <span className="font-mono font-bold text-ink-primary">{payment.payment_reference}</span>
        </p>
      </div>

      {settled ? (
        <div className="bg-white rounded-3xl border border-emerald-200 p-8 shadow-soft text-center space-y-6 animate-scale-in">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div className="space-y-1">
            <h3 className="text-lg font-bold text-ink-primary">Transaksi Telah Lunas</h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Stok produk telah berhasil dikomit dan pesanan diteruskan ke toko penjual untuk diproses.
            </p>
          </div>

          <div className="p-4 bg-surface-bg rounded-2xl border border-slate-100 text-xs space-y-2.5">
            <div className="flex justify-between">
              <span className="text-ink-secondary">Total Dibayar</span>
              <strong className="text-ink-primary">{formatRupiah(payment.amount)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">Waktu Bayar</span>
              <strong className="text-ink-primary">
                {formatDate(payment.paid_at || new Date().toISOString())}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">Metode</span>
              <strong className="text-ink-primary">{payment.channel || 'QRIS / VA'}</strong>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <Link
              to="/orders"
              className="flex-1 py-3 px-4 bg-brand-600 hover:bg-brand-700 text-white rounded-2xl font-bold text-xs shadow-md transition-all flex items-center justify-center gap-1.5"
            >
              <span>Lihat Daftar Pesanan</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/"
              className="py-3 px-4 bg-slate-100 hover:bg-slate-200 text-ink-primary rounded-2xl font-bold text-xs transition-all"
            >
              Belanja Lagi
            </Link>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-card space-y-6">
          {/* Amount & Timer */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <span className="text-xs text-ink-secondary block">Total Tagihan</span>
              <span className="text-2xl font-black text-brand-700">
                {formatRupiah(payment.amount)}
              </span>
            </div>

            <div className="text-right">
              <span className="text-[11px] text-ink-secondary flex items-center gap-1 justify-end">
                <Clock className="w-3.5 h-3.5 text-amber-500" /> Sisa Waktu Bayar
              </span>
              <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded-lg bg-rose-50 border border-rose-200 text-sm font-mono font-bold text-rose-600">
                {timeLeft}
              </span>
            </div>
          </div>

          {/* Midtrans Snap Gateway Section OR COD OR Simulated QRIS/VA */}
          {payment.provider === 'cod' ? (
            <div className="p-6 bg-emerald-50/70 rounded-2xl border border-emerald-200 space-y-3 text-center animate-fade-in">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase tracking-wider">
                COD (Bayar di Tempat)
              </span>
              <h3 className="text-base font-extrabold text-ink-primary">
                Pesanan COD Dikonfirmasi!
              </h3>
              <p className="text-xs text-ink-secondary max-w-md mx-auto leading-relaxed">
                Penjual sedang menyiapkan paket Anda. Siapkan uang tunai sebesar{' '}
                <strong className="text-ink-primary">{formatRupiah(payment.amount)}</strong> untuk dibayarkan ke kurir AnterIn saat paket tiba.
              </p>
              <Link to={`/orders/${payment.order_id}`} className="inline-block pt-2">
                <Button variant="primary" size="md">
                  Pantau Status Pesanan
                </Button>
              </Link>
            </div>
          ) : payment.provider === 'midtrans' ? (
            <div className="p-4 sm:p-5 bg-gradient-to-br from-brand-50/70 to-slate-50 rounded-2xl border border-brand-200 space-y-4 animate-fade-in">
              <div className="text-center space-y-1">
                <span className="px-2.5 py-0.5 rounded-full bg-brand-100 text-brand-800 text-[10px] font-bold uppercase tracking-wider">
                  Midtrans Payment Gateway
                </span>
                <h3 className="text-sm font-extrabold text-ink-primary pt-1">
                  Selesaikan Pembayaran di Bawah Ini
                </h3>
                <p className="text-[11px] text-ink-secondary">
                  Pilih metode pembayaran Midtrans langsung di halaman ini tanpa berpindah situs. Status otomatis terverifikasi.
                </p>
              </div>

              <div
                id="midtrans-snap-embed"
                className="w-full min-h-[380px] rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center"
              >
                {!snapReady && (
                  <p className="text-xs text-ink-secondary p-6">Memuat form pembayaran Midtrans...</p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <Button
                  variant="primary"
                  size="md"
                  fullWidth
                  onClick={handleOpenMidtransSnap}
                  disabled={!snapReady && !payment.checkout_url}
                  leftIcon={<CreditCard className="w-4 h-4" />}
                >
                  Buka Popup Midtrans
                </Button>
                <Button
                  variant="outline"
                  size="md"
                  isLoading={processing}
                  onClick={handleSyncMidtrans}
                  leftIcon={<RefreshCw className="w-4 h-4" />}
                >
                  Cek Status
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* Interactive Method Tabs */}
              {payment.va_number && (
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-surface-bg border border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setActiveTab('qris')}
                    className={cn(
                      'py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5',
                      activeTab === 'qris'
                        ? 'bg-white text-brand-700 shadow-2xs'
                        : 'text-ink-secondary hover:text-ink-primary'
                    )}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    QRIS Instan
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('va')}
                    className={cn(
                      'py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5',
                      activeTab === 'va'
                        ? 'bg-white text-brand-700 shadow-2xs'
                        : 'text-ink-secondary hover:text-ink-primary'
                    )}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    Virtual Account
                  </button>
                </div>
              )}

              {/* Method Body */}
              {activeTab === 'qris' ? (
                <div className="p-5 bg-surface-bg rounded-2xl border border-slate-200/80 space-y-4 text-center animate-fade-in">
                  <div className="flex items-center justify-center gap-2 text-xs font-bold text-ink-primary">
                    <QrCode className="w-4 h-4 text-brand-600" />
                    <span>Pindai QRIS (Semua E-Wallet &amp; Mobile Banking)</span>
                  </div>

                  <div className="inline-block p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                        payment.qr_code || `BELIIN-PAY-${payment.payment_reference}`
                      )}`}
                      alt="QRIS Payment"
                      className="w-44 h-44 object-contain mx-auto"
                    />
                  </div>
                  <p className="text-[11px] text-ink-secondary">
                    Mendukung GoPay, OVO, DANA, ShopeePay, dan seluruh Mobile Banking QRIS.
                  </p>
                </div>
              ) : (
                <div className="p-5 bg-surface-bg rounded-2xl border border-slate-200/80 space-y-4 text-center animate-fade-in">
                  <span className="text-xs font-bold text-ink-primary block">
                    Transfer ke Nomor Virtual Account
                  </span>
                  <div className="flex items-center justify-center gap-2">
                    <code className="text-base sm:text-lg font-mono font-extrabold text-ink-primary bg-white px-4 py-2 rounded-xl border border-slate-200">
                      {payment.va_number}
                    </code>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCopyVa}
                      leftIcon={
                        copied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )
                      }
                    >
                      {copied ? 'Tersalin' : 'Salin'}
                    </Button>
                  </div>
                  <p className="text-[11px] text-ink-secondary">
                    Pembayaran diverifikasi otomatis sesaat setelah transfer berhasil.
                  </p>
                </div>
              )}

              {/* Sandbox Simulation Card */}
              <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                  <CreditCard className="w-4 h-4 text-amber-700" />
                  <span>Simulasi Pembayaran (Sandbox Gateway)</span>
                </div>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  Klik tombol di bawah ini untuk mensimulasikan notifikasi webhook pembayaran lunas seketika dari payment gateway.
                </p>
                <Button
                  variant="primary"
                  size="md"
                  fullWidth
                  isLoading={processing}
                  loadingText="Menjalankan Webhook..."
                  onClick={handleSimulatePayment}
                  leftIcon={<CheckCircle2 className="w-4 h-4" />}
                  className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
                >
                  Bayar Sekarang (Simulasi Lunas)
                </Button>
              </div>
            </>
          )}

          <div className="pt-1 flex items-center justify-center gap-1.5 text-[11px] text-ink-secondary">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Koneksi terenkripsi &amp; transaksi terjamin aman 100%</span>
          </div>
        </div>
      )}
    </div>
  );
};
