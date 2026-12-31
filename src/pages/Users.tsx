import { useState } from 'react';
import { Plus, TriangleAlert, Users as UsersIcon } from 'lucide-react';
import { canManageUsers } from '@shared/roles';
import type { SessionUser } from '@shared/types';
import { DeleteUserDialog } from '@/components/users/delete-user-dialog';
import { UserDialog } from '@/components/users/user-dialog';
import { UsersTable } from '@/components/users/users-table';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/AuthContext';
import { useFetch } from '@/hooks/useFetch';
import { toast } from '@/lib/toast';

/** Gestión de cuentas: alta, edición y borrado. Solo un administrador. */
export default function Users() {
  const { user } = useAuth();
  const canManage = !!user && canManageUsers(user.role);
  const { data: users, setData, error, reload } = useFetch<SessionUser[]>(canManage ? '/users' : null);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const find = (id: string | null) => users?.find((item) => item.id === id);

  const onSaved = (saved: SessionUser) => {
    toast.success(users?.some((item) => item.id === saved.id) ? 'Usuario actualizado' : 'Usuario creado', { description: saved.username });
    setData((current) => {
      const others = (current ?? []).filter((item) => item.id !== saved.id);
      return [...others, saved].sort((a, b) => a.username.localeCompare(b.username, 'es', { numeric: true }));
    });
  };

  const onDeleted = (id: string) => {
    toast.success('Usuario eliminado', { description: users?.find((item) => item.id === id)?.username });
    setData((current) => current && current.filter((item) => item.id !== id));
  };

  if (!canManage) {
    return (
      <div className="space-y-6">
        <title>Usuarios · Agdata</title>
        <Alert>
          <TriangleAlert />
          <AlertTitle>Solo para administradores</AlertTitle>
          <AlertDescription>Un administrador tiene que gestionar las cuentas de usuario.</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <title>Usuarios · Agdata</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Usuarios</h1>
          <p className="text-sm text-muted-foreground">Cuentas que pueden entrar al sistema.</p>
        </div>
        <Button onClick={() => setEditing('new')} disabled={!users}><Plus /> Nuevo usuario</Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertTitle>No se pudieron cargar los usuarios</AlertTitle>
          <AlertDescription>
            {error}
            <Button variant="outline" size="sm" className="mt-2" onClick={reload}>Reintentar</Button>
          </AlertDescription>
        </Alert>
      )}
      {!users && !error && <Skeleton className="h-64 w-full" />}
      {users?.length === 0 && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon"><UsersIcon /></EmptyMedia>
            <EmptyTitle>Todavía no hay usuarios</EmptyTitle>
            <EmptyDescription>Creá la primera cuenta para que pueda entrar al sistema.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={() => setEditing('new')}><Plus /> Nuevo usuario</Button>
          </EmptyContent>
        </Empty>
      )}
      {!!users?.length && <UsersTable users={users} currentUserId={user!.id} onEdit={setEditing} onDelete={setDeletingId} />}

      <UserDialog target={editing === 'new' ? 'new' : (find(editing) ?? null)} onClose={() => setEditing(null)} onSaved={onSaved} />
      <DeleteUserDialog user={find(deletingId)} onClose={() => setDeletingId(null)} onDeleted={onDeleted} />
    </div>
  );
}