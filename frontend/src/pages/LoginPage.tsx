import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn, Mail, Lock, AlertCircle, Sparkles, Eye, EyeOff, ShieldCheck, User, Store } from 'lucide-react';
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

  const redirectUrl = searchParams.get('redirect') || '/';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await authApi.login({ email, password });
      login(res.data.token, res.data.user);
      toast.success(`Selamat datang kembali, ${res.data.user.name}!`);
      navigate(redirectUrl);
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
    <div className="max-w-md mx-auto py-8 sm:py-12 px-4 space-y-6">
      <div className="text-center space-y-2">
        <Link to="/" className="inline-block">
          <img src="/brand/BeliIn.png" alt="BeliIn" className="h-12 sm:h-14 w-auto mx-auto object-contain" />
        </Link>
        <h1 className="text-2xl font-extrabold text-ink-primary tracking-tight">
          Masuk ke Akun BeliIn
        </h1>
        <p className="text-xs text-ink-secondary">
          Belum punya akun?{' '}
          <Link
            to={`/register?redirect=${encodeURIComponent(redirectUrl)}`}
            className="text-brand-600 font-bold hover:underline"
          >
            Daftar sekarang
          </Link>
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-soft space-y-6">
        {errorMsg && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="text-xs font-semibold text-ink-primary block mb-1.5">
              Alamat Email
            </label>
            <div className="relative">
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 transition-all"
              />
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="text-xs font-semibold text-ink-primary block mb-1.5">
              Kata Sandi
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-10 py-2.5 text-xs rounded-xl border border-slate-200 bg-surface-bg focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 transition-all"
              />
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                aria-pressed={showPassword}
                title={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none focus:text-blue-600 p-0.5 rounded"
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
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Akun Demo Cepat (1-Klik Isi Form):</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => handleQuickFill('buyer@beliin.test', 'Pembeli')}
              className="p-2.5 rounded-xl bg-brand-50 text-brand-700 border border-brand-100 font-semibold hover:bg-brand-100 transition-colors text-left inline-flex items-center gap-2"
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>Akun Pembeli</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill('seller@beliin.test', 'Penjual')}
              className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100 font-semibold hover:bg-emerald-100 transition-colors text-left inline-flex items-center gap-2"
            >
              <Store className="w-3.5 h-3.5 shrink-0" />
              <span>Akun Penjual</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-ink-secondary">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Autentikasi aman dilindungi BeliIn</span>
        </div>
      </div>
    </div>
  );
};
