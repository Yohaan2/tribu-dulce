import { Client, DailySales, Product, Sale, SaleStatus, Payment, ExchangeRate, DashboardStats, AuditLog, CreateAuditLogInput, Prediction, PredictionHistoryItem } from '@/types';
import { CreateClientInput, UpdateClientInput } from '@/schemas/client.schema';
import { CreateProductInput, UpdateProductInput } from '@/schemas/product.schema';
import { NewSale, UpdateSaleInput } from '@/schemas/sale.schema';
import { CreateClientPaymentInput, CreatePaymentInput } from '@/schemas/payment.schema';
import { CreatePredictionItemInput, UpdatePredictionItemInput } from '@/schemas/prediction.schema';

export interface SalesFilter {
  sellerId?: string;
  /** Nombre del cliente o de un producto */
  search?: string;
  statuses?: SaleStatus[];
  from?: Date;
  page: number;
  limit: number;
}

export interface DatabaseAdapter {
  // --- CLIENTES ---
  getClients(page?: number, limit?: number, search?: string): Promise<{ data: Client[]; total: number }>;
  getClientById(id: string): Promise<Client>;
  createClient(input: CreateClientInput): Promise<Client>;
  updateClient(id: string, input: UpdateClientInput): Promise<Client>;
  deleteClient(id: string): Promise<void>;

  // --- PRODUCTOS ---
  getProducts(): Promise<Product[]>;
  getProductById(id: string): Promise<Product>;
  createProduct(input: CreateProductInput): Promise<Product>;
  updateProduct(id: string, input: UpdateProductInput): Promise<Product>;
  deleteProduct(id: string): Promise<void>;

  // --- VENTAS ---
  getSales(filter: SalesFilter): Promise<{ data: Sale[]; total: number }>;
  /** Totales por día de un mes con formato AAAA-MM. */
  getDailySales(month: string, sellerId?: string): Promise<DailySales[]>;
  getSalesBetweenDates(startDate: Date, endDate?: Date, sellerId?: string): Promise<Sale[]>;
  getSaleById(id: string): Promise<Sale>;
  getSaleByIdempotencyKey(key: string): Promise<Sale | null>;
  createSale(input: NewSale): Promise<{ sale: Sale; created: boolean }>;
  updateSale(id: string, input: UpdateSaleInput): Promise<Sale>;
  deleteSale(id: string): Promise<void>;
  getDebts(sellerId?: string): Promise<Sale[]>;

  // --- PAGOS ---
  registerPayment(input: CreatePaymentInput | CreateClientPaymentInput): Promise<{ payments: Payment[]; created: boolean }>;

  // --- TASA DE CAMBIO ---
  getLatestExchangeRate(): Promise<ExchangeRate | null>;
  createExchangeRate(rate: number, source: string): Promise<ExchangeRate>;

  // --- DASHBOARD ---
  getDashboardStats(todayStart: string, weekStart: string, monthStart: string, sellerId?: string): Promise<DashboardStats>;

  // --- AUDITORIA ---
  getAuditLogs(page?: number, limit?: number, startDate?: string, endDate?: string): Promise<{ data: AuditLog[]; total: number }>;
  createAuditLog(input: CreateAuditLogInput): Promise<AuditLog>;

  // --- PREVISIONES ---
  getActivePrediction(): Promise<Prediction | null>;
  getPredictionById(id: string): Promise<Prediction | null>;
  createOrAddItemToPrediction(input: CreatePredictionItemInput): Promise<Prediction>;
  updatePredictionItem(itemId: string, input: UpdatePredictionItemInput): Promise<void>;
  deletePredictionItem(itemId: string): Promise<void>;
  resetPrediction(notes?: string): Promise<Prediction | null>;
  getPredictionHistory(): Promise<PredictionHistoryItem[]>;
}

