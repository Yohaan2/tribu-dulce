'use client';

import { useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { LoadError } from '@/components/ui/load-error';
import { toast } from '@/components/ui/toaster';
import { useExchangeRate } from '@/hooks/useExchangeRate';
import { ROLE_LABELS } from '@/lib/roles';
import { useAuthStore } from '@/stores/auth.store';
import { ExchangeRate } from '@/types';

function RateForm({ current }: { current?: ExchangeRate }) {
  const { updateExchangeRate, isUpdating } = useExchangeRate();
  const [rate, setRate] = useState(current ? String(current.rate) : '');
  const [source, setSource] = useState(current?.source ?? 'BCV');
  const [error, setError] = useState('');

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      await updateExchangeRate({ rate: Number(rate), source: source.trim() || 'Manual' });
      toast.success('Tasa de cambio actualizada');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar la tasa.');
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Bolívares por dólar" type="number" inputMode="decimal" step="0.01" min="0.01" required value={rate} onChange={(event) => setRate(event.target.value)} />
        <Field label="Fuente" required value={source} onChange={(event) => setSource(event.target.value)} placeholder="Ej. BCV" />
      </div>
      <FormError message={error} />
      <Button type="submit" disabled={isUpdating || !rate} className="w-full sm:w-auto">{isUpdating ? 'Guardando...' : 'Guardar tasa'}</Button>
    </form>
  );
}

export default function SettingsPage() {
  const { exchangeRate, isLoading, isFetching, refetch } = useExchangeRate();
  const user = useAuthStore((state) => state.user);

  return (
    <MainLayout title="Configuración">
      <div className="max-w-2xl space-y-6">
        <section className="space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div>
            <h2 className="font-bold text-slate-800">Tasa de cambio</h2>
            <p className="text-sm text-slate-600">Se usa para calcular los bolívares de las ventas y los cobros nuevos.</p>
          </div>
          {isLoading ? (
            <p role="status" className="py-6 text-center text-sm text-slate-600">Cargando tasa...</p>
          ) : (
            <>
              {!exchangeRate && <LoadError what="la tasa de cambio" onRetry={refetch} isRetrying={isFetching} />}
              {/* La clave reinicia el formulario cuando llega otra tasa */}
              <RateForm key={exchangeRate?.id ?? 'sin-tasa'} current={exchangeRate ?? undefined} />
            </>
          )}
        </section>

        {user && (
          <section className="rounded-2xl border border-slate-100 bg-white p-5 text-sm text-slate-700 shadow-sm">
            <h2 className="mb-2 text-base font-bold text-slate-800">Tu cuenta</h2>
            <p>{user.name}</p>
            <p>{ROLE_LABELS[user.role]}</p>
          </section>
        )}
      </div>
    </MainLayout>
  );
}
