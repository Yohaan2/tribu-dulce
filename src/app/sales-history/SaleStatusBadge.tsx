import { SALE_STATUS_OPTIONS } from '@/lib/sale-status';
import { cn } from '@/lib/utils';
import { SaleStatus } from '@/types';

const COLORS: Record<SaleStatus, string> = {
  PAID: 'bg-emerald-100 text-emerald-900',
  PENDING: 'bg-amber-100 text-amber-900',
  PARTIAL: 'bg-blue-100 text-blue-900',
};

export function SaleStatusBadge({ status }: { status: SaleStatus }) {
  return (
    <span className={cn('inline-block shrink-0 rounded-full px-2.5 py-1 text-xs font-bold', COLORS[status])}>
      {SALE_STATUS_OPTIONS.find((option) => option.value === status)?.label}
    </span>
  );
}
