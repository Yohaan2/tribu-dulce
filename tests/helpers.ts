import path from 'node:path';
import { Client } from 'pg';
import { DataSource } from 'typeorm';
import { generateToken } from '@/lib/auth/jwt';
import { ClientEntity, ExchangeRateEntity, getDataSource, ProductEntity, ProfileEntity } from '@/lib/db/postgres';
import type { UserRole } from '@/types';

process.env.JWT_SECRET = 'secreto-solo-para-tests';

const ADMIN_URL = process.env.TEST_DATABASE_URL || 'postgresql://postgres:postgres@127.0.0.1:55432/postgres';

/** Crea una base vacía y exclusiva para el archivo de test, con todas las migraciones aplicadas. */
export async function createTestDatabase(name: string) {
  const database = `tribu_test_${name}`;
  const url = new URL(ADMIN_URL);
  if (!['127.0.0.1', 'localhost', 'postgres'].includes(url.hostname)) {
    throw new Error('Los tests solo pueden usar una base de datos local.');
  }

  const admin = new Client({ connectionString: ADMIN_URL });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`);
  await admin.query(`CREATE DATABASE "${database}"`);
  await admin.end();

  url.pathname = `/${database}`;
  process.env.DATABASE_URL = url.toString();

  const migrations = new DataSource({
    type: 'postgres',
    url: url.toString(),
    migrations: [path.join(__dirname, '../src/migrations/*.ts').replace(/\\/g, '/')],
  });
  await migrations.initialize();
  await migrations.runMigrations();
  await migrations.destroy();

  return getDataSource();
}

export async function closeTestDatabase() {
  await (await getDataSource()).destroy();
}

export async function createUser(role: UserRole) {
  const repo = (await getDataSource()).getRepository(ProfileEntity);
  const user = await repo.save(repo.create({
    name: `Usuario ${role}`,
    email: `${role.toLowerCase()}-${Math.random().toString(36).slice(2)}@example.com`,
    password_hash: 'x',
    role,
  }));
  const token = generateToken({ id: user.id, email: user.email, name: user.name, role });
  return { ...user, token };
}

export async function createClient(name = 'Ana Pérez') {
  const repo = (await getDataSource()).getRepository(ClientEntity);
  return repo.save(repo.create({ name }));
}

export async function createProduct(name: string, price_usd: number) {
  const repo = (await getDataSource()).getRepository(ProductEntity);
  return repo.save(repo.create({ name, price_usd }));
}

export async function setRate(rate: number) {
  const repo = (await getDataSource()).getRepository(ExchangeRateEntity);
  return repo.save(repo.create({ rate, source: 'Test' }));
}

export function apiRequest(path: string, options: { token?: string; method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  return new Request(`http://localhost${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...options.headers,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

export const routeParams = (id: string) => ({ params: Promise.resolve({ id }) });
