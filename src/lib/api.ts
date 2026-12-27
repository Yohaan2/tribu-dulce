import { getClientToken, clearClientAuth } from './auth/client';

export async function authFetch(url: string, options?: RequestInit): Promise<Response> {
  const token = getClientToken();

  const headers = new Headers(options?.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  // Sesión vencida: limpiar y volver al login
  if (response.status === 401) {
    if (typeof window !== 'undefined') {
      clearClientAuth();
      const currentPath = window.location.pathname;
      if (currentPath !== '/login') {
        window.location.href = `/login?reason=session_expired&redirect=${encodeURIComponent(currentPath)}`;
      }
    }
  }

  return response;
}
