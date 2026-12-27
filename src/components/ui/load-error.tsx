import { CloudOff, RefreshCw } from 'lucide-react';

interface LoadErrorProps {
  /** Qué no se pudo cargar, por ejemplo "las deudas". */
  what: string;
  onRetry: () => unknown;
  isRetrying?: boolean;
}

/** Fallo de carga. Evita que un error se confunda con "no hay datos". */
export function LoadError({ what, onRetry, isRetrying = false }: LoadErrorProps) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center rounded-2xl border border-rose-100 bg-white p-6 text-center shadow-sm">
      <CloudOff size={36} className="mb-2 text-rose-600" aria-hidden />
      <p className="text-sm font-bold text-slate-800">No pudimos cargar {what}</p>
      <p className="mt-1 text-sm text-slate-600">Revisa tu conexión e inténtalo de nuevo.</p>
      <button
        type="button"
        onClick={() => onRetry()}
        disabled={isRetrying}
        className="mt-4 flex min-h-11 items-center gap-2 rounded-xl bg-[#5C2320] px-5 text-sm font-bold text-white disabled:opacity-60"
      >
        <RefreshCw size={16} className={isRetrying ? 'animate-spin' : ''} aria-hidden />
        {isRetrying ? 'Reintentando...' : 'Reintentar'}
      </button>
    </div>
  );
}
