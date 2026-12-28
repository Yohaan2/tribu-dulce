import { Minus, Plus } from 'lucide-react';

interface QuantityControlProps {
  name: string;
  quantity: number;
  onChange: (quantity: number) => void;
}

/** Con cantidad 0 solo muestra el botón de agregar. */
export function QuantityControl({ name, quantity, onChange }: QuantityControlProps) {
  const button = 'flex h-11 w-11 items-center justify-center rounded-xl active:scale-95 transition-transform';
  return (
    <div className="flex shrink-0 items-center">
      {quantity > 0 && (
        <>
          <button type="button" onClick={() => onChange(quantity - 1)} aria-label={`Quitar uno de ${name}`} className={`${button} border border-slate-300 bg-white text-slate-700`}>
            <Minus size={18} aria-hidden />
          </button>
          <span className="w-10 text-center text-base font-black tabular-nums">{quantity}</span>
        </>
      )}
      <button type="button" onClick={() => onChange(quantity + 1)} aria-label={`Agregar ${name}`} className={`${button} bg-primary text-white`}>
        <Plus size={18} aria-hidden />
      </button>
    </div>
  );
}
