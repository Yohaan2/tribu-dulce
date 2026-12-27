import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Attempt } from '@/lib/attempt';
import { Client, Product, SaleStatus } from '@/types';

export interface CartItem {
  product_id: string;
  name: string;
  price_usd: number;
  quantity: number;
}

export type CartClient = Pick<Client, 'id' | 'name' | 'phone'>;

const emptySale = {
  items: [] as CartItem[],
  client: null as CartClient | null,
  status: 'PENDING' as SaleStatus,
  partialPayment: '',
  /** Fecha ISO elegida a mano. null = ahora: se toma al guardar, no al abrir la pantalla. */
  saleDate: null as string | null,
  /** Se guarda con la venta para que reintentar tras recargar no la duplique. */
  attempt: null as Attempt | null,
};

type SaleDraft = typeof emptySale;

interface SalesStoreState extends SaleDraft {
  /** Usuario dueño del borrador: otro usuario en el mismo teléfono no debe verlo. */
  owner: string | null;
  claim: (userId: string) => void;
  update: (changes: Partial<Omit<SaleDraft, 'items'>>) => void;
  setQuantity: (product: Pick<Product, 'id' | 'name' | 'price_usd'>, quantity: number) => void;
  syncProducts: (products: Product[]) => void;
  reset: () => void;
}

/** Venta en curso. Sobrevive a recargar la página y a una sesión vencida. */
export const useSalesStore = create<SalesStoreState>()(
  persist(
    (set, get) => ({
      ...emptySale,
      owner: null,

      claim: (userId) => {
        if (get().owner !== userId) set({ ...emptySale, owner: userId });
      },

      update: (changes) => set(changes),

      setQuantity: ({ id, name, price_usd }, quantity) => set(({ items }) => {
        if (quantity <= 0) return { items: items.filter((item) => item.product_id !== id) };
        if (items.some((item) => item.product_id === id)) {
          return { items: items.map((item) => (item.product_id === id ? { ...item, quantity } : item)) };
        }
        return { items: [...items, { product_id: id, name, price_usd: Number(price_usd), quantity }] };
      }),

      // Un borrador guardado puede tener precios viejos o productos que ya no existen
      syncProducts: (products) => {
        const current = new Map(products.map((product) => [product.id, product]));
        const items = get().items.flatMap((item) => {
          const product = current.get(item.product_id);
          return product ? [{ ...item, name: product.name, price_usd: Number(product.price_usd) }] : [];
        });
        if (JSON.stringify(items) !== JSON.stringify(get().items)) set({ items });
      },

      reset: () => set(emptySale),
    }),
    { name: 'venta-en-curso' }
  )
);
