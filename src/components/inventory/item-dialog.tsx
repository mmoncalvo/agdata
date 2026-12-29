import { useState, type FormEvent } from 'react';
import { ITEM_TYPES, parseQuantity, quantityError, UNITS, validateItem, type InventoryItem, type ItemErrors, type ItemType } from '@shared/inventory';
import { api, ApiError } from '@/api';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { categoriesFor, categoryAfterTypeChange, locationsOf } from '@/lib/item-options';
import { quantityText } from './quantity';
import { SuggestInput } from './suggest-input';

interface Props {
  /** El ítem a editar, "new" para crear uno, o null si está cerrado. */
  target: InventoryItem | 'new' | null;
  items: InventoryItem[];
  onClose: () => void;
  onSaved: (item: InventoryItem) => void;
}

/** Alta y edición de un ítem. El stock solo se carga en el alta; después cambia con movimientos. */
export function ItemDialog({ target, items, onClose, onSaved }: Props) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        {target && <ItemForm item={target === 'new' ? null : target} items={items} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

function ItemForm({ item, items, onClose, onSaved }: { item: InventoryItem | null } & Omit<Props, 'target'>) {
  const [form, setForm] = useState({
    name: item?.name ?? '',
    type: item?.type ?? ('supply' as ItemType),
    category: item?.category ?? '',
    unit: item?.unit ?? 'unidad',
    location: item?.location ?? '',
    minStock: item ? quantityText(item.minStock) : '0',
    initialStock: '0',
  });
  const [errors, setErrors] = useState<ItemErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof form>(key: K) => (value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  // Cada tipo tiene sus categorías: al cambiarlo no puede quedar elegida una del otro.
  const setType = (type: ItemType) => setForm((f) => ({ ...f, type, category: categoryAfterTypeChange(f.category, f.type, type, items, item) }));

  const categories = categoriesFor(form.type, items);
  const locations = locationsOf(items);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const input = { ...form, minStock: parseQuantity(form.minStock), initialStock: parseQuantity(form.initialStock) };
    const found = validateItem(input);
    const initialStock = item ? undefined : quantityError(input.initialStock);
    if (initialStock) found.initialStock = initialStock;
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      onSaved(await api<InventoryItem>(item ? `/inventory/${item.id}` : '/inventory', { method: item ? 'PUT' : 'POST', body: input }));
      onClose();
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setErrors((apiErr?.fields as ItemErrors) ?? {});
      if (!apiErr?.fields) setMessage(apiErr?.message ?? 'No pudimos guardar el ítem.');
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{item ? 'Editar ítem' : 'Nuevo ítem'}</DialogTitle>
        <DialogDescription>
          {item ? 'El stock se cambia registrando una entrada o una salida.' : 'Si el mismo producto está en dos depósitos, cargá un ítem por depósito.'}
        </DialogDescription>
      </DialogHeader>

      <FieldGroup className="gap-4">
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="item-name">Nombre</FieldLabel>
          <Input id="item-name" autoFocus value={form.name} onChange={(e) => set('name')(e.target.value)} aria-invalid={!!errors.name} />
          <FieldError>{errors.name}</FieldError>
        </Field>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.type}>
            <FieldLabel htmlFor="item-type">Tipo</FieldLabel>
            <Select items={ITEM_TYPES} value={form.type} onValueChange={(value) => value && setType(value)}>
              <SelectTrigger id="item-type" aria-invalid={!!errors.type}><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(ITEM_TYPES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
            <FieldError>{errors.type}</FieldError>
          </Field>
          <Field data-invalid={!!errors.category}>
            <FieldLabel htmlFor="item-category">Categoría</FieldLabel>
            <SuggestInput id="item-category" value={form.category} onChange={set('category')} suggestions={categories} placeholder="Opcional" invalid={!!errors.category} />
            <FieldError>{errors.category}</FieldError>
          </Field>
          <Field data-invalid={!!errors.unit}>
            <FieldLabel htmlFor="item-unit">Unidad</FieldLabel>
            <Select value={form.unit} onValueChange={(value) => value && set('unit')(value)}>
              <SelectTrigger id="item-unit" aria-invalid={!!errors.unit}><SelectValue /></SelectTrigger>
              <SelectContent>
                {UNITS.map((unit) => <SelectItem key={unit} value={unit}>{unit}</SelectItem>)}
              </SelectContent>
            </Select>
            <FieldError>{errors.unit}</FieldError>
          </Field>
          <Field data-invalid={!!errors.location}>
            <FieldLabel htmlFor="item-location">Depósito</FieldLabel>
            <SuggestInput id="item-location" value={form.location} onChange={set('location')} suggestions={locations} placeholder="Opcional" invalid={!!errors.location} />
            <FieldError>{errors.location}</FieldError>
          </Field>
          {!item && (
            <Field data-invalid={!!errors.initialStock}>
              <FieldLabel htmlFor="item-initial-stock">Stock inicial</FieldLabel>
              <Input id="item-initial-stock" inputMode="decimal" value={form.initialStock} onChange={(e) => set('initialStock')(e.target.value)} aria-invalid={!!errors.initialStock} />
              <FieldError>{errors.initialStock}</FieldError>
            </Field>
          )}
          <Field data-invalid={!!errors.minStock}>
            <FieldLabel htmlFor="item-min-stock">Stock mínimo</FieldLabel>
            <Input id="item-min-stock" inputMode="decimal" value={form.minStock} onChange={(e) => set('minStock')(e.target.value)} aria-invalid={!!errors.minStock} />
            {errors.minStock ? <FieldError>{errors.minStock}</FieldError> : <FieldDescription className="text-xs">Avisa cuando queda menos que esto.</FieldDescription>}
          </Field>
        </div>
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
