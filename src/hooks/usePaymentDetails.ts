import { useQuery } from '@tanstack/react-query';
import { getJson } from '@/lib/api';

/** Datos de pago para los mensajes de cobro, o null si no están configurados en el servidor. */
export function usePaymentDetails() {
  return useQuery<string | null>({
    queryKey: ['payment-details'],
    queryFn: () => getJson<string | null>('/api/payment-details'),
    staleTime: Infinity,
  });
}
