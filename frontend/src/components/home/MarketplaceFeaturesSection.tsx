import React from 'react';
import { Link } from 'react-router-dom';
import { Store, ShieldCheck, CreditCard, Truck, ArrowRight } from 'lucide-react';
import { Card } from '../ui';

/**
 * Marketplace promo highlight banner and BeliIn + AnterIn core value propositions.
 */
export const MarketplaceFeaturesSection: React.FC = () => {
  const pillars = [
    {
      icon: <Store className="w-5 h-5" />,
      iconStyle: 'bg-brand-50 text-brand-600',
      title: 'Checkout Multi-Toko',
      description:
        'Gabungkan produk dari beberapa toko berbeda dalam satu keranjang dengan rincian pesanan terpisah per penjual.',
    },
    {
      icon: <ShieldCheck className="w-5 h-5" />,
      iconStyle: 'bg-emerald-50 text-emerald-600',
      title: 'Reservasi Stok Otomatis',
      description:
        'Stok produk langsung diamankan selama proses pembayaran berlangsung untuk mencegah kehabisan mendadak.',
    },
    {
      icon: <CreditCard className="w-5 h-5" />,
      iconStyle: 'bg-secondary-50 text-secondary-600',
      title: 'Pembayaran QRIS & VA',
      description:
        'Selesaikan transaksi dengan mudah melalui QRIS maupun nomor Virtual Account yang terverifikasi otomatis.',
    },
    {
      icon: <Truck className="w-5 h-5" />,
      iconStyle: 'bg-anterin-50 text-anterin-500',
      title: 'Didukung AnterIn Express',
      description:
        'Pilihan pengiriman Reguler hingga SameDay lengkap dengan nomor resi dan riwayat perjalanan paket real-time.',
    },
  ];

  return (
    <div className="space-y-10">
      <section className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-anterin-50 text-anterin-700 border border-anterin-200/80 text-[11px] font-bold">
            <Truck className="w-3.5 h-3.5 text-anterin-500" />
            BeliIn × AnterIn Express
          </span>
          <h2 className="text-lg sm:text-2xl font-extrabold text-ink-primary tracking-tight">
            Satu Platform untuk Belanja Mudah &amp; Pengiriman Terlacak
          </h2>
          <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
            Pantau status pesanan dari pembayaran hingga kurir tiba, atau aktifkan toko Anda sendiri
            dan mulai berjualan secara gratis di BeliIn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto shrink-0">
          <Link
            to="/catalog"
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
          >
            <span>Lihat Katalog</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/seller/dashboard"
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-surface-bg hover:bg-slate-100 text-ink-primary border border-slate-200 text-xs sm:text-sm font-semibold transition-colors"
          >
            <span>Buka Toko</span>
          </Link>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-extrabold text-ink-primary tracking-tight">
              Kenapa Belanja di BeliIn?
            </h2>
            <p className="text-xs sm:text-sm text-ink-secondary">
              Ekosistem marketplace yang dirancang aman bagi pembeli dan efisien bagi penjual
            </p>
          </div>
          <Link
            to="/tracking"
            className="text-xs sm:text-sm font-semibold text-anterin-600 hover:text-anterin-700 inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <Truck className="w-4 h-4" />
            <span>Cek Resi AnterIn</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {pillars.map((item) => (
            <Card key={item.title} padding="md" className="space-y-3 h-full">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center ${item.iconStyle}`}
              >
                {item.icon}
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-ink-primary">{item.title}</h3>
                <p className="text-xs text-ink-secondary leading-relaxed">{item.description}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
};
