import { useQuery } from '@tanstack/react-query';
import { authFetch } from '@/lib/api';

/** Datos de pago para los mensajes de cobro, o null si no están configurados en el servidor. */
export function usePaymentDetails() {
  return useQuery<string | null>({
    queryKey: ['payment-details'],
    queryFn: async () => {
      const json = await (await authFetch('/api/payment-details')).json();
      if (!json.success) throw new Error(json.error);
      return json.data;
    },
    staleTime: Infinity,
  });
}
