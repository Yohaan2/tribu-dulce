'use client';

import { useState } from 'react';
import { Pencil, Phone, Search, Trash2, Users } from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Fab } from '@/components/ui/fab';
import { LoadError } from '@/components/ui/load-error';
import Pagination from '@/components/ui/pagination';
import { toast } from '@/components/ui/toaster';
import { useClientActions, useClients } from '@/hooks/useClients';
import { useDebounced } from '@/hooks/useDebounced';
import { formatCurrencyUsd, getInitials } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { Client } from '@/types';
import { ClientForm } from './ClientForm';

const PAGE_SIZE = 10;
const iconButton = 'flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-50';

export default function ClientsPage() {
  const isSeller = useAuthStore((state) => state.user?.role === 'EMPLOYEE');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search.trim());
  const { clients, total, totalPages, isLoading, loadFailed, isFetching, refetch } = useClients(page, PAGE_SIZE, debouncedSearch);
  const { deleteClient } = useClientActions();
  const [form, setForm] = useState<{ client?: Client } | null>(null);
  const [deleting, setDeleting] = useState<Client | null>(null);

  return (
    <MainLayout title="Clientes">
      <div className="mx-auto max-w-2xl space-y-4 pb-16">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-slate-600" aria-hidden />
          <input
            type="search"
            aria-label="Buscar por nombre o teléfono"
            placeholder="Buscar por nombre o teléfono..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="block min-h-12 w-full rounded-2xl border border-slate-200 bg-white pr-4 pl-11 text-base text-slate-800 outline-none"
          />
        </div>

        {isLoading ? (
          <p role="status" className="p-16 text-center text-sm text-slate-600">Cargando clientes...</p>
        ) : loadFailed ? (
          <LoadError what="los clientes" onRetry={refetch} isRetrying={isFetching} />
        ) : clients.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-100 bg-white p-12 text-center">
            <Users size={40} className="text-slate-600" aria-hidden />
            <p className="text-sm text-slate-600">{debouncedSearch ? 'Ningún cliente coincide con la búsqueda.' : 'Aún no hay clientes.'}</p>
            {!debouncedSearch && <Button onClick={() => setForm({})}>Registrar el primero</Button>}
          </div>
        ) : (
          <ul className="space-y-3">
            {clients.map((client) => (
              <li key={client.id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-100 text-sm font-black text-primary">
                    {getInitials(client.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-bold break-words text-slate-800">{client.name}</h2>
                    {client.phone && (
                      <a href={`tel:${client.phone}`} className="inline-flex items-center gap-1 py-1 text-sm text-slate-600">
                        <Phone size={14} aria-hidden /> {client.phone}
                      </a>
                    )}
                  </div>
                  {!isSeller && (
                    <div className="flex shrink-0">
                      <button type="button" onClick={() => setForm({ client })} aria-label={`Editar a ${client.name}`} className={iconButton}><Pencil size={18} aria-hidden /></button>
                      <button type="button" onClick={() => setDeleting(client)} aria-label={`Eliminar a ${client.name}`} className={iconButton}><Trash2 size={18} aria-hidden /></button>
                    </div>
                  )}
                </div>
                <dl className="mt-3 flex justify-between border-t border-slate-100 pt-3 text-sm">
                  <div>
                    <dt className="text-xs text-slate-600">Total comprado</dt>
                    <dd className="font-bold text-slate-800">{formatCurrencyUsd(client.total_purchased ?? 0)}</dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-xs text-slate-600">Deuda pendiente</dt>
                    <dd className={`font-bold ${client.debt_pending ? 'text-red-700' : 'text-slate-800'}`}>{formatCurrencyUsd(client.debt_pending ?? 0)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        )}

        {!isLoading && totalPages > 0 && (
          <Pagination currentPage={page} totalPages={totalPages} totalItems={total} itemsPerPage={PAGE_SIZE} onPageChange={setPage} className="mt-6" />
        )}
      </div>

      <Fab label="Agregar cliente" onClick={() => setForm({})} />

      {form && <ClientForm client={form.client} onClose={() => setForm(null)} />}
      {deleting && (
        <ConfirmDialog
          title="Eliminar cliente"
          confirmLabel="Eliminar"
          onConfirm={async () => {
            await deleteClient(deleting.id);
            toast.success('Cliente eliminado');
          }}
          onClose={() => setDeleting(null)}
        >
          <p>¿Eliminar a <strong>{deleting.name}</strong>? No se puede deshacer. Un cliente con ventas no se puede eliminar.</p>
        </ConfirmDialog>
      )}
    </MainLayout>
  );
}
