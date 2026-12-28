'use client';

import { Menu, TrendingUp } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { useExchangeRate } from '@/hooks/useExchangeRate';
import { ROLE_LABELS } from '@/lib/roles';
import { formatCurrencyBs } from '@/lib/utils';
import { Plus_Jakarta_Sans } from 'next/font/google';

const plusJakartaSans = Plus_Jakarta_Sans({
  weight: '800',
  subsets: ['latin'],
  display: 'swap',
});

interface HeaderProps {
  onMenuToggle?: () => void;
  title?: string;
}

export function Header({ onMenuToggle, title = 'Tribu Dulce' }: HeaderProps) {
  const user = useAuthStore((state) => state.user);
  const { exchangeRate } = useExchangeRate();

  return (
    <header className="flex h-16 items-center justify-between border-b border-slate-100 bg-white px-4 gap-3 md:px-6">
      {/* Lado Izquierdo: Toggle Móvil y Título */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuToggle}
          aria-label="Abrir menú"
          className="flex md:hidden h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 active:bg-slate-100 transition-colors"
        >
          <Menu size={20} />
        </button>
        <h1 className={`text-lg leading-tight font-bold text-primary md:text-2xl ${plusJakartaSans.className}`}>{title}</h1>
      </div>

      {/* Lado Derecho: Tasa de cambio, Notificaciones, Perfil */}
      <div className="flex shrink-0 items-center gap-3">
        {/* Widget Tasa de Cambio (Sleek Ribbon) */}
        {exchangeRate && (
          <div className="flex items-center gap-2 rounded-full bg-amber-50 border border-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            <TrendingUp size={16} className="hidden text-amber-700 sm:block" aria-hidden />
            <span className="font-bold text-amber-900">$/{formatCurrencyBs(exchangeRate.rate)}</span>
          </div>
        )}

        {/* Info Perfil */}
        {user && (
          <div className="flex items-center gap-3 md:border-l md:border-slate-100 md:pl-4">
            <div aria-hidden className="hidden h-9 w-9 items-center justify-center rounded-full bg-primary min-[360px]:flex text-sm font-bold text-white shadow-sm">
              {user.name.substring(0, 2).toUpperCase()}
            </div>
            <div className="hidden text-left md:block">
              <p className="text-sm font-bold text-slate-800 leading-none">{user.name}</p>
              <p className="mt-1 text-xs text-slate-600 leading-none">{ROLE_LABELS[user.role]}</p>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
