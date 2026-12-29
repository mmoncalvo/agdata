import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table';
import { matches } from '@/lib/format';
import type { MachineRow } from '@/lib/machine-rows';
import { LastMessage } from './freshness';
import { VehicleFilter } from './vehicle-filter';
import { VehicleMap } from './vehicle-map';
import type { VehicleView } from './vehicles-table';
import { SortHead, useSort } from './sortable';

const dash = (value: string | null | undefined) => value || '-';

const COLUMNS = [
  { key: 'name', label: 'Máquina' },
  { key: 'plate', label: 'Matrícula' },
  { key: 'norm', label: 'Norma' },
  { key: 'vin', label: 'VIN' },
  { key: 'lastMessageAt', label: 'Último reporte' },
  { key: 'state', label: 'Estado' },
  { key: 'speed', label: 'Velocidad' },
  { key: 'location', label: 'Ubicación aproximada' },
  { key: 'humidity', label: 'Humedad' },
  { key: 'yield', label: 'Rendimiento' },
  { key: 'distance', label: 'Distancia total' },
  { key: 'hours', label: 'Horas de motor' },
];

const valueOf = (v: MachineRow, key: string) => {
  if (key === 'name') return v.name;
  if (key === 'lastMessageAt') return v.lastMessageAt;
  if (key === 'location') return v.location;
  return v.summary[key as keyof MachineRow['summary']];
};

/** Resumen de flota: una fila por máquina, con las columnas de la vista Resumen del panel, o el mapa con los mismos filtros. */
export function SummaryTable({ vehicles, view, changedIds, onSelect }: { vehicles: MachineRow[]; view: VehicleView; changedIds: ReadonlySet<number>; onSelect: (id: number) => void }) {
  const [search, setSearch] = useState('');
  const [selectedNames, setSelectedNames] = useState<string[]>([]);
  const filtered = useMemo(
    () =>
      vehicles.filter(
        (v) => matches(v.name, search) && (!selectedNames.length || selectedNames.includes(v.name)),
      ),
    [vehicles, search, selectedNames],
  );
  const { sorted, sort, toggle } = useSort(filtered, valueOf);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" placeholder="Buscar por nombre de máquina…" aria-label="Nombre de la máquina" className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <VehicleFilter names={vehicles.map((v) => v.name)} selected={selectedNames} onChange={setSelectedNames} />
      </div>
      {view === 'map' ? (
        <VehicleMap vehicles={filtered} onSelect={onSelect} />
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                {COLUMNS.map((c) => (
                  <SortHead key={c.key} label={c.label} sortKey={c.key} sort={sort} onSort={toggle} />
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.length === 0 && (
                <TableRow>
                  <TableCell colSpan={COLUMNS.length} className="h-24 text-center text-muted-foreground">Sin resultados.</TableCell>
                </TableRow>
              )}
              {sorted.map((v) => (
                <TableRow key={v.id} data-changed={changedIds.has(v.id) || undefined} className="transition-colors duration-1000 data-changed:bg-success/15">
                  <TableCell className="font-medium">{v.name}</TableCell>
                  <TableCell>{dash(v.summary.plate)}</TableCell>
                  <TableCell>{dash(v.summary.norm)}</TableCell>
                  <TableCell>{dash(v.summary.vin)}</TableCell>
                  <TableCell><LastMessage vehicle={v} /></TableCell>
                  <TableCell>{dash(v.summary.state)}</TableCell>
                  <TableCell>{dash(v.summary.speed)}</TableCell>
                  <TableCell className="max-w-xs truncate">{dash(v.location)}</TableCell>
                  <TableCell>{dash(v.summary.humidity)}</TableCell>
                  <TableCell>{dash(v.summary.yield)}</TableCell>
                  <TableCell>{dash(v.summary.distance)}</TableCell>
                  <TableCell>{dash(v.summary.hours)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
