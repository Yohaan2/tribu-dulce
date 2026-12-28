import { cn } from '@/lib/utils';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary';
}

export function Button({ variant = 'primary', type = 'button', className, ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'primary' ? 'bg-primary text-white hover:bg-primary-hover' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
        className
      )}
      {...props}
    />
  );
}
