'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useClients } from '@/hooks/useClients';
import { useProducts } from '@/hooks/useProducts';
import { useSales } from '@/hooks/useSales';
import { useExchangeRate } from '@/hooks/useExchangeRate';
import { useSalesStore } from '@/stores/sales.store';
import { useAuthStore } from '@/stores/auth.store';
import { Attempt, nextAttempt } from '@/lib/attempt';
import { formatCurrencyUsd, formatCurrencyBs, usdToBs } from '@/lib/utils';
import { LoadError } from '@/components/ui/load-error';
import { ShoppingCart, User, Plus, Minus, Trash, Check, Loader2, Save, CalendarDays } from 'lucide-react';
import { SaleStatus } from '@/types';
import SelectInput, { SelectOption } from '@/components/ui/select-input';
import DateInput from '@/components/ui/date-input';

export default function SalesPage() {
  const isSeller = useAuthStore((state) => state.user?.role === 'EMPLOYEE');
  const [clientSearch, setClientSearch] = useState('');
  const { clients, isFetching: clientsFetching, loadFailed: clientsFailed } = useClients(1, 20, clientSearch);
  const { products, isLoading: productsLoading, loadFailed: productsFailed, isFetching: productsFetching, refetch: refetchProducts } = useProducts();
  const { createSale, isCreating } = useSales();
  const { exchangeRate, isLoading: rateLoading, isFetching: rateFetching, refetch: refetchRate } = useExchangeRate();
  const rate = exchangeRate ? Number(exchangeRate.rate) : null;

  // Zustand Store
  const {
    items,
    client,
    status,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    setClient,
    setStatus,
    setExchangeRate,
    calculateTotal,
  } = useSalesStore();

  // Sincronizar tasa de cambio en Zustand
  useEffect(() => {
    setExchangeRate(rate);
  }, [rate, setExchangeRate]);

  const { totalUsd, totalBs } = calculateTotal();
  const [successMessage, setSuccessMessage] = useState('');

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const [partialPayment, setPartialPayment] = useState<string>('');
  // null = ahora: la fecha se toma al guardar, no al abrir la pantalla
  const [saleDate, setSaleDate] = useState<Date | null>(null);
  const attempt = useRef<Attempt | null>(null);

  const clientResults = client && !clientSearch && !clients.some(({ id }) => id === client.id) ? [client, ...clients] : clients;
  const clientOptions: SelectOption[] = clientResults.map(({ id, name, phone }) => ({
    value: id,
    label: phone ? `${name} (${phone})` : name,
  }));

  const handleDateChange = (day: Date) => {
    const date = new Date();
    if (day.toDateString() === date.toDateString()) return setSaleDate(null);
    date.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
    setSaleDate(date);
  };

  const handleCheckout = async () => {
    if (!client) {
      alert('Por favor, selecciona un cliente para completar la venta.');
      return;
    }
    if (items.length === 0) {
      alert('Agrega al menos un producto a la venta.');
      return;
    }

    if (totalBs === null) {
      alert('No hay tasa de cambio disponible. Reintenta cargarla antes de guardar la venta.');
      return;
    }

    if (status === 'PARTIAL') {
      const amt = parseFloat(partialPayment);
      if (isNaN(amt) || amt <= 0) {
        alert('Por favor, ingresa un monto de abono parcial válido y mayor a cero.');
        return;
      }
      if (amt >= totalUsd) {
        alert('El abono parcial debe ser menor al total de la venta. Si pagó todo el monto, seleccione la opción PAGADO.');
        return;
      }
    }

    try {
      const sale = {
        client_id: client.id,
        items: items.map((item) => ({
          product_id: item.product_id,
          quantity: item.quantity,
          unit_price: item.price_usd,
        })),
        status,
        created_at: saleDate ?? undefined,
        partial_payment_usd: status === 'PARTIAL' ? parseFloat(partialPayment) : null,
      };
      attempt.current = nextAttempt(attempt.current, sale);

      const saved = await createSale({ ...sale, idempotency_key: attempt.current.key });
      attempt.current = null;

      // Limpiar el carrito y mostrar éxito
      clearCart();
      setPartialPayment('');
      setSaleDate(null);
      setSuccessMessage(`Venta registrada: ${formatCurrencyUsd(saved.total_usd)} a ${client.name}`);
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Error desconocido';
      alert(`${reason}\n\nLa venta sigue en pantalla. Puedes guardar de nuevo: no se registrará dos veces.`);
    }
  };

  return (
    <>
      <MainLayout title="Registrar Venta" >
        <div className="grid gap-6 lg:grid-cols-3">

          {/* Columna Izquierda: Selección de Cliente y Catálogo de Productos (Col-span 2) */}
          <div className="lg:col-span-2 space-y-6">

            {/* 1. Selección de Cliente */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2">
                <User size={16} className="text-pink-500" />
                <span>Cliente de la Venta</span>
              </h3>

              <SelectInput
                options={clientOptions}
                value={client?.id || ''}
                onChange={(id) => setClient(clientResults.find((result) => result.id === id) ?? null)}
                onSearch={setClientSearch}
                isSearching={clientsFetching}
                emptyMessage={clientsFailed ? 'No pudimos cargar los clientes. Revisa tu conexión.' : 'Aún no hay clientes.'}
                placeholder="Seleccionar Cliente"
                className="space-y-0!"
              />
            </div>

            {!isSeller && <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2">
                <CalendarDays size={16} className="text-pink-500" />
                <span>Fecha</span>
              </h3>
              <DateInput
                value={saleDate ?? undefined}
                onChange={handleDateChange}
                placeholder="Hoy"
              />
            </div>}

            {/* 2. Catálogo de Productos */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-700">Productos Disponibles</h3>
                {exchangeRate && (
                  <span className="text-xs font-semibold text-slate-500">
                    Tasa: {exchangeRate.rate} Bs/$
                  </span>
                )}
              </div>

              {productsLoading ? (
                <div className="flex h-40 items-center justify-center text-sm text-slate-400 bg-white rounded-2xl border border-slate-100 shadow-sm">
                  Cargando catálogo...
                </div>
              ) : productsFailed ? (
                <LoadError what="los productos" onRetry={refetchProducts} isRetrying={productsFetching} />
              ) : products.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center bg-white rounded-2xl border border-slate-100 shadow-sm">
                  No hay productos en el catálogo. Ve a la sección de Productos para agregar.
                </p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {products.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex items-center justify-between p-4 rounded-2xl border border-slate-100 bg-white hover:border-pink-200 transition-colors"
                    >
                      <div>
                        <p className="font-bold text-slate-800">{prod.name}</p>
                        <p className="text-sm font-black text-pink-600 mt-1">
                          {formatCurrencyUsd(prod.price_usd)}
                        </p>
                      </div>
                      <button
                        onClick={() => addItem(prod)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-pink-50 text-pink-600 hover:bg-pink-600 hover:text-white transition-colors"
                        title="Agregar al Carrito"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Columna Derecha: Resumen del Carrito y Cierre (Check Out) */}
          <div className="flex flex-col justify-between h-fit space-y-6">
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <ShoppingCart size={18} className="text-pink-500" />
                <span>Resumen de Venta</span>
              </h3>

              {successMessage && (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-sm font-semibold text-emerald-800">
                  <Check size={16} className="text-emerald-600" />
                  <span>{successMessage}</span>
                </div>
              )}

              {/* Lista del carrito */}
              {items.length === 0 ? (
                <div className="flex h-20 flex-col items-center justify-center text-slate-400 rounded-2xl my-2">
                  <ShoppingCart size={28} className="stroke-[1.5] mb-2" />
                  <p className="text-xs">El carrito está vacío</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-80 overflow-y-auto mb-4 pr-1">
                  {items.map((item) => (
                    <div
                      key={item.product_id}
                      className="flex items-center justify-between p-3 rounded-2xl bg-white border border-slate-100"
                    >
                      <div className="flex-1 pr-2 truncate">
                        <p className="text-xs font-bold text-slate-800 truncate">{item.name}</p>
                        <p className="text-[10px] text-slate-400">
                          {formatCurrencyUsd(item.price_usd)} c/u
                        </p>
                      </div>

                      {/* Controles de cantidad */}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateQuantity(item.product_id, item.quantity - 1)}
                          className="h-6 w-6 flex items-center justify-center rounded bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="text-xs font-bold text-slate-800 w-4 text-center">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.product_id, item.quantity + 1)}
                          className="h-6 w-6 flex items-center justify-center rounded bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                        >
                          <Plus size={12} />
                        </button>

                        <button
                          onClick={() => removeItem(item.product_id)}
                          className="ml-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Selección de Tipo de Pago / Estatus */}
              <div className="py-4 space-y-3">
                <div>
                  <label className="block text-sm font-bold text-slate-800">
                    Condición / Estado de Cobro
                  </label>
                  <div className="grid grid-cols-3 gap-2 mt-1.5">
                    {(['PAID', 'PENDING', 'PARTIAL'] as SaleStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatus(st)}
                        className={`py-2 rounded-lg text-xs font-bold border transition-colors ${status === st
                          ? 'bg-pink-600 border-pink-600 text-white shadow-sm'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                      >
                        {st === 'PAID' ? 'PAGADO' : st === 'PENDING' ? 'PENDIENTE' : 'ABONO PARCIAL'}
                      </button>
                    ))}
                  </div>
                </div>

                {status === 'PARTIAL' && (
                  <div className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4 border border-slate-100/80 animate-fade-in animate-duration-200">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Monto de Abono (USD)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={partialPayment}
                        onChange={(e) => setPartialPayment(e.target.value)}
                        placeholder="0.00"
                        className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition-colors focus:border-pink-500 focus:ring-1 focus:ring-pink-500"
                      />
                    </div>
                    {(() => {
                      const abono = parseFloat(partialPayment) || 0;
                      const remainingUsd = Math.max(0, totalUsd - abono);
                      const remainingBs = usdToBs(remainingUsd, rate);
                      return (
                        <div className="flex flex-col gap-1.5 text-xs font-semibold border-t border-slate-200/50 pt-2.5">
                          <div className="flex justify-between text-slate-600">
                            <span>Queda debiendo:</span>
                            <span className="text-rose-600 font-extrabold">{formatCurrencyUsd(remainingUsd)}</span>
                          </div>
                          <div className="flex justify-between text-slate-600">
                            <span>Equivalente en Bs:</span>
                            <span className="text-rose-600 font-extrabold">{formatCurrencyBs(remainingBs)}</span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Totales y checkout pegado abajo en móvil */}
        <div className="
        fixed bottom-16 left-0 right-0 z-20 bg-white border-t border-slate-100 px-5 py-4 shadow-[0_-8px_30px_rgba(0,0,0,0.05)]
        md:relative md:bottom-auto md:left-auto md:right-auto md:z-0 md:bg-white md:border md:border-slate-100 md:rounded-2xl md:p-5 md:shadow-sm md:space-y-4
      ">
          <div className="flex items-end justify-between mb-4 md:mb-0">
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Total a cobrar
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl md:text-3xl font-black text-[#541919] tracking-tight">
                  {formatCurrencyUsd(totalUsd)}
                </span>
                <span className="text-xs font-bold text-slate-400">
                  / {formatCurrencyBs(totalBs)}
                </span>
              </div>
            </div>

            <div className="rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-bold text-stone-600 border border-stone-200/50">
              {totalItems} {totalItems === 1 ? 'item' : 'items'}
            </div>
          </div>

          {rate === null && !rateLoading && (
            <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <span>Sin tasa de cambio no se puede guardar la venta.</span>
              <button
                type="button"
                onClick={() => refetchRate()}
                disabled={rateFetching}
                className="min-h-11 shrink-0 rounded-lg bg-amber-900 px-3 font-bold text-white disabled:opacity-60"
              >
                {rateFetching ? 'Cargando...' : 'Reintentar'}
              </button>
            </div>
          )}

          <button
            onClick={handleCheckout}
            disabled={isCreating || items.length === 0 || !client || rate === null}
            className="w-full rounded-xl bg-[#541919] py-3.5 text-sm font-bold text-white shadow-md shadow-[#541919]/10 hover:bg-[#421313] active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2 mt-2 md:mt-4"
          >
            {isCreating ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Procesando venta...</span>
              </>
            ) : (
              <>
                <Save size={16} className="stroke-[2.5]" />
                <span>Guardar Venta</span>
              </>
            )}
          </button>

        </div>
        {/* Espaciador para evitar solapamiento del panel fijo inferior en móvil */}
        <div className="h-20 md:hidden" />
      </MainLayout>
    </>
  );
}
