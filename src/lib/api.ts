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
        // Carga completa a propósito: descarta los datos de la sesión vencida
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = `/login?reason=session_expired&redirect=${encodeURIComponent(currentPath)}`;
      }
    }
  }

  return response;
}

/** Petición GET a la API que devuelve "data" o lanza el error del servidor. */
export async function getJson<T>(url: string): Promise<T> {
  const json = await (await authFetch(url)).json();
  if (!json.success) throw new Error(json.error);
  return json.data;
}
