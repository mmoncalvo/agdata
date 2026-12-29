import { useState } from 'react';
import { unitFor, type InventoryItem } from '@shared/inventory';
import { api, ApiError } from '@/api';
import { ConfirmDelete } from '@/components/confirm-delete';
import { formatQuantity } from './quantity';

interface Props {
  item: InventoryItem | undefined;
  onClose: () => void;
  onDeleted: (id: number) => void;
}

/** Pide confirmación y saca un ítem del inventario. Su historial se conserva en la base. */
export function DeleteItemDialog({ item, onClose, onDeleted }: Props) {
  // El último ítem sigue a la vista mientras el diálogo se cierra.
  const [shown, setShown] = useState(item);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (item && item !== shown) {
    setShown(item);
    setError(null);
  }

  async function onConfirm() {
    if (!item) return;
    setPending(true);
    setError(null);
    try {
      await api(`/inventory/${item.id}`, { method: 'DELETE' }).catch((err) => {
        // Otra persona ya lo eliminó: el resultado es el mismo.
        if (!(err instanceof ApiError && err.status === 404)) throw err;
      });
      onClose();
      onDeleted(item.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No pudimos eliminar el ítem.');
    } finally {
      setPending(false);
    }
  }

  const stock = shown?.stock ? `Todavía hay ${formatQuantity(shown.stock)} ${unitFor(shown.stock, shown.unit)} en stock. ` : '';
  return (
    <ConfirmDelete
      open={!!item}
      onOpenChange={(open) => !open && onClose()}
      title={`¿Eliminar "${[shown?.name, shown?.location].filter(Boolean).join(' · ')}"?`}
      description={`${stock}El ítem sale del listado; sus movimientos y quién lo eliminó quedan guardados. Esta acción no se puede deshacer.`}
      error={error}
      pending={pending}
      onConfirm={onConfirm}
    />
  );
}
