import { db } from '@/lib/db';
import { ExchangeRate } from '@/types';

const SYNC_TIMEOUT_MS = 5_000;
const SYNC_RETRY_MS = 10 * 60_000;

// Tras un fallo se usa la última tasa guardada sin volver a esperar al servicio externo en cada petición
let nextSyncAt = 0;

export class ExchangeRateService {
  static async getLatest(): Promise<ExchangeRate> {
    const rate = await db.getLatestExchangeRate();

    if (rate) {
      // Verificar si la tasa es del día de hoy
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const rateDate = new Date(rate.created_at);
      rateDate.setHours(0, 0, 0, 0);

      // Si la tasa no es de hoy, intentar sincronizar con la API externa
      if (rateDate.getTime() !== today.getTime() && Date.now() >= nextSyncAt) {
        try {
          const syncedRate = await this.syncFromAPI();
          return syncedRate;
        } catch (syncError) {
          nextSyncAt = Date.now() + SYNC_RETRY_MS;
          console.error('Error syncing from API, using cached rate:', syncError);
          return rate;
        }
      }

      return rate;
    }

    // Sin registros solo sirve la tasa real: si falla, el error llega a la pantalla
    return await this.syncFromAPI();
  }

  static async syncFromAPI(): Promise<ExchangeRate> {
    try {
      const response = await fetch('https://ve.dolarapi.com/v1/dolares/oficial', {
        signal: AbortSignal.timeout(SYNC_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      if (!(Number(data?.promedio) > 0)) {
        throw new Error('Invalid response from exchange rate API');
      }

      const rate = Number(data.promedio);
      const source = `BCV Oficial (${data.fechaActualizacion})`;

      return await this.create(rate, source);
    } catch (error) {
      throw new Error(`Failed to sync exchange rate from API: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  static async create(rate: number, source: string): Promise<ExchangeRate> {
    return await db.createExchangeRate(rate, source);
  }
}
