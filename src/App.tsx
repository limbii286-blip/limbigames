import React, { Suspense, lazy, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { ADMIN_EMAIL, ADMIN_UID, auth } from './firebase';

const ProtectedDashboard = lazy(() => import('./ProtectedDashboard'));

const PORTAL_ACCESS_LOCKED = false;

export function App() {
  const [authReady, setAuthReady] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [shakeKey, setShakeKey] = useState(0);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = setTimeout(() => setCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldownSec]);

  useEffect(() => {
    if (PORTAL_ACCESS_LOCKED) {
      signOut(auth).catch(() => {});
      setAuthorized(false);
      setAuthReady(true);
      document.title = 'Limbigames · Erişime Kapalı';
      return;
    }

    const fallbackTimer = setTimeout(() => setAuthReady(true), 4000);
    const unsub = onAuthStateChanged(auth, (user) => {
      clearTimeout(fallbackTimer);
      const ok = Boolean(user && user.uid === ADMIN_UID);
      if (user && !ok) {
        signOut(auth).catch(() => {});
      }
      setAuthorized(ok);
      setAuthReady(true);

      if (!ok) {
        document.title = 'Limbigames · Yönetim Portalı Girişi';
        if (window.location.pathname !== '/') {
          window.history.replaceState(null, '', '/');
        }
      }
    });
    return () => {
      clearTimeout(fallbackTimer);
      unsub();
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldownSec > 0) return;
    if (!password) {
      setError('Şifre geçersiz. Erişim reddedildi.');
      setShakeKey((k) => k + 1);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const cred = await signInWithEmailAndPassword(auth, ADMIN_EMAIL, password);
      if (cred.user.uid !== ADMIN_UID) {
        await signOut(auth);
        setError('Şifre geçersiz. Erişim reddedildi.');
        setShakeKey((k) => k + 1);
      } else {
        setPassword('');
        setFailedAttempts(0);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/too-many-requests') {
        setError('Çok fazla başarısız deneme. Lütfen daha sonra tekrar deneyin.');
      } else {
        const nextFailed = failedAttempts + 1;
        setFailedAttempts(nextFailed);
        if (nextFailed >= 5) {
          setCooldownSec(30);
          setFailedAttempts(0);
          setError('5 hatalı deneme yapıldı. Güvenlik için 30 saniye bekleyin.');
        } else {
          setError('Şifre geçersiz. Erişim reddedildi.');
        }
      }
      setShakeKey((k) => k + 1);
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#061226] flex flex-col items-center justify-center text-white p-4">
        <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-3 animate-pulse">
          <Lock className="w-5 h-5 text-slate-200" />
        </div>
        <p className="text-xs font-medium text-slate-300">Oturum doğrulanıyor...</p>
      </div>
    );
  }

  if (authorized && !PORTAL_ACCESS_LOCKED) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#061226] flex flex-col items-center justify-center text-white p-4">
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-3 animate-pulse">
              <Lock className="w-5 h-5 text-slate-200" />
            </div>
            <p className="text-xs font-medium text-slate-300">Limbigames paneli yükleniyor...</p>
          </div>
        }
      >
        <ProtectedDashboard />
      </Suspense>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-gradient-to-br from-[#061226] via-[#0B1D3A] to-[#132E59] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200/20 overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-[#0B1D3A] via-[#A81B33] to-[#C59B5F]" />
        <div className="p-7 sm:p-8">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-[#0B1D3A] text-[10.5px] font-bold tracking-wider uppercase">
              <ShieldCheck className="w-3.5 h-3.5 text-[#A81B33]" />
              YETKİLİ ERİŞİM
            </span>
            <div className="w-10 h-10 rounded-xl bg-[#0B1D3A] text-white flex items-center justify-center shadow">
              <Lock className="w-5 h-5" />
            </div>
          </div>

          <h1 className="mt-5 text-xl font-extrabold text-slate-900 tracking-tight">
            Limbigames Yönetim Portalı
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Finans, envanter, satış ve kârlılık verilerine erişmek için şifrenizi girin.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="portal-password"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Erişim Şifresi
              </label>
              <div className="relative">
                <input
                  id="portal-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Şifrenizi girin"
                  disabled={submitting}
                  className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 focus:border-[#0B1D3A] bg-slate-50 focus:bg-white transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  tabIndex={-1}
                  aria-label="Şifreyi göster/gizle"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                key={shakeKey}
                role="alert"
                className="limbi-shake flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || cooldownSec > 0}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#0B1D3A] hover:bg-[#132E59] disabled:opacity-60 text-white text-sm font-bold shadow-md transition-all active:scale-[0.99]"
            >
              <span>
                {cooldownSec > 0
                  ? `Bekleyin (${cooldownSec} sn)`
                  : submitting
                  ? 'Doğrulanıyor...'
                  : 'Giriş Yap'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="mt-6 pt-4 border-t border-slate-100 text-[11px] text-center text-slate-400">
            Bu panel yalnızca Limbigames yetkili yöneticisinin kullanımına açıktır.
          </p>
        </div>
      </div>
    </div>
  );
}

export default App;
