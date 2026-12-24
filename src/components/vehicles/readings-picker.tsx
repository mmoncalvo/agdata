import { useState } from 'react';
import { Columns3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { matches } from '@/lib/format';

interface Props {
  names: string[];
  selected: string[];
  onChange: (names: string[]) => void;
  onReset: () => void;
}

/** Elige qué mediciones se ven como columnas de la tabla. */
export function ReadingsPicker({ names, selected, onChange, onReset }: Props) {
  const [search, setSearch] = useState('');
  const found = names.filter((name) => matches(name, search));

  return (
    <Popover onOpenChange={(open) => open && setSearch('')}>
      <PopoverTrigger render={<Button variant="outline" />}>
        <Columns3 />
        Mediciones
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <Input
          type="search"
          placeholder="Buscar medición…"
          aria-label="Buscar medición"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <FieldGroup className="max-h-72 gap-3 overflow-y-auto p-1">
          {found.map((name) => (
            <Field key={name} orientation="horizontal">
              <Checkbox
                id={`reading-${names.indexOf(name)}`}
                checked={selected.includes(name)}
                onCheckedChange={(checked) => onChange(checked ? [...selected, name] : selected.filter((item) => item !== name))}
              />
              <FieldLabel htmlFor={`reading-${names.indexOf(name)}`} className="font-normal">{name}</FieldLabel>
            </Field>
          ))}
          {found.length === 0 && <p className="text-muted-foreground">No hay mediciones con ese nombre.</p>}
        </FieldGroup>
        <Button variant="ghost" size="sm" onClick={onReset}>Restablecer</Button>
      </PopoverContent>
    </Popover>
  );
}
