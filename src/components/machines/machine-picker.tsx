import { useMemo } from 'react';
import { Combobox } from '@base-ui/react/combobox';
import { CheckIcon, ChevronDownIcon, CircleSlash2 } from 'lucide-react';
import type { Machine } from '@shared/machines';
import { FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useFetch } from '@/hooks/useFetch';
import { matches } from '@/lib/format';
import { MachineThumb } from './machine-thumb';

interface Props {
  id: string;
  /** null es la opción sin máquina; undefined, que todavía no se eligió nada. */
  value: number | null | undefined;
  onChange: (id: number | null | undefined) => void;
  /** Nombre de la opción sin máquina, que va primera. */
  noneLabel: string;
  invalid?: boolean;
}

interface Option {
  id: number | null;
  label: string;
  machine?: Machine;
}

/** Elige una máquina por nombre, viendo su foto. */
export function MachinePicker({ id, value, onChange, noneLabel, invalid }: Props) {
  const { data: machines, error } = useFetch<Machine[]>('/machines');
  const options = useMemo<Option[]>(
    () => [{ id: null, label: noneLabel }, ...(machines ?? []).map((machine) => ({ id: machine.id, label: machine.name, machine }))],
    [machines, noneLabel],
  );

  return (
    <>
      <Combobox.Root
        items={options}
        value={options.find((option) => option.id === value) ?? null}
        onValueChange={(option: Option | null) => onChange(option ? option.id : undefined)}
        itemToStringLabel={(option: Option) => option.label}
        isItemEqualToValue={(a: Option, b: Option) => a.id === b.id}
        filter={(option: Option, query) => matches(option.label, query)}
      >
        <div className="relative">
          <Combobox.Input id={id} placeholder="Buscar máquina…" aria-invalid={invalid} render={<Input className="pr-8" />} />
          <Combobox.Trigger tabIndex={-1} aria-label="Ver máquinas" className="absolute inset-y-0 right-0 flex w-8 items-center justify-center text-muted-foreground outline-none">
            <ChevronDownIcon className="size-4" />
          </Combobox.Trigger>
        </div>
        <Combobox.Portal>
          <Combobox.Positioner sideOffset={4} className="isolate z-50 outline-none">
            <Combobox.Popup className="max-h-72 w-(--anchor-width) overflow-y-auto rounded-lg bg-popover p-1 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none">
              <Combobox.Empty className="px-2 py-3 text-center text-muted-foreground empty:hidden">No hay máquinas con ese nombre.</Combobox.Empty>
              <Combobox.List>
                {(option: Option) => (
                  <Combobox.Item key={option.id ?? 'none'} value={option} className="relative flex cursor-default items-center gap-3 rounded-md py-1.5 pr-8 pl-1.5 outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground">
                    {option.machine
                      ? <MachineThumb machine={option.machine} />
                      : <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"><CircleSlash2 className="size-4" aria-hidden /></span>}
                    {option.label}
                    <Combobox.ItemIndicator className="absolute top-1/2 right-2 -translate-y-1/2"><CheckIcon className="size-4" aria-hidden /></Combobox.ItemIndicator>
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      {error && <FieldError>No pudimos cargar las máquinas: {error}</FieldError>}
    </>
  );
}
