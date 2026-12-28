import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';
import { fromCents, roundMoney, toCents } from '@/lib/money';
import type { SalesFilter } from '@/lib/db/interface';
import { DailySales, Sale, UserRole } from '@/types';
import { CreateSaleInput, UpdateSaleInput } from '@/schemas/sale.schema';
import { ExchangeRateService } from './exchange-rate.service';

export class SalesService {
  static async getPage(filter: SalesFilter): Promise<{ data: Sale[]; total: number }> {
    return await db.getSales(filter);
  }

  static async getDaily(month: string, sellerId?: string): Promise<DailySales[]> {
    return await db.getDailySales(month, sellerId);
  }

  static async getById(id: string): Promise<Sale> {
    return await db.getSaleById(id);
  }

  /**
   * Registra una venta con precios, tasa y totales calculados aquí.
   * Solo un administrador puede cambiar el precio o la fecha.
   */
  static async create(input: CreateSaleInput, user: { id: string; role: UserRole }): Promise<{ sale: Sale; created: boolean }> {
    if (input.idempotency_key) {
      const existing = await db.getSaleByIdempotencyKey(input.idempotency_key);
      if (existing) return { sale: existing, created: false };
    }

    const canOverride = user.role !== 'EMPLOYEE';
    const prices = new Map((await db.getProducts()).map((product) => [product.id, product.price_usd]));

    const items = input.items.map(({ product_id, quantity, unit_price }) => {
      const price = prices.get(product_id);
      if (price === undefined) throw new AppError('Uno de los productos ya no existe. Actualiza la lista e inténtalo de nuevo.');
      return { product_id, quantity, unit_price: roundMoney((canOverride ? unit_price : undefined) ?? price) };
    });

    const totalCents = items.reduce((sum, item) => sum + toCents(item.unit_price) * item.quantity, 0);
    const rate = await ExchangeRateService.getLatest().then((latest) => latest.rate, (error) => {
      console.error('Venta sin tasa de cambio:', error);
      throw new AppError('No hay tasa de cambio disponible. Regístrala en Configuración e inténtalo de nuevo.', 503);
    });

    let paidCents = 0;
    if (input.status === 'PAID') paidCents = totalCents;
    if (input.status === 'PARTIAL') {
      paidCents = toCents(input.partial_payment_usd ?? 0);
      if (paidCents <= 0) throw new AppError('El abono debe ser mayor a $0.');
      if (paidCents >= totalCents) throw new AppError('El abono debe ser menor al total de la venta.');
    }

    return await db.createSale({
      client_id: input.client_id,
      items,
      total_usd: fromCents(totalCents),
      total_bs: roundMoney(fromCents(totalCents) * rate),
      status: input.status,
      paid_usd: fromCents(paidCents),
      paid_bs: roundMoney(fromCents(paidCents) * rate),
      created_by: user.id,
      created_at: (canOverride ? input.created_at : undefined) ?? new Date(),
      idempotency_key: input.idempotency_key,
    });
  }

  static async updateSale(id: string, input: UpdateSaleInput): Promise<Sale> {
    return await db.updateSale(id, input);
  }

  static async delete(id: string): Promise<void> {
    await db.deleteSale(id);
  }
}
