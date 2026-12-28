import { SaleStatus } from '@/types';

export const SALE_STATUS_OPTIONS: Array<{ value: SaleStatus; label: string }> = [
  { value: 'PAID', label: 'Pagado' },
  { value: 'PENDING', label: 'Pendiente' },
  { value: 'PARTIAL', label: 'Abono' },
];
