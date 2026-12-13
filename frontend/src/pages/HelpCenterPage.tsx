import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Headphones,
  MessageCircle,
  Truck,
  RotateCcw,
  CreditCard,
  ShieldCheck,
  ChevronDown,
} from 'lucide-react';
import { chatApi } from '../api/chat';
import { useAuthStore } from '../store/authStore';
import { ChatWorkspace } from '../components/chat/ChatWorkspace';
import { cn } from '../components/ui';

const FAQS = [
  {
    q: 'Bagaimana cara melacak paket AnterIn Express?',
    a: 'Masuk ke menu Lacak Paket atau masukkan nomor resi (contoh: ANT-...) di kolom Lacak Paket Instan pada halaman utama.',
  },
  {
    q: 'Bagaimana alur pengajuan retur barang?',
    a: 'Ajukan retur dari halaman Detail Pesanan. Moderator BeliIn akan memverifikasi kelayakan retur terlebih dahulu, kemudian toko menyetujui dan Finance memproses pengembalian dana.',
  },
  {
    q: 'Apa saja metode pembayaran yang tersedia?',
    a: 'Anda dapat memilih QRIS, Virtual Account Bank, E-Wallet, Kartu Kredit/Debit melalui Midtrans, atau COD (Bayar di Tempat) langsung saat checkout.',
  },
];

export const HelpCenterPage: React.FC = () => {
  const { isAuthenticated } = useAuthStore();
  const [supportConvId, setSupportConvId] = useState<number | null>(null);
  const [starting, setStarting] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleStartSupport = async () => {
    setStarting(true);
    try {
      const res = await chatApi.startOrGet({
        conversation_type: 'support_moderator',
        subject: 'Live Support Help Center',
      });
      setSupportConvId(res.data.id);
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Hero Help Header */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#2563EB] text-white p-6 sm:p-8 shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2 max-w-xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-300/30 text-[11px] font-bold uppercase tracking-wider">
            <Headphones className="w-3.5 h-3.5" />
            Help Center Terhubung Moderator
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Ada Kendala Pesanan atau Pertanyaan?
          </h1>
          <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
            Tim Moderator BeliIn siap membantu verifikasi retur, kendala transaksi, dan pertanyaan akun secara realtime.
          </p>
        </div>

        {isAuthenticated ? (
          <button
            type="button"
            onClick={handleStartSupport}
            disabled={starting}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-md transition-colors shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{starting ? 'Menghubungkan...' : 'Mulai Live Chat Moderator'}</span>
          </button>
        ) : (
          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white text-brand-700 font-extrabold text-xs sm:text-sm shadow-md shrink-0"
          >
            Masuk untuk Chat Moderator
          </Link>
        )}
      </div>

      {/* Topic Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { icon: Truck, title: 'Pengiriman & Resi', desc: 'Lacak AnterIn Express & JNE', to: '/tracking' },
          { icon: RotateCcw, title: 'Retur & Refund', desc: 'Verifikasi Moderator & Finance', to: '/orders' },
          { icon: CreditCard, title: 'Pembayaran Midtrans & COD', desc: 'Status tagihan & konfirmasi', to: '/orders' },
          { icon: ShieldCheck, title: 'Keamanan Akun', desc: '2FA & perlindungan pembeli', to: '/profile' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.title}
              to={item.to}
              className="bg-white rounded-xl border border-slate-200 p-4 hover:border-brand-300 hover:shadow-card transition-all flex items-start gap-3"
            >
              <div className="w-9 h-9 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-ink-primary">{item.title}</p>
                <p className="text-[11px] text-ink-secondary mt-0.5">{item.desc}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* FAQ + Live Moderator Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-3">
          <h2 className="text-base font-extrabold text-ink-primary">Pertanyaan Populer (FAQ)</h2>
          <div className="space-y-2">
            {FAQS.map((faq, idx) => {
              const open = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="bg-white rounded-xl border border-slate-200 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    className="w-full px-4 py-3 text-left flex items-center justify-between gap-2 text-xs font-bold text-ink-primary"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={cn('w-4 h-4 text-slate-400 transition-transform shrink-0', open && 'rotate-180')}
                    />
                  </button>
                  {open && (
                    <div className="px-4 pb-3 text-xs text-ink-secondary leading-relaxed border-t border-slate-100 pt-2">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-8">
          {isAuthenticated ? (
            <ChatWorkspace
              scope="all"
              initialConversationId={supportConvId}
              emptyTitle="Belum ada tiket Help Center"
              emptyDescription="Klik tombol 'Mulai Live Chat Moderator' di atas untuk terhubung langsung dengan Moderator."
            />
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
              <Headphones className="w-10 h-10 text-brand-600 mx-auto" />
              <p className="text-sm font-bold text-ink-primary">Login untuk Live Chat Moderator</p>
              <p className="text-xs text-ink-secondary">
                Masuk ke akun BeliIn Anda agar Moderator dapat melihat detail pesanan dan membantu lebih cepat.
              </p>
              <Link
                to="/login"
                className="inline-flex px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold"
              >
                Masuk Sekarang
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
