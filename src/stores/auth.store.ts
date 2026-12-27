import { create } from 'zustand';
import { UserProfile } from '@/types';
import { getCurrentUser, getStoredUser, logout } from '@/lib/auth';
import { toast } from '@/components/ui/toaster';
import { useSalesStore } from './sales.store';

interface AuthState {
  user: UserProfile | null;
  loading: boolean;
  /** No se pudo comprobar la sesión (por ejemplo, sin conexión). No significa que esté cerrada. */
  sessionError: boolean;
  setUser: (user: UserProfile | null) => void;
  logout: () => Promise<void>;
  initializeAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  loading: true,
  sessionError: false,
  setUser: (user) => {
    if (user) useSalesStore.getState().claim(user.id);
    set({ user, loading: false, sessionError: false });
  },
  initializeAuth: async () => {
    const stored = getStoredUser();
    if (stored) useSalesStore.getState().claim(stored.id);
    set({ user: stored, loading: !stored });
    try {
      get().setUser(await getCurrentUser());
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
      toast.error('No se pudo cerrar la sesión. Revisa tu conexión e inténtalo de nuevo.');
      return;
    }
    useSalesStore.getState().reset();
    // Carga completa, para no dejar en memoria datos de la sesión anterior
    window.location.replace('/login');
  },
}));
