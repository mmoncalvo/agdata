import { useState, type FormEvent } from 'react';
import { ROLES, type Role } from '@shared/roles';
import type { SessionUser } from '@shared/types';
import { validateManagedUser, type ManagedUserErrors } from '@shared/users';
import { api, ApiError } from '@/api';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface Props {
  /** La cuenta a editar, "new" para crear una, o null si está cerrado. */
  target: SessionUser | 'new' | null;
  onClose: () => void;
  onSaved: (user: SessionUser) => void;
}

/** Alta y edición de una cuenta. La contraseña solo se carga en el alta; al editar es opcional. */
export function UserDialog({ target, onClose, onSaved }: Props) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        {target && <UserForm user={target === 'new' ? null : target} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

function UserForm({ user, onClose, onSaved }: { user: SessionUser | null } & Omit<Props, 'target'>) {
  const isNew = !user;
  const [form, setForm] = useState({
    username: user?.username ?? '',
    role: user?.role ?? ('operator' as Role),
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<ManagedUserErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof form>(key: K) => (value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const found = validateManagedUser(form, isNew);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      onSaved(await api<SessionUser>(user ? `/users/${user.id}` : '/users', { method: user ? 'PUT' : 'POST', body: form }));
      onClose();
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setErrors((apiErr?.fields as ManagedUserErrors) ?? {});
      if (!apiErr?.fields) setMessage(apiErr?.message ?? 'No pudimos guardar la cuenta.');
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{isNew ? 'Nuevo usuario' : 'Editar usuario'}</DialogTitle>
        <DialogDescription>
          {isNew ? 'La cuenta puede entrar al sistema con el rol que elijas.' : 'Dejá la contraseña vacía para no cambiarla.'}
        </DialogDescription>
      </DialogHeader>

      <FieldGroup className="gap-4">
        <Field data-invalid={!!errors.username}>
          <FieldLabel htmlFor="user-username">Usuario</FieldLabel>
          <Input id="user-username" autoFocus autoComplete="off" autoCapitalize="none" spellCheck={false} value={form.username} onChange={(e) => set('username')(e.target.value)} aria-invalid={!!errors.username} />
          <FieldError>{errors.username}</FieldError>
        </Field>
        <Field data-invalid={!!errors.role}>
          <FieldLabel htmlFor="user-role">Rol</FieldLabel>
          <Select items={ROLES} value={form.role} onValueChange={(value) => value && set('role')(value)}>
            <SelectTrigger id="user-role" className="w-full" aria-invalid={!!errors.role}><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(ROLES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
          <FieldDescription className="text-xs">El administrador gestiona máquinas, inventario y usuarios; el operador solo consulta y registra movimientos.</FieldDescription>
          <FieldError>{errors.role}</FieldError>
        </Field>
        <Field data-invalid={!!errors.password}>
          <FieldLabel htmlFor="user-password">Contraseña</FieldLabel>
          <Input id="user-password" type="password" autoComplete="new-password" value={form.password} onChange={(e) => set('password')(e.target.value)} aria-invalid={!!errors.password} />
          {!isNew && <FieldDescription className="text-xs">Dejala vacía para conservar la actual.</FieldDescription>}
          <FieldError>{errors.password}</FieldError>
        </Field>
        <Field data-invalid={!!errors.confirmPassword}>
          <FieldLabel htmlFor="user-confirm">Repetir contraseña</FieldLabel>
          <Input id="user-confirm" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={(e) => set('confirmPassword')(e.target.value)} aria-invalid={!!errors.confirmPassword} />
          <FieldError>{errors.confirmPassword}</FieldError>
        </Field>
      </FieldGroup>

      {message && (
        <Alert variant="destructive">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
        <Button type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</Button>
      </DialogFooter>
    </form>
  );
}