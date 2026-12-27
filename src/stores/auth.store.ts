import { create } from 'zustand';
import { UserProfile } from '@/types';
import { getCurrentUser, logout } from '@/lib/auth';

interface AuthState {
  user: UserProfile | null;
  loading: boolean;
  /** No se pudo comprobar la sesión (por ejemplo, sin conexión). No significa que esté cerrada. */
  sessionError: boolean;
  setUser: (user: UserProfile | null) => void;
  logout: () => Promise<void>;
  initializeAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: true,
  sessionError: false,
  setUser: (user) => set({ user, loading: false, sessionError: false }),
  initializeAuth: async () => {
    set({ loading: true });
    try {
      set({ user: await getCurrentUser(), loading: false, sessionError: false });
    } catch (error) {
      console.error('No se pudo comprobar la sesión:', error);
      set({ user: null, loading: false, sessionError: true });
    }
  },
  logout: async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Error al cerrar sesión:', error);
      alert('No se pudo cerrar la sesión. Revisa tu conexión e inténtalo de nuevo.');
      return;
    }
    // Carga completa, para no dejar en memoria datos de la sesión anterior
    window.location.replace('/login');
  },
}));
