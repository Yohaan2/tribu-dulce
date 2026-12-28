import { cn } from '@/lib/utils';

/** Clase común de los campos de formulario. Con 16 px el navegador no hace zoom al enfocarlos. */
export const fieldClass =
  'block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-800 outline-none disabled:bg-slate-50 disabled:opacity-60';

interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export function Field({ label, className, ...props }: FieldProps) {
  return (
    <label className={cn('block space-y-1.5 text-sm font-bold text-slate-700', className)}>
      <span>{label}</span>
      <input className={cn(fieldClass, 'font-normal')} {...props} />
    </label>
  );
}
