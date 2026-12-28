'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { useState, useEffect } from 'react';
import { useCaptureInstallPrompt } from '@/components/pwa/InstallButton';
import { Toaster } from '@/components/ui/toaster';
import { useAuthStore } from '@/stores/auth.store';

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Sin conexión, fallar con un mensaje en vez de quedarse esperando
            networkMode: 'always',
            refetchOnWindowFocus: false,
            retry: 1,
            staleTime: 5 * 60 * 1000, // 5 minutos
          },
          mutations: { networkMode: 'always' },
        },
      })
  );

  useCaptureInstallPrompt();

  const initializeAuth = useAuthStore((state) => state.initializeAuth);
  const identity = useAuthStore((state) => state.user ? `${state.user.id}:${state.user.role}` : undefined);
  const previousIdentity = React.useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!identity) return;
    // Solo al cambiar de un usuario a otro: vaciarla en el arranque deja colgadas las consultas en curso
    if (previousIdentity.current && previousIdentity.current !== identity) queryClient.clear();
    previousIdentity.current = identity;
  }, [identity, queryClient]);

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
