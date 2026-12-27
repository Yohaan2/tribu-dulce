import { db } from '@/lib/db';
import { AuditLog, CreateAuditLogInput } from '@/types';

export class AuditService {
  static async getAll(
    page: number = 1,
    limit: number = 10,
    startDate?: string,
    endDate?: string
  ): Promise<{ data: AuditLog[]; total: number; totalPages: number }> {
    const { data, total } = await db.getAuditLogs(page, limit, startDate, endDate);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return { data, total, totalPages };
  }

  /** La auditoría se escribe después de guardar: si falla, se registra sin dar por fallida la operación. */
  static async record(input: CreateAuditLogInput): Promise<void> {
    try {
      await db.createAuditLog(input);
    } catch (error) {
      console.error(`No se pudo auditar ${input.action}:`, error);
    }
  }
}
