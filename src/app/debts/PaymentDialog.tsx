'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/form-error';
import { toast } from '@/components/ui/toaster';
import { useDebts } from '@/hooks/useDebts';
import { ClientDebt } from '@/lib/debts';
import { formatCurrencyUsd, usdToBs } from '@/lib/utils';

const inputClass = 'mt-1.5 block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-800 outline-none';

export function PaymentDialog({ debt, rate, onClose }: { debt: ClientDebt; rate: number | null; onClose: () => void }) {
  const { payDebt, isPaying } = useDebts();
  const toBs = (usd: number) => usdToBs(usd, rate)?.toFixed(2) ?? '';
  const [amountUsd, setAmountUsd] = useState(debt.owedUsd.toFixed(2));
  const [amountBs, setAmountBs] = useState(toBs(debt.owedUsd));
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const usd = Number(amountUsd);
    if (!(usd > 0)) return setError('Escribe un monto mayor a $0.');
    if (usd > debt.totalOwedUsd) return setError(`El pago supera la deuda de ${formatCurrencyUsd(debt.totalOwedUsd)}.`);

    setError('');
    try {
      await payDebt({ clientId: debt.client.id, amountUsd: usd, amountBs: Number(amountBs) || 0 });
      toast.success(`Pago registrado: ${formatCurrencyUsd(usd)} de ${debt.client.name}`);
      onClose();
    } catch (reason) {
      setError(`${reason instanceof Error ? reason.message : 'Error desconocido.'} Si lo intentas de nuevo, no se registrará dos veces.`);
    }
  };

  return (
    <Dialog
      title="Registrar pago"
      onClose={onClose}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="payment-form" disabled={isPaying || !amountUsd}>{isPaying ? 'Guardando...' : 'Confirmar pago'}</Button>
        </div>
      }
    >
      <form id="payment-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
          <p className="flex justify-between gap-3"><span>Cliente</span><strong>{debt.client.name}</strong></p>
          <p className="flex justify-between gap-3"><span>Deuda total</span><strong className="text-primary">{formatCurrencyUsd(debt.totalOwedUsd)}</strong></p>
          <p className="pt-1 text-xs text-slate-600">El pago se aplica primero a la venta más antigua.</p>
        </div>

        <label className="block text-sm font-bold text-slate-700">
          Monto en dólares
          <input
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            required
            value={amountUsd}
            onChange={(event) => {
              setAmountUsd(event.target.value);
              if (rate !== null) setAmountBs(event.target.value ? toBs(Number(event.target.value)) : '');
            }}
            className={inputClass}
          />
        </label>

        <label className="block text-sm font-bold text-slate-700">
          Monto en bolívares ({rate === null ? 'sin tasa: escríbelo a mano' : `tasa: ${rate} Bs`})
          <input
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            required
            value={amountBs}
            onChange={(event) => setAmountBs(event.target.value)}
            className={inputClass}
          />
        </label>

        <FormError message={error} />
      </form>
    </Dialog>
  );
}
