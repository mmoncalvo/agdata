import { useState, type FormEvent } from 'react';
import { validateAccount, type AccountErrors } from '@shared/account';
import type { Session } from '@shared/types';
import { api, ApiError } from '@/api';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/context/AuthContext';

const empty = { username: '', currentPassword: '', password: '', confirmPassword: '' };

/** Editar el usuario propio: nombre y contraseña. Cambiar la contraseña pide la actual. */
export default function Account() {
  const { user, signIn } = useAuth();
  const [form, setForm] = useState({ ...empty, username: user?.username ?? '' });
  const [errors, setErrors] = useState<AccountErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const found = validateAccount(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const result = await api<Session & { passwordChanged: boolean }>('/auth/me', { method: 'PUT', body: form });
      signIn(result);
      setForm({ ...empty, username: result.user.username });
      setMessage(
        result.passwordChanged
          ? 'Contraseña cambiada. Se cerraron tus sesiones en otros dispositivos.'
          : 'Cambios guardados.',
      );
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setErrors((apiErr?.fields as AccountErrors) ?? {});
      setMessage(apiErr?.message ?? 'No pudimos guardar los cambios.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-md space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Mi usuario</h1>
        <p className="text-sm text-muted-foreground">Cambiá tu nombre de usuario o tu contraseña.</p>
      </div>

      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="username">Usuario</FieldLabel>
            <Input id="username" autoComplete="username" value={form.username} onChange={set('username')} aria-invalid={!!errors.username} />
            {errors.username && <p className="text-sm text-destructive">{errors.username}</p>}
          </Field>
          <Field>
            <FieldLabel htmlFor="currentPassword">Contraseña actual</FieldLabel>
            <Input id="currentPassword" type="password" autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} aria-invalid={!!errors.currentPassword} />
            {errors.currentPassword && <p className="text-sm text-destructive">{errors.currentPassword}</p>}
          </Field>
          <Field>
            <FieldLabel htmlFor="password">Nueva contraseña</FieldLabel>
            <Input id="password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} aria-invalid={!!errors.password} />
            <p className="text-xs text-muted-foreground">Dejala vacía si no querés cambiarla.</p>
            {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}
          </Field>
          <Field>
            <FieldLabel htmlFor="confirmPassword">Repetir nueva contraseña</FieldLabel>
            <Input id="confirmPassword" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set('confirmPassword')} aria-invalid={!!errors.confirmPassword} />
            {errors.confirmPassword && <p className="text-sm text-destructive">{errors.confirmPassword}</p>}
          </Field>
        </FieldGroup>

        {message && (
          <Alert className="mt-4">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        )}

        <div className="mt-6">
          <Button type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar cambios'}</Button>
        </div>
      </form>
    </div>
  );
}
