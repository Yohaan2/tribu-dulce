import { cn } from '@/lib/utils';

export function FormError({ message, className }: { message: string; className?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className={cn('rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800', className)}>
      {message}
    </p>
  );
}
