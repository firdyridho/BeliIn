import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  LogIn,
  Mail,
  Lock,
  AlertCircle,
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  User,
  Store,
  Shield,
  ArrowLeft,
  Truck,
  CreditCard,
} from 'lucide-react';
import { authApi } from '../api/auth';
import { useAuthStore } from '../store/authStore';
import { Button, useToast } from '../components/ui';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login } = useAuthStore();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const redirectParam = searchParams.get('redirect');
  const redirectUrl = redirectParam || '/';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await authApi.login({ email, password });
      const loggedUser = res.data.user;
      login(res.data.token, loggedUser);
      toast.success(`Selamat datang kembali, ${loggedUser.name}!`);

      if (redirectParam) {
        navigate(redirectParam);
      } else if (loggedUser.roles?.includes('admin')) {
        navigate('/admin');
      } else if (loggedUser.roles?.includes('finance')) {
        navigate('/finance');
      } else if (loggedUser.roles?.includes('moderator')) {
        navigate('/moderation');
      } else if (
        loggedUser.roles?.includes('anterin_operator') ||
        loggedUser.roles?.includes('courier')
      ) {
        navigate('/logistics');
      } else if (
        loggedUser.roles?.includes('seller') &&
        !loggedUser.roles?.includes('buyer')
      ) {
        navigate('/seller/dashboard');
      } else {
        navigate('/');
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Email atau kata sandi tidak cocok.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (demoEmail: string, label: string) => {
    setEmail(demoEmail);
    setPassword('password');
    toast.info(`Form diisi dengan akun demo ${label}. Klik "Masuk ke BeliIn" untuk lanjut.`);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-ink-primary font-sans grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Panel (Desktop) */}
      <div className="hidden lg:flex lg:col-span-5 bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#2563EB] text-white p-10 xl:p-12 flex-col justify-between relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-white/10 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-sky-400/15 blur-2xl"
        />

        <div className="relative z-10 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-blue-100 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <div className="inline-block bg-white rounded-2xl px-4 py-2.5 shadow-md">
            <img src="/brand/BeliIn.png" alt="BeliIn" className="h-9 w-auto object-contain" />
          </div>

          <div className="space-y-3">
            <h2 className="text-3xl font-extrabold tracking-tight leading-snug">
              Satu Akun untuk Belanja &amp; Kelola Toko Online Anda
            </h2>
            <p className="text-sm text-blue-100/90 leading-relaxed">
              Checkout multi-toko dengan stok terjamin, pembayaran QRIS &amp; Virtual Account
              otomatis, serta pelacakan pengiriman AnterIn Express real-time.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            {[
              {
                icon: ShieldCheck,
                title: 'Transaksi & Stok Aman',
                desc: 'Reservasi stok otomatis saat checkout berlangsung',
              },
              {
                icon: Truck,
                title: 'Terintegrasi AnterIn Express',
                desc: 'Resi otomatis dan riwayat posisi kurir transparan',
              },
              {
                icon: CreditCard,
                title: 'Seller Centre Terpadu',
                desc: 'Pantau keuntungan bersih dan pencairan ke rekening Anda',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4 text-sky-200" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">{item.title}</p>
                    <p className="text-[11px] text-blue-100/80">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative z-10 text-[11px] text-blue-200/75">
          &copy; {new Date().getFullYear()} BeliIn Marketplace • Ekosistem Logistik AnterIn
        </p>
      </div>

      {/* Right Auth Form Panel */}
      <div className="lg:col-span-7 flex flex-col justify-center items-center px-4 py-8 sm:px-8">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Back & Logo */}
          <div className="flex items-center justify-between lg:hidden">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-brand-600"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Beranda</span>
            </Link>
            <Link to="/">
              <img src="/brand/BeliIn.png" alt="BeliIn" className="h-9 w-auto object-contain" />
            </Link>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary tracking-tight">
              Masuk ke Akun BeliIn
            </h1>
            <p className="text-xs sm:text-sm text-ink-secondary">
              Belum punya akun?{' '}
              <Link
                to={`/register${redirectParam ? `?redirect=${encodeURIComponent(redirectUrl)}` : ''}`}
                className="text-brand-600 font-bold hover:underline"
              >
                Daftar gratis sekarang
              </Link>
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-soft space-y-5">
            {errorMsg && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="text-xs font-semibold text-ink-primary block mb-1.5"
                >
                  Alamat Email atau No. HP
                </label>
                <div className="relative">
                  <input
                    id="login-email"
                    type="text"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 transition-all"
                  />
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="text-xs font-semibold text-ink-primary block mb-1.5"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full pl-10 pr-10 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 transition-all"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    aria-pressed={showPassword}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none p-0.5 rounded"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                isLoading={loading}
                loadingText="Memeriksa..."
                leftIcon={<LogIn className="w-4 h-4" />}
              >
                Masuk ke BeliIn
              </Button>
            </form>

            {/* 1-Click Quick Fill Demo Accounts */}
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-ink-primary">
                <KeyRound className="w-3.5 h-3.5 text-brand-600" />
                <span>Akun Demo Cepat (1-Klik Isi Form):</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleQuickFill('buyer@beliin.test', 'Pembeli')}
                  className="p-2.5 rounded-xl bg-brand-50 text-brand-700 border border-brand-100 font-semibold hover:bg-brand-100 transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <User className="w-3.5 h-3.5 shrink-0" />
                  <span>Pembeli</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFill('seller@beliin.test', 'Penjual')}
                  className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100 font-semibold hover:bg-emerald-100 transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <Store className="w-3.5 h-3.5 shrink-0" />
                  <span>Penjual</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFill('admin@beliin.test', 'Admin')}
                  className="p-2.5 rounded-xl bg-slate-100 text-slate-700 border border-slate-200 font-semibold hover:bg-slate-200/70 transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span>Admin</span>
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleQuickFill('operator@anterin.test', 'AnterIn Operator')}
                  className="p-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-100 font-semibold hover:bg-rose-100 transition-colors inline-flex items-center justify-center gap-1"
                >
                  <Truck className="w-3.5 h-3.5 shrink-0" />
                  <span>Operator</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFill('courier@anterin.test', 'Kurir AnterIn')}
                  className="p-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-100 font-semibold hover:bg-amber-100 transition-colors inline-flex items-center justify-center gap-1"
                >
                  <Truck className="w-3.5 h-3.5 shrink-0" />
                  <span>Kurir</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFill('finance@beliin.test', 'Finance Platform')}
                  className="p-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100 font-semibold hover:bg-emerald-100 transition-colors inline-flex items-center justify-center gap-1"
                >
                  <CreditCard className="w-3.5 h-3.5 shrink-0" />
                  <span>Finance</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFill('moderator@beliin.test', 'Moderator')}
                  className="p-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100 font-semibold hover:bg-indigo-100 transition-colors inline-flex items-center justify-center gap-1"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Moderator</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-ink-secondary">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Autentikasi aman dilindungi BeliIn</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
