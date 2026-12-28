'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChoiceGroup } from '@/components/ui/choice-group';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/form-error';
import { QuantityControl } from '@/components/ui/quantity-control';
import { toast } from '@/components/ui/toaster';
import { useExchangeRate } from '@/hooks/useExchangeRate';
import { useProducts } from '@/hooks/useProducts';
import { useSaleActions } from '@/hooks/useSales';
import { SALE_STATUS_OPTIONS } from '@/lib/sale-status';
import { formatCurrencyBs, formatCurrencyUsd, usdToBs } from '@/lib/utils';
import { Sale } from '@/types';

export function EditSale({ sale, onClose }: { sale: Sale; onClose: () => void }) {
  const { products } = useProducts();
  const { exchangeRate } = useExchangeRate();
  const { updateSale, isUpdating } = useSaleActions();

  const [status, setStatus] = useState(sale.status);
  const [items, setItems] = useState(() => (sale.items ?? []).map((item) => ({
    product_id: item.product_id,
    name: item.product?.name ?? 'Producto',
    quantity: item.quantity,
    price: String(item.unit_price),
  })));
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  const newItems = items.map(({ product_id, quantity, price }) => ({ product_id, quantity, unit_price: Number(price) }));
  const oldItems = (sale.items ?? []).map(({ product_id, quantity, unit_price }) => ({ product_id, quantity, unit_price: Number(unit_price) }));
  const itemsChanged = JSON.stringify(newItems) !== JSON.stringify(oldItems);
  const total = newItems.reduce((sum, item) => sum + Math.round(item.unit_price * 100) * item.quantity, 0) / 100;
  // Sin cambios en los productos, la venta conserva los bolívares con que se registró
  const totalBs = itemsChanged ? usdToBs(total, exchangeRate ? Number(exchangeRate.rate) : null) : sale.total_bs;

  // Pasar a Pendiente borra los pagos: hay que decirlo antes de guardar
  const lostPayments = status === 'PENDING' ? sale.payments ?? [] : [];
  const lostAmount = lostPayments.reduce((sum, payment) => sum + payment.amount_usd, 0);

  const updateItem = (index: number, changes: { quantity?: number; price?: string }) => setItems((current) =>
    current.map((item, position) => (position === index ? { ...item, ...changes } : item)).filter((item) => item.quantity > 0)
  );

  const addProduct = (id: string) => {
    const product = products.find((option) => option.id === id);
    if (product) setItems((current) => [...current, { product_id: id, name: product.name, quantity: 1, price: String(product.price_usd) }]);
  };

  const save = async () => {
    await updateSale({ id: sale.id, status, items: itemsChanged ? newItems : undefined });
    toast.success('Venta actualizada');
    onClose();
  };

  const handleSubmit = async () => {
    setError('');
    if (items.some((item) => item.price.trim() === '' || !(Number(item.price) >= 0))) return setError('Revisa los precios.');
    if (lostPayments.length > 0) return setConfirming(true);
    await save().catch((reason) => setError(reason instanceof Error ? reason.message : 'No se pudo guardar.'));
  };

  return (
    <Dialog
      title="Editar venta"
      onClose={onClose}
      footer={
        <Button onClick={handleSubmit} disabled={isUpdating || items.length === 0} className="w-full">
          {isUpdating ? 'Guardando...' : `Guardar cambios · ${formatCurrencyUsd(total)}`}
        </Button>
      }
    >
      <div className="space-y-5">
        <p className="text-sm text-slate-700">Cliente: <strong>{sale.client?.name}</strong></p>

        <ChoiceGroup legend="Estado del pago" options={SALE_STATUS_OPTIONS} value={status} onChange={setStatus} />

        <section>
          <h3 className="mb-2 text-sm font-bold text-slate-800">Productos</h3>
          <ul className="space-y-3">
            {items.map((item, index) => (
              <li key={`${item.product_id}-${index}`} className="rounded-2xl border border-slate-200 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-sm font-bold break-words text-slate-800">{item.name}</span>
                  <button type="button" onClick={() => updateItem(index, { quantity: 0 })} aria-label={`Eliminar ${item.name}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:text-red-700">
                    <Trash2 size={18} aria-hidden />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <QuantityControl name={item.name} quantity={item.quantity} onChange={(quantity) => updateItem(index, { quantity })} />
                  <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                    <span aria-hidden>$</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      aria-label={`Precio de ${item.name}`}
                      value={item.price}
                      onChange={(event) => updateItem(index, { price: event.target.value })}
                      className="min-h-11 w-24 rounded-xl border border-slate-300 px-2 text-base outline-none"
                    />
                  </label>
                </div>
              </li>
            ))}
          </ul>
          {items.length === 0 && <p className="py-3 text-sm text-slate-600">La venta debe tener al menos un producto.</p>}
          <select
            aria-label="Agregar producto"
            value=""
            onChange={(event) => addProduct(event.target.value)}
            className="mt-3 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-700"
          >
            <option value="">Agregar producto...</option>
            {products.filter((product) => !items.some((item) => item.product_id === product.id)).map((product) => (
              <option key={product.id} value={product.id}>{product.name} ({formatCurrencyUsd(product.price_usd)})</option>
            ))}
          </select>
        </section>

        <p className="flex justify-between rounded-2xl bg-slate-50 p-4 text-sm font-bold text-slate-800">
          <span>Total</span>
          <span>{formatCurrencyUsd(total)} · {formatCurrencyBs(totalBs)}</span>
        </p>
        <FormError message={error} />
      </div>

      {confirming && (
        <ConfirmDialog title="Se borrarán los pagos" confirmLabel="Guardar" onConfirm={save} onClose={() => setConfirming(false)}>
          <p>
            Al dejar la venta en Pendiente se {lostPayments.length === 1 ? 'borrará 1 pago' : `borrarán ${lostPayments.length} pagos`} por{' '}
            <strong>{formatCurrencyUsd(lostAmount)}</strong>. No se puede deshacer.
          </p>
        </ConfirmDialog>
      )}
    </Dialog>
  );
}
