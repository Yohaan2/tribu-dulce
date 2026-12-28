import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DailySales, Sale } from '@/types';
import { CreateSaleInput } from '@/schemas/sale.schema';
import { authFetch, getJson } from '@/lib/api';

const PAGE_SIZE = 30;

export interface SalesHistoryFilter {
  search: string;
  status?: 'pending' | 'paid';
  /** Fecha ISO desde la que se muestran ventas */
  from?: string;
}

interface SalesPage {
  data: Sale[];
  pagination: { page: number; total: number; totalPages: number };
}

async function fetchSalesPage({ search, status, from }: SalesHistoryFilter, page: number): Promise<SalesPage> {
  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  if (search.trim()) params.set('search', search.trim());
  if (status) params.set('status', status);
  if (from) params.set('from', from);

  const json = await (await authFetch(`/api/sales?${params}`)).json();
  if (!json.success) throw new Error(json.error);
  return json;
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

/** Registrar ventas sin descargar el historial. */
export function useCreateSale() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: createSale,
    onSuccess: () => {
      for (const queryKey of [['sales'], ['dashboard'], ['debts'], ['clients'], ['predictions', 'active']]) {
        queryClient.invalidateQueries({ queryKey });
      }
    },
  });
  return { createSale: mutation.mutateAsync, isCreating: mutation.isPending };
}

/** Historial por páginas: el servidor busca y filtra. */
export function useSalesHistory(filter: SalesHistoryFilter) {
  const query = useInfiniteQuery({
    queryKey: ['sales', 'history', filter],
    queryFn: ({ pageParam }) => fetchSalesPage(filter, pageParam),
    initialPageParam: 1,
    getNextPageParam: ({ pagination }) => (pagination.page < pagination.totalPages ? pagination.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });

  // Una venta nueva desplaza las páginas y podría repetir la última de la anterior
  const sales = [...new Map(query.data?.pages.flatMap((page) => page.data).map((sale) => [sale.id, sale])).values()];
  return { ...query, sales, total: query.data?.pages[0].pagination.total ?? 0 };
}

/** Totales por día de un mes con formato AAAA-MM. */
export function useSalesCalendar(month: string) {
  return useQuery({
    queryKey: ['sales', 'calendar', month],
    queryFn: () => getJson<DailySales[]>(`/api/sales/calendar?month=${month}`),
  });
}

export function useSaleActions() {
  const queryClient = useQueryClient();
  const onSuccess = () => {
    for (const key of ['sales', 'dashboard', 'debts', 'clients', 'predictions']) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  };
  const updateMutation = useMutation({ mutationFn: updateSale, onSuccess });
  const deleteMutation = useMutation({ mutationFn: deleteSale, onSuccess });
  return { updateSale: updateMutation.mutateAsync, isUpdating: updateMutation.isPending, deleteSale: deleteMutation.mutateAsync };
}
