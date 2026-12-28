import { z } from 'zod';

const amounts = {
  amount_usd: z.number().min(0.01, { message: 'El pago debe ser mayor a $0.' }),
  amount_bs: z.number().min(0, { message: 'El monto en bolívares no puede ser negativo.' }),
  /** Identifica el intento: repetirlo con la misma clave no registra otro pago. */
  idempotency_key: z.uuid().optional(),
};

export const CreatePaymentSchema = z.object({
  sale_id: z.uuid({ message: 'La venta no es válida.' }),
  ...amounts,
});

export const CreateClientPaymentSchema = z.object({
  client_id: z.uuid({ message: 'El cliente no es válido.' }),
  ...amounts,
});

export type CreatePaymentInput = z.infer<typeof CreatePaymentSchema>;
export type CreateClientPaymentInput = z.infer<typeof CreateClientPaymentSchema>;
