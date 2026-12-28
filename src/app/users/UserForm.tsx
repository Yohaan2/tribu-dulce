'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, fieldClass } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { toast } from '@/components/ui/toaster';
import { useUsers } from '@/hooks/useUsers';
import { ROLE_LABELS } from '@/lib/roles';
import { UserProfile } from '@/types';

type EditableRole = 'ADMIN' | 'EMPLOYEE';

/** Crea un usuario o edita el que se pase. */
export function UserForm({ user, onClose }: { user?: UserProfile; onClose: () => void }) {
  const { create, update } = useUsers();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<EditableRole>(user?.role === 'ADMIN' ? 'ADMIN' : 'EMPLOYEE');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (user) await update({ id: user.id, input: { name, email, role, ...(password ? { password } : {}) } });
      else await create({ name, email, role, password });
      toast.success(user ? 'Usuario actualizado' : 'Usuario creado');
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar el usuario.');
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={user ? 'Editar usuario' : 'Nuevo usuario'}
      onClose={onClose}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="user-form" disabled={busy}>{busy ? 'Guardando...' : 'Guardar'}</Button>
        </div>
      }
    >
      <form id="user-form" onSubmit={handleSubmit} className="space-y-4">
        <Field label="Nombre" required minLength={2} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
        <Field label="Correo" type="email" required autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} />
        <Field
          label={user ? 'Contraseña (en blanco, no cambia)' : 'Contraseña (mínimo 8 caracteres)'}
          type="password"
          required={!user}
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <label className="block space-y-1.5 text-sm font-bold text-slate-700">
          <span>Rol</span>
          <select value={role} onChange={(event) => setRole(event.target.value as EditableRole)} className={`${fieldClass} font-normal`}>
            <option value="EMPLOYEE">{ROLE_LABELS.EMPLOYEE}</option>
            <option value="ADMIN">{ROLE_LABELS.ADMIN}</option>
          </select>
        </label>
        <FormError message={error} />
      </form>
    </Dialog>
  );
}
