import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

/** Cierra la sesión y lleva al ingreso. Lo usan el encabezado y el menú del sidebar. */
export function useLogOut() {
  const { logOut } = useAuth();
  const navigate = useNavigate();
  return useCallback(async () => {
    await logOut();
    navigate('/login', { replace: true });
  }, [logOut, navigate]);
}
