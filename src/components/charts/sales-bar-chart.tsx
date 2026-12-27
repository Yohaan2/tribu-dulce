'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCurrencyUsd } from '@/lib/utils';

/** Se carga con next/dynamic: recharts pesa más de 100 KB y solo se usa en el dashboard. */
export default function SalesBarChart({ data }: { data: Array<{ day: string; amount: number }> }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
        <XAxis dataKey="day" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
        <Tooltip
          contentStyle={{ background: '#0f172a', borderRadius: '12px', border: 'none' }}
          labelStyle={{ color: '#f8fafc', fontWeight: 'bold' }}
          itemStyle={{ color: '#f6e2e0' }}
          formatter={(value) => [formatCurrencyUsd(Number(value)), 'Vendido']}
        />
        <Bar dataKey="amount" fill="#64241c" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
