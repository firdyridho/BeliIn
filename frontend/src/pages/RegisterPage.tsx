import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  UserPlus,
  Mail,
  Lock,
  User,
  Phone,
  AlertCircle,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  Store,
  PackageCheck,
} from 'lucide-react';
import { authApi } from '../api/auth';
import { useAuthStore } from '../store/authStore';
import { Button, useToast, cn } from '../components/ui';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login } = useAuthStore();
  const toast = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const redirectParam = searchParams.get('redirect');
  const redirectUrl = redirectParam || '/';

  const passwordStrength =
    password.length === 0
      ? 0
      : password.length < 8
        ? 1
        : /[A-Z]/.test(password) && /[0-9]/.test(password)
          ? 3
          : 2;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== passwordConfirmation) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await authApi.register({
        name,
        email,
        phone,
        password,
        password_confirmation: passwordConfirmation,
      });
      login(res.data.token, res.data.user);
      toast.success('Akun BeliIn berhasil dibuat!', 'Selamat Datang');
      navigate(redirectUrl);
    } catch (err: any) {
      const apiErrors = err.response?.data?.errors;
      const firstError = apiErrors ? Object.values(apiErrors).flat()[0] : null;
      setErrorMsg(String(firstError || err.response?.data?.message || 'Gagal melakukan pendaftaran.'));
    } finally {
      setLoading(false);
    }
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
          className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-emerald-400/15 blur-2xl"
        />

        <div className="relative z-10">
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
              Mulai Belanja &amp; Buka Toko Gratis di BeliIn
            </h2>
            <p className="text-sm text-blue-100/90 leading-relaxed">
              Buat satu akun untuk menikmati pengalaman belanja aman sekaligus membuka toko online
              Anda dengan dukungan kurir AnterIn Express.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            {[
              {
                icon: PackageCheck,
                title: 'Belanja Multi-Seller Praktis',
                desc: 'Gabungkan produk dari berbagai toko dalam 1 kali checkout',
              },
              {
                icon: Store,
                title: 'Bisa Jadi Penjual Kapan Saja',
                desc: 'Ajukan pembukaan toko langsung dari akun Anda',
              },
              {
                icon: ShieldCheck,
                title: 'Pembayaran & Garansi Jelas',
                desc: 'Dilindungi verifikasi transaksi dan pelacakan resmi',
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

      {/* Right Register Form Panel */}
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
              Daftar Akun Baru
            </h1>
            <p className="text-xs sm:text-sm text-ink-secondary">
              Sudah punya akun?{' '}
              <Link
                to={`/login${redirectParam ? `?redirect=${encodeURIComponent(redirectUrl)}` : ''}`}
                className="text-brand-600 font-bold hover:underline"
              >
                Masuk sekarang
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
                <label className="text-xs font-semibold text-ink-primary block mb-1.5">
                  Nama Lengkap
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama lengkap Anda"
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 transition-all"
                  />
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1.5">
                  Alamat Email
                </label>
                <div className="relative">
                  <input
                    type="email"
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
                <label className="text-xs font-semibold text-ink-primary block mb-1.5">
                  Nomor Handphone (Opsional)
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08123456789"
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 transition-all"
                  />
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1.5">
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="w-full pl-10 pr-10 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 transition-all"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-ink-primary"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {password.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <div className="grid grid-cols-3 gap-1">
                      {[1, 2, 3].map((lvl) => (
                        <span
                          key={lvl}
                          className={cn(
                            'h-1 rounded-full transition-colors',
                            passwordStrength >= lvl
                              ? passwordStrength === 1
                                ? 'bg-rose-500'
                                : passwordStrength === 2
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              : 'bg-slate-200'
                          )}
                        />
                      ))}
                    </div>
                    <p className="text-[10px] text-ink-secondary">
                      Kekuatan sandi:{' '}
                      <strong>
                        {passwordStrength === 1 ? 'Lemah' : passwordStrength === 2 ? 'Sedang' : 'Kuat'}
                      </strong>
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-primary block mb-1.5">
                  Konfirmasi Kata Sandi
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={passwordConfirmation}
                    onChange={(e) => setPasswordConfirmation(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 transition-all"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                isLoading={loading}
                loadingText="Mendaftarkan..."
                leftIcon={<UserPlus className="w-4 h-4" />}
              >
                Buat Akun BeliIn
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
