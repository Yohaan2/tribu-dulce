import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { GET as getClients } from '@/app/api/clients/route';
import { GET as getCalendar } from '@/app/api/sales/calendar/route';
import { GET as getSales } from '@/app/api/sales/route';
import { db } from '@/lib/db';
import { getDataSource, PredictionEntity, PredictionItemEntity } from '@/lib/db/postgres';
import { SalesService } from '@/services/sales.service';
import type { Sale } from '@/types';
import { apiRequest, closeTestDatabase, createClient, createProduct, createTestDatabase, createUser, setRate } from './helpers';

const DAY = 86_400_000;
const round = (value: number) => Math.round(value * 100) / 100;
const total = (sales: Sale[]) => round(sales.reduce((sum, sale) => sum + sale.total_usd, 0));
const owed = (sale: Sale) => (sale.status === 'PAID' ? 0 : sale.total_usd - (sale.payments ?? []).reduce((sum, payment) => sum + payment.amount_usd, 0));

let admin: Awaited<ReturnType<typeof createUser>>;
let seller: typeof admin;
let products: Awaited<ReturnType<typeof createProduct>>[];
const all: Sale[] = [];

before(async () => {
  await createTestDatabase('reports');
  admin = await createUser('ADMIN');
  seller = await createUser('EMPLOYEE');
  await setRate(100);
  products = [await createProduct('Torta 100%', 10.1), await createProduct('Galletas', 2.35), await createProduct('Brownie', 3)];
  const clients = [];
  for (const name of ['Ana', 'Luis', 'Eva', 'Omar', 'Rosa', 'Iván', 'Sin compras']) clients.push(await createClient(name));

  for (let i = 0; i < 70; i++) {
    const { sale } = await SalesService.create({
      client_id: clients[(i * i) % 6].id,
      items: [{ product_id: products[i % 3].id, quantity: 1 + (i % 4) }, ...(i % 5 ? [] : [{ product_id: products[(i + 1) % 3].id, quantity: 1 }])],
      status: (['PAID', 'PENDING', 'PARTIAL'] as const)[i % 3],
      partial_payment_usd: 0.55,
      created_at: new Date(Date.now() - i * 0.9 * DAY),
    }, i % 4 ? admin : { ...seller, role: 'ADMIN' });
    all.push(sale);
  }
});
after(closeTestDatabase);

async function page(query: string, user = admin) {
  const response = await getSales(apiRequest(`/api/sales?${query}`, { token: user.token }));
  return { status: response.status, json: await response.json() };
}

test('el historial paginado recorre todas las ventas, sin repetir ni saltar', async () => {
  const pages = await Promise.all([1, 2, 3].map((n) => page(`page=${n}&limit=30`)));
  assert.deepEqual(pages.map(({ json }) => json.data.length), [30, 30, 10]);
  assert.deepEqual(pages.flatMap(({ json }) => json.data.map((sale: Sale) => sale.id)), all.map((sale) => sale.id));
  assert.equal(pages[0].json.pagination.total, 70);
  const [first] = pages[0].json.data;
  assert.ok(first.client.name && first.items[0].product.name && first.creator_profile.name);
});

test('los filtros del historial coinciden con filtrar a mano', async () => {
  const count = async (query: string, user = admin) => (await page(query, user)).json.pagination.total;
  assert.equal(await count('status=pending'), all.filter((sale) => sale.status !== 'PAID').length);
  assert.equal(await count('status=paid'), all.filter((sale) => sale.status === 'PAID').length);
  assert.equal(await count('search=ana'), all.filter((sale) => sale.client!.name === 'Ana').length);
  assert.equal(await count('search=brown'), all.filter((sale) => sale.items!.some((item) => item.product!.name === 'Brownie')).length);
  assert.equal(await count('search=100%25'), all.filter((sale) => sale.items!.some((item) => item.product!.name === 'Torta 100%')).length);
  assert.equal(await count('search=_'), 0);
  const from = new Date(Date.now() - 10 * DAY);
  assert.equal(await count(`from=${from.toISOString()}`), all.filter((sale) => new Date(sale.created_at) >= from).length);
  assert.equal(await count('', seller), all.filter((sale) => sale.created_by === seller.id).length);

  const [found] = (await page('search=brown')).json.data;
  assert.equal(found.items.length, all.find((sale) => sale.id === found.id)!.items!.length, 'la venta llega con todos sus productos');
  assert.equal((await page('limit=5000')).status, 400);
});

test('el dashboard da los mismos totales que sumar las ventas', async () => {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const week = new Date(today.getTime() - 3 * DAY);
  const month = new Date(today.getTime() - 30 * DAY);
  for (const sellerId of [undefined, seller.id]) {
    const sales = all.filter((sale) => !sellerId || sale.created_by === sellerId);
    const since = (date: Date) => total(sales.filter((sale) => new Date(sale.created_at) >= date));
    const stats = await db.getDashboardStats(today.toISOString(), week.toISOString(), month.toISOString(), sellerId);
    assert.deepEqual([stats.todaySales, stats.weekSales, stats.monthSales], [since(today), since(week), since(month)]);
    assert.equal(stats.pendingAmount, round(sales.reduce((sum, sale) => sum + owed(sale), 0)));
    const byClient = new Map<string, Sale[]>();
    for (const sale of sales) byClient.set(sale.client_id, [...(byClient.get(sale.client_id) ?? []), sale]);
    const top = [...byClient.values()].map((list) => [total(list), list.length]).sort((a, b) => b[0] - a[0]).slice(0, 5);
    assert.deepEqual(stats.topClients.map((client) => [client.total_spent, client.sales_count]), top);
  }
});

test('los saldos de clientes coinciden con sus ventas', async () => {
  const json = await (await getClients(apiRequest('/api/clients?limit=50', { token: admin.token }))).json();
  assert.equal(json.data.length, 7);
  for (const client of json.data) {
    const sales = all.filter((sale) => sale.client_id === client.id);
    assert.equal(client.total_purchased, total(sales));
    assert.equal(client.debt_pending, round(sales.reduce((sum, sale) => sum + owed(sale), 0)));
  }
});

test('el calendario agrupa por día de Caracas', async () => {
  const product = products[0];
  const { sale } = await SalesService.create({
    client_id: all[0].client_id, items: [{ product_id: product.id, quantity: 1 }], status: 'PAID',
    created_at: new Date('2025-02-01T03:30:00Z'), // 31 de enero, 11:30 p. m. en Caracas
  }, admin);
  const days = async (month: string) => (await (await getCalendar(apiRequest(`/api/sales/calendar?month=${month}`, { token: admin.token }))).json()).data;
  assert.deepEqual(await days('2025-01'), [{ day: 31, count: 1, total_usd: 10.1, top_products: [{ name: product.name, total_usd: 10.1 }] }]);
  assert.deepEqual(await days('2025-02'), []);
  assert.equal((await getCalendar(apiRequest('/api/sales/calendar?month=2025-13', { token: admin.token }))).status, 400);
  await SalesService.delete(sale.id);
});

test('el historial de previsiones cuenta lo vendido en su período', async () => {
  const ds = await getDataSource();
  const started_at = new Date(Date.now() - 20 * DAY);
  const finished_at = new Date(Date.now() - 5 * DAY);
  const { id } = await ds.getRepository(PredictionEntity).save({ status: 'ARCHIVED', started_at, finished_at });
  await ds.getRepository(PredictionItemEntity).save({ prediction_id: id, product_id: products[1].id, estimated_quantity: 50, total_cost: 20, unit_cost: 0.4 });
  const items = all.filter((sale) => new Date(sale.created_at) >= started_at && new Date(sale.created_at) <= finished_at)
    .flatMap((sale) => sale.items!).filter((item) => item.product_id === products[1].id);
  const [history] = await db.getPredictionHistory();
  assert.equal(history.total_sold_quantity, items.reduce((sum, item) => sum + item.quantity, 0));
  assert.equal(round(history.total_real_sales), round(items.reduce((sum, item) => sum + item.subtotal, 0)));
});
