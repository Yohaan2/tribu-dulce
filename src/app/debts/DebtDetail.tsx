'use client';

import { MessageSquareText, Phone, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { usePaymentDetails } from '@/hooks/usePaymentDetails';
import { ClientDebt, debtMessage, paidUsd, whatsappUrl } from '@/lib/debts';
import { formatCurrencyBs, formatCurrencyUsd, formatDate, usdToBs } from '@/lib/utils';

interface DebtDetailProps {
  debt: ClientDebt;
  rate: number | null;
  isSeller: boolean;
  onPay: () => void;
  onClose: () => void;
}

export function DebtDetail({ debt, rate, isSeller, onPay, onClose }: DebtDetailProps) {
  const { data: paymentDetails } = usePaymentDetails();
  const { client, sales } = debt;
  const newestFirst = [...sales].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const payments = sales.flatMap((sale) => sale.payments ?? []).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const billed = sales.reduce((sum, sale) => sum + sale.total_usd, 0);
  const paid = sales.reduce((sum, sale) => sum + paidUsd(sale), 0);
  const owedBs = usdToBs(debt.owedUsd, rate);

  const messages = [
    { label: 'Recordatorio de cobro', overdue: false, icon: MessageSquareText },
    { label: 'Aviso de deuda vencida', overdue: true, icon: TriangleAlert },
  ];

  return (
    <Dialog
      title={client.name}
      onClose={onClose}
      footer={!isSeller && <Button onClick={onPay} className="w-full">Registrar pago · {formatCurrencyUsd(debt.owedUsd)}</Button>}
    >
      <div className="space-y-6">
        <dl className="space-y-1 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
          <div className="flex justify-between"><dt>Facturado</dt><dd className="font-bold">{formatCurrencyUsd(billed)}</dd></div>
          <div className="flex justify-between"><dt>Abonado</dt><dd className="font-bold text-emerald-800">{formatCurrencyUsd(paid)}</dd></div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-black text-primary">
            <dt>Pendiente</dt><dd>{formatCurrencyUsd(debt.owedUsd)} · {formatCurrencyBs(owedBs)}</dd>
          </div>
          {!isSeller && <div className="flex justify-between gap-3 pt-1"><dt>Vendedor</dt><dd className="text-right font-bold">{debt.sellers}</dd></div>}
        </dl>

        <section>
          <h3 className="mb-2 text-sm font-bold text-slate-700">
            {sales.length} {sales.length === 1 ? 'venta pendiente' : 'ventas pendientes'}
          </h3>
          <ul className="space-y-3">
            {newestFirst.map((sale) => (
              <li key={sale.id} className="rounded-2xl border border-slate-200 p-3">
                <p className="mb-1 text-xs font-semibold text-slate-600">{formatDate(sale.created_at)}</p>
                {sale.items?.map((item) => (
                  <p key={item.id} className="flex justify-between gap-3 py-0.5 text-sm">
                    <span className="break-words text-slate-800">{item.quantity} x {item.product?.name ?? 'Producto'} <span className="text-slate-600">({formatCurrencyUsd(item.unit_price)})</span></span>
                    <strong className="shrink-0">{formatCurrencyUsd(item.subtotal)}</strong>
                  </p>
                ))}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-bold text-slate-700">Abonos</h3>
          {payments.length === 0 ? (
            <p className="text-sm text-slate-600">Aún no hay abonos.</p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
              {payments.map((payment) => (
                <li key={payment.id} className="flex justify-between gap-3 p-3 text-sm">
                  <span className="text-slate-600">{formatDate(payment.created_at)}</span>
                  <span className="text-right">
                    <strong className="text-emerald-800">{formatCurrencyUsd(payment.amount_usd)}</strong>
                    <span className="block text-xs text-slate-600">{formatCurrencyBs(payment.amount_bs)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {client.phone && (
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-slate-700">Contactar</h3>
            <a href={`tel:${client.phone}`} className="flex min-h-12 items-center gap-3 rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-800">
              <Phone size={18} className="text-primary" aria-hidden /> Llamar al {client.phone}
            </a>
            {messages.map(({ label, overdue, icon: Icon }) => (
              <a
                key={label}
                href={whatsappUrl(client.phone!, debtMessage({ name: client.name, owedUsd: debt.owedUsd, owedBs, paymentDetails, overdue }))}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-12 items-center gap-3 rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-800"
              >
                <Icon size={18} className={overdue ? 'text-amber-700' : 'text-emerald-700'} aria-hidden /> WhatsApp: {label}
              </a>
            ))}
            {paymentDetails === null && !isSeller && (
              <p className="text-xs text-slate-600">Los mensajes van sin datos de pago: falta configurar PAYMENT_DETAILS en el servidor.</p>
            )}
          </section>
        )}
      </div>
    </Dialog>
  );
}
