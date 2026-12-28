import { useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Sale } from '@/types';
import { Attempt, nextAttempt } from '@/lib/attempt';
import { authFetch } from '@/lib/api';

async function fetchDebts(): Promise<Sale[]> {
  const res = await authFetch('/api/debts');
  const json = await res.json();
  if (!json.success) throw new Error(json.error);
  return json.data;
}

interface PayDebtInput {
  clientId: string;
  amountUsd: number;
  amountBs: number;
}

async function payDebt({ clientId, amountUsd, amountBs }: PayDebtInput, idempotencyKey: string): Promise<void> {
  const res = await authFetch(`/api/clients/${clientId}/pay`, {
    method: 'POST',
    body: JSON.stringify({ amount_usd: amountUsd, amount_bs: amountBs, idempotency_key: idempotencyKey }),
  });
  const json = await res.json();
  if (!json.success) throw new Error(json.error);
}

export function useDebts() {
  const queryClient = useQueryClient();
  const attempt = useRef<Attempt | null>(null);

  const debtsQuery = useQuery({
    queryKey: ['debts'],
    queryFn: fetchDebts,
  });

  const payMutation = useMutation({
    mutationFn: (input: PayDebtInput) => {
      attempt.current = nextAttempt(attempt.current, input);
      return payDebt(input, attempt.current.key);
    },
    onSuccess: () => {
      attempt.current = null;
    },
    // También tras un error: si se cortó la respuesta, el pago pudo guardarse y la lista debe decirlo
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['debts'] });
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
    },
  });

  return {
    debts: debtsQuery.data || [],
    isLoading: debtsQuery.isLoading,
    error: debtsQuery.error,
    loadFailed: debtsQuery.isLoadingError,
    isFetching: debtsQuery.isFetching,
    refetch: debtsQuery.refetch,
    payDebt: payMutation.mutateAsync,
    isPaying: payMutation.isPending,
  };
}
