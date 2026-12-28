'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { Lock, Mail, ArrowRight, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { setClientAuth } from '@/lib/auth/client';
import { safeReturnPath } from '@/lib/navigation';

export default function LoginPage() {
  const router = useRouter();
  const setUser = useAuthStore((state) => state.setUser);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // La página se genera sin parámetros: el motivo solo se conoce en el navegador
  const sessionExpired = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get('reason') === 'session_expired',
    () => false
  );
  const notice = error || (sessionExpired ? 'Tu sesión venció. Entra de nuevo para continuar.' : '');

  const handleCredentialsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.error || 'Error al iniciar sesión');
      }

      const { token, user } = result.data;
      setClientAuth(token, user);
      setUser(user);
      router.replace(safeReturnPath(new URLSearchParams(window.location.search).get('redirect')));
    } catch (reason) {
      setError(reason instanceof TypeError ? 'No hay conexión con el servidor. Revisa tu internet.' : reason instanceof Error ? reason.message : 'Error al iniciar sesión');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center bg-[#FCF8F7] px-6 py-12">
      <div className="w-full max-w-97.5">
        <div className="flex justify-center mb-8">
          <div>
            <Image
              src="/tribu-logo.png"
              alt="Tribu Dulce Logo"
              width={128}
              height={128}
              className="h-full w-full object-contain rounded-full"
              priority
            />
          </div>
        </div>

        <div className="text-center mb-10">
          <h1 className="text-3xl font-extrabold tracking-tight text-primary">
            Bienvenido de nuevo
          </h1>
          <p className="mt-2 text-sm text-slate-700">
            Ingresa a tu panel de administración
          </p>
        </div>

        <form onSubmit={handleCredentialsLogin} className="space-y-6">
          {notice && (
            <div role="alert" className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-100 p-3.5 text-xs font-semibold text-rose-600 shadow-sm">
              <AlertCircle size={15} className="shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="email" className="block text-sm font-bold text-slate-700">
              Correo
            </label>
            <div className="relative rounded-xl shadow-[0_2px_8px_rgba(0,0,0,0.01)]">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-slate-600">
                <Mail size={18} />
              </div>
              <input
                id="email"
                autoComplete="username"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nombre@ejemplo.com"
                className="block w-full rounded-xl border border-stone-200 bg-white py-3.5 pl-11 pr-4 text-base text-stone-800 placeholder-stone-500 outline-none transition-all focus:border-primary/60 focus:ring-1 focus:ring-primary/60"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="block text-sm font-bold text-slate-700">
              Contraseña
            </label>
            <div className="relative rounded-xl shadow-[0_2px_8px_rgba(0,0,0,0.01)]">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-slate-600">
                <Lock size={18} />
              </div>
              <input
                id="password"
                autoComplete="current-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="block w-full rounded-xl border border-stone-200 bg-white py-3.5 pl-11 pr-11 text-base text-stone-800 placeholder-stone-500 outline-none transition-all focus:border-primary/60 focus:ring-1 focus:ring-primary/60"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-600"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-sm font-bold text-white shadow-md transition-all hover:bg-primary-hover active:scale-[0.98] disabled:opacity-50"
          >
            <span>{isSubmitting ? 'Iniciando sesión...' : 'Iniciar Sesión'}</span>
            {!isSubmitting && <ArrowRight size={18} />}
          </button>
        </form>

        <p className="mt-10 text-center text-sm text-slate-700">¿No tienes cuenta? Pídela a la persona que administra la app.</p>

      </div>
    </main>
  );
}
