import { useState, type FormEvent } from 'react';
import { MACHINE_TYPES, validateMachine, type Machine, type MachineErrors, type MachineInput, type MachinePayload, type VehicleOption } from '@shared/machines';
import { api, ApiError } from '@/api';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useFetch } from '@/hooks/useFetch';
import { PhotoField, type PhotoChange } from './photo-field';

interface Props {
  /** La máquina a editar, "new" para crear una, o null si está cerrado. */
  target: Machine | 'new' | null;
  onClose: () => void;
  onSaved: (machine: Machine) => void;
}

/** Alta y edición de una máquina, con su foto y el vehículo de SmartWay que le da datos. */
export function MachineDialog({ target, onClose, onSaved }: Props) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        {target && <MachineForm initial={target === 'new' ? null : target} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

const NO_VEHICLE = 'none';
const EMPTY: MachineInput = { name: '', type: '', brand: '', model: '', plate: '', notes: '' };

function MachineForm({ initial, onClose, onSaved }: { initial: Machine | null } & Omit<Props, 'target'>) {
  // Si se guarda la máquina pero falla la foto, el próximo intento edita la que ya se creó.
  const [machine, setMachine] = useState(initial);
  const [form, setForm] = useState<MachineInput>(() => {
    const { name, type, brand, model, plate, notes } = initial ?? EMPTY;
    return { name, type, brand, model, plate, notes };
  });
  const [vehicle, setVehicle] = useState(String(initial?.vehicle?.id ?? NO_VEHICLE));
  const [photo, setPhoto] = useState<PhotoChange>(undefined);
  const [errors, setErrors] = useState<MachineErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { data: vehicles } = useFetch<VehicleOption[]>('/machines/vehicles');
  const set = (key: keyof MachineInput) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const found = validateMachine(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    let saved: Machine | null = null;
    try {
      const body: MachinePayload = { ...form };
      // Solo si cambió: otra persona pudo moverlo mientras este formulario estaba abierto.
      if (vehicle !== String(machine?.vehicle?.id ?? NO_VEHICLE)) body.vehicleId = vehicle === NO_VEHICLE ? null : Number(vehicle);
      saved = await api<Machine>(machine ? `/machines/${machine.id}` : '/machines', { method: machine ? 'PUT' : 'POST', body });
      if (photo !== undefined) saved = await api<Machine>(`/machines/${saved.id}/photo`, photo ? { method: 'PUT', body: photo } : { method: 'DELETE' });
      onSaved(saved);
      onClose();
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setErrors((apiErr?.fields as MachineErrors) ?? {});
      if (saved) {
        setMachine(saved);
        onSaved(saved);
        setMessage(`Los datos se guardaron, pero la foto no. ${apiErr?.message ?? ''}`);
      } else if (!apiErr?.fields) setMessage(apiErr?.message ?? 'No pudimos guardar la máquina.');
      setSaving(false);
    }
  }

  const field = (key: 'brand' | 'model' | 'plate', label: string) => (
    <Field data-invalid={!!errors[key]}>
      <FieldLabel htmlFor={`machine-${key}`}>{label}</FieldLabel>
      <Input id={`machine-${key}`} autoComplete="off" placeholder="Opcional" value={form[key]} onChange={(e) => set(key)(e.target.value)} aria-invalid={!!errors[key]} />
      <FieldError>{errors[key]}</FieldError>
    </Field>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{initial ? 'Editar máquina' : 'Nueva máquina'}</DialogTitle>
        <DialogDescription>El nombre y la foto son los que ve todo el equipo. SmartWay no los cambia.</DialogDescription>
      </DialogHeader>

      <FieldGroup className="gap-4">
        <PhotoField machine={machine} value={photo} onChange={setPhoto} error={errors.photo} />
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="machine-name">Nombre</FieldLabel>
          <Input id="machine-name" autoFocus autoComplete="off" value={form.name} onChange={(e) => set('name')(e.target.value)} aria-invalid={!!errors.name} />
          <FieldError>{errors.name}</FieldError>
        </Field>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.type}>
            <FieldLabel htmlFor="machine-type">Tipo</FieldLabel>
            <Select items={MACHINE_TYPES} value={form.type || null} onValueChange={(value) => value && set('type')(value)}>
              <SelectTrigger id="machine-type" aria-invalid={!!errors.type}><SelectValue placeholder="Elegí un tipo" /></SelectTrigger>
              <SelectContent>
                {Object.entries(MACHINE_TYPES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
            <FieldError>{errors.type}</FieldError>
          </Field>
          {field('plate', 'Matrícula')}
          {field('brand', 'Marca')}
          {field('model', 'Modelo')}
        </div>
        {!!vehicles?.length && <VehicleField vehicles={vehicles} machine={machine} value={vehicle} onChange={setVehicle} error={errors.vehicleId} />}
        <Field data-invalid={!!errors.notes}>
          <FieldLabel htmlFor="machine-notes">Notas</FieldLabel>
          <Textarea id="machine-notes" placeholder="Opcional" value={form.notes} onChange={(e) => set('notes')(e.target.value)} aria-invalid={!!errors.notes} />
          <FieldError>{errors.notes}</FieldError>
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

function VehicleField({ vehicles, machine, value, onChange, error }: { vehicles: VehicleOption[]; machine: Machine | null; value: string; onChange: (value: string) => void; error?: string }) {
  const current = String(machine?.vehicle?.id ?? NO_VEHICLE);
  const holder = vehicles.find((vehicle) => String(vehicle.id) === value)?.machine;
  let help = 'De acá salen la ubicación, las mediciones y las fallas.';
  if (value !== current && value === NO_VEHICLE) help = 'Al guardar, el vehículo que tenía pasa a una máquina nueva.';
  else if (value !== current && holder) {
    help = `Hoy lo tiene "${holder.name}". Al guardar pasa a esta máquina${current === NO_VEHICLE ? ', y la otra queda sin datos de SmartWay.' : ', y la otra recibe el que tenía esta.'}`;
  }
  const items = Object.fromEntries([[NO_VEHICLE, 'Sin vehículo'], ...vehicles.map((vehicle) => [String(vehicle.id), vehicle.name])]);

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor="machine-vehicle">Vehículo de SmartWay</FieldLabel>
      <Select items={items} value={value} onValueChange={(next) => next && onChange(next)}>
        <SelectTrigger id="machine-vehicle" aria-invalid={!!error}><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value={NO_VEHICLE}>Sin vehículo</SelectItem>
          {vehicles.map((vehicle) => <SelectItem key={vehicle.id} value={String(vehicle.id)}>{vehicle.name}</SelectItem>)}
        </SelectContent>
      </Select>
      {error ? <FieldError>{error}</FieldError> : <FieldDescription className="text-xs">{help}</FieldDescription>}
    </Field>
  );
}
