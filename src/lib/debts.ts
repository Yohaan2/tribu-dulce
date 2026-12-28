import { Client, Sale } from '@/types';

export type DebtFilter = 'TODAS' | 'HOY' | 'SEMANA' | 'MES';

export interface ClientDebt {
  client: Client;
  sales: Sale[];
  /** Pendiente de las ventas que pasan el filtro. */
  owedUsd: number;
  /** Pendiente de todas las ventas del cliente, sin filtro. */
  totalOwedUsd: number;
  productCount: number;
  oldest: string;
  sellers: string;
}

const FILTER_DAYS: Record<DebtFilter, number> = { TODAS: Infinity, HOY: 0, SEMANA: 7, MES: 30 };

export const paidUsd = (sale: Sale) => (sale.payments ?? []).reduce((sum, payment) => sum + payment.amount_usd, 0);
const owed = (sale: Sale) => Math.max(0, Math.round((sale.total_usd - paidUsd(sale)) * 100) / 100);
const sum = (values: number[]) => Math.round(values.reduce((total, value) => total + value, 0) * 100) / 100;

/** Agrupa las ventas pendientes por cliente, de mayor a menor deuda. */
export function groupDebts(sales: Sale[], filter: DebtFilter, search: string): ClientDebt[] {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  if (filter !== 'TODAS') since.setDate(since.getDate() - FILTER_DAYS[filter]);
  const term = search.trim().toLowerCase();

  const byClient = new Map<string, Sale[]>();
  for (const sale of sales) {
    if (!sale.client || owed(sale) <= 0 || !sale.client.name.toLowerCase().includes(term)) continue;
    byClient.set(sale.client.id, [...(byClient.get(sale.client.id) ?? []), sale]);
  }

  return [...byClient.values()]
    .flatMap((all) => {
      const visible = filter === 'TODAS' ? all : all.filter((sale) => new Date(sale.created_at) >= since);
      if (visible.length === 0) return [];
      return [{
        client: visible[0].client!,
        sales: visible,
        owedUsd: sum(visible.map(owed)),
        totalOwedUsd: sum(all.map(owed)),
        productCount: visible.flatMap((sale) => sale.items ?? []).reduce((count, item) => count + item.quantity, 0),
        oldest: visible.map((sale) => sale.created_at).sort()[0],
        sellers: [...new Set(visible.map((sale) => sale.creator_profile?.name || 'Sin asignar'))].join(', '),
      }];
    })
    .sort((a, b) => b.owedUsd - a.owedUsd);
}

/** Las deudas se consideran vencidas los días de quincena: 15, 30 o el último de febrero. */
export function isPayday(today = new Date()): boolean {
  const day = today.getDate();
  if (day === 15 || day === 30) return true;
  const lastOfFebruary = new Date(today.getFullYear(), 2, 0).getDate();
  return today.getMonth() === 1 && day === lastOfFebruary;
}

export function whatsappUrl(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  const url = `https://api.whatsapp.com/send?phone=${digits.startsWith('58') ? digits : `58${digits}`}`;
  return text ? `${url}&text=${encodeURIComponent(text)}` : url;
}

/** Mensaje de cobro. Sin tasa o sin datos de pago configurados, esas partes se omiten. */
export function debtMessage(input: { name: string; owedUsd: number; owedBs: number | null; paymentDetails?: string | null; overdue: boolean }): string {
  const { name, owedUsd, owedBs, paymentDetails, overdue } = input;
  const bs = owedBs === null ? '' : `Bs ${owedBs.toFixed(2)}`;
  const greeting = `Hola ${name}, te escribo de parte de Tribu Dulce, espero estés bien.`;
  const debt = overdue
    ? `Por favor, es necesario que te pongas al día con tu cuenta, estás adeudando un total de ${owedUsd.toFixed(2)}$`
    : `Estás adeudando un total de ${owedUsd.toFixed(2)}$`;
  const details = paymentDetails
    ? `Nuestros datos de pago son los siguientes ${paymentDetails} ${bs}`.trim()
    : bs && `Monto en bolívares: ${bs}`;
  const closing = overdue ? 'Quedo a la espera del capture o acuerdo de entrega de efectivo\u{1F917}' : 'Quedo a la espera del capture \u{1F917}';
  return [`${greeting} ${debt}`, details, closing].filter(Boolean).join('\n\n');
}
