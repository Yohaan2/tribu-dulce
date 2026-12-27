'use client';

import { useMemo, useState } from 'react';
import { ChevronRight, CircleDollarSign, LayoutGrid, List, Search } from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { LoadError } from '@/components/ui/load-error';
import { useDebts } from '@/hooks/useDebts';
import { useExchangeRate } from '@/hooks/useExchangeRate';
import { ClientDebt, DebtFilter, groupDebts, isPayday } from '@/lib/debts';
import { cn, formatCurrencyBs, formatCurrencyUsd, formatDateShort, getInitials, usdToBs } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { DebtDetail } from './DebtDetail';
import { PaymentDialog } from './PaymentDialog';

const FILTERS: Array<{ value: DebtFilter; label: string }> = [
  { value: 'TODAS', label: 'Todas' },
  { value: 'HOY', label: 'Hoy' },
  { value: 'SEMANA', label: 'Semana' },
  { value: 'MES', label: 'Mes' },
];

function DebtStatus() {
  const overdue = isPayday();
  return (
    <span className={cn('inline-block rounded-full px-2 py-0.5 text-xs font-bold', overdue ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900')}>
      {overdue ? 'Vencido' : 'Pendiente'}
    </span>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-100 text-sm font-black text-primary">
      {getInitials(name)}
    </span>
  );
}

export default function DebtsPage() {
  const isSeller = useAuthStore((state) => state.user?.role === 'EMPLOYEE');
  const { debts, isLoading, loadFailed, isFetching, refetch } = useDebts();
  const { exchangeRate } = useExchangeRate();
  const rate = exchangeRate ? Number(exchangeRate.rate) : null;

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<DebtFilter>('TODAS');
  const [view, setView] = useState<'cards' | 'list'>('list');
  const [detail, setDetail] = useState<ClientDebt | null>(null);
  const [paying, setPaying] = useState<ClientDebt | null>(null);

  const clientDebts = useMemo(() => groupDebts(debts, filter, search), [debts, filter, search]);

  const startPayment = (debt: ClientDebt) => {
    setDetail(null);
    setPaying(debt);
  };

  return (
    <MainLayout title="Cuentas por cobrar">
      <div className="space-y-5">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-slate-500" aria-hidden />
          <input
            type="search"
            aria-label="Buscar cliente"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar cliente..."
            className="block min-h-12 w-full rounded-2xl border border-slate-200 bg-white pr-4 pl-11 text-base text-slate-800 outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <div role="group" aria-label="Filtrar por fecha" className="flex flex-1 flex-wrap gap-2">
            {FILTERS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={cn('min-h-11 rounded-full px-4 text-sm font-bold transition-colors', filter === value ? 'bg-primary text-white' : 'bg-slate-200/70 text-slate-700')}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setView(view === 'list' ? 'cards' : 'list')}
            aria-label={view === 'list' ? 'Ver en tarjetas' : 'Ver en lista'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-200/70 text-slate-700"
          >
            {view === 'list' ? <LayoutGrid size={18} aria-hidden /> : <List size={18} aria-hidden />}
          </button>
        </div>

        {isLoading ? (
          <p role="status" className="p-16 text-center text-sm text-slate-600">Cargando deudas...</p>
        ) : loadFailed ? (
          <LoadError what="las deudas" onRetry={refetch} isRetrying={isFetching} />
        ) : clientDebts.length === 0 ? (
          <div className="flex flex-col items-center rounded-3xl border border-slate-100 bg-white p-12 text-center">
            <CircleDollarSign size={44} className="mb-2 text-slate-400" aria-hidden />
            {debts.length === 0 ? (
              <>
                <p className="text-sm font-bold text-slate-800">¡Todo al día!</p>
                <p className="mt-1 text-sm text-slate-600">No hay cuentas por cobrar.</p>
              </>
            ) : (
              <p className="text-sm text-slate-600">Ninguna deuda coincide con la búsqueda o el filtro.</p>
            )}
          </div>
        ) : view === 'cards' ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {clientDebts.map((debt) => (
              <li key={debt.client.id} className="space-y-4 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-3">
                  <Avatar name={debt.client.name} />
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold break-words text-slate-800">{debt.client.name}</p>
                    {!isSeller && <p className="text-xs text-slate-600">{debt.sellers}</p>}
                    <p className="text-xs text-slate-600">
                      Desde {formatDateShort(debt.oldest)} · {debt.productCount} {debt.productCount === 1 ? 'producto' : 'productos'}
                    </p>
                  </div>
                  <DebtStatus />
                </div>
                <p className="flex items-baseline justify-between border-t border-slate-100 pt-3">
                  <span className="text-xl font-black text-primary">{formatCurrencyUsd(debt.owedUsd)}</span>
                  <span className="text-sm font-bold text-slate-600">{formatCurrencyBs(usdToBs(debt.owedUsd, rate))}</span>
                </p>
                <div className={cn('grid gap-3', !isSeller && 'grid-cols-2')}>
                  <Button variant="secondary" onClick={() => setDetail(debt)}>Ver detalle</Button>
                  {!isSeller && <Button onClick={() => startPayment(debt)}>Registrar pago</Button>}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {clientDebts.map((debt) => (
              <li key={debt.client.id}>
                <button type="button" onClick={() => setDetail(debt)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-slate-50 active:bg-slate-100">
                  <Avatar name={debt.client.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold break-words text-slate-800">{debt.client.name}</span>
                    {!isSeller && <span className="block text-xs text-slate-600">{debt.sellers}</span>}
                    <DebtStatus />
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-black text-slate-800">{formatCurrencyUsd(debt.owedUsd)}</span>
                    <span className="block text-xs text-slate-600">{formatCurrencyBs(usdToBs(debt.owedUsd, rate))}</span>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-slate-500" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {detail && <DebtDetail debt={detail} rate={rate} isSeller={isSeller} onPay={() => startPayment(detail)} onClose={() => setDetail(null)} />}
      {paying && <PaymentDialog debt={paying} rate={rate} onClose={() => setPaying(null)} />}
    </MainLayout>
  );
}
