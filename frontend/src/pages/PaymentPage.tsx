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
  Zap,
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
  const [timeLeft, setTimeLeft] = useState<string>('15:00');
  const [activeTab, setActiveTab] = useState<'qris' | 'va'>('qris');

  useEffect(() => {
    async function loadPayment() {
      if (!paymentReference) return;
      try {
        const res = await paymentApi.getPayment(paymentReference);
        setPayment(res.data);
        if (res.data?.status === 'settled') {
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

    const interval = setInterval(() => {
      const expiry = new Date(payment.expires_at).getTime();
      const now = new Date().getTime();
      const diff = expiry - now;

      if (diff <= 0) {
        setTimeLeft('00:00 (Kedaluwarsa)');
        clearInterval(interval);
      } else {
        const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const secs = Math.floor((diff % (1000 * 60)) / 1000);
        setTimeLeft(`${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [payment?.expires_at, settled]);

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
              <Zap className="w-4 h-4 text-amber-700" />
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
              leftIcon={<Zap className="w-4 h-4 fill-current" />}
              className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700"
            >
              Bayar Sekarang (Simulasi Lunas)
            </Button>
          </div>

          <div className="pt-1 flex items-center justify-center gap-1.5 text-[11px] text-ink-secondary">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Koneksi terenkripsi &amp; transaksi terjamin aman 100%</span>
          </div>
        </div>
      )}
    </div>
  );
};
