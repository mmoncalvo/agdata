import { useId, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { matches } from '@/lib/format';

interface Props {
  /** Qué se filtra, en singular: "Vehículo". */
  label: string;
  /** Texto cuando la búsqueda no encuentra nada. */
  emptyText: string;
  names: string[];
  /** Vacío: se ve todo. */
  selected: string[];
  onChange: (names: string[]) => void;
}

/** Filtro tipo "Status" de la referencia: marcar opciones deja solo esas en la tabla. */
export function CheckboxFilter({ label, emptyText, names, selected, onChange }: Props) {
  const id = useId();
  const [search, setSearch] = useState('');
  const found = names.filter((name) => matches(name, search));

  return (
    <Popover onOpenChange={(open) => open && setSearch('')}>
      <PopoverTrigger render={<Button variant="outline" className="border-dashed" />}>
        <Plus />
        {label}
        {selected.length > 0 && <span className="rounded-sm bg-muted px-1 text-xs tabular-nums">{selected.length}</span>}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        <Input
          type="search"
          placeholder={`Filtrar ${label.toLowerCase()}…`}
          aria-label={`Filtrar ${label.toLowerCase()}`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <FieldGroup className="max-h-72 gap-3 overflow-y-auto p-1">
          {found.map((name) => (
            <Field key={name} orientation="horizontal">
              <Checkbox
                id={`${id}-${names.indexOf(name)}`}
                checked={selected.includes(name)}
                onCheckedChange={(checked) => onChange(checked ? [...selected, name] : selected.filter((item) => item !== name))}
              />
              <FieldLabel htmlFor={`${id}-${names.indexOf(name)}`} className="font-normal">{name}</FieldLabel>
            </Field>
          ))}
          {found.length === 0 && <p className="text-muted-foreground">{emptyText}</p>}
        </FieldGroup>
        {selected.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => onChange([])}>Limpiar</Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
