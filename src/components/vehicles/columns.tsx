import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  rowSortingFeature,
  tableFeatures,
} from '@tanstack/react-table';
import type { Vehicle } from '@shared/types';
import { Button } from '@/components/ui/button';
import { compareValues, matches } from '@/lib/format';
import { LastMessage } from './freshness';

export const features = tableFeatures({
  columnFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
});

/** Horas totales del motor, visibles en la tabla además del detalle. */
export const TOTAL_HOURS = 'Horas Totales de Operacion del Motor';

const helper = createColumnHelper<typeof features, Vehicle>();

/** Vehículo, último mensaje y ubicación. Las mediciones se ven en el detalle del vehículo. */
export const createColumns = (onSelect: (id: number) => void, onLocate: (id: number) => void) =>
  helper.columns([
    helper.accessor('name', {
      header: 'Vehículo',
      filterFn: (row, columnId, value: string) => matches(row.getValue<string>(columnId), value),
      sortFn: (a, b) => compareValues(a.original.name, b.original.name),
      cell: ({ row }) => (
        <Button variant="link" className="h-auto p-0" onClick={() => onSelect(row.original.id)}>
          {row.original.name}
        </Button>
      ),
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
  ]);
