import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { after, before, test } from 'node:test';
import { closeTestDatabase, createTestDatabase } from './helpers';

before(() => createTestDatabase('migrations'));
after(closeTestDatabase);

// El despliegue usa este comando y la app no arranca si falla
test('los comandos de migración funcionan en ambos sentidos', () => {
  const run = (script: string) => execSync(`npm run ${script}`, { env: process.env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  assert.match(run('migration:revert'), /reverted successfully/);
  assert.match(run('migration:run'), /executed successfully/);
  assert.match(run('migration:run'), /No migrations are pending/);
});
