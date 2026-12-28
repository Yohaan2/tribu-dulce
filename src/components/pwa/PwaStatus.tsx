'use client';

import { useEffect, useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { useOnline } from '@/hooks/useOnline';

const CHECK_INTERVAL = 30 * 60 * 1000;

/** Pregunta al servidor si ya sirve otra versión, al volver a la app y cada media hora. */
function useNewVersion(): boolean {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || available) return;
    let lastCheck = Date.now();
    const check = async () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastCheck < 60_000) return;
      lastCheck = Date.now();
      try {
        const { version } = await (await fetch('/api/version')).json();
        if (version && version !== process.env.APP_VERSION) setAvailable(true);
      } catch {
        // Sin conexión o servidor reiniciándose: se vuelve a mirar después
      }
    };
    document.addEventListener('visibilitychange', check);
    const timer = setInterval(check, CHECK_INTERVAL);
    return () => {
      document.removeEventListener('visibilitychange', check);
      clearInterval(timer);
    };
  }, [available]);

  return available;
}

/** Registra el service worker y avisa de falta de conexión o de una versión nueva. */
export function PwaStatus() {
  const online = useOnline();
  const newVersion = useNewVersion();

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    navigator.serviceWorker?.register('/sw.js').catch((error) => console.error('No se registró el service worker:', error));
  }, []);

  if (!online) {
    return (
      <p role="status" className="flex shrink-0 items-center justify-center gap-2 bg-slate-800 px-4 py-2 text-sm font-semibold text-white">
        <WifiOff size={16} className="shrink-0" aria-hidden /> Sin conexión. Lo que ves puede no estar al día.
      </p>
    );
  }
  if (newVersion) {
    return (
      <div role="status" className="flex shrink-0 items-center justify-center gap-3 bg-emerald-800 px-4 py-1 text-sm font-semibold text-white">
        Hay una versión nueva
        <button type="button" onClick={() => window.location.reload()} className="flex min-h-11 items-center gap-1 px-2 font-bold underline">
          <RefreshCw size={16} aria-hidden /> Actualizar
        </button>
      </div>
    );
  }
  return null;
}
