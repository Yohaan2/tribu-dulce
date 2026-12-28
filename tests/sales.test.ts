import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { POST as pay } from '@/app/api/clients/[id]/pay/route';
import { PATCH as paySale } from '@/app/api/debts/[id]/pay/route';
import { PATCH as editSale } from '@/app/api/sales/[id]/route';
import { POST as createSale } from '@/app/api/sales/route';
import { AuditLogEntity, getDataSource, PaymentEntity, SaleEntity } from '@/lib/db/postgres';
import { SalesService } from '@/services/sales.service';
import { apiRequest, closeTestDatabase, createClient, createProduct, createTestDatabase, createUser, routeParams, setRate } from './helpers';

let admin: Awaited<ReturnType<typeof createUser>>;
let seller: typeof admin;
let cake: Awaited<ReturnType<typeof createProduct>>;

before(async () => {
  await createTestDatabase('sales');
  admin = await createUser('ADMIN');
  seller = await createUser('EMPLOYEE');
  cake = await createProduct('Torta', 10);
  await setRate(100);
});
after(closeTestDatabase);

async function sell(clientId: string, body: Record<string, unknown> = {}, user = admin) {
  const response = await createSale(apiRequest('/api/sales', {
    method: 'POST', token: user.token,
    body: { client_id: clientId, items: [{ product_id: cake.id, quantity: 1 }], status: 'PENDING', ...body },
  }));
  return { status: response.status, json: await response.json() };
}

async function payClient(clientId: string, body: Record<string, unknown>) {
  const response = await pay(apiRequest(`/api/clients/${clientId}/pay`, { method: 'POST', token: admin.token, body }), routeParams(clientId));
  return { status: response.status, json: await response.json() };
}

async function edit(id: string, body: Record<string, unknown>) {
  const response = await editSale(apiRequest(`/api/sales/${id}`, { method: 'PATCH', token: admin.token, body }), routeParams(id));
  return { status: response.status, json: await response.json() };
}

const repo = async () => (await getDataSource()).getRepository(SaleEntity);
const payments = async () => (await getDataSource()).getRepository(PaymentEntity);

test('un vendedor no puede alterar precio, total ni fecha', async () => {
  const client = await createClient();
  const { status, json } = await sell(client.id, {
    items: [{ product_id: cake.id, quantity: 2, unit_price: 0.01 }], total_usd: 0.02, total_bs: 1, created_at: '2020-01-01T00:00:00Z',
  }, seller);
  assert.equal(status, 201);
  assert.equal(json.data.total_usd, 20);
  assert.equal(json.data.total_bs, 2000);
  assert.equal(json.data.items[0].unit_price, 10);
  assert.ok(Date.now() - Date.parse(json.data.created_at) < 60_000);
});

test('un administrador sí puede cambiar precio y fecha, pero el total lo calcula el servidor', async () => {
  const client = await createClient();
  const { json } = await sell(client.id, {
    items: [{ product_id: cake.id, quantity: 3, unit_price: 0.1 }], total_usd: 999, created_at: '2026-01-02T15:00:00.000Z', status: 'PAID',
  });
  assert.equal(json.data.total_usd, 0.3);
  assert.equal(json.data.total_bs, 30);
  assert.equal(json.data.created_at, '2026-01-02T15:00:00.000Z');
  assert.equal(json.data.payments[0].amount_usd, 0.3);
});

test('rechaza ventas inválidas', async () => {
  const client = await createClient();
  const item = { product_id: cake.id, quantity: 1 };
  assert.equal((await sell(client.id, { items: [{ ...item, quantity: -1 }] })).status, 400);
  assert.equal((await sell(client.id, { items: [] })).status, 400);
  assert.equal((await sell(client.id, { items: [{ ...item, product_id: randomUUID() }] })).status, 400);
  assert.equal((await sell(randomUUID())).status, 400);
  for (const partial_payment_usd of [0, 10, 11, null]) {
    assert.equal((await sell(client.id, { status: 'PARTIAL', partial_payment_usd })).status, 400);
  }
  assert.equal(await (await repo()).countBy({ client_id: client.id }), 0);
});

test('repetir una venta con la misma clave crea una sola, también a la vez', async () => {
  const client = await createClient();
  const idempotency_key = randomUUID();
  const results = await Promise.all([1, 2, 3, 4].map(() => sell(client.id, { idempotency_key, status: 'PAID' })));
  results.push(await sell(client.id, { idempotency_key, status: 'PAID' }));
  assert.equal(new Set(results.map(({ json }) => json.data.id)).size, 1);
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 200, 200, 200, 201]);
  assert.equal(await (await repo()).countBy({ client_id: client.id }), 1);
  assert.equal(await (await payments()).countBy({ sale_id: results[0].json.data.id }), 1);
});

test('repetir un pago con la misma clave lo registra una vez, aunque ya no quede deuda', async () => {
  const client = await createClient();
  const { json: sale } = await sell(client.id);
  const body = { amount_usd: 10, amount_bs: 1000, idempotency_key: randomUUID() };
  const results = await Promise.all([payClient(client.id, body), payClient(client.id, body)]);
  results.push(await payClient(client.id, body));
  assert.deepEqual(results.map(({ status }) => status), [200, 200, 200]);
  assert.equal(await (await payments()).countBy({ sale_id: sale.data.id }), 1);
});

test('dos cobros distintos a la vez no superan la deuda', async () => {
  const client = await createClient();
  const { json: sale } = await sell(client.id);
  const results = await Promise.all([1, 2, 3].map(() => payClient(client.id, { amount_usd: 6, amount_bs: 600, idempotency_key: randomUUID() })));
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 400, 400]);
  const saved = await SalesService.getById(sale.data.id);
  assert.equal(saved.status, 'PARTIAL');
  assert.equal(saved.payments?.length, 1);
});

test('un pago se reparte desde la venta más antigua y la suma en bolívares es exacta', async () => {
  const client = await createClient();
  const ids: string[] = [];
  for (const day of ['03', '01', '02']) ids.push((await sell(client.id, { created_at: `2026-01-${day}T12:00:00Z` })).json.data.id);
  const { status } = await payClient(client.id, { amount_usd: 23.33, amount_bs: 100.01 });
  assert.equal(status, 200);
  const [third, first, second] = await Promise.all(ids.map((id) => SalesService.getById(id)));
  assert.deepEqual([first.status, second.status, third.status], ['PAID', 'PAID', 'PARTIAL']);
  assert.equal(third.payments?.[0].amount_usd, 3.33);
  const bs = [first, second, third].reduce((sum, sale) => sum + Math.round(sale.payments![0].amount_bs * 100), 0);
  assert.equal(bs, 10001);
});

test('rechaza pagos de $0, mayores a la deuda o sin deuda', async () => {
  const client = await createClient();
  assert.equal((await payClient(client.id, { amount_usd: 1, amount_bs: 1 })).status, 409);
  const { json: sale } = await sell(client.id);
  assert.equal((await payClient(client.id, { amount_usd: 0, amount_bs: 0 })).status, 400);
  assert.equal((await payClient(client.id, { amount_usd: 10.01, amount_bs: 1 })).status, 400);
  const response = await paySale(apiRequest('/', { method: 'PATCH', token: admin.token, body: { amount_usd: 4, amount_bs: 400 } }), routeParams(sale.data.id));
  assert.equal(response.status, 200);
  assert.equal((await SalesService.getById(sale.data.id)).status, 'PARTIAL');
});

test('editar devuelve y audita los valores nuevos', async () => {
  const client = await createClient();
  const { json: sale } = await sell(client.id);
  const { status, json } = await edit(sale.data.id, { status: 'PAID', items: [{ product_id: cake.id, quantity: 3, unit_price: 9.5 }] });
  assert.equal(status, 200);
  assert.equal(json.data.total_usd, 28.5);
  assert.equal(json.data.total_bs, 2850);
  assert.equal(json.data.items.length, 1);
  const log = await (await getDataSource()).getRepository(AuditLogEntity).findOneByOrFail({ entity_id: sale.data.id, action: 'SALE_UPDATED' });
  assert.deepEqual(log.details, { status: 'PAID', total_usd: 28.5 });
});

test('una edición inválida no cambia la venta', async () => {
  const client = await createClient();
  const { json: sale } = await sell(client.id);
  for (const body of [
    {}, { items: [] }, { status: 'OTRO' },
    { items: [{ product_id: cake.id, quantity: -1, unit_price: 10 }] },
    { items: [{ product_id: randomUUID(), quantity: 1, unit_price: 10 }] },
  ]) assert.equal((await edit(sale.data.id, body)).status, 400);
  assert.equal((await edit(randomUUID(), { status: 'PAID' })).status, 404);
  const saved = await SalesService.getById(sale.data.id);
  assert.equal(saved.total_usd, 10);
  assert.equal(saved.items?.length, 1);
});
