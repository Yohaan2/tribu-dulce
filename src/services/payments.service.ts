import { db } from '@/lib/db';
import { Payment, Sale } from '@/types';
import { CreatePaymentInput, CreateClientPaymentInput } from '@/schemas/payment.schema';

export class PaymentsService {
  /**
   * Obtiene todas las deudas (ventas con estado PENDING o PARTIAL)
   */
  static async getDebts(sellerId?: string): Promise<Sale[]> {
    return await db.getDebts(sellerId);
  }

  /**
   * Registra un pago de una venta (sale_id) o de un cliente (client_id).
   * El del cliente se reparte entre sus ventas pendientes, de la más antigua a la más nueva.
   */
  static async register(input: CreatePaymentInput | CreateClientPaymentInput): Promise<{ payments: Payment[]; created: boolean }> {
    return await db.registerPayment(input);
  }
}
