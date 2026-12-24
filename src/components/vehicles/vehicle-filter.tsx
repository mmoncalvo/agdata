import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { matches } from '@/lib/format';

interface Props {
  names: string[];
  /** Vacío: se ven todos los vehículos. */
  selected: string[];
  onChange: (names: string[]) => void;
}

/** Filtro tipo "Status" de la referencia: marcar vehículos deja solo esos en la tabla. */
export function VehicleFilter({ names, selected, onChange }: Props) {
  const [search, setSearch] = useState('');
  const found = names.filter((name) => matches(name, search));

  return (
    <Popover onOpenChange={(open) => open && setSearch('')}>
      <PopoverTrigger render={<Button variant="outline" className="border-dashed" />}>
        <Plus />
        Vehículo
        {selected.length > 0 && <span className="rounded-sm bg-muted px-1 text-xs tabular-nums">{selected.length}</span>}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        <Input
          type="search"
          placeholder="Filtrar vehículo…"
          aria-label="Filtrar vehículo"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <FieldGroup className="max-h-72 gap-3 overflow-y-auto p-1">
          {found.map((name) => (
            <Field key={name} orientation="horizontal">
              <Checkbox
                id={`vehicle-${names.indexOf(name)}`}
                checked={selected.includes(name)}
                onCheckedChange={(checked) => onChange(checked ? [...selected, name] : selected.filter((item) => item !== name))}
              />
              <FieldLabel htmlFor={`vehicle-${names.indexOf(name)}`} className="font-normal">{name}</FieldLabel>
            </Field>
          ))}
          {found.length === 0 && <p className="text-muted-foreground">No hay vehículos con ese nombre.</p>}
        </FieldGroup>
        {selected.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => onChange([])}>Limpiar</Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
