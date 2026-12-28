'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { MessageScreen } from '@/components/ui/message-screen';

export default function ErrorPage({ error }: { error: unknown }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  // Se recarga en vez de reintentar: la causa más común es una app abierta desde antes de una actualización
  return (
    <MessageScreen title="Algo falló en esta pantalla" action={<Button onClick={() => window.location.reload()} className="min-w-36">Recargar</Button>}>
      Tus datos están a salvo. Si tenías una venta a medias, sigue guardada en este teléfono.
    </MessageScreen>
  );
}
