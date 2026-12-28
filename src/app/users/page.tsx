'use client';

import { useState } from 'react';
import { Pencil, Trash2, UserCheck, UserX } from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { LoadError } from '@/components/ui/load-error';
import { toast } from '@/components/ui/toaster';
import { useUsers } from '@/hooks/useUsers';
import { ROLE_LABELS } from '@/lib/roles';
import { UserProfile } from '@/types';
import { UserForm } from './UserForm';

type Action = 'Desactivar' | 'Reactivar' | 'Eliminar';

const iconButton = 'flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-50';

export default function UsersPage() {
  const { users, isLoading, loadFailed, isFetching, refetch, update, remove } = useUsers();
  const [form, setForm] = useState<{ user?: UserProfile } | null>(null);
  const [pending, setPending] = useState<{ user: UserProfile; action: Action } | null>(null);

  return (
    <MainLayout title="Usuarios">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-slate-600">Accesos y roles del equipo.</p>
          <Button onClick={() => setForm({})}>Nuevo usuario</Button>
        </div>

        {isLoading ? (
          <p role="status" className="p-16 text-center text-sm text-slate-600">Cargando usuarios...</p>
        ) : loadFailed ? (
          <LoadError what="los usuarios" onRetry={refetch} isRetrying={isFetching} />
        ) : (
          <ul className="space-y-3">
            {users.map((user) => {
              const toggle: Action = user.is_active ? 'Desactivar' : 'Reactivar';
              return (
                <li key={user.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                  <div className="min-w-0 flex-1">
                    <h2 className="font-bold break-words text-slate-800">{user.name}</h2>
                    <p className="text-sm break-all text-slate-600">{user.email}</p>
                    <p className="text-sm text-slate-600">
                      {ROLE_LABELS[user.role]} · {user.is_active ? 'Activo' : <strong className="text-red-800">Inactivo</strong>}
                    </p>
                  </div>
                  {user.role !== 'SUPERADMIN' && (
                    <div className="flex shrink-0">
                      <button type="button" onClick={() => setForm({ user })} aria-label={`Editar a ${user.name}`} className={iconButton}><Pencil size={18} aria-hidden /></button>
                      <button type="button" onClick={() => setPending({ user, action: toggle })} aria-label={`${toggle} a ${user.name}`} className={iconButton}>
                        {user.is_active ? <UserX size={18} aria-hidden /> : <UserCheck size={18} aria-hidden />}
                      </button>
                      <button type="button" onClick={() => setPending({ user, action: 'Eliminar' })} aria-label={`Eliminar a ${user.name}`} className={iconButton}><Trash2 size={18} aria-hidden /></button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {form && <UserForm user={form.user} onClose={() => setForm(null)} />}
      {pending && (
        <ConfirmDialog
          title={`${pending.action} usuario`}
          confirmLabel={pending.action}
          onConfirm={async () => {
            if (pending.action === 'Eliminar') await remove(pending.user.id);
            else await update({ id: pending.user.id, input: { is_active: pending.action === 'Reactivar' } });
            toast.success('Usuario actualizado');
          }}
          onClose={() => setPending(null)}
        >
          <p>
            ¿{pending.action} a <strong>{pending.user.name}</strong>?{' '}
            {pending.action === 'Reactivar' ? 'Podrá volver a entrar.' : 'No podrá entrar. Sus ventas se conservan.'}
          </p>
        </ConfirmDialog>
      )}
    </MainLayout>
  );
}
