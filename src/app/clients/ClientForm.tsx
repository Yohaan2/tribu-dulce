'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, fieldClass } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { toast } from '@/components/ui/toaster';
import { useClientActions } from '@/hooks/useClients';
import { Client } from '@/types';

const PHONE_CODES = ['0412', '0422', '0414', '0424', '0416', '0426'];

/** Crea un cliente o edita el que se pase. */
export function ClientForm({ client, onClose }: { client?: Client; onClose: () => void }) {
  const { createClient, updateClient, isSaving } = useClientActions();
  // Un teléfono con otro prefijo se edita completo, sin añadirle ninguno
  const savedCode = PHONE_CODES.find((code) => client?.phone?.startsWith(code));
  const [name, setName] = useState(client?.name ?? '');
  const [code, setCode] = useState(savedCode ?? (client?.phone ? '' : PHONE_CODES[0]));
  const [phone, setPhone] = useState(client?.phone?.slice(savedCode?.length ?? 0) ?? '');
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const input = { name: name.trim(), phone: phone.trim() ? `${code}${phone.trim()}` : null };
    try {
      if (client) await updateClient({ id: client.id, input });
      else await createClient(input);
      toast.success(client ? 'Cliente actualizado' : 'Cliente registrado');
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar el cliente.');
    }
  };

  return (
    <Dialog
      title={client ? 'Editar cliente' : 'Nuevo cliente'}
      onClose={onClose}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="client-form" disabled={isSaving || !name.trim()}>{isSaving ? 'Guardando...' : 'Guardar'}</Button>
        </div>
      }
    >
      <form id="client-form" onSubmit={handleSubmit} className="space-y-4">
        <Field label="Nombre completo" required autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} placeholder="Ej. Roberto Guzmán" />
        <div className="flex items-end gap-2">
          <label className="w-28 shrink-0 space-y-1.5 text-sm font-bold text-slate-700">
            <span>Prefijo</span>
            <select value={code} onChange={(event) => setCode(event.target.value)} className={`${fieldClass} font-normal`}>
              {PHONE_CODES.map((option) => <option key={option}>{option}</option>)}
              <option value="">Otro</option>
            </select>
          </label>
          <Field label="Teléfono" type="tel" autoComplete="off" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="1234567" className="min-w-0 flex-1" />
        </div>
        <FormError message={error} />
      </form>
    </Dialog>
  );
}
