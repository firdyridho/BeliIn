import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Truck, CreditCard, Headphones, Award, ArrowUpRight } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="mt-16 pb-16 md:pb-0 bg-slate-50 text-slate-600 border-t border-slate-200">
      {/* Key Guarantees Strip */}
      <div className="bg-white border-y border-slate-200/80 py-7">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-surface-bg border border-slate-200/70">
            <div className="w-11 h-11 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-ink-primary">100% Original &amp; Aman</h4>
              <p className="text-xs text-ink-secondary mt-0.5">Garansi uang kembali penuh</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-surface-bg border border-slate-200/70">
            <div className="w-11 h-11 rounded-xl bg-anterin-50 text-anterin-500 flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-ink-primary">Didukung AnterIn</h4>
              <p className="text-xs text-ink-secondary mt-0.5">Pengiriman kilat &amp; terlacak</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-surface-bg border border-slate-200/70">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-ink-primary">Pembayaran Praktis</h4>
              <p className="text-xs text-ink-secondary mt-0.5">QRIS, VA Bank &amp; E-Wallet</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-surface-bg border border-slate-200/70">
            <div className="w-11 h-11 rounded-xl bg-secondary-50 text-secondary-600 flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-ink-primary">Layanan 24/7</h4>
              <p className="text-xs text-ink-secondary mt-0.5">Bantuan kapan saja dibutuhkan</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-10">
          <div className="sm:col-span-2 space-y-4">
            <Link to="/" className="inline-flex items-center">
              <img
                src="/brand/BeliIn.png"
                alt="BeliIn - Mitra Belanja Terpercaya Anda"
                className="h-10 sm:h-11 w-auto object-contain"
              />
            </Link>
            <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
              BeliIn adalah platform marketplace modern yang menghubungkan pembeli cerdas dengan
              ribuan penjual terpercaya di seluruh Indonesia.
            </p>
            <div className="pt-1">
              <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider mb-2">
                Mitra Logistik Utama
              </p>
              <Link
                to="/tracking"
                className="inline-flex items-center gap-3 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-anterin-400 transition-colors group shadow-2xs"
              >
                <img
                  src="/brand/AnterIn.png"
                  alt="AnterIn"
                  className="h-6 w-auto object-contain"
                />
                <span className="text-xs font-semibold text-anterin-600 group-hover:text-anterin-700">
                  Official Logistics Partner
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-anterin-600" />
              </Link>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3.5">
              Jelajahi BeliIn
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-600">
              <li>
                <Link to="/catalog" className="hover:text-[#2563EB] transition-colors">
                  Semua Kategori
                </Link>
              </li>
              <li>
                <Link
                  to="/catalog?search=elektronik"
                  className="hover:text-[#2563EB] transition-colors"
                >
                  Gadget &amp; Elektronik
                </Link>
              </li>
              <li>
                <Link
                  to="/catalog?search=fashion"
                  className="hover:text-[#2563EB] transition-colors"
                >
                  Fashion
                </Link>
              </li>
              <li>
                <Link to="/tracking" className="hover:text-anterin-600 transition-colors">
                  Lacak Pengiriman AnterIn
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3.5">
              Untuk Penjual
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-600">
              <li>
                <Link to="/seller/dashboard" className="hover:text-[#2563EB] transition-colors">
                  Buka Toko Gratis
                </Link>
              </li>
              <li>
                <Link to="/seller/dashboard" className="hover:text-[#2563EB] transition-colors">
                  Panduan Berjualan
                </Link>
              </li>
              <li>
                <Link to="/seller/dashboard" className="hover:text-[#2563EB] transition-colors">
                  Pengiriman AnterIn
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3.5">
              Bantuan
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-600">
              <li>
                <span className="hover:text-[#2563EB] transition-colors cursor-pointer">
                  Syarat &amp; Ketentuan
                </span>
              </li>
              <li>
                <span className="hover:text-[#2563EB] transition-colors cursor-pointer">
                  Kebijakan Privasi
                </span>
              </li>
              <li>
                <span className="hover:text-[#2563EB] transition-colors cursor-pointer">
                  Pusat Resolusi
                </span>
              </li>
              <li>
                <span className="hover:text-[#2563EB] transition-colors cursor-pointer">
                  Hubungi Kami
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-200 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p className="text-center sm:text-left">
            &copy; {new Date().getFullYear()} BeliIn Marketplace. Seluruh hak cipta dilindungi
            undang-undang.
          </p>
          <div className="flex items-center gap-2 text-slate-600">
            <Award className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Marketplace Terverifikasi &amp; Terintegrasi AnterIn Logistics</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
