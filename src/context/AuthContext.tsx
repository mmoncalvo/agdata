import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, SessionUser } from '@shared/types';
import { api, getToken, setToken, setUnauthorizedHandler } from '@/api';
import { toast } from '@/lib/toast';

interface AuthState {
  user: SessionUser | null;
  isLoading: boolean;
  signIn: (session: Session) => void;
  /** Cierra la sesión también en el servidor: el token deja de valer aunque alguien lo haya copiado. */
  logOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isLoading, setIsLoading] = useState(!!getToken());

  const signIn = useCallback((session: Session) => {
    setToken(session.token);
    setUser(session.user);
  }, []);

  const signOut = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const logOut = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      /* sin conexión o sesión ya vencida: igual se cierra acá */
    }
    signOut();
  }, [signOut]);

  // Una sesión vencida cierra la sesión en la próxima petición.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      toast.error('Tu sesión venció', { description: 'Volvé a ingresar para continuar.' });
      signOut();
    });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  // Al abrir la web, recupera la sesión guardada y renueva su token.
  useEffect(() => {
    if (!getToken()) return;
    api<Session>('/auth/me')
      .then(signIn)
      .catch(() => {
        /* un 401 ya cerró la sesión; sin conexión se conserva el token para el próximo intento */
      })
      .finally(() => setIsLoading(false));
  }, [signIn]);

  const value = useMemo(() => ({ user, isLoading, signIn, logOut }), [user, isLoading, signIn, logOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
