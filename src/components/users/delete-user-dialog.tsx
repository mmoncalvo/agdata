import { useState } from 'react';
import type { SessionUser } from '@shared/types';
import { api, ApiError } from '@/api';
import { ConfirmDelete } from '@/components/confirm-delete';

interface Props {
  user: SessionUser | undefined;
  onClose: () => void;
  onDeleted: (id: string) => void;
}

/** Pide confirmación y elimina una cuenta. El historial de movimientos conserva su nombre. */
export function DeleteUserDialog({ user, onClose, onDeleted }: Props) {
  // La última cuenta sigue a la vista mientras el diálogo se cierra.
  const [shown, setShown] = useState(user);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (user && user !== shown) {
    setShown(user);
    setError(null);
  }

  async function onConfirm() {
    if (!user) return;
    setPending(true);
    setError(null);
    try {
      await api(`/users/${user.id}`, { method: 'DELETE' }).catch((err) => {
        // Otra persona ya la eliminó: el resultado es el mismo.
        if (!(err instanceof ApiError && err.status === 404)) throw err;
      });
      onClose();
      onDeleted(user.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No pudimos eliminar la cuenta.');
    } finally {
      setPending(false);
    }
  }

  return (
    <ConfirmDelete
      open={!!user}
      onOpenChange={(open) => !open && onClose()}
      title={`¿Eliminar "${shown?.username}"?`}
      description="Se cierran sus sesiones y ya no puede entrar. El historial de movimientos conserva su nombre de usuario. Esta acción no se puede deshacer."
      error={error}
      pending={pending}
      onConfirm={onConfirm}
    />
  );
}