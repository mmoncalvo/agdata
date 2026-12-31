import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { TriangleAlert } from 'lucide-react';
import type { Session } from '@shared/types';
import { api } from '@/api';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/context/AuthContext';
import { toast } from '@/lib/toast';

export default function Login() {
  const { user, isLoading, signIn } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (isLoading) return null;
  if (user) return <Navigate to="/maquinas" replace />;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    try {
      const session = await api<Session>('/auth/login', {
        method: 'POST',
        body: { username: form.get('username'), password: form.get('password') },
      });
      signIn(session);
      toast.success(`Hola, ${session.user.username}`);
    } catch (err) {
      setError((err as Error).message);
      setPending(false);
    }
  }

  return (
    <Card className="mx-auto mt-12 max-w-sm">
      <title>Ingresar · Agdata</title>
      <CardHeader>
        <CardTitle><h1>Ingresar</h1></CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit}>
          <FieldGroup>
            {error && (
              <Alert variant="destructive">
                <TriangleAlert />
                <AlertTitle>{error}</AlertTitle>
              </Alert>
            )}
            <Field>
              <FieldLabel htmlFor="username">Usuario</FieldLabel>
              <Input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required autoFocus />
            </Field>
            <Field>
              <FieldLabel htmlFor="password">Contraseña</FieldLabel>
              <Input id="password" name="password" type="password" autoComplete="current-password" required />
            </Field>
            <Button type="submit" size="lg" disabled={pending}>{pending ? 'Ingresando…' : 'Ingresar'}</Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
