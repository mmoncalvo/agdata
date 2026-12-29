import { useMemo, useState } from 'react';
import { Search, TriangleAlert } from 'lucide-react';
import type { Fault, SmartwayFaults } from '@shared/types';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table';
import { formatDate, matches } from '@/lib/format';
import type { MachineRow } from '@/lib/machine-rows';
import { VehicleFilter } from './vehicle-filter';
import { VehicleMap } from './vehicle-map';
import type { VehicleView } from './vehicles-table';
import { SortHead, useSort } from './sortable';

const COLUMNS = [
  { key: 'vehicleName', label: 'Máquina' },
  { key: 'module', label: 'Módulo' },
  { key: 'code', label: 'Código' },
  { key: 'description', label: 'Descripción' },
  { key: 'active', label: 'Estado' },
  { key: 'date', label: 'Fecha' },
];

const valueOf = (f: Fault, key: string) => (key === 'active' ? Number(f.active) : f[key as keyof Fault] as string | null);

/** Orden por defecto: activas primero, después por fecha. */
const byDefault = (a: Fault, b: Fault) => Number(b.active) - Number(a.active) || (b.date ?? '').localeCompare(a.date ?? '');

/** Fallas de SmartWay, en tabla o en mapa (las máquinas con fallas que pasan los filtros). Los datos los carga la página /maquinas. */
export function FaultsTable({ report, error, loading, vehicles, view, onSelect }: { report: SmartwayFaults | null; error: string | null; loading: boolean; vehicles: MachineRow[]; view: VehicleView; onSelect: (id: number) => void }) {
  const [search, setSearch] = useState('');
  const [selectedNames, setSelectedNames] = useState<string[]>([]);
  const faults = report?.faults ?? null;
  const filtered = useMemo(
    () =>
      (faults ?? [])
        .filter((f) => matches(f.vehicleName, search) && (!selectedNames.length || selectedNames.includes(f.vehicleName)))
        .sort(byDefault),
    [faults, search, selectedNames],
  );
  const { sorted, sort, toggle } = useSort(filtered, valueOf);
  const withFaults = useMemo(() => {
    const ids = new Set(filtered.map((f) => f.vehicleId));
    return vehicles.filter((v) => ids.has(v.id));
  }, [filtered, vehicles]);

  if (error) {
    return (
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertTitle>No se pudieron cargar las fallas</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }
  if (!faults && loading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-4">
      {report?.stale && (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>SmartWay no respondió</AlertTitle>
          <AlertDescription>Mostramos las fallas guardadas el {formatDate(report.fetchedAt)}.</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" placeholder="Buscar por nombre de máquina…" aria-label="Nombre de la máquina" className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <VehicleFilter names={vehicles.map((v) => v.name)} selected={selectedNames} onChange={setSelectedNames} />
      </div>
      {view === 'map' ? (
        <VehicleMap vehicles={withFaults} onSelect={onSelect} />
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
                  <TableCell colSpan={COLUMNS.length} className="h-24 text-center text-muted-foreground">Sin fallas.</TableCell>
                </TableRow>
              )}
              {sorted.map((f, i) => (
                <TableRow key={`${f.vehicleId}-${f.code}-${f.date}-${i}`}>
                  <TableCell className="font-medium">{f.vehicleName}</TableCell>
                  <TableCell>{f.module || '-'}</TableCell>
                  <TableCell>{f.code}</TableCell>
                  <TableCell>{f.description || '-'}</TableCell>
                  <TableCell>
                    <Badge variant={f.active ? 'destructive' : 'secondary'}>{f.active ? 'Activa' : 'Inactiva'}</Badge>
                  </TableCell>
                  <TableCell>{f.date ? formatDate(f.date) : '-'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
