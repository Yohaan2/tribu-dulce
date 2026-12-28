import assert from 'node:assert/strict';
import { after, afterEach, before, mock, test } from 'node:test';
import { ExchangeRateEntity, getDataSource } from '@/lib/db/postgres';
import { ExchangeRateService } from '@/services/exchange-rate.service';
import { closeTestDatabase, createTestDatabase } from './helpers';

before(() => createTestDatabase('rate'));
afterEach(() => mock.restoreAll());
after(closeTestDatabase);

test('sin tasa guardada y con el servicio caído devuelve error, no una tasa inventada', async () => {
  mock.method(globalThis, 'fetch', async () => { throw new Error('caído'); });
  await assert.rejects(ExchangeRateService.getLatest(), /caído/);
});

test('una respuesta de error o sin promedio válido no se guarda', async () => {
  mock.method(globalThis, 'fetch', async () => new Response('{"promedio": 0}'));
  await assert.rejects(ExchangeRateService.getLatest());
  mock.restoreAll();
  mock.method(globalThis, 'fetch', async () => new Response('{"promedio": 50}', { status: 503 }));
  await assert.rejects(ExchangeRateService.getLatest(), /503/);
  assert.equal(await (await getDataSource()).getRepository(ExchangeRateEntity).count(), 0);
});

test('con una tasa vieja y el servicio caído usa la guardada y no insiste en cada petición', async () => {
  const repo = (await getDataSource()).getRepository(ExchangeRateEntity);
  await repo.save(repo.create({ rate: 123.45, source: 'Test', created_at: new Date(Date.now() - 3 * 86_400_000) }));
  const fetchMock = mock.method(globalThis, 'fetch', async () => { throw new Error('caído'); });

  assert.equal((await ExchangeRateService.getLatest()).rate, 123.45);
  assert.equal((await ExchangeRateService.getLatest()).rate, 123.45);
  assert.equal(fetchMock.mock.callCount(), 1);
});
