import { useMemo, useState } from 'react';
import { Pencil, Search, Trash2 } from 'lucide-react';
import { ROLES, type Role } from '@shared/roles';
import type { SessionUser } from '@shared/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { matches } from '@/lib/format';

interface Props {
  users: SessionUser[];
  currentUserId: string;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

/** Listado de cuentas con búsqueda por usuario y filtro por rol. */
export function UsersTable({ users, currentUserId, onEdit, onDelete }: Props) {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<Role | null>(null);

  const shown = useMemo(
    () => users.filter((user) => (!role || user.role === role) && matches(user.username, search)),
    [users, role, search],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            placeholder="Buscar por usuario…"
            aria-label="Buscar usuarios"
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="inline-flex rounded-md border p-0.5" role="group" aria-label="Rol">
          {([null, ...Object.keys(ROLES)] as (Role | null)[]).map((key) => (
            <Button key={key ?? 'all'} size="sm" variant={role === key ? 'secondary' : 'ghost'} aria-pressed={role === key} onClick={() => setRole(key)}>
              {key ? ROLES[key] : 'Todos'}
            </Button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Usuario</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((user) => {
              const isSelf = user.id === currentUserId;
              return (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">
                    <span className="flex items-center gap-2">
                      {user.username}
                      {isSelf && <Badge variant="outline">vos</Badge>}
                    </span>
                  </TableCell>
                  <TableCell><Badge variant={user.role === 'admin' ? 'secondary' : 'outline'}>{ROLES[user.role]}</Badge></TableCell>
                  <TableCell>
                    {isSelf ? (
                      <span className="block text-right text-xs text-muted-foreground" title="Editá tu cuenta en Mi usuario">Tu cuenta</span>
                    ) : (
                      <span className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon-sm" aria-label={`Editar ${user.username}`} title="Editar" onClick={() => onEdit(user.id)}><Pencil /></Button>
                        <Button variant="ghost" size="icon-sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" aria-label={`Eliminar ${user.username}`} title="Eliminar" onClick={() => onDelete(user.id)}><Trash2 /></Button>
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
            {shown.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">Sin resultados.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">{shown.length} de {users.length} usuarios</p>
    </div>
  );
}