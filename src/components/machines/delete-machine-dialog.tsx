import { useState } from 'react';
import type { Machine } from '@shared/machines';
import { api, ApiError } from '@/api';
import { ConfirmDelete } from '@/components/confirm-delete';

interface Props {
  machine: Machine | undefined;
  onClose: () => void;
  onDeleted: (id: number) => void;
}

/** Pide confirmación y saca una máquina de los listados. Sus consumos se conservan en la base. */
export function DeleteMachineDialog({ machine, onClose, onDeleted }: Props) {
  // La última máquina sigue a la vista mientras el diálogo se cierra.
  const [shown, setShown] = useState(machine);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (machine && machine !== shown) {
    setShown(machine);
    setError(null);
  }

  async function onConfirm() {
    if (!machine) return;
    setPending(true);
    setError(null);
    try {
      await api(`/machines/${machine.id}`, { method: 'DELETE' }).catch((err) => {
        // Otra persona ya la eliminó: el resultado es el mismo.
        if (!(err instanceof ApiError && err.status === 404)) throw err;
      });
      onClose();
      onDeleted(machine.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No pudimos eliminar la máquina.');
    } finally {
      setPending(false);
    }
  }

  const vehicle = shown?.vehicle ? 'Dejan de verse también sus datos de SmartWay, salvo que le asignes su vehículo a otra máquina. ' : '';
  return (
    <ConfirmDelete
      open={!!machine}
      onOpenChange={(open) => !open && onClose()}
      title={`¿Eliminar "${shown?.name}"?`}
      description={`La máquina sale de los listados; sus consumos y quién la eliminó quedan guardados. ${vehicle}Esta acción no se puede deshacer.`}
      error={error}
      pending={pending}
      onConfirm={onConfirm}
    />
  );
}
