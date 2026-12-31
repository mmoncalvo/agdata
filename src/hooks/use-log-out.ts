import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { toast } from '@/lib/toast';

/** Cierra la sesión y lleva al ingreso. Lo usan el encabezado y el menú del sidebar. */
export function useLogOut() {
  const { logOut } = useAuth();
  const navigate = useNavigate();
  return useCallback(async () => {
    await logOut();
    toast.info('Cerraste sesión');
    navigate('/login', { replace: true });
  }, [logOut, navigate]);
}
