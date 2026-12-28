'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { formatCurrencyBs, formatCurrencyUsd, formatDate } from '@/lib/utils';
import { Sale } from '@/types';
import { SaleStatusBadge } from './SaleStatusBadge';

interface SaleDetailProps {
  sale: Sale;
  isSeller: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function SaleDetail({ sale, isSeller, onEdit, onDelete, onClose }: SaleDetailProps) {
  const payments = sale.payments ?? [];
  return (
    <Dialog
      title={sale.client?.name ?? 'Cliente eliminado'}
      onClose={onClose}
      footer={!isSeller && (
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onDelete}><Trash2 size={16} aria-hidden /> Eliminar</Button>
          <Button onClick={onEdit}><Pencil size={16} aria-hidden /> Editar</Button>
        </div>
      )}
    >
      <div className="space-y-5 text-sm text-slate-700">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p>{formatDate(sale.created_at)}</p>
            {sale.client?.phone && <p>{sale.client.phone}</p>}
            {!isSeller && <p>Vendedor: {sale.creator_profile?.name ?? 'Sin asignar'}</p>}
          </div>
          <SaleStatusBadge status={sale.status} />
        </div>

        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 px-4">
          {sale.items?.map((item) => (
            <li key={item.id} className="flex justify-between gap-3 py-3">
              <span className="break-words">
                {item.quantity} x {item.product?.name ?? 'Producto'} <span className="text-slate-600">({formatCurrencyUsd(item.unit_price)})</span>
              </span>
              <strong className="shrink-0">{formatCurrencyUsd(item.subtotal)}</strong>
            </li>
          ))}
          <li className="flex justify-between gap-3 py-3 text-base font-black text-primary">
            <span>Total</span>
            <span className="text-right">
              {formatCurrencyUsd(sale.total_usd)}
              <span className="block text-xs font-semibold text-slate-600">{formatCurrencyBs(sale.total_bs)}</span>
            </span>
          </li>
        </ul>

        {payments.length > 0 && (
          <section>
            <h3 className="mb-2 font-bold">Pagos</h3>
            <ul className="space-y-1">
              {payments.map((payment) => (
                <li key={payment.id} className="flex justify-between gap-3">
                  <span className="text-slate-600">{formatDate(payment.created_at)}</span>
                  <strong className="text-emerald-800">{formatCurrencyUsd(payment.amount_usd)}</strong>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Dialog>
  );
}
