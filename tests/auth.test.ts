import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { NextRequest } from 'next/server';
import { POST as login } from '@/app/api/auth/login/route';
import { POST as logout } from '@/app/api/auth/logout/route';
import { GET as me } from '@/app/api/auth/me/route';
import { POST as createClientRoute } from '@/app/api/clients/route';
import { proxy } from '@/proxy';
import { safeReturnPath } from '@/lib/navigation';
import { hashPassword } from '@/lib/auth/password';
import { getDataSource, ProfileEntity } from '@/lib/db/postgres';
import { apiRequest, closeTestDatabase, createTestDatabase, createUser } from './helpers';

before(() => createTestDatabase('auth'));
after(closeTestDatabase);

const cleared = (response: Response) => /auth_token=;.*Max-Age=0/i.test(response.headers.get('set-cookie') || '');

test('con solo la cookie se recupera la sesión', async () => {
  const user = await createUser('ADMIN');
  const response = await me(apiRequest('/api/auth/me', { headers: { cookie: `auth_token=${user.token}` } }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).data.user.id, user.id);
});

test('si el token de la cabecera venció, vale la cookie', async () => {
  const user = await createUser('ADMIN');
  const response = await me(apiRequest('/api/auth/me', { token: 'vencido', headers: { cookie: `auth_token=${user.token}` } }));
  assert.equal(response.status, 200);
});

test('escribir con la cookie exige venir de la propia app', async () => {
  const user = await createUser('ADMIN');
  const send = (headers: Record<string, string>) => createClientRoute(apiRequest('/api/clients', {
    method: 'POST', body: { name: 'Cliente' }, headers: { cookie: `auth_token=${user.token}`, host: 'localhost', ...headers },
  }));
  assert.equal((await send({ origin: 'https://otro.example' })).status, 401);
  assert.equal((await send({ origin: 'null' })).status, 401);
  assert.equal((await send({})).status, 401);
  assert.equal((await send({ origin: 'http://localhost' })).status, 201);
});

test('cerrar sesión borra la cookie aunque el token no sea válido', async () => {
  const response = await logout(apiRequest('/api/auth/logout', { method: 'POST', token: 'basura' }));
  assert.equal(response.status, 200);
  assert.ok(cleared(response));
});

test('una cuenta desactivada pierde la sesión', async () => {
  const user = await createUser('ADMIN');
  await (await getDataSource()).getRepository(ProfileEntity).update(user.id, { is_active: false });
  const response = await me(apiRequest('/api/auth/me', { token: user.token }));
  assert.equal(response.status, 401);
  assert.ok(cleared(response));
});

test('al sexto intento fallido responde 429 aunque cambie X-Forwarded-For', async () => {
  const attempt = (i: number, ip = '10.0.0.1') => login(apiRequest('/api/auth/login', {
    method: 'POST', body: { email: 'nadie@example.com', password: 'x' }, headers: { 'x-real-ip': ip, 'x-forwarded-for': `1.1.1.${i}` },
  }));
  for (let i = 0; i < 5; i++) assert.equal((await attempt(i)).status, 401);
  assert.equal((await attempt(6)).status, 429);
  assert.equal((await attempt(7, '10.0.0.2')).status, 401);
});

test('un login correcto deja la cookie de sesión', async () => {
  const user = await createUser('ADMIN');
  await (await getDataSource()).getRepository(ProfileEntity).update(user.id, { password_hash: await hashPassword('clave-segura') });
  const response = await login(apiRequest('/api/auth/login', { method: 'POST', body: { email: user.email, password: 'clave-segura' }, headers: { 'x-real-ip': '10.0.0.3' } }));
  assert.equal(response.status, 200);
  assert.match(response.headers.get('set-cookie') || '', /auth_token=ey.*HttpOnly/i);
});

test('tras el login solo se vuelve a pantallas de la app', () => {
  assert.equal(safeReturnPath('/sales-history'), '/sales-history');
  for (const value of [null, '', '/login', '//malo.example', '/\\malo.example', 'https://malo.example', 'javascript:alert(1)', '/api/x']) {
    assert.equal(safeReturnPath(value), '/dashboard');
  }
});

test('el proxy redirige según la sesión y el rol', async () => {
  const [admin, seller, root] = await Promise.all([createUser('ADMIN'), createUser('EMPLOYEE'), createUser('SUPERADMIN')]);
  const go = (path: string, token?: string) => proxy(new NextRequest(`http://localhost${path}`, { headers: token ? { cookie: `auth_token=${token}` } : {} }))
    .headers.get('location')?.replace('http://localhost', '');
  assert.equal(go('/sales'), '/login?redirect=%2Fsales');
  assert.equal(go('/sales', 'basura'), '/login?redirect=%2Fsales');
  assert.equal(go('/login'), undefined);
  assert.equal(go('/login', admin.token), '/dashboard');
  assert.equal(go('/products', seller.token), '/dashboard');
  assert.equal(go('/sales', seller.token), undefined);
  assert.equal(go('/users', admin.token), '/dashboard');
  assert.equal(go('/users', root.token), undefined);
});
