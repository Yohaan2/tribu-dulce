import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { ClientsService } from '@/services/clients.service';
import { DashboardService } from '@/services/dashboard.service';
import { PaymentsService } from '@/services/payments.service';
import { ProductsService } from '@/services/products.service';
import { SalesService } from '@/services/sales.service';
import { closeTestDatabase, createClient, createProduct, createTestDatabase, createUser, setRate } from './helpers';

before(() => createTestDatabase('debts'));
after(closeTestDatabase);

test('una deuda vieja conserva su precio cuando sube el producto', async () => {
  const seller = await createUser('ADMIN');
  const client = await createClient();
  const product = await createProduct('Torta', 10);
  await setRate(100);
  const sale = await SalesService.create({
    client_id: client.id,
    items: [{ product_id: product.id, quantity: 1, unit_price: 10 }],
    total_usd: 10,
    total_bs: 1000,
    status: 'PENDING',
    created_by: seller.id,
  });

  await ProductsService.update(product.id, { price_usd: 12 });

  const [debt] = await PaymentsService.getDebts();
  assert.equal(debt.total_usd, 10);
  assert.equal(debt.items?.[0].unit_price, 10);
  assert.equal((await DashboardService.getStats()).pendingAmount, 10);
  assert.equal((await ClientsService.getClients()).data[0].debt_pending, 10);
  assert.equal((await SalesService.getById(sale.id)).total_usd, 10);

  await PaymentsService.createClientPayment({ client_id: client.id, amount_usd: 10, amount_bs: 1000 });
  assert.equal((await SalesService.getById(sale.id)).status, 'PAID');
  assert.equal((await PaymentsService.getDebts()).length, 0);
});
