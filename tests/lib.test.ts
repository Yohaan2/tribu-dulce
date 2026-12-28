import assert from 'node:assert/strict';
import { test } from 'node:test';
import { debtMessage, groupDebts, isPayday, whatsappUrl } from '@/lib/debts';
import { nextAttempt } from '@/lib/attempt';
import type { Sale } from '@/types';

const sale = (id: string, client: string, total_usd: number, paid = 0, daysAgo = 0) => ({
  id, client_id: client, total_usd, total_bs: 0, status: 'PARTIAL', created_by: null,
  created_at: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
  client: { id: client, name: client, phone: null, created_at: '' },
  items: [], payments: paid ? [{ id: `p${id}`, sale_id: id, amount_usd: paid, amount_bs: 0, created_at: '' }] : [],
}) as Sale;

test('agrupa deudas por cliente y separa lo filtrado del total', () => {
  const sales = [sale('1', 'Ana', 10, 4), sale('2', 'Ana', 0.1, 0, 20), sale('3', 'Luis', 50, 50), sale('4', 'Eva', 8)];
  const all = groupDebts(sales, 'TODAS', '');
  assert.deepEqual(all.map((debt) => [debt.client.name, debt.owedUsd]), [['Eva', 8], ['Ana', 6.1]]);
  const [, ana] = groupDebts(sales, 'HOY', '');
  assert.deepEqual([ana.owedUsd, ana.totalOwedUsd], [6, 6.1]);
  assert.equal(groupDebts(sales, 'TODAS', 'AN').length, 1);
});

test('el mensaje de cobro omite lo que no se conoce', () => {
  const base = { name: 'Ana', owedUsd: 5, overdue: false };
  assert.match(debtMessage({ ...base, owedBs: 500, paymentDetails: 'Banco 123' }), /5\.00\$\n\nNuestros datos de pago son los siguientes Banco 123 Bs 500\.00\n\n/);
  assert.doesNotMatch(debtMessage({ ...base, owedBs: null, paymentDetails: null }), /Bs|datos de pago|null/);
});

test('teléfonos y días de quincena', () => {
  assert.match(whatsappUrl('0412-1234567'), /phone=584121234567$/);
  assert.equal(isPayday(new Date(2027, 1, 28)), true);
  assert.equal(isPayday(new Date(2027, 1, 27)), false);
  assert.equal(isPayday(new Date(2027, 2, 15)), true);
});

test('reintentar lo mismo reutiliza la clave; un cambio crea otra', () => {
  const first = nextAttempt(null, { total: 1 });
  assert.equal(nextAttempt(first, { total: 1 }), first);
  assert.notEqual(nextAttempt(first, { total: 2 }).key, first.key);
});
