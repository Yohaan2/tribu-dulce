'use client';

import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import { CheckCircle2, TriangleAlert } from 'lucide-react';

interface ToastState {
  current: { message: string; kind: 'success' | 'error' } | null;
}

const useToastStore = create<ToastState>(() => ({ current: null }));

/** Aviso breve que no interrumpe. Dentro de un diálogo, los errores van en el propio diálogo. */
export const toast = {
  success: (message: string) => useToastStore.setState({ current: { message, kind: 'success' } }),
  error: (message: string) => useToastStore.setState({ current: { message, kind: 'error' } }),
};

export function Toaster() {
  const current = useToastStore((state) => state.current);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!current) return;
    // Como popover se ve por encima de cualquier diálogo abierto
    const element = ref.current;
    element?.showPopover?.();
    const timer = setTimeout(() => useToastStore.setState({ current: null }), current.kind === 'error' ? 7000 : 4000);
    return () => {
      clearTimeout(timer);
      element?.hidePopover?.();
    };
  }, [current]);

  return (
    <div ref={ref} popover="manual" role="status" aria-live="polite" className="inset-x-4 top-20 bottom-auto mx-auto w-auto max-w-md bg-transparent p-0">
      {current && (
        <p className={`flex items-center gap-3 rounded-xl p-4 text-sm font-bold text-white shadow-xl ${current.kind === 'error' ? 'bg-red-800' : 'bg-emerald-800'}`}>
          {current.kind === 'error' ? <TriangleAlert size={20} className="shrink-0" aria-hidden /> : <CheckCircle2 size={20} className="shrink-0" aria-hidden />}
          {current.message}
        </p>
      )}
    </div>
  );
}
