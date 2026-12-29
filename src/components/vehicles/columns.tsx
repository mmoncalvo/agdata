import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  rowSortingFeature,
  tableFeatures,
} from '@tanstack/react-table';
import { Pencil, Trash2 } from 'lucide-react';
import { machineTypeLabel } from '@shared/machines';
import { MachineThumb } from '@/components/machines/machine-thumb';
import { Button } from '@/components/ui/button';
import { compareValues, matches } from '@/lib/format';
import type { MachineRow } from '@/lib/machine-rows';
import { LastMessage } from './freshness';

export const features = tableFeatures({
  columnFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
});

/** Horas totales del motor, visibles en la tabla además del detalle. */
export const TOTAL_HOURS = 'Horas Totales de Operacion del Motor';

const helper = createColumnHelper<typeof features, MachineRow>();

export interface MachineActions {
  onSelect: (id: number) => void;
  /** Sin definir si la cuenta no puede editar ni eliminar máquinas. */
  onEdit?: (id: number) => void;
  onDelete?: (id: number) => void;
}

/** Lo que hace falta para reconocer y ubicar cada máquina. Las demás mediciones se ven en su ficha. */
export const createColumns = ({ onSelect, onLocate, onEdit, onDelete }: MachineActions & { onLocate: (id: number) => void }) =>
  helper.columns([
    helper.accessor('name', {
      header: 'Máquina',
      filterFn: (row, columnId, value: string) => matches(row.getValue<string>(columnId), value),
      sortFn: (a, b) => compareValues(a.original.name, b.original.name),
      cell: ({ row }) => (
        <span className="flex items-center gap-3">
          <MachineThumb machine={row.original.machine} />
          <Button variant="link" className="h-auto min-w-24 shrink justify-start p-0 text-left whitespace-normal" onClick={() => onSelect(row.original.id)}>
            {row.original.name}
          </Button>
        </span>
      ),
    }),
    helper.accessor((row) => (row.machine.type ? machineTypeLabel(row.machine.type) : undefined), {
      id: 'type',
      header: 'Tipo',
      sortUndefined: 'last',
      sortFn: (a, b, id) => a.getValue<string>(id).localeCompare(b.getValue<string>(id), 'es'),
      cell: ({ getValue }) => getValue() ?? <span className="text-muted-foreground">Sin definir</span>,
    }),
    helper.accessor((vehicle) => vehicle.lastMessageAt ?? undefined, {
      id: 'lastMessageAt',
      header: 'Último mensaje',
      sortUndefined: 'last',
      sortFn: (a, b) => Date.parse(a.original.lastMessageAt!) - Date.parse(b.original.lastMessageAt!),
      cell: ({ row }) => <LastMessage vehicle={row.original} />,
    }),
    helper.accessor((vehicle) => vehicle.location ?? undefined, {
      id: 'location',
      header: 'Ubicación',
      sortUndefined: 'last',
      sortFn: (a, b) => compareValues(a.original.location!, b.original.location!),
      cell: ({ row }) =>
        row.original.location ? (
          <Button variant="link" className="h-auto max-w-56 justify-start truncate p-0" title={row.original.location} onClick={() => onLocate(row.original.id)}>
            {row.original.location}
          </Button>
        ) : (
          '—'
        ),
    }),
    helper.accessor((vehicle) => vehicle.readings.find((reading) => reading.name === TOTAL_HOURS)?.value || undefined, {
      id: TOTAL_HOURS,
      header: TOTAL_HOURS,
      sortUndefined: 'last',
      sortFn: (a, b, id) => compareValues(a.getValue<string>(id), b.getValue<string>(id)),
      cell: ({ getValue }) => <span className="tabular-nums">{getValue() ?? '—'}</span>,
    }),
    ...(onEdit || onDelete
      ? [
          helper.display({
            id: 'actions',
            header: 'Acciones',
            cell: ({ row }) => (
              <span className="flex justify-end gap-1">
                {onEdit && <Button variant="ghost" size="icon-sm" aria-label={`Editar ${row.original.name}`} title="Editar" onClick={() => onEdit(row.original.id)}><Pencil /></Button>}
                {onDelete && <Button variant="ghost" size="icon-sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" aria-label={`Eliminar ${row.original.name}`} title="Eliminar" onClick={() => onDelete(row.original.id)}><Trash2 /></Button>}
              </span>
            ),
          }),
        ]
      : []),
  ]);
