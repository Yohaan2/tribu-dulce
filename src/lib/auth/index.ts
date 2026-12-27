import { UserProfile } from '@/types';
import { getClientToken, getClientUser, setClientAuth, clearClientAuth, isTokenExpired } from './client';

/**
 * Usuario de la sesión actual, o null si no hay sesión.
 * Lanza un error si no se puede saber (sin red y sin datos guardados), para no confundirlo con "sin sesión".
 */
export async function getCurrentUser(): Promise<UserProfile | null> {
  const stored = getClientToken();
  const token = stored && !isTokenExpired(stored) ? stored : null;

  try {
    // Sin token guardado, el servidor usa la cookie de sesión
    const res = await fetch('/api/auth/me', {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });

    if (res.status === 401) {
      clearClientAuth();
      return null;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const { data } = await res.json();
    setClientAuth(data.token, data.user);
    return data.user;
  } catch (error) {
    const cachedUser = getStoredUser();
    if (cachedUser) return cachedUser;
    throw error;
  }
}

/** Usuario guardado con un token vigente: permite pintar la app antes de que el servidor confirme la sesión. */
export function getStoredUser(): UserProfile | null {
  const token = getClientToken();
  return token && !isTokenExpired(token) ? getClientUser() : null;
}

/** Cierra la sesión en el servidor y luego en el teléfono. Si el servidor no responde, no cierra nada. */
export async function logout(): Promise<void> {
  const token = getClientToken();
  const res = await fetch('/api/auth/logout', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  clearClientAuth();
}
