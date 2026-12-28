import { z } from 'zod';

const status = z.enum(['PAID', 'PENDING', 'PARTIAL'], { message: 'Estado de venta no válido.' });
const product_id = z.uuid({ message: 'El producto no es válido.' });
const quantity = z.number().int().positive({ message: 'La cantidad debe ser mayor a 0.' }).max(10_000, { message: 'La cantidad es demasiado alta.' });
const unit_price = z.number().min(0, { message: 'El precio no puede ser negativo.' }).max(100_000, { message: 'El precio es demasiado alto.' });

/** Los totales no se reciben: los calcula el servidor con los productos y la tasa guardados. */
export const CreateSaleSchema = z.object({
  client_id: z.uuid({ message: 'Debe seleccionar un cliente válido.' }),
  items: z.array(z.object({
    product_id,
    quantity,
    unit_price: unit_price.optional(),
  })).min(1, { message: 'Debe agregar al menos un producto a la venta.' }),
  status,
  created_at: z.coerce.date().optional(),
  partial_payment_usd: z.number().min(0).optional().nullable(),
  /** Identifica el intento: repetirlo con la misma clave no crea otra venta. */
  idempotency_key: z.uuid().optional(),
});

export const UpdateSaleSchema = z.object({
  status: status.optional(),
  items: z.array(z.object({ product_id, quantity, unit_price })).min(1, { message: 'La venta debe tener al menos un producto.' }).optional(),
}).refine((input) => input.status || input.items, { message: 'No hay cambios que guardar.' });

/** "Pendientes" incluye las ventas con abonos. */
export const SALE_STATUS_FILTERS = { pending: ['PENDING', 'PARTIAL'], paid: ['PAID'] } satisfies Record<string, z.infer<typeof status>[]>;

export const SalesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  search: z.string().trim().max(100).optional(),
  status: z.enum(['pending', 'paid']).optional(),
  from: z.coerce.date().optional(),
});

export type CreateSaleInput = z.infer<typeof CreateSaleSchema>;
export type UpdateSaleInput = z.infer<typeof UpdateSaleSchema>;

/** Venta ya calculada por el servidor, lista para guardar. */
export interface NewSale {
  client_id: string;
  items: Array<{ product_id: string; quantity: number; unit_price: number }>;
  total_usd: number;
  total_bs: number;
  status: CreateSaleInput['status'];
  paid_usd: number;
  paid_bs: number;
  created_by: string;
  created_at: Date;
  idempotency_key?: string;
}
