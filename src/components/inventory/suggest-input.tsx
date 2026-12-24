import { Autocomplete } from '@base-ui/react/autocomplete';
import { Input } from '@/components/ui/input';
import { matches } from '@/lib/format';

interface Props {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Se muestran al escribir, pero se puede dejar cualquier otro texto. */
  suggestions: string[];
  placeholder?: string;
  invalid?: boolean;
}

/** Campo de texto con sugerencias, para que "Filtros" no termine también como "filtro" o "Filtro". */
export function SuggestInput({ id, value, onChange, suggestions, placeholder, invalid }: Props) {
  return (
    <Autocomplete.Root items={suggestions} value={value} onValueChange={onChange} filter={(item: string, query) => matches(item, query)} openOnInputClick>
      <Autocomplete.Input id={id} placeholder={placeholder} aria-invalid={invalid} render={<Input />} />
      <Autocomplete.Portal>
        <Autocomplete.Positioner sideOffset={4} className="isolate z-50 outline-none data-empty:hidden">
          <Autocomplete.Popup className="max-h-60 w-(--anchor-width) overflow-y-auto rounded-lg bg-popover p-1 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none">
            <Autocomplete.List>
              {(item: string) => (
                <Autocomplete.Item key={item} value={item} className="cursor-default rounded-md px-1.5 py-1 outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground">
                  {item}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
