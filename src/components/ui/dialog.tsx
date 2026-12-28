'use client';

import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DialogProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Zona fija al pie, para los botones. */
  footer?: React.ReactNode;
  /** Para tablas y otros contenidos anchos. */
  wide?: boolean;
}

/**
 * Ventana modal. Se abre al montarse.
 * Usa <dialog>, que ya resuelve foco, tecla Escape, botón Atrás de Android y lectores de pantalla.
 */
export function Dialog({ title, onClose, children, footer, wide = false }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (!ref.current?.open) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={cn('mx-auto mt-auto mb-0 w-full rounded-t-3xl bg-white p-0 text-foreground shadow-2xl backdrop:bg-slate-900/50 sm:my-auto sm:rounded-3xl', wide ? 'max-w-2xl' : 'max-w-md')}
    >
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 py-3 pr-3 pl-5">
          <h2 id={titleId} className="text-lg font-black text-primary">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100">
            <X size={20} aria-hidden />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">{children}</div>
        {footer && <footer className="shrink-0 border-t border-slate-100 p-4">{footer}</footer>}
      </div>
    </dialog>
  );
}
