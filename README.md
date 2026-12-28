# Tribu Dulce

Gestión interna de ventas y cuentas por cobrar. PWA con Next.js, TypeORM y PostgreSQL.

## Desarrollo

```bash
docker compose -f docker-compose.dev.yml up -d   # PostgreSQL local
npm ci
npm run migration:run
npm run dev
```

Variables en `.env`:

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL (desarrollo y migraciones) |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Base de datos en Docker |
| `JWT_SECRET` | Firma de las sesiones. Obligatoria: sin ella Docker Compose no arranca |
| `PAYMENT_DETAILS` | Opcional. Datos de pago que se añaden a los mensajes de cobro por WhatsApp |

## Comprobaciones

```bash
npm run lint
npx tsc --noEmit
TEST_DATABASE_URL=postgresql://usuario:clave@localhost:5432/postgres npm test
npm run build
```

Los tests necesitan un PostgreSQL local y trabajan en bases aparte (`tribu_test_*`), nunca en la de la app.

## Producción

```bash
./backup.sh                      # copia antes de actualizar
docker compose up -d --build     # aplica las migraciones y arranca la app
./backup.sh --verificar          # restaura la última copia en una base temporal
```

- Respaldo diario con cron: `30 2 * * * /ruta/al/proyecto/backup.sh`
- PostgreSQL solo escucha en el propio servidor. Para DBeaver, usar un túnel SSH.
- El service worker está en `public/sw.js`. Para retirarlo, seguir `scripts/sw-desactivar.js`.
