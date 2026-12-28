'use client';

import { useState } from 'react';
import { Package, Pencil, Trash2 } from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Fab } from '@/components/ui/fab';
import { LoadError } from '@/components/ui/load-error';
import { toast } from '@/components/ui/toaster';
import { useExchangeRate } from '@/hooks/useExchangeRate';
import { useProducts } from '@/hooks/useProducts';
import { formatCurrencyBs, formatCurrencyUsd, usdToBs } from '@/lib/utils';
import { Product } from '@/types';
import { ProductForm } from './ProductForm';
import { productCategory } from './category';

const iconButton = 'flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-50';

export default function ProductsPage() {
  const { products, isLoading, loadFailed, isFetching, refetch, deleteProduct } = useProducts();
  const { exchangeRate } = useExchangeRate();
  const rate = exchangeRate ? Number(exchangeRate.rate) : null;
  const [form, setForm] = useState<{ product?: Product } | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);

  return (
    <MainLayout title="Productos">
      <div className="mx-auto max-w-2xl pb-16">
        {isLoading ? (
          <p role="status" className="p-16 text-center text-sm text-slate-600">Cargando productos...</p>
        ) : loadFailed ? (
          <LoadError what="los productos" onRetry={refetch} isRetrying={isFetching} />
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-100 bg-white p-12 text-center">
            <Package size={40} className="text-slate-600" aria-hidden />
            <p className="text-sm text-slate-600">Aún no hay productos.</p>
            <Button onClick={() => setForm({})}>Registrar el primero</Button>
          </div>
        ) : (
          <ul className="space-y-3">
            {products.map((product) => {
              const { icon: Icon, label } = productCategory(product.name);
              return (
                <li key={product.id} className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                  <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-primary"><Icon size={22} /></span>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-bold break-words text-slate-800">{product.name}</h2>
                    <p className="text-xs text-slate-600">{label}</p>
                    <p className="text-sm">
                      <strong className="text-primary">{formatCurrencyUsd(product.price_usd)}</strong>{' '}
                      <span className="text-slate-600">{formatCurrencyBs(usdToBs(product.price_usd, rate))}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0">
                    <button type="button" onClick={() => setForm({ product })} aria-label={`Editar ${product.name}`} className={iconButton}><Pencil size={18} aria-hidden /></button>
                    <button type="button" onClick={() => setDeleting(product)} aria-label={`Eliminar ${product.name}`} className={iconButton}><Trash2 size={18} aria-hidden /></button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Fab label="Agregar producto" onClick={() => setForm({})} />

      {form && <ProductForm product={form.product} onClose={() => setForm(null)} />}
      {deleting && (
        <ConfirmDialog
          title="Eliminar producto"
          confirmLabel="Eliminar"
          onConfirm={async () => {
            await deleteProduct(deleting.id);
            toast.success('Producto eliminado');
          }}
          onClose={() => setDeleting(null)}
        >
          <p>¿Eliminar <strong>{deleting.name}</strong>? No se puede deshacer. Un producto con ventas no se puede eliminar.</p>
        </ConfirmDialog>
      )}
    </MainLayout>
  );
}
