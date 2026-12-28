import { Plus } from 'lucide-react';

/** Botón flotante de crear, por encima del menú inferior en el teléfono. */
export const fabClass =
  'fixed right-6 bottom-20 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-lg hover:bg-primary-hover md:bottom-8';

export function Fab({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={fabClass}>
      <Plus size={24} aria-hidden />
    </button>
  );
}
