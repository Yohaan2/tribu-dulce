'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Plus, Search, ShoppingBag } from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { fabClass } from '@/components/ui/fab';
import { LoadError } from '@/components/ui/load-error';
import { toast } from '@/components/ui/toaster';
import { SalesHistoryFilter, useAssignSale, useSaleActions, useSalesHistory } from '@/hooks/useSales';
import { useSellers } from '@/hooks/useUsers';
import { useDebounced } from '@/hooks/useDebounced';
import { cn, formatCurrencyUsd, formatDate } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { Sale } from '@/types';
import { EditSale } from './EditSale';
import { SaleDetail } from './SaleDetail';
import { SaleStatusBadge } from './SaleStatusBadge';

const FILTERS = ['Todas', 'Pendientes', 'Pagadas', 'Este mes'] as const;

function dayLabel(date: Date): string {
  const label = date.toLocaleDateString('es-VE', { weekday: 'long', day: 'numeric', month: 'long' });
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return `Hoy, ${label}`;
  today.setDate(today.getDate() - 1);
  return date.toDateString() === today.toDateString() ? `Ayer, ${label}` : label;
}

/** Agrupa ventas ya ordenadas de más nueva a más vieja. */
function groupByDay(sales: Sale[]): Array<[string, Sale[]]> {
  const groups = new Map<string, Sale[]>();
  for (const sale of sales) {
    const day = new Date(sale.created_at).toDateString();
    groups.set(day, [...(groups.get(day) ?? []), sale]);
  }
  return [...groups];
}

export default function SalesHistoryPage() {
  const role = useAuthStore((state) => state.user?.role);
  const isSeller = role === 'EMPLOYEE';
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('Todas');
  const [open, setOpen] = useState<{ sale: Sale; view: 'detail' | 'edit' | 'delete' } | null>(null);

  const debouncedSearch = useDebounced(search);
  const query = useMemo<SalesHistoryFilter>(() => {
    const now = new Date();
    return {
      search: debouncedSearch,
      status: filter === 'Pendientes' ? 'pending' : filter === 'Pagadas' ? 'paid' : undefined,
      from: filter === 'Este mes' ? new Date(now.getFullYear(), now.getMonth(), 1).toISOString() : undefined,
    };
  }, [debouncedSearch, filter]);

  const { sales, total, isLoading, isLoadingError, isFetching, isPlaceholderData, refetch, hasNextPage, fetchNextPage, isFetchingNextPage, isFetchNextPageError } = useSalesHistory(query);
  const { deleteSale } = useSaleActions();
  const { assignSale, isAssigning, assigningSaleId } = useAssignSale();
  const sellersQuery = useSellers(role === 'SUPERADMIN');
  const days = groupByDay(sales);

  const handleAssign = (saleId: string, sellerId: string) => {
    if (!sellerId) return;
    assignSale({ saleId, sellerId }).then(() => toast.success('Vendedor asignado'), (error: Error) => toast.error(error.message));
  };

  return (
    <MainLayout title="Historial">
      <div className="mx-auto max-w-xl space-y-5 pb-24">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-slate-600" aria-hidden />
          <input
            type="search"
            aria-label="Buscar por cliente o producto"
            placeholder="Buscar por cliente o producto..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="block min-h-12 w-full rounded-2xl border border-slate-200 bg-white pr-4 pl-11 text-base text-slate-800 outline-none"
          />
        </div>

        <div role="group" aria-label="Filtrar ventas" className="flex flex-wrap gap-2">
          {FILTERS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={filter === option}
              onClick={() => setFilter(option)}
              className={cn('min-h-11 rounded-full px-4 text-sm font-bold transition-colors', filter === option ? 'bg-primary text-white' : 'bg-slate-200/70 text-slate-700')}
            >
              {option}
            </button>
          ))}
        </div>

        {isLoading ? (
          <p role="status" className="p-16 text-center text-sm text-slate-600">Cargando ventas...</p>
        ) : isLoadingError ? (
          <LoadError what="las ventas" onRetry={refetch} isRetrying={isFetching} />
        ) : sales.length === 0 ? (
          <div className="flex flex-col items-center rounded-3xl border border-slate-100 bg-white p-12 text-center">
            <ShoppingBag size={40} className="mb-2 text-slate-600" aria-hidden />
            <p className="text-sm text-slate-600">
              {query.search || filter !== 'Todas' ? 'Ninguna venta coincide con la búsqueda o el filtro.' : 'Aún no hay ventas.'}
            </p>
          </div>
        ) : (
          <div className={cn('space-y-6 transition-opacity', isPlaceholderData && 'opacity-50')}>
            {days.map(([day, daySales]) => (
              <section key={day}>
                <h2 className="mb-2 text-sm font-bold text-slate-600 first-letter:uppercase">{dayLabel(new Date(day))}</h2>
                <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  {daySales.map((sale) => {
                    const count = sale.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
                    return (
                      <li key={sale.id}>
                        <button type="button" onClick={() => setOpen({ sale, view: 'detail' })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 active:bg-slate-100">
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-bold break-words text-slate-800">{sale.client?.name ?? 'Cliente eliminado'}</span>
                            <span className="block text-xs text-slate-600">
                              {new Date(sale.created_at).toLocaleTimeString('es-VE', { hour: 'numeric', minute: '2-digit' })} · {count} {count === 1 ? 'producto' : 'productos'}
                              {!isSeller && ` · ${sale.creator_profile?.name ?? 'Sin asignar'}`}
                            </span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end gap-1">
                            <span className="text-sm font-black text-primary">{formatCurrencyUsd(sale.total_usd)}</span>
                            <SaleStatusBadge status={sale.status} />
                          </span>
                          <ChevronRight size={16} className="shrink-0 text-slate-600" aria-hidden />
                        </button>
                        {role === 'SUPERADMIN' && !sale.created_by && (
                          <div className="px-4 pb-3">
                            <select
                              aria-label={`Asignar vendedor a la venta de ${sale.client?.name}`}
                              disabled={isAssigning && assigningSaleId === sale.id}
                              value=""
                              onChange={(event) => handleAssign(sale.id, event.target.value)}
                              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-700"
                            >
                              <option value="">Asignar vendedor a esta venta</option>
                              {sellersQuery.data?.filter((seller) => seller.is_active && !seller.deleted_at).map((seller) => (
                                <option key={seller.id} value={seller.id}>{seller.name}</option>
                              ))}
                            </select>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}

            <div className="space-y-2 text-center">
              <p className="text-xs text-slate-600">{sales.length} de {total} ventas</p>
              {isFetchNextPageError && <p role="alert" className="text-sm font-semibold text-red-800">No pudimos cargar más ventas.</p>}
              {hasNextPage && (
                <Button variant="secondary" onClick={() => fetchNextPage()} disabled={isFetchingNextPage} className="w-full">
                  {isFetchingNextPage ? 'Cargando...' : isFetchNextPageError ? 'Reintentar' : 'Cargar más'}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      <Link href="/sales" aria-label="Nueva venta" className={fabClass}>
        <Plus size={24} aria-hidden />
      </Link>

      {open?.view === 'detail' && (
        <SaleDetail
          sale={open.sale}
          isSeller={isSeller}
          onEdit={() => setOpen({ ...open, view: 'edit' })}
          onDelete={() => setOpen({ ...open, view: 'delete' })}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.view === 'edit' && <EditSale sale={open.sale} onClose={() => setOpen(null)} />}
      {open?.view === 'delete' && (
        <ConfirmDialog
          title="Eliminar venta"
          confirmLabel="Eliminar"
          onConfirm={async () => {
            await deleteSale(open.sale.id);
            toast.success('Venta eliminada');
          }}
          onClose={() => setOpen(null)}
        >
          <p>
            Se eliminará la venta de <strong>{open.sale.client?.name}</strong> por <strong>{formatCurrencyUsd(open.sale.total_usd)}</strong> del{' '}
            {formatDate(open.sale.created_at)}, junto con sus pagos. No se puede deshacer.
          </p>
        </ConfirmDialog>
      )}
    </MainLayout>
  );
}
