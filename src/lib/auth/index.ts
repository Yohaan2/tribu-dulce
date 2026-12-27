import { UserProfile } from '@/types';
import { getClientToken, getClientUser, setClientAuth, clearClientAuth, isTokenExpired } from './client';

export interface AuthUserResponse {
  user: UserProfile;
  token?: string;
}

class AuthClient {
  async getCurrentUser(): Promise<UserProfile | null> {
    const token = getClientToken();
    const cachedUser = getClientUser();

    if (!token || isTokenExpired(token)) {
      clearClientAuth();
      return null;
    }

    try {
      // Intentar validar contra el endpoint /api/auth/me para estar seguros
      const res = await fetch('/api/auth/me', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (res.ok) {
        const { data } = await res.json();
        if (data?.user) {
          setClientAuth(data.token || token, data.user);
          return data.user;
        }
      } else if (res.status === 401) {
        clearClientAuth();
        return null;
      }
    } catch (error) {
      console.error('Error verificando sesión postgres:', error);
    }

    // Fallback al cache del cliente si falló la red pero el token no está expirado
    return cachedUser;
  }

  async logout(): Promise<void> {
    const token = getClientToken();
    clearClientAuth();
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (error) {
      console.error('Error al llamar logout endpoint:', error);
    }
  }
}

export const authProvider = new AuthClient();
