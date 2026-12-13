import React, { useEffect, useState } from 'react';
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
  Clock,
  Smartphone,
} from 'lucide-react';
import { authApi } from '../api/auth';
import { useAuthStore } from '../store/authStore';
import { BrandLogo } from '../components/common/BrandLogo';
import { Button, useToast } from '../components/ui';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, isAuthenticated, user } = useAuthStore();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  // 2FA Challenge step
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [challengeEmail, setChallengeEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');

  const redirectParam = searchParams.get('redirect');
  const redirectUrl = redirectParam || '/';

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const navigateAfterLogin = (loggedUser: any) => {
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
    } else if (loggedUser.roles?.includes('seller') && !loggedUser.roles?.includes('buyer')) {
      navigate('/seller/dashboard');
    } else {
      navigate('/');
    }
  };

  useEffect(() => {
    if (isAuthenticated && user) {
      if (redirectParam) {
        navigate(redirectParam, { replace: true });
      } else if (user.roles?.includes('admin')) {
        navigate('/admin', { replace: true });
      } else if (user.roles?.includes('finance')) {
        navigate('/finance', { replace: true });
      } else if (user.roles?.includes('moderator')) {
        navigate('/moderation', { replace: true });
      } else if (user.roles?.includes('anterin_operator') || user.roles?.includes('courier')) {
        navigate('/logistics', { replace: true });
      } else if (user.roles?.includes('seller') && !user.roles?.includes('buyer')) {
        navigate('/seller/dashboard', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    }
  }, [isAuthenticated, user, redirectParam, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutSeconds > 0) return;

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await authApi.login({ email, password });

      if (res.data.requires_2fa && res.data.challenge_token) {
        setChallengeToken(res.data.challenge_token);
        setChallengeEmail(res.data.email || email);
        setOtpCode('');
        toast.info('Masukkan kode 6 digit dari aplikasi Authenticator Anda.');
        return;
      }

      if (res.data.token && res.data.user) {
        login(res.data.token, res.data.user);
        navigateAfterLogin(res.data.user);
      }
    } catch (err: any) {
      const status = err?.response?.status;
      const retryAfter = err?.response?.data?.error?.details?.retry_after?.[0];
      if (status === 429 && retryAfter) {
        setLockoutSeconds(Number(retryAfter));
      }
      setErrorMsg(err.response?.data?.message || 'Email atau kata sandi tidak cocok.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challengeToken || !otpCode.trim()) return;

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await authApi.verifyTwoFactorLogin({
        challenge_token: challengeToken,
        code: otpCode.trim(),
      });
      login(res.data.token, res.data.user);
      navigateAfterLogin(res.data.user);
    } catch (err: any) {
      const status = err?.response?.status;
      const retryAfter = err?.response?.data?.error?.details?.retry_after?.[0];
      if (status === 429 && retryAfter) {
        setLockoutSeconds(Number(retryAfter));
      }
      setErrorMsg(err.response?.data?.message || 'Kode 2FA Authenticator tidak cocok.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (demoEmail: string, label: string) => {
    setChallengeToken(null);
    setEmail(demoEmail);
    setPassword('password');
    setErrorMsg(null);
    toast.info(`Form diisi dengan akun demo ${label}. Klik "Masuk ke BeliIn" untuk lanjut.`);
  };

  const formatCountdown = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-ink-primary font-sans flex flex-col lg:grid lg:grid-cols-12">
      {/* Mobile Top Bar (Unboxed Logo) */}
      <header className="lg:hidden sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 py-3 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-brand-600"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Beranda</span>
        </Link>
        <Link to="/" className="shrink-0">
          <BrandLogo brand="beliin" tone="original" heightClass="h-7" />
        </Link>
      </header>

      {/* Left Brand Panel (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#2563EB] text-white p-10 xl:p-14 flex-col justify-between">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-blue-100 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>

        <div className="space-y-7 max-w-md">
          <Link to="/" className="inline-block">
            <BrandLogo brand="beliin" tone="white" heightClass="h-10" />
          </Link>

          <div className="space-y-3">
            <h2 className="text-3xl font-extrabold tracking-tight leading-snug">
              Satu Akun untuk Belanja &amp; Kelola Toko Online Anda
            </h2>
            <p className="text-sm text-blue-100/90 leading-relaxed">
              Checkout multi-toko dengan stok terjamin, pembayaran QRIS &amp; Virtual Account
              otomatis, perlindungan 2FA Authenticator, serta pelacakan AnterIn Express.
            </p>
          </div>

          <div className="space-y-3.5 pt-2">
            {[
              {
                icon: ShieldCheck,
                title: 'Keamanan 2FA & Anti Brute-Force',
                desc: 'Mendukung Google Authenticator dan kunci otomatis saat percobaan gagal',
              },
              {
                icon: Truck,
                title: 'Terintegrasi AnterIn Express',
                desc: 'Resi otomatis, peta rute kurir, dan riwayat posisi transparan',
              },
              {
                icon: CreditCard,
                title: 'Seller, Finance & Operasional Terpadu',
                desc: 'Workspace terpisah sesuai peran Anda dalam ekosistem BeliIn',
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

        <p className="text-[11px] text-blue-200/75">
          &copy; {new Date().getFullYear()} BeliIn Marketplace • Ekosistem Logistik AnterIn
        </p>
      </aside>

      {/* Right Auth Form Panel */}
      <main className="flex-1 lg:col-span-7 flex flex-col justify-center items-center px-4 py-6 sm:px-8 sm:py-10">
        <div className="w-full max-w-md space-y-5">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary tracking-tight">
              {challengeToken ? 'Verifikasi 2FA Authenticator' : 'Masuk ke Akun BeliIn'}
            </h1>
            <p className="text-xs sm:text-sm text-ink-secondary">
              {challengeToken ? (
                <>
                  Masukkan kode 6 digit dari aplikasi Authenticator untuk{' '}
                  <strong className="text-ink-primary">{challengeEmail}</strong>
                </>
              ) : (
                <>
                  Belum punya akun?{' '}
                  <Link
                    to={`/register${redirectParam ? `?redirect=${encodeURIComponent(redirectUrl)}` : ''}`}
                    className="text-brand-600 font-bold hover:underline"
                  >
                    Daftar gratis sekarang
                  </Link>
                </>
              )}
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-8 shadow-soft space-y-5">
            {lockoutSeconds > 0 && (
              <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-2 text-xs text-amber-900">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Akun dikunci sementara demi keamanan brute-force.</span>
                </div>
                <span className="font-mono font-extrabold text-amber-800 shrink-0">
                  {formatCountdown(lockoutSeconds)}
                </span>
              </div>
            )}

            {errorMsg && lockoutSeconds === 0 && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {challengeToken ? (
              <form onSubmit={handleVerify2FA} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-otp"
                    className="text-xs font-semibold text-ink-primary block mb-1.5"
                  >
                    Kode Authenticator (6 Digit) atau Recovery Code
                  </label>
                  <div className="relative">
                    <input
                      id="login-otp"
                      type="text"
                      required
                      autoFocus
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="123456 atau ABCD-EFGH"
                      className="w-full pl-10 pr-4 py-3 text-sm font-mono font-bold tracking-widest rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                    />
                    <Smartphone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => {
                      setChallengeToken(null);
                      setErrorMsg(null);
                    }}
                  >
                    Kembali
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    isLoading={loading}
                    disabled={lockoutSeconds > 0}
                  >
                    Verifikasi &amp; Masuk
                  </Button>
                </div>
              </form>
            ) : (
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
                  disabled={lockoutSeconds > 0}
                  loadingText="Memeriksa..."
                  leftIcon={<LogIn className="w-4 h-4" />}
                >
                  Masuk ke BeliIn
                </Button>
              </form>
            )}

            {/* 1-Click Quick Fill Demo Accounts */}
            {!challengeToken && (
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
            )}

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-ink-secondary">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Dilindungi enkripsi sesi &amp; proteksi brute-force BeliIn</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
