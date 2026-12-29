import { useState } from 'react';
import { Autocomplete } from '@base-ui/react/autocomplete';
import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { matches } from '@/lib/format';

interface Props {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Se muestran al abrir la lista, pero se puede dejar cualquier otro texto. */
  suggestions: string[];
  placeholder?: string;
  invalid?: boolean;
}

/** Campo de texto con sugerencias, para que "Filtros" no termine también como "filtro" o "Filtro". */
export function SuggestInput({ id, value, onChange, suggestions, placeholder, invalid }: Props) {
  // Solo filtra lo que se escribe con la lista abierta. El valor ya guardado no es una búsqueda:
  // si filtrara, al editar un ítem la lista mostraría únicamente la opción que ya tiene.
  const [searching, setSearching] = useState(false);

  return (
    <Autocomplete.Root
      items={suggestions}
      value={value}
      onValueChange={(next, { reason }) => {
        setSearching(reason === 'input-change');
        onChange(next);
      }}
      onOpenChange={(open) => !open && setSearching(false)}
      filter={(item: string, query) => !searching || matches(item, query)}
      openOnInputClick
    >
      <div className="relative">
        <Autocomplete.Input id={id} placeholder={placeholder} aria-invalid={invalid} render={<Input className="pr-8" />} />
        <Autocomplete.Trigger
          tabIndex={-1}
          aria-label="Ver opciones"
          className="absolute inset-y-0 right-0 flex w-8 items-center justify-center text-muted-foreground outline-none"
        >
          <ChevronDownIcon className="size-4" />
        </Autocomplete.Trigger>
      </div>
      <Autocomplete.Portal>
        <Autocomplete.Positioner sideOffset={4} className="isolate z-50 outline-none data-empty:hidden">
          <Autocomplete.Popup className="max-h-60 w-(--anchor-width) overflow-y-auto rounded-lg bg-popover p-1 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none">
            <Autocomplete.List>
              {(item: string) => (
                <Autocomplete.Item key={item} value={item} className="relative cursor-default rounded-md py-1 pr-8 pl-1.5 outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground">
                  {item}
                  {item === value && <CheckIcon className="absolute top-1/2 right-2 size-4 -translate-y-1/2" aria-hidden />}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
