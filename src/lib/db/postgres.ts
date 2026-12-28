import 'reflect-metadata';
import { DataSource, Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, ILike, In, Between, MoreThanOrEqual, LessThanOrEqual, QueryFailedError, type EntityManager, type FindOptionsWhere } from 'typeorm';
import { Client, DailySales, Product, Sale, Payment, ExchangeRate, DashboardStats, SaleStatus, AuditLog, CreateAuditLogInput, Prediction, PredictionStatus, PredictionHistoryItem } from '@/types';
import { CreateClientInput, UpdateClientInput } from '@/schemas/client.schema';
import { CreateProductInput, UpdateProductInput } from '@/schemas/product.schema';
import { NewSale, UpdateSaleInput } from '@/schemas/sale.schema';
import { CreateClientPaymentInput, CreatePaymentInput } from '@/schemas/payment.schema';
import { CreatePredictionItemInput, UpdatePredictionItemInput } from '@/schemas/prediction.schema';
import { AppError } from '@/lib/errors';
import { fromCents, roundMoney, toCents } from '@/lib/money';
import { DatabaseAdapter, SalesFilter } from './interface';
import type { UserRole } from '@/types';

// =========================================================================
// ENTIDADES DE TYPEORM
// =========================================================================

@Entity({ name: 'profiles' })
export class ProfileEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column({ unique: true })
  email!: string;

  @Column()
  password_hash!: string;

  @Column({ type: 'varchar' })
  role!: UserRole;

  @Column({ default: true })
  is_active!: boolean;

  @Column({ type: 'timestamp with time zone', nullable: true })
  deleted_at!: Date | null;

  @Column({ type: 'timestamp with time zone', default: () => 'CURRENT_TIMESTAMP' })
  created_at!: Date;
}

@Entity({ name: 'clients' })
export class ClientEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column({ nullable: true })
  phone!: string;

  @Column({ type: 'timestamp with time zone', default: () => 'CURRENT_TIMESTAMP' })
  created_at!: Date;

  @OneToMany(() => SaleEntity, (sale) => sale.client)
  sales!: SaleEntity[];
}

@Entity({ name: 'products' })
export class ProductEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column({ type: 'numeric', precision: 10, scale: 2 })
  price_usd!: number;

  @Column({ type: 'timestamp with time zone', default: () => 'CURRENT_TIMESTAMP' })
  created_at!: Date;
}

@Entity({ name: 'sales' })
export class SaleEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', nullable: true, select: false })
  idempotency_key?: string | null;

  @Column({ name: 'client_id' })
  client_id!: string;

  @ManyToOne(() => ClientEntity, (client) => client.sales)
  @JoinColumn({ name: 'client_id' })
  client!: ClientEntity;

  @Column({ type: 'numeric', precision: 10, scale: 2 })
  total_usd!: number;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  total_bs!: number;

  @Column()
  status!: string;

  @Column({ name: 'created_by', nullable: true })
  created_by!: string;

  @ManyToOne(() => ProfileEntity)
  @JoinColumn({ name: 'created_by' })
  creator_profile!: ProfileEntity;

  @Column({ type: 'timestamp with time zone', default: () => 'CURRENT_TIMESTAMP' })
  created_at!: Date;

  @OneToMany(() => SaleItemEntity, (item) => item.sale)
  items!: SaleItemEntity[];

  @OneToMany(() => PaymentEntity, (payment) => payment.sale)
  payments!: PaymentEntity[];
}

@Entity({ name: 'sale_items' })
export class SaleItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'sale_id' })
  sale_id!: string;

  @ManyToOne(() => SaleEntity, (sale) => sale.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'sale_id' })
  sale!: SaleEntity;

  @Column({ name: 'product_id' })
  product_id!: string;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: 'product_id' })
  product!: ProductEntity;

  @Column()
  quantity!: number;

  @Column({ type: 'numeric', precision: 10, scale: 2 })
  unit_price!: number;

  @Column({ type: 'numeric', precision: 10, scale: 2 })
  subtotal!: number;
}

@Entity({ name: 'payments' })
export class PaymentEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', nullable: true, select: false })
  idempotency_key?: string | null;

  @Column({ name: 'sale_id' })
  sale_id!: string;

  @ManyToOne(() => SaleEntity, (sale) => sale.payments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'sale_id' })
  sale!: SaleEntity;

  @Column({ type: 'numeric', precision: 10, scale: 2 })
  amount_usd!: number;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  amount_bs!: number;

  @Column({ type: 'timestamp with time zone', default: () => 'CURRENT_TIMESTAMP' })
  created_at!: Date;
}

@Entity({ name: 'exchange_rates' })
export class ExchangeRateEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'numeric', precision: 10, scale: 2 })
  rate!: number;

  @Column()
  source!: string;

  @Column({ type: 'timestamp with time zone', default: () => 'CURRENT_TIMESTAMP' })
  created_at!: Date;
}

@Entity({ name: 'audit_logs' })
export class AuditLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id' })
  user_id!: string;

  @ManyToOne(() => ProfileEntity)
  @JoinColumn({ name: 'user_id' })
  user!: ProfileEntity;

  @Column()
  action!: string;

  @Column({ name: 'entity_type', nullable: true })
  entity_type!: string;

  @Column({ name: 'entity_id', nullable: true })
  entity_id!: string;

  @Column({ type: 'jsonb', nullable: true })
  details!: Record<string, unknown>;

  @Column({ type: 'timestamp with time zone', default: () => 'CURRENT_TIMESTAMP' })
  created_at!: Date;
}

@Entity({ name: 'predictions' })
export class PredictionEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ default: 'ACTIVE' })
  status!: 'ACTIVE' | 'ARCHIVED';

  @Column({ type: 'timestamp with time zone', default: () => 'CURRENT_TIMESTAMP' })
  started_at!: Date;

  @Column({ type: 'timestamp with time zone', nullable: true })
  finished_at!: Date | null;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ type: 'timestamp with time zone', default: () => 'CURRENT_TIMESTAMP' })
  created_at!: Date;

  @Column({ type: 'timestamp with time zone', default: () => 'CURRENT_TIMESTAMP' })
  updated_at!: Date;

  @OneToMany(() => PredictionItemEntity, (item) => item.prediction, { cascade: true })
  items!: PredictionItemEntity[];
}

@Entity({ name: 'prediction_items' })
export class PredictionItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'prediction_id' })
  prediction_id!: string;

  @ManyToOne(() => PredictionEntity, (prediction) => prediction.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'prediction_id' })
  prediction!: PredictionEntity;

  @Column({ name: 'product_id' })
  product_id!: string;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: 'product_id' })
  product!: ProductEntity;

  @Column()
  estimated_quantity!: number;

  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0 })
  total_cost!: number;

  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0 })
  unit_cost!: number;

  @Column({ type: 'timestamp with time zone', default: () => 'CURRENT_TIMESTAMP' })
  created_at!: Date;
}


// =========================================================================
// DATA SOURCE MANAGER
// =========================================================================

let dataSourcePromise: Promise<DataSource> | null = null;

/** Conexión única: las peticiones que llegan a la vez comparten la misma inicialización. */
export function getDataSource(): Promise<DataSource> {
  dataSourcePromise ??= connect().catch((error) => {
    dataSourcePromise = null;
    throw error;
  });
  return dataSourcePromise;
}

async function connect(): Promise<DataSource> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is not defined.');
  }

  return await new DataSource({
    type: 'postgres',
    url: databaseUrl,
    entities: [
      ProfileEntity,
      ClientEntity,
      ProductEntity,
      SaleEntity,
      SaleItemEntity,
      PaymentEntity,
      ExchangeRateEntity,
      AuditLogEntity,
      PredictionEntity,
      PredictionItemEntity,
    ],
    synchronize: false,
    logging: false,
    extra: {
      ssl: false,
    },
  }).initialize();
}

// Helper para mapear strings de tipo numeric a numbers de javascript
const toNumber = (val: unknown): number => (val !== undefined && val !== null ? Number(val) : 0);

/** El negocio opera en esta zona: un día empieza y termina a medianoche de aquí. */
const TIME_ZONE = 'America/Caracas';

/** Lo pagado de cada venta "s", para sumar deudas sin traer las ventas a memoria. */
const PAID_BY_SALE = 'LEFT JOIN LATERAL (SELECT COALESCE(SUM(amount_usd), 0) AS usd FROM payments WHERE sale_id = s.id) paid ON true';

/** Borra un registro; si otros dependen de él, lo explica en vez de fallar con un error de la base. */
async function deleteUnused(remove: () => Promise<unknown>, inUseMessage: string) {
  try {
    await remove();
  } catch (error) {
    if (error instanceof QueryFailedError && error.driverError.code === '23503') throw new AppError(inUseMessage, 409);
    throw error;
  }
}

const mapPayment = (p: PaymentEntity): Payment => ({
  id: p.id,
  sale_id: p.sale_id,
  amount_usd: toNumber(p.amount_usd),
  amount_bs: toNumber(p.amount_bs),
  created_at: p.created_at.toISOString(),
});

// =========================================================================
// ADAPTER IMPLEMENTATION
// =========================================================================

export class PostgresAdapter implements DatabaseAdapter {
  // --- CLIENTES ---
  async getClients(page?: number, limit?: number, search?: string): Promise<{ data: Client[]; total: number }> {
    const ds = await getDataSource();
    const repo = ds.getRepository(ClientEntity);

    const skip = page && limit ? (page - 1) * limit : undefined;
    const take = limit;

    const [clients, total] = await repo.findAndCount({
      where: search
        ? [
            { name: ILike(`%${search}%`) },
            { phone: ILike(`%${search}%`) },
          ]
        : undefined,
      order: { created_at: 'DESC' },
      skip,
      take,
    });

    const stats: Array<{ client_id: string; purchased: string; debt: string | null }> = await ds.query(
      `SELECT s.client_id, SUM(s.total_usd) AS purchased,
              SUM(s.total_usd - paid.usd) FILTER (WHERE s.status IN ('PENDING', 'PARTIAL')) AS debt
       FROM sales s ${PAID_BY_SALE}
       WHERE s.client_id = ANY($1)
       GROUP BY s.client_id`,
      [clients.map((client) => client.id)]
    );
    const statsByClient = new Map(stats.map((row) => [row.client_id, row]));

    return {
      data: clients.map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone || null,
        created_at: c.created_at.toISOString(),
        total_purchased: toNumber(statsByClient.get(c.id)?.purchased),
        debt_pending: Math.max(0, toNumber(statsByClient.get(c.id)?.debt)),
      })),
      total,
    };
  }

  async getClientById(id: string): Promise<Client> {
    const ds = await getDataSource();
    const repo = ds.getRepository(ClientEntity);
    const client = await repo.findOne({ where: { id } });
    if (!client) throw new AppError('Cliente no encontrado', 404);
    return {
      id: client.id,
      name: client.name,
      phone: client.phone || null,
      created_at: client.created_at.toISOString(),
    };
  }

  async createClient(input: CreateClientInput): Promise<Client> {
    const ds = await getDataSource();
    const repo = ds.getRepository(ClientEntity);
    const client = repo.create({
      name: input.name,
      phone: input.phone || undefined,
    });
    const saved = await repo.save(client);
    return {
      id: saved.id,
      name: saved.name,
      phone: saved.phone || null,
      created_at: saved.created_at.toISOString(),
    };
  }

  async updateClient(id: string, input: UpdateClientInput): Promise<Client> {
    const ds = await getDataSource();
    const repo = ds.getRepository(ClientEntity);
    const client = await repo.findOne({ where: { id } });
    if (!client) throw new AppError('Cliente no encontrado', 404);
    
    if (input.name !== undefined) client.name = input.name;
    if (input.phone !== undefined) client.phone = input.phone || '';

    const saved = await repo.save(client);
    return {
      id: saved.id,
      name: saved.name,
      phone: saved.phone || null,
      created_at: saved.created_at.toISOString(),
    };
  }

  async deleteClient(id: string): Promise<void> {
    const ds = await getDataSource();
    const repo = ds.getRepository(ClientEntity);
    await deleteUnused(() => repo.delete(id), 'No se puede eliminar: el cliente tiene ventas registradas.');
  }

  // --- PRODUCTOS ---
  async getProducts(): Promise<Product[]> {
    const ds = await getDataSource();
    const repo = ds.getRepository(ProductEntity);
    const list = await repo.find({ order: { name: 'ASC' } });
    return list.map((p) => ({
      id: p.id,
      name: p.name,
      price_usd: toNumber(p.price_usd),
      created_at: p.created_at.toISOString(),
    }));
  }

  async getProductById(id: string): Promise<Product> {
    const ds = await getDataSource();
    const repo = ds.getRepository(ProductEntity);
    const product = await repo.findOne({ where: { id } });
    if (!product) throw new AppError('Producto no encontrado', 404);
    return {
      id: product.id,
      name: product.name,
      price_usd: toNumber(product.price_usd),
      created_at: product.created_at.toISOString(),
    };
  }

  async createProduct(input: CreateProductInput): Promise<Product> {
    const ds = await getDataSource();
    const repo = ds.getRepository(ProductEntity);
    const product = repo.create({
      name: input.name,
      price_usd: input.price_usd,
    });
    const saved = await repo.save(product);
    return {
      id: saved.id,
      name: saved.name,
      price_usd: toNumber(saved.price_usd),
      created_at: saved.created_at.toISOString(),
    };
  }

  async updateProduct(id: string, input: UpdateProductInput): Promise<Product> {
    const ds = await getDataSource();
    const repo = ds.getRepository(ProductEntity);
    const product = await repo.findOne({ where: { id } });
    if (!product) throw new AppError('Producto no encontrado', 404);

    if (input.name !== undefined) product.name = input.name;
    if (input.price_usd !== undefined) product.price_usd = input.price_usd;

    const saved = await repo.save(product);
    return {
      id: saved.id,
      name: saved.name,
      price_usd: toNumber(saved.price_usd),
      created_at: saved.created_at.toISOString(),
    };
  }

  async deleteProduct(id: string): Promise<void> {
    const ds = await getDataSource();
    const repo = ds.getRepository(ProductEntity);
    await deleteUnused(() => repo.delete(id), 'No se puede eliminar: el producto está en ventas o previsiones.');
  }

  // --- VENTAS ---
  // Los importes son siempre los guardados en la venta: una deuda no cambia si después sube el producto.
  private mapSaleEntity(s: SaleEntity): Sale {
    const items = s.items?.map((item) => ({
      id: item.id,
      sale_id: item.sale_id,
      product_id: item.product_id,
      quantity: item.quantity,
      unit_price: toNumber(item.unit_price),
      subtotal: toNumber(item.subtotal),
      product: item.product ? {
        id: item.product.id,
        name: item.product.name,
        price_usd: toNumber(item.product.price_usd),
        created_at: item.product.created_at.toISOString(),
      } : undefined,
    }));

    return {
      id: s.id,
      client_id: s.client_id,
      total_usd: toNumber(s.total_usd),
      total_bs: toNumber(s.total_bs),
      status: s.status as SaleStatus,
      created_by: s.created_by || null,
      created_at: s.created_at.toISOString(),
      client: s.client ? {
        id: s.client.id,
        name: s.client.name,
        phone: s.client.phone || null,
        created_at: s.client.created_at.toISOString(),
      } : undefined,
      items,
      payments: s.payments?.map(mapPayment),
      creator_profile: s.creator_profile ? {
        id: s.creator_profile.id,
        name: s.creator_profile.name,
        role: s.creator_profile.role,
        created_at: s.creator_profile.created_at.toISOString(),
      } : undefined,
    };
  }

  async getSales({ sellerId, search, statuses, from, page, limit }: SalesFilter): Promise<{ data: Sale[]; total: number }> {
    const repo = (await getDataSource()).getRepository(SaleEntity);
    const query = repo.createQueryBuilder('sale').select('sale.id', 'id');

    if (sellerId) query.andWhere('sale.created_by = :sellerId', { sellerId });
    if (statuses) query.andWhere('sale.status IN (:...statuses)', { statuses });
    if (from) query.andWhere('sale.created_at >= :from', { from });
    if (search) {
      query.andWhere(
        `(EXISTS (SELECT 1 FROM clients c WHERE c.id = sale.client_id AND c.name ILIKE :term)
          OR EXISTS (SELECT 1 FROM sale_items i JOIN products p ON p.id = i.product_id WHERE i.sale_id = sale.id AND p.name ILIKE :term))`,
        { term: `%${search.replace(/[\\%_]/g, '\\$&')}%` }
      );
    }

    const total = await query.getCount();
    const rows = await query
      .orderBy('sale.created_at', 'DESC')
      .addOrderBy('sale.id', 'DESC')
      .offset((page - 1) * limit)
      .limit(limit)
      .getRawMany<{ id: string }>();
    if (rows.length === 0) return { data: [], total };

    const list = await repo.find({
      where: { id: In(rows.map(({ id }) => id)) },
      relations: { client: true, items: { product: true }, payments: true, creator_profile: true },
      order: { created_at: 'DESC', id: 'DESC' },
    });
    return { data: list.map((s) => this.mapSaleEntity(s)), total };
  }

  async getDailySales(month: string, sellerId?: string): Promise<DailySales[]> {
    const ds = await getDataSource();
    const monthSales = `
      WITH month_sales AS (
        SELECT id, total_usd, EXTRACT(DAY FROM created_at AT TIME ZONE $2)::int AS day
        FROM sales
        WHERE created_at >= $1::timestamp AT TIME ZONE $2
          AND created_at < ($1::timestamp + INTERVAL '1 month') AT TIME ZONE $2
          AND ($3::uuid IS NULL OR created_by = $3::uuid)
      )`;
    const params = [`${month}-01`, TIME_ZONE, sellerId ?? null];

    const days: Array<{ day: number; count: number; total: string }> = await ds.query(
      `${monthSales} SELECT day, COUNT(*)::int AS count, SUM(total_usd) AS total FROM month_sales GROUP BY day ORDER BY day`,
      params
    );
    const products: Array<{ day: number; name: string; total: string }> = await ds.query(
      `${monthSales}
       SELECT day, name, total FROM (
         SELECT m.day, p.name, SUM(i.subtotal) AS total,
                ROW_NUMBER() OVER (PARTITION BY m.day ORDER BY SUM(i.subtotal) DESC, p.name) AS position
         FROM month_sales m JOIN sale_items i ON i.sale_id = m.id JOIN products p ON p.id = i.product_id
         GROUP BY m.day, p.name
       ) ranked WHERE position <= 3 ORDER BY day, position`,
      params
    );

    return days.map(({ day, count, total }) => ({
      day,
      count,
      total_usd: toNumber(total),
      top_products: products.filter((product) => product.day === day).map(({ name, total: usd }) => ({ name, total_usd: toNumber(usd) })),
    }));
  }

  async getSalesBetweenDates(startDate: Date, endDate?: Date, sellerId?: string): Promise<Sale[]> {
    const ds = await getDataSource();
    const repo = ds.getRepository(SaleEntity);
    const whereCondition = {
      created_at: endDate ? Between(startDate, endDate) : MoreThanOrEqual(startDate),
      ...(sellerId ? { created_by: sellerId } : {}),
    };

    const list = await repo.find({
      relations: {
        client: true,
        items: {
          product: true,
        },
        payments: true,
        creator_profile: true,
      },
      where: whereCondition,
      order: { created_at: 'DESC' },
    });

    return list.map((s) => this.mapSaleEntity(s));
  }

  private async findSale(manager: EntityManager, where: FindOptionsWhere<SaleEntity>): Promise<Sale | null> {
    const sale = await manager.getRepository(SaleEntity).findOne({
      where,
      relations: { client: true, items: { product: true }, payments: true, creator_profile: true },
    });
    return sale && this.mapSaleEntity(sale);
  }

  async getSaleById(id: string): Promise<Sale> {
    const sale = await this.findSale((await getDataSource()).manager, { id });
    if (!sale) throw new AppError('Venta no encontrada', 404);
    return sale;
  }

  async getSaleByIdempotencyKey(key: string): Promise<Sale | null> {
    return this.findSale((await getDataSource()).manager, { idempotency_key: key });
  }

  async createSale(input: NewSale): Promise<{ sale: Sale; created: boolean }> {
    const ds = await getDataSource();

    try {
      return await ds.transaction(async (manager) => {
        const { id } = await manager.getRepository(SaleEntity).save({
          client_id: input.client_id,
          total_usd: input.total_usd,
          total_bs: input.total_bs,
          status: input.status,
          created_by: input.created_by,
          created_at: input.created_at,
          idempotency_key: input.idempotency_key ?? null,
        });
        await this.saveItems(manager, id, input.items);
        if (input.paid_usd > 0) {
          await manager.getRepository(PaymentEntity).save({ sale_id: id, amount_usd: input.paid_usd, amount_bs: input.paid_bs });
        }
        return { sale: (await this.findSale(manager, { id }))!, created: true };
      });
    } catch (error) {
      if (!(error instanceof QueryFailedError)) throw error;
      const { code, constraint } = error.driverError;
      // Otra petición con la misma clave llegó a la vez: esa es la venta
      if (code === '23505' && constraint === 'UQ_sales_idempotency_key' && input.idempotency_key) {
        const sale = await this.getSaleByIdempotencyKey(input.idempotency_key);
        if (sale) return { sale, created: false };
      }
      if (code === '23503') throw new AppError('El cliente o uno de los productos ya no existe.');
      throw error;
    }
  }

  private async saveItems(manager: EntityManager, saleId: string, items: NewSale['items']) {
    await manager.getRepository(SaleItemEntity).save(items.map((item) => ({
      sale_id: saleId,
      ...item,
      subtotal: roundMoney(item.quantity * item.unit_price),
    })));
  }

  /** Bloquea al cliente mientras dura la transacción: sus pagos y ediciones van de uno en uno. */
  private async lockClient(manager: EntityManager, id: string) {
    const client = await manager.getRepository(ClientEntity).findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!client) throw new AppError('Cliente no encontrado', 404);
  }

  async updateSale(id: string, input: UpdateSaleInput): Promise<Sale> {
    const latestRate = input.items ? await this.getLatestExchangeRate() : null;
    const ds = await getDataSource();

    return await ds.transaction(async (manager) => {
      const saleRepo = manager.getRepository(SaleEntity);
      const found = await saleRepo.findOne({ where: { id }, select: { id: true, client_id: true } });
      if (!found) throw new AppError('Venta no encontrada', 404);
      await this.lockClient(manager, found.client_id);

      // Se lee después del bloqueo para no pisar un pago que se estuviera registrando
      const sale = await saleRepo.findOne({ where: { id } });
      if (!sale) throw new AppError('Venta no encontrada', 404);

      if (input.status) {
        sale.status = input.status;
        if (input.status === 'PENDING') await manager.getRepository(PaymentEntity).delete({ sale_id: id });
      }

      if (input.items) {
        const productIds = [...new Set(input.items.map((item) => item.product_id))];
        if (await manager.getRepository(ProductEntity).countBy({ id: In(productIds) }) !== productIds.length) {
          throw new AppError('Uno de los productos ya no existe.');
        }

        const items = input.items.map((item) => ({ ...item, unit_price: roundMoney(item.unit_price) }));
        const total = roundMoney(items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0));
        const oldTotal = toNumber(sale.total_usd);
        const rate = latestRate?.rate ?? (oldTotal > 0 ? toNumber(sale.total_bs) / oldTotal : 0);
        sale.total_usd = total;
        sale.total_bs = roundMoney(total * rate);

        await manager.getRepository(SaleItemEntity).delete({ sale_id: id });
        await this.saveItems(manager, id, items);
      }

      await saleRepo.save(sale);
      return (await this.findSale(manager, { id }))!;
    });
  }

  async deleteSale(id: string): Promise<void> {
    const ds = await getDataSource();
    const repo = ds.getRepository(SaleEntity);
    const result = await repo.delete(id);

    if (!result.affected) throw new AppError('Venta no encontrada', 404);
  }

  async getDebts(sellerId?: string): Promise<Sale[]> {
    const ds = await getDataSource();
    const repo = ds.getRepository(SaleEntity);
    const debts = await repo.createQueryBuilder('sale')
      .leftJoinAndSelect('sale.client', 'client')
      .leftJoinAndSelect('sale.payments', 'payment')
      .leftJoinAndSelect('sale.items', 'item')
      .leftJoinAndSelect('item.product', 'product')
      .leftJoinAndSelect('sale.creator_profile', 'creator_profile')
      .where('sale.status IN (:...statuses)', { statuses: ['PENDING', 'PARTIAL'] })
      .andWhere(sellerId ? 'sale.created_by = :sellerId' : '1=1', { sellerId })
      .orderBy('sale.created_at', 'DESC')
      .getMany();

    return debts.map((s) => this.mapSaleEntity(s));
  }

  // --- PAGOS ---
  async registerPayment(input: CreatePaymentInput | CreateClientPaymentInput): Promise<{ payments: Payment[]; created: boolean }> {
    const ds = await getDataSource();

    return await ds.transaction(async (manager) => {
      const saleRepo = manager.getRepository(SaleEntity);
      const paymentRepo = manager.getRepository(PaymentEntity);
      const saleId = 'sale_id' in input ? input.sale_id : undefined;

      const clientId = 'client_id' in input
        ? input.client_id
        : (await saleRepo.findOne({ where: { id: saleId } }))?.client_id;
      if (!clientId) throw new AppError('Venta no encontrada', 404);
      await this.lockClient(manager, clientId);

      if (input.idempotency_key) {
        const previous = await paymentRepo.find({ where: { idempotency_key: input.idempotency_key } });
        if (previous.length > 0) return { payments: previous.map(mapPayment), created: false };
      }

      const sales = await saleRepo.find({
        where: { client_id: clientId, status: In(['PENDING', 'PARTIAL']), ...(saleId ? { id: saleId } : {}) },
        relations: { payments: true },
        order: { created_at: 'ASC' },
      });
      const debts = sales
        .map((sale) => ({
          sale,
          owed: toCents(toNumber(sale.total_usd)) - sale.payments.reduce((sum, payment) => sum + toCents(toNumber(payment.amount_usd)), 0),
        }))
        .filter(({ owed }) => owed > 0);
      if (debts.length === 0) throw new AppError('No hay deudas pendientes por pagar.', 409);

      const totalUsd = toCents(input.amount_usd);
      const totalOwed = debts.reduce((sum, { owed }) => sum + owed, 0);
      if (totalUsd > totalOwed) {
        throw new AppError(`El pago ($${input.amount_usd.toFixed(2)}) supera la deuda ($${fromCents(totalOwed).toFixed(2)}).`);
      }

      // Se paga primero la venta más antigua; la última se lleva el resto en bolívares para que la suma sea exacta
      const totalBs = toCents(input.amount_bs);
      let leftUsd = totalUsd;
      let leftBs = totalBs;
      const payments: PaymentEntity[] = [];
      for (const { sale, owed } of debts) {
        if (leftUsd <= 0) break;
        const usd = Math.min(leftUsd, owed);
        const bs = usd === leftUsd ? leftBs : Math.round((usd / totalUsd) * totalBs);
        leftUsd -= usd;
        leftBs -= bs;

        payments.push(await paymentRepo.save(paymentRepo.create({
          sale_id: sale.id,
          amount_usd: fromCents(usd),
          amount_bs: fromCents(bs),
          idempotency_key: input.idempotency_key ?? null,
        })));
        await saleRepo.update(sale.id, { status: usd === owed ? 'PAID' : 'PARTIAL' });
      }

      return { payments: payments.map(mapPayment), created: true };
    });
  }

  // --- TASA DE CAMBIO ---
  async getLatestExchangeRate(): Promise<ExchangeRate | null> {
    const ds = await getDataSource();
    const repo = ds.getRepository(ExchangeRateEntity);
    const rate = await repo.findOne({
      where: {},
      order: { created_at: 'DESC' },
    });
    if (!rate) return null;
    return {
      id: rate.id,
      rate: toNumber(rate.rate),
      source: rate.source,
      created_at: rate.created_at.toISOString(),
    };
  }

  async createExchangeRate(rate: number, source: string): Promise<ExchangeRate> {
    const ds = await getDataSource();
    const repo = ds.getRepository(ExchangeRateEntity);
    const entity = repo.create({ rate, source });
    const saved = await repo.save(entity);
    return {
      id: saved.id,
      rate: toNumber(saved.rate),
      source: saved.source,
      created_at: saved.created_at.toISOString(),
    };
  }

  // --- DASHBOARD ---
  async getDashboardStats(todayStart: string, weekStart: string, monthStart: string, sellerId?: string): Promise<DashboardStats> {
    const ds = await getDataSource();
    const saleRepo = ds.getRepository(SaleEntity);

    // Parsear fechas ISO recibidas a objetos Date de JS
    const todayDate = new Date(todayStart);
    const weekDate = new Date(weekStart);
    const weekEndDate = new Date(weekDate);
    weekEndDate.setDate(weekEndDate.getDate() + 7);
    const monthDate = new Date(monthStart);

    const seller = sellerId ?? null;
    const [totals]: Array<Record<'today' | 'week' | 'month', string | null>> = await ds.query(
      `SELECT SUM(total_usd) FILTER (WHERE created_at >= $1) AS today,
              SUM(total_usd) FILTER (WHERE created_at >= $2 AND created_at < $3) AS week,
              SUM(total_usd) FILTER (WHERE created_at >= $4) AS month
       FROM sales
       WHERE created_at >= LEAST($1::timestamptz, $2::timestamptz, $4::timestamptz) AND ($5::uuid IS NULL OR created_by = $5::uuid)`,
      [todayDate, weekDate, weekEndDate, monthDate, seller]
    );

    const [pending]: Array<{ amount: string | null }> = await ds.query(
      `SELECT SUM(GREATEST(s.total_usd - paid.usd, 0)) AS amount
       FROM sales s ${PAID_BY_SALE}
       WHERE s.status IN ('PENDING', 'PARTIAL') AND ($1::uuid IS NULL OR s.created_by = $1::uuid)`,
      [seller]
    );

    const topClients: Array<{ client_id: string; client_name: string; total_spent: string; sales_count: number }> = await ds.query(
      `SELECT c.id AS client_id, c.name AS client_name, SUM(s.total_usd) AS total_spent, COUNT(*)::int AS sales_count
       FROM sales s JOIN clients c ON c.id = s.client_id
       WHERE $1::uuid IS NULL OR s.created_by = $1::uuid
       GROUP BY c.id, c.name ORDER BY total_spent DESC, c.name LIMIT 5`,
      [seller]
    );

    // Datos semanales para el gráfico (últimos 7 días)
    const chartStart = new Date();
    chartStart.setHours(0, 0, 0, 0);
    chartStart.setDate(chartStart.getDate() - 6);
    const weekSalesList = await saleRepo.createQueryBuilder('sale')
      .select(['sale.id', 'sale.created_at', 'sale.total_usd'])
      .where('sale.created_at >= :chartStart', { chartStart })
      .andWhere(sellerId ? 'sale.created_by = :sellerId' : '1=1', { sellerId })
      .getMany();

    const daysOfWeek = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const weeklyChartData = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(chartStart);
      d.setDate(chartStart.getDate() + i);
      const dayName = daysOfWeek[d.getDay()];
      const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const dayEnd = dayStart + 24 * 60 * 60 * 1000;

      const dayAmount = weekSalesList.reduce((acc, sale) => {
        const saleTime = sale.created_at.getTime();
        if (saleTime >= dayStart && saleTime < dayEnd) {
          return acc + toNumber(sale.total_usd);
        }
        return acc;
      }, 0);

      return {
        day: dayName,
        amount: dayAmount,
      };
    });

    return {
      todaySales: toNumber(totals.today),
      weekSales: toNumber(totals.week),
      monthSales: toNumber(totals.month),
      pendingAmount: toNumber(pending.amount),
      topClients: topClients.map((client) => ({ ...client, total_spent: toNumber(client.total_spent) })),
      weeklyChartData,
    };
  }

  // --- AUDITORIA ---
  async getAuditLogs(page: number = 1, limit: number = 10, startDate?: string, endDate?: string): Promise<{ data: AuditLog[]; total: number }> {
    const ds = await getDataSource();
    const repo = ds.getRepository(AuditLogEntity);

    const where: FindOptionsWhere<AuditLogEntity> = {};
    if (startDate && endDate) {
      const start = new Date(startDate.includes('T') ? startDate : `${startDate}T00:00:00.000Z`);
      const end = new Date(endDate.includes('T') ? endDate : `${endDate}T23:59:59.999Z`);
      where.created_at = Between(start, end);
    } else if (startDate) {
      const start = new Date(startDate.includes('T') ? startDate : `${startDate}T00:00:00.000Z`);
      where.created_at = MoreThanOrEqual(start);
    } else if (endDate) {
      const end = new Date(endDate.includes('T') ? endDate : `${endDate}T23:59:59.999Z`);
      where.created_at = LessThanOrEqual(end);
    }

    const [logs, total] = await repo.findAndCount({
      where,
      relations: { user: true },
      order: { created_at: 'DESC' },
      take: limit,
      skip: (page - 1) * limit,
    });

    return {
      data: logs.map((log) => ({
        id: log.id,
        user_id: log.user_id,
        user_name: log.user?.name || 'Usuario desconocido',
        action: log.action,
        entity_type: log.entity_type || null,
        entity_id: log.entity_id || null,
        details: log.details || null,
        created_at: log.created_at.toISOString(),
        formatted_datetime: log.created_at.toLocaleString('es-VE', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }),
      })),
      total,
    };
  }

  async createAuditLog(input: CreateAuditLogInput): Promise<AuditLog> {
    const ds = await getDataSource();
    const repo = ds.getRepository(AuditLogEntity);
    const log = repo.create({
      user_id: input.user_id,
      action: input.action,
      entity_type: input.entity_type,
      entity_id: input.entity_id,
      details: input.details,
    });
    const saved = await repo.save(log);
    const withUser = await repo.findOne({
      where: { id: saved.id },
      relations: { user: true },
    });
    const user = withUser?.user;
    return {
      id: saved.id,
      user_id: saved.user_id,
      user_name: user?.name || 'Usuario desconocido',
      action: saved.action,
      entity_type: saved.entity_type || null,
      entity_id: saved.entity_id || null,
      details: saved.details || null,
      created_at: saved.created_at.toISOString(),
      formatted_datetime: saved.created_at.toLocaleString('es-VE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }),
    };
  }

  // --- PREVISIONES ---
  private mapPredictionEntity(p: PredictionEntity): Prediction {
    return {
      id: p.id,
      status: p.status as PredictionStatus,
      started_at: p.started_at.toISOString(),
      finished_at: p.finished_at ? p.finished_at.toISOString() : null,
      notes: p.notes || null,
      created_at: p.created_at.toISOString(),
      updated_at: p.updated_at.toISOString(),
      items: p.items?.map((item) => ({
        id: item.id,
        prediction_id: item.prediction_id,
        product_id: item.product_id,
        estimated_quantity: item.estimated_quantity,
        total_cost: toNumber(item.total_cost) || (toNumber(item.unit_cost) * item.estimated_quantity),
        unit_cost: toNumber(item.unit_cost),
        created_at: item.created_at.toISOString(),
        product: item.product ? {
          id: item.product.id,
          name: item.product.name,
          price_usd: toNumber(item.product.price_usd),
          created_at: item.product.created_at.toISOString(),
        } : undefined,
      })),
    };
  }

  async getActivePrediction(): Promise<Prediction | null> {
    const ds = await getDataSource();
    const repo = ds.getRepository(PredictionEntity);
    const active = await repo.findOne({
      where: { status: 'ACTIVE' },
      relations: {
        items: {
          product: true,
        },
      },
      order: { created_at: 'DESC' },
    });

    if (!active) return null;
    return this.mapPredictionEntity(active);
  }

  async getPredictionById(id: string): Promise<Prediction | null> {
    const ds = await getDataSource();
    const repo = ds.getRepository(PredictionEntity);
    const pred = await repo.findOne({
      where: { id },
      relations: {
        items: {
          product: true,
        },
      },
    });

    if (!pred) return null;
    return this.mapPredictionEntity(pred);
  }

  async createOrAddItemToPrediction(input: CreatePredictionItemInput): Promise<Prediction> {
    const ds = await getDataSource();
    const predRepo = ds.getRepository(PredictionEntity);
    const itemRepo = ds.getRepository(PredictionItemEntity);
    const prodRepo = ds.getRepository(ProductEntity);

    // 1. Obtener producto para asegurar existencia y precio
    const product = await prodRepo.findOne({ where: { id: input.product_id } });
    if (!product) throw new AppError('Producto no encontrado', 404);

    let totalCost = input.total_cost !== undefined ? input.total_cost : 0;
    let unitCost = input.unit_cost !== undefined ? input.unit_cost : 0;

    if (totalCost > 0 && input.estimated_quantity > 0 && unitCost === 0) {
      unitCost = Number((totalCost / input.estimated_quantity).toFixed(4));
    } else if (unitCost > 0 && totalCost === 0) {
      totalCost = Number((unitCost * input.estimated_quantity).toFixed(2));
    }

    // 2. Buscar si hay una previsión activa
    let active = await predRepo.findOne({
      where: { status: 'ACTIVE' },
      relations: { items: true },
      order: { created_at: 'DESC' },
    });

    if (!active) {
      // Crear nueva previsión activa con fecha actual
      active = predRepo.create({
        status: 'ACTIVE',
        started_at: new Date(),
        created_at: new Date(),
        updated_at: new Date(),
        items: [],
      });
      active = await predRepo.save(active);
    }

    // 3. Revisar si el producto ya existe en los items de esta previsión
    const existingItem = active.items?.find((i) => i.product_id === input.product_id);
    if (existingItem) {
      existingItem.estimated_quantity += input.estimated_quantity;
      existingItem.total_cost = (Number(existingItem.total_cost) || 0) + totalCost;
      existingItem.unit_cost = existingItem.estimated_quantity > 0
        ? Number((existingItem.total_cost / existingItem.estimated_quantity).toFixed(4))
        : unitCost;
      await itemRepo.save(existingItem);
    } else {
      const newItem = itemRepo.create({
        prediction_id: active.id,
        product_id: input.product_id,
        estimated_quantity: input.estimated_quantity,
        total_cost: totalCost,
        unit_cost: unitCost,
        created_at: new Date(),
      });
      await itemRepo.save(newItem);
    }


    // Actualizar updated_at de la previsión
    await predRepo.update(active.id, { updated_at: new Date() });

    const updated = await this.getPredictionById(active.id);
    return updated!;
  }

  async updatePredictionItem(itemId: string, input: UpdatePredictionItemInput): Promise<void> {
    const ds = await getDataSource();
    const itemRepo = ds.getRepository(PredictionItemEntity);
    const predRepo = ds.getRepository(PredictionEntity);
    const item = await itemRepo.findOne({ where: { id: itemId } });

    if (!item) throw new AppError('Item de previsión no encontrado', 404);

    if (input.estimated_quantity !== undefined) {
      item.estimated_quantity = input.estimated_quantity;
    }
    if (input.total_cost !== undefined) {
      item.total_cost = input.total_cost;
    }

    item.unit_cost = item.estimated_quantity > 0
      ? Number((Number(item.total_cost) / item.estimated_quantity).toFixed(4))
      : 0;

    await itemRepo.save(item);
    await predRepo.update(item.prediction_id, { updated_at: new Date() });
  }

  async deletePredictionItem(itemId: string): Promise<void> {
    const ds = await getDataSource();
    const itemRepo = ds.getRepository(PredictionItemEntity);
    await itemRepo.delete(itemId);
  }

  async resetPrediction(notes?: string): Promise<Prediction | null> {
    const ds = await getDataSource();
    const predRepo = ds.getRepository(PredictionEntity);

    const active = await predRepo.findOne({
      where: { status: 'ACTIVE' },
      relations: { items: true },
      order: { created_at: 'DESC' },
    });

    if (!active) return null;

    active.status = 'ARCHIVED';
    active.finished_at = new Date();
    active.updated_at = new Date();
    if (notes) active.notes = notes;

    await predRepo.save(active);
    return this.mapPredictionEntity(active);
  }

  async getPredictionHistory(): Promise<PredictionHistoryItem[]> {
    const ds = await getDataSource();
    const predRepo = ds.getRepository(PredictionEntity);

    const predictions = await predRepo.find({
      relations: {
        items: {
          product: true,
        },
      },
      order: { started_at: 'DESC' },
    });

    // Vendido de cada producto mientras duró cada previsión, en una sola consulta
    const soldRows: Array<{ prediction_id: string; product_id: string; quantity: number; amount: string }> = await ds.query(
      `SELECT p.id AS prediction_id, i.product_id, SUM(i.quantity)::int AS quantity, SUM(i.subtotal) AS amount
       FROM predictions p
       JOIN sales s ON s.created_at >= p.started_at AND s.created_at <= COALESCE(p.finished_at, now())
       JOIN sale_items i ON i.sale_id = s.id
       GROUP BY p.id, i.product_id`
    );
    const soldByItem = new Map(soldRows.map((row) => [`${row.prediction_id}:${row.product_id}`, row]));

    const historyItems: PredictionHistoryItem[] = [];

    for (const p of predictions) {

      let totalEstQty = 0;
      let totalEstSales = 0;
      let totalEstProfit = 0;
      let totalSoldQty = 0;
      let totalRealSales = 0;
      let totalRealProfit = 0;

      for (const item of p.items || []) {
        const estQty = item.estimated_quantity;
        const uPrice = item.product ? toNumber(item.product.price_usd) : 0;
        const uCost = toNumber(item.unit_cost);
        const totalCost = toNumber(item.total_cost) || (estQty * uCost);

        totalEstQty += estQty;
        totalEstSales += estQty * uPrice;
        totalEstProfit += estQty * uPrice - totalCost;

        const sold = soldByItem.get(`${p.id}:${item.product_id}`);
        const prodSoldQty = sold?.quantity ?? 0;
        const prodRealSales = toNumber(sold?.amount);

        totalSoldQty += prodSoldQty;
        totalRealSales += prodRealSales;
        totalRealProfit += prodRealSales - totalCost;
      }

      historyItems.push({
        id: p.id,
        status: p.status as PredictionStatus,
        started_at: p.started_at.toISOString(),
        finished_at: p.finished_at ? p.finished_at.toISOString() : null,
        created_at: p.created_at.toISOString(),
        items_count: p.items?.length || 0,
        total_estimated_quantity: totalEstQty,
        total_sold_quantity: totalSoldQty,
        total_estimated_sales: totalEstSales,
        total_real_sales: totalRealSales,
        total_estimated_profit: totalEstProfit,
        total_real_profit: totalRealProfit,
      });
    }

    return historyItems;
  }
}

