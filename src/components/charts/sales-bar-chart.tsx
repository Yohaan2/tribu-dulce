import { formatCurrencyUsd } from '@/lib/utils';

const shortUsd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1, minimumFractionDigits: 0 });

/** Una barra por día con su importe encima. Está hecha con CSS: son siete barras y una librería pesaba más de 100 KB. */
export function SalesBarChart({ data }: { data: Array<{ day: string; amount: number }> }) {
  const max = Math.max(...data.map(({ amount }) => amount), 1);

  return (
    <ul className="flex h-full gap-2">
      {data.map(({ day, amount }, index) => (
        <li key={index} title={formatCurrencyUsd(amount)} className="flex min-w-0 flex-1 flex-col text-center text-xs text-slate-700">
          <div className="flex min-h-0 flex-1 flex-col justify-end border-b border-slate-300">
            <span className="mb-1 font-bold tabular-nums">{shortUsd.format(amount)}</span>
            {/* El 90 % deja sitio al importe sobre la barra más alta */}
            <div className="shrink-0 rounded-t-md bg-primary" style={{ height: `${(amount / max) * 90}%` }} />
          </div>
          <span className="mt-2 capitalize">{day}</span>
        </li>
      ))}
    </ul>
  );
}
