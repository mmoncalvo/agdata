import { useState, type FormEvent } from 'react';
import { MOVEMENT_TYPES, parseQuantity, quantityError, unitFor, validateMovement, type InventoryItem, type MovementErrors, type MovementResult, type MovementType } from '@shared/inventory';
import { api, ApiError } from '@/api';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { formatQuantity } from './quantity';

interface Props {
  item: InventoryItem | undefined;
  onClose: () => void;
  onSaved: (item: InventoryItem) => void;
}

/** Registra una entrada o una salida y ajusta el stock. */
export function MovementDialog({ item, onClose, onSaved }: Props) {
  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>{item && <MovementForm key={item.id} item={item} onClose={onClose} onSaved={onSaved} />}</DialogContent>
    </Dialog>
  );
}

function MovementForm({ item, onClose, onSaved }: Props & { item: InventoryItem }) {
  // Sin stock lo único posible es una entrada.
  const [type, setType] = useState<MovementType>(item.stock > 0 ? 'out' : 'in');
  const [quantityInput, setQuantityInput] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<MovementErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const quantity = parseQuantity(quantityInput);
  const result = quantityError(quantity) ? null : Math.round((item.stock + (type === 'in' ? quantity : -quantity)) * 1000) / 1000;

  // Un error de cantidad deja de valer al cambiarla o al pasar de salida a entrada.
  const change = (apply: () => void) => {
    apply();
    setErrors((current) => ({ ...current, quantity: undefined }));
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const input = { type, quantity, note };
    const found = validateMovement(input);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      onSaved((await api<MovementResult>(`/inventory/${item.id}/movements`, { method: 'POST', body: input })).item);
      onClose();
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setErrors((apiErr?.fields as MovementErrors) ?? {});
      if (!apiErr?.fields) setMessage(apiErr?.message ?? 'No pudimos registrar el movimiento.');
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <DialogHeader className="pr-8">
        <DialogTitle>Registrar movimiento</DialogTitle>
        <DialogDescription>{[item.name, item.location].filter(Boolean).join(' · ')}</DialogDescription>
      </DialogHeader>

      <FieldGroup className="gap-4">
        <div className="grid grid-cols-2 gap-1 rounded-lg border p-0.5" role="group" aria-label="Tipo de movimiento">
          {(Object.keys(MOVEMENT_TYPES) as MovementType[]).map((key) => (
            <Button key={key} type="button" size="sm" variant={type === key ? 'default' : 'ghost'} aria-pressed={type === key} onClick={() => change(() => setType(key))}>
              {MOVEMENT_TYPES[key]}
            </Button>
          ))}
        </div>
        <Field data-invalid={!!errors.quantity}>
          <FieldLabel htmlFor="movement-quantity">Cantidad ({unitFor(0, item.unit)})</FieldLabel>
          <Input id="movement-quantity" autoFocus inputMode="decimal" autoComplete="off" value={quantityInput} onChange={(e) => change(() => setQuantityInput(e.target.value))} aria-invalid={!!errors.quantity} />
          <FieldError>{errors.quantity}</FieldError>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            Stock: {formatQuantity(item.stock)}
            {result !== null && quantity > 0 && <> → <span className={result < 0 ? 'text-destructive' : 'text-foreground'}>{formatQuantity(result)}</span></>}
          </p>
        </Field>
        <Field data-invalid={!!errors.note}>
          <FieldLabel htmlFor="movement-note">{type === 'in' ? 'Detalle' : 'Motivo o destino'}</FieldLabel>
          <Input id="movement-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={type === 'in' ? 'Ej.: compra, factura 123' : 'Ej.: service de la cosechadora 3'} aria-invalid={!!errors.note} />
          <FieldError>{errors.note}</FieldError>
        </Field>
      </FieldGroup>

      {message && (
        <Alert variant="destructive">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
        <Button type="submit" disabled={saving}>{saving ? 'Guardando…' : `Registrar ${MOVEMENT_TYPES[type].toLowerCase()}`}</Button>
      </DialogFooter>
    </form>
  );
}
