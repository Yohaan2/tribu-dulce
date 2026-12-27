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

  let response: Response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch {
    throw new Error('No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.');
  }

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
