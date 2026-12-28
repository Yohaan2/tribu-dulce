'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { toast } from '@/components/ui/toaster';
import { useProducts } from '@/hooks/useProducts';
import { Product } from '@/types';

/** Crea un producto o edita el que se pase. */
export function ProductForm({ product, onClose }: { product?: Product; onClose: () => void }) {
  const { createProduct, updateProduct, isCreating, isUpdating } = useProducts();
  const isSaving = isCreating || isUpdating;
  const [name, setName] = useState(product?.name ?? '');
  const [price, setPrice] = useState(product ? String(product.price_usd) : '');
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const input = { name: name.trim(), price_usd: Number(price) };
    try {
      if (product) await updateProduct({ id: product.id, input });
      else await createProduct(input);
      toast.success(product ? 'Producto actualizado' : 'Producto registrado');
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar el producto.');
    }
  };

  return (
    <Dialog
      title={product ? 'Editar producto' : 'Nuevo producto'}
      onClose={onClose}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="product-form" disabled={isSaving || !name.trim() || !price}>{isSaving ? 'Guardando...' : 'Guardar'}</Button>
        </div>
      }
    >
      <form id="product-form" onSubmit={handleSubmit} className="space-y-4">
        <Field label="Nombre" required autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} placeholder="Ej. Torta de chocolate" />
        <Field label="Precio en dólares" type="number" inputMode="decimal" step="0.01" min="0" required value={price} onChange={(event) => setPrice(event.target.value)} placeholder="0.00" />
        {product && <p className="text-sm text-slate-600">El precio nuevo se usa en las próximas ventas. Las ventas y deudas ya registradas no cambian.</p>}
        <FormError message={error} />
      </form>
    </Dialog>
  );
}
