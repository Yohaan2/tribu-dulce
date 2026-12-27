import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Sale } from '@/types';
import { CreateSaleInput } from '@/schemas/sale.schema';
import { authFetch } from '@/lib/api';

async function fetchSales(): Promise<Sale[]> {
  const res = await authFetch('/api/sales');
  const json = await res.json();
  if (!json.success) throw new Error(json.error);
  return json.data;
}

async function createSale(input: CreateSaleInput): Promise<Sale> {
  const res = await authFetch('/api/sales', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const json = await res.json();
  if (!json.success) throw new Error(json.error);
  return json.data;
}

async function deleteSale(id: string): Promise<void> {
  const res = await authFetch(`/api/sales/${id}`, {
    method: 'DELETE',
  });
  const json = await res.json();
  if (!json.success) throw new Error(json.error);
}

async function updateSale({
  id,
  status,
  items,
}: {
  id: string;
  status?: 'PAID' | 'PENDING' | 'PARTIAL';
  items?: Array<{ product_id: string; quantity: number; unit_price: number }>;
}): Promise<Sale> {
  const res = await authFetch(`/api/sales/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, items }),
  });
  const json = await res.json();
  if (!json.success) throw new Error(json.error);
  return json.data;
}

async function assignSale({ saleId, sellerId }: { saleId: string; sellerId: string }): Promise<void> {
  const res = await authFetch(`/api/sales/${saleId}/assign`, {
    method: 'PATCH',
    body: JSON.stringify({ seller_id: sellerId }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) throw new Error(json.error || 'No se pudo asignar la venta');
}

export function useAssignSale() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: assignSale,
    onSuccess: async () => {
      await Promise.all(['sales', 'debts', 'dashboard', 'seller-chart'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] })
      ));
    },
  });
  return { assignSale: mutation.mutateAsync, isAssigning: mutation.isPending, assigningSaleId: mutation.variables?.saleId };
}

export function useSales() {
  const queryClient = useQueryClient();

  const salesQuery = useQuery({
    queryKey: ['sales'],
    queryFn: fetchSales,
  });

  const createMutation = useMutation({
    mutationFn: createSale,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['debts'] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['predictions', 'active'] });
    },
  });

  const updateSaleMutation = useMutation({
    mutationFn: updateSale,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['debts'] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['predictions', 'active'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteSale,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['debts'] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['predictions', 'active'] });
      queryClient.invalidateQueries({ queryKey: ['predictions', 'history'] });
    },
  });

  return {
    sales: salesQuery.data || [],
    isLoading: salesQuery.isLoading,
    error: salesQuery.error,
    loadFailed: salesQuery.isLoadingError,
    isFetching: salesQuery.isFetching,
    refetch: salesQuery.refetch,
    createSale: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateSaleStatus: updateSaleMutation.mutateAsync,
    isUpdatingStatus: updateSaleMutation.isPending,
    updateSale: updateSaleMutation.mutateAsync,
    isUpdatingSale: updateSaleMutation.isPending,
    deleteSale: deleteMutation.mutateAsync,
    isDeletingSale: deleteMutation.isPending,
  };
}
