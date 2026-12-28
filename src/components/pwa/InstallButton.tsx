'use client';

import { useEffect } from 'react';
import { Download } from 'lucide-react';
import { create } from 'zustand';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const useInstallPrompt = create<{ event: InstallPromptEvent | null }>(() => ({ event: null }));

/** Chrome avisa una sola vez, al cargar la página, de que la app se puede instalar: hay que guardar el aviso. */
export function useCaptureInstallPrompt() {
  useEffect(() => {
    const capture = (event: Event) => {
      event.preventDefault();
      useInstallPrompt.setState({ event: event as InstallPromptEvent });
    };
    const clear = () => useInstallPrompt.setState({ event: null });
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('appinstalled', clear);
    return () => {
      window.removeEventListener('beforeinstallprompt', capture);
      window.removeEventListener('appinstalled', clear);
    };
  }, []);
}

/** Solo aparece si el navegador permite instalar la app y aún no está instalada. */
export function InstallButton({ className }: { className?: string }) {
  const event = useInstallPrompt((state) => state.event);
  if (!event) return null;

  const install = async () => {
    // El aviso solo sirve una vez
    useInstallPrompt.setState({ event: null });
    await event.prompt();
  };

  return (
    <button type="button" onClick={install} className={className}>
      <Download size={20} aria-hidden /> Instalar app
    </button>
  );
}
