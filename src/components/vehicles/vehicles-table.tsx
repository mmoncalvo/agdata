import { useMemo, useState } from 'react';
import { useTable } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { MachineRow } from '@/lib/machine-rows';
import { createColumns, features, type MachineActions } from './columns';
import { LocationDialog } from './location-dialog';
import { VehicleFilter } from './vehicle-filter';
import { VehicleMap } from './vehicle-map';

const SORT_ICONS = { asc: ArrowUp, desc: ArrowDown };
const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

export type VehicleView = 'table' | 'map';

/** Tabla o mapa de las máquinas. Los filtros y el buscador valen para las dos vistas. */
export function VehiclesTable({ vehicles, view, changedIds, onSelect, onEdit, onDelete }: { vehicles: MachineRow[]; view: VehicleView; changedIds: ReadonlySet<number> } & MachineActions) {
  const [search, setSearch] = useState('');
  const [locatedId, setLocatedId] = useState<number | null>(null);
  const [selectedNames, setSelectedNames] = useState<string[]>([]);

  const vehicleNames = useMemo(() => vehicles.map((vehicle) => vehicle.name).sort((a, b) => a.localeCompare(b, 'es')), [vehicles]);
  const shown = useMemo(
    () => (selectedNames.length ? vehicles.filter((vehicle) => selectedNames.includes(vehicle.name)) : vehicles),
    [vehicles, selectedNames],
  );
  const columns = useMemo(() => createColumns({ onSelect, onEdit, onDelete, onLocate: setLocatedId }), [onSelect, onEdit, onDelete]);

  const table = useTable({
    features,
    columns,
    data: shown,
    getRowId: (vehicle) => String(vehicle.id),
    state: { columnFilters: search ? [{ id: 'name', value: search }] : [] },
  });
  const { rows } = table.getRowModel();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              placeholder="Buscar por nombre de máquina…"
              aria-label="Nombre de la máquina"
              className="pl-8"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <VehicleFilter names={vehicleNames} selected={selectedNames} onChange={setSelectedNames} />
        </div>
      </div>

      {view === 'map' ? (
        <VehicleMap vehicles={rows.map((row) => row.original)} onSelect={onSelect} />
      ) : (
        <>
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((group) => (
                  <TableRow key={group.id}>
                    {group.headers.map(({ id, column }) => {
                      if (!column.getCanSort()) return <TableHead key={id}><span className="sr-only">{String(column.columnDef.header)}</span></TableHead>;
                      const sorted = column.getIsSorted();
                      const Icon = sorted ? SORT_ICONS[sorted] : ArrowUpDown;
                      return (
                        <TableHead key={id} aria-sort={sorted ? ARIA_SORT[sorted] : undefined}>
                          <Button variant="ghost" size="sm" className="-ml-2" onClick={() => column.toggleSorting(sorted === 'asc')}>
                            {String(column.columnDef.header)}
                            <Icon />
                          </Button>
                        </TableHead>
                      );
                    })}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id} data-changed={changedIds.has(row.original.id) || undefined} className="transition-colors duration-1000 data-changed:bg-success/15">
                    {row.getAllCells().map((cell) => (
                      <TableCell key={cell.id}><table.FlexRender cell={cell} /></TableCell>
                    ))}
                  </TableRow>
                ))}
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">Sin resultados.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <div className="flex items-center justify-between text-sm text-muted-foreground" aria-live="polite">
            <span>Mostrando {rows.length} de {vehicles.length} máquinas</span>
          </div>
        </>
      )}

      <LocationDialog vehicle={vehicles.find((vehicle) => vehicle.id === locatedId)} onClose={() => setLocatedId(null)} />
    </div>
  );
}
