'use client';

import { useEffect, useState } from 'react';
import { CalendarDays, Loader2, Minus, Plus, User } from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import DateInput from '@/components/ui/date-input';
import { Dialog } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/form-error';
import { LoadError } from '@/components/ui/load-error';
import SelectInput from '@/components/ui/select-input';
import { toast } from '@/components/ui/toaster';
import { useClients } from '@/hooks/useClients';
import { useExchangeRate } from '@/hooks/useExchangeRate';
import { useProducts } from '@/hooks/useProducts';
import { useCreateSale } from '@/hooks/useSales';
import { nextAttempt } from '@/lib/attempt';
import { formatCurrencyBs, formatCurrencyUsd, usdToBs } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useSalesStore } from '@/stores/sales.store';
import { SaleStatus } from '@/types';

const STATUS_OPTIONS: Array<{ value: SaleStatus; label: string }> = [
  { value: 'PAID', label: 'Pagado' },
  { value: 'PENDING', label: 'Pendiente' },
  { value: 'PARTIAL', label: 'Abono' },
];

function QuantityControl({ name, quantity, onChange }: { name: string; quantity: number; onChange: (quantity: number) => void }) {
  const button = 'flex h-11 w-11 items-center justify-center rounded-xl active:scale-95 transition-transform';
  return (
    <div className="flex shrink-0 items-center">
      {quantity > 0 && (
        <>
          <button type="button" onClick={() => onChange(quantity - 1)} aria-label={`Quitar uno de ${name}`} className={`${button} border border-slate-300 bg-white text-slate-700`}>
            <Minus size={18} aria-hidden />
          </button>
          <span className="w-10 text-center text-base font-black tabular-nums">{quantity}</span>
        </>
      )}
      <button type="button" onClick={() => onChange(quantity + 1)} aria-label={`Agregar ${name}`} className={`${button} bg-primary text-white`}>
        <Plus size={18} aria-hidden />
      </button>
    </div>
  );
}

export default function SalesPage() {
  const isSeller = useAuthStore((state) => state.user?.role === 'EMPLOYEE');
  const { items, client, status, partialPayment, saleDate, attempt, update, setQuantity, syncProducts, reset } = useSalesStore();

  const [clientSearch, setClientSearch] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState('');

  const clientsQuery = useClients(1, 20, clientSearch);
  const productsQuery = useProducts();
  const rateQuery = useExchangeRate();
  const { createSale, isCreating } = useCreateSale();

  const { products } = productsQuery;
  useEffect(() => {
    if (products.length > 0) syncProducts(products);
  }, [products, syncProducts]);

  const rate = rateQuery.exchangeRate ? Number(rateQuery.exchangeRate.rate) : null;
  const totalUsd = items.reduce((sum, item) => sum + Math.round(item.price_usd * 100) * item.quantity, 0) / 100;
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const paid = status === 'PARTIAL' ? Number(partialPayment) || 0 : 0;

  // El cliente elegido sigue en la lista aunque no salga en la primera página
  const clients = client && !clientSearch && !clientsQuery.clients.some(({ id }) => id === client.id)
    ? [client, ...clientsQuery.clients]
    : clientsQuery.clients;

  const handleDateChange = (day: Date) => {
    const date = new Date();
    if (day.toDateString() === date.toDateString()) return update({ saleDate: null });
    date.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
    update({ saleDate: date.toISOString() });
  };

  const handleSave = async () => {
    if (!client) return setError('Elige un cliente.');
    if (rate === null) return setError('Sin tasa de cambio no se puede guardar la venta.');
    if (status === 'PARTIAL' && paid <= 0) return setError('Escribe cuánto abonó.');
    if (status === 'PARTIAL' && paid >= totalUsd) return setError('El abono debe ser menor al total. Si pagó todo, elige Pagado.');

    const sale = {
      client_id: client.id,
      items: items.map(({ product_id, quantity, price_usd }) => ({ product_id, quantity, unit_price: price_usd })),
      status,
      created_at: saleDate ? new Date(saleDate) : undefined,
      partial_payment_usd: status === 'PARTIAL' ? paid : null,
    };
    const current = nextAttempt(attempt, sale);
    update({ attempt: current });
    setError('');

    try {
      const saved = await createSale({ ...sale, idempotency_key: current.key });
      reset();
      setReviewing(false);
      toast.success(`Venta registrada: ${formatCurrencyUsd(saved.total_usd)} a ${client.name}`);
    } catch (reason) {
      setError(`${reason instanceof Error ? reason.message : 'Error desconocido.'} La venta sigue aquí; si guardas de nuevo, no se registrará dos veces.`);
    }
  };

  const rateWarning = rate === null && !rateQuery.isLoading && (
    <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-950">
      <span>Sin tasa de cambio no se puede guardar la venta.</span>
      <button type="button" onClick={() => rateQuery.refetch()} disabled={rateQuery.isFetching} className="min-h-11 shrink-0 rounded-lg bg-amber-900 px-3 font-bold text-white disabled:opacity-60">
        {rateQuery.isFetching ? 'Cargando...' : 'Reintentar'}
      </button>
    </div>
  );

  return (
    <MainLayout title="Nueva venta">
      <div className="mx-auto max-w-2xl space-y-6 pb-32">
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-700">
            <User size={16} className="text-secondary" aria-hidden /> Cliente
          </h2>
          <SelectInput
            options={clients.map(({ id, name, phone }) => ({ value: id, label: phone ? `${name} (${phone})` : name }))}
            value={client?.id || ''}
            onChange={(id) => update({ client: clients.find((option) => option.id === id) ?? null })}
            onSearch={setClientSearch}
            isSearching={clientsQuery.isFetching}
            emptyMessage={clientsQuery.loadFailed ? 'No pudimos cargar los clientes. Revisa tu conexión.' : 'Aún no hay clientes.'}
            placeholder="Seleccionar cliente"
            ariaLabel="Cliente"
          />
        </section>

        {!isSeller && (
          <section className="space-y-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-700">
              <CalendarDays size={16} className="text-secondary" aria-hidden /> Fecha
            </h2>
            <DateInput value={saleDate ?? undefined} onChange={handleDateChange} placeholder="Hoy (toca para cambiarla)" ariaLabel="Fecha de la venta" />
          </section>
        )}

        <section className="space-y-3">
          <h2 className="text-sm font-bold text-slate-700">Productos</h2>
          {productsQuery.isLoading ? (
            <p className="rounded-2xl bg-white p-10 text-center text-sm text-slate-600">Cargando productos...</p>
          ) : productsQuery.loadFailed ? (
            <LoadError what="los productos" onRetry={productsQuery.refetch} isRetrying={productsQuery.isFetching} />
          ) : products.length === 0 ? (
            <p className="rounded-2xl bg-white p-10 text-center text-sm text-slate-600">
              No hay productos. Agrégalos en la sección Productos.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-white">
              {products.map((product) => (
                <li key={product.id} className="flex items-center justify-between gap-3 p-3 pl-4">
                  <div className="min-w-0">
                    <p className="font-bold break-words text-slate-800">{product.name}</p>
                    <p className="text-sm font-black text-primary">{formatCurrencyUsd(product.price_usd)}</p>
                  </div>
                  <QuantityControl
                    name={product.name}
                    quantity={items.find((item) => item.product_id === product.id)?.quantity ?? 0}
                    onChange={(quantity) => setQuantity(product, quantity)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-16 z-20 border-t border-slate-200 bg-white px-5 py-3 shadow-[0_-8px_30px_rgba(0,0,0,0.05)] md:bottom-0 md:left-64">
        <div className="mx-auto max-w-2xl">
          {rateWarning}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-slate-600">{totalItems} {totalItems === 1 ? 'producto' : 'productos'}</p>
              <p className="text-xl font-black text-primary tabular-nums">
                {formatCurrencyUsd(totalUsd)}{' '}
                <span className="text-xs font-bold text-slate-600">{formatCurrencyBs(usdToBs(totalUsd, rate))}</span>
              </p>
            </div>
            <Button onClick={() => { setError(''); setReviewing(true); }} disabled={items.length === 0} className="px-6">Revisar</Button>
          </div>
        </div>
      </div>

      {reviewing && (
        <Dialog
          title="Revisar venta"
          onClose={() => setReviewing(false)}
          footer={
            <>
              {rateWarning}
              <Button onClick={handleSave} disabled={isCreating || items.length === 0 || rate === null} className="w-full">
                {isCreating && <Loader2 size={16} className="animate-spin" aria-hidden />}
                {isCreating ? 'Guardando...' : `Guardar venta · ${formatCurrencyUsd(totalUsd)}`}
              </Button>
            </>
          }
        >
          <div className="space-y-5">
            <p className="text-sm text-slate-700">
              Cliente: <strong>{client?.name ?? 'sin elegir'}</strong>
              {saleDate && <> · Fecha: <strong>{new Date(saleDate).toLocaleDateString('es-VE')}</strong></>}
            </p>

            <ul className="divide-y divide-slate-100">
              {items.map((item) => (
                <li key={item.product_id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold break-words text-slate-800">{item.name}</p>
                    <p className="text-xs text-slate-600">{item.quantity} x {formatCurrencyUsd(item.price_usd)} = {formatCurrencyUsd(item.quantity * item.price_usd)}</p>
                  </div>
                  <QuantityControl
                    name={item.name}
                    quantity={item.quantity}
                    onChange={(quantity) => setQuantity({ id: item.product_id, name: item.name, price_usd: item.price_usd }, quantity)}
                  />
                </li>
              ))}
              {items.length === 0 && <li className="py-4 text-center text-sm text-slate-600">No quedan productos en la venta.</li>}
            </ul>

            <fieldset>
              <legend className="mb-2 text-sm font-bold text-slate-800">¿Cómo queda el pago?</legend>
              <div className="grid grid-cols-3 gap-2">
                {STATUS_OPTIONS.map(({ value, label }) => (
                  <label key={value} className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-700 has-checked:border-primary has-checked:bg-primary has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary">
                    <input type="radio" name="status" value={value} checked={status === value} onChange={() => update({ status: value })} className="sr-only" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>

            {status === 'PARTIAL' && (
              <div className="space-y-2 rounded-xl bg-slate-50 p-4">
                <label htmlFor="partial" className="block text-sm font-bold text-slate-800">Monto del abono (USD)</label>
                <input
                  id="partial"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={partialPayment}
                  onChange={(event) => update({ partialPayment: event.target.value })}
                  placeholder="0.00"
                  className="block min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3 text-base outline-none"
                />
                <p className="flex justify-between text-sm text-slate-700">
                  <span>Queda debiendo</span>
                  <strong>
                    {formatCurrencyUsd(Math.max(0, totalUsd - paid))} · {formatCurrencyBs(usdToBs(Math.max(0, totalUsd - paid), rate))}
                  </strong>
                </p>
              </div>
            )}

            <FormError message={error} />
          </div>
        </Dialog>
      )}
    </MainLayout>
  );
}
