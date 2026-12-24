import { Navigate, Outlet } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/AuthContext';

/** Las rutas que van adentro solo se ven con sesión. */
export function RequireAuth() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <Skeleton className="h-64 w-full" />;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
