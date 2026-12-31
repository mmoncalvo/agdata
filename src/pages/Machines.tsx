import { useEffect, useMemo, useState } from 'react';
import { cn } from 'cn';
import { List, Map as MapIcon, Plus, RefreshCw, Tractor, TriangleAlert } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import type { Machine } from '@shared/machines';
import { canManageMachines } from '@shared/roles';
import { DeleteMachineDialog } from '@/components/machines/delete-machine-dialog';
import { MachineDialog } from '@/components/machines/machine-dialog';
import { MachineSheet } from '@/components/machines/machine-sheet';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { FaultsTable } from '@/components/vehicles/faults-table';
import { SummaryTable } from '@/components/vehicles/summary-table';
import { VehiclesTable, type VehicleView } from '@/components/vehicles/vehicles-table';
import { useAuth } from '@/context/AuthContext';
import { useSmartwayLive } from '@/hooks/use-smartway-live';
import { useFetch } from '@/hooks/useFetch';
import { formatDate } from '@/lib/format';
import { toMachineFaults, toMachineRows } from '@/lib/machine-rows';
import { toast } from '@/lib/toast';

/** Máquinas de la empresa: alta, edición y borrado, con los datos en vivo de las que tienen un vehículo en SmartWay. */
export default function Machines() {
  const { user } = useAuth();
  const canManage = !!user && canManageMachines(user.role);
  const { data: machines, setData, error: machinesError, reload } = useFetch<Machine[]>('/machines');
  const { live, status, changedIds, refresh, refreshing, refreshError } = useSmartwayLive();
  const report = live?.vehicles.data ?? null;
  const error = live?.vehicles.error ?? refreshError ?? (!live && status === 'reconnecting' ? 'No pudimos conectarnos. Volvemos a intentar solos.' : null);
  const [section, setSection] = useState<'estado' | 'resumen' | 'fallas'>('estado');
  const [view, setView] = useState<VehicleView>('table');
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // La ficha abierta está en la dirección (?ver=12), para poder enlazarla desde el inventario.
  const [params, setParams] = useSearchParams();
  const selectedId = Number(params.get('ver')) || null;
  const select = useMemo(() => (id: number | null) => setParams(id ? { ver: String(id) } : {}, { replace: true }), [setParams]);

  // Cada consulta a SmartWay puede haber creado máquinas.
  const fetchedAt = report?.fetchedAt;
  useEffect(() => {
    if (fetchedAt) reload();
  }, [fetchedAt, reload]);

  const rows = useMemo(() => toMachineRows(machines ?? [], report?.vehicles ?? []), [machines, report]);
  const faultsData = live?.faults.data ?? null;
  const faults = useMemo(() => faultsData && { ...faultsData, faults: toMachineFaults(faultsData.faults, machines ?? []) }, [faultsData, machines]);
  const activeFaults = faults?.faults.filter((fault) => fault.active).length ?? 0;
  const changedMachines = useMemo(() => new Set(rows.filter(({ machine }) => machine.vehicle && changedIds.has(machine.vehicle.id)).map(({ id }) => id)), [rows, changedIds]);
  const find = (id: number | null) => machines?.find((machine) => machine.id === id);

  const onSaved = (saved: Machine) => {
    toast.success(machines?.some(({ id }) => id === saved.id) ? 'Máquina actualizada' : 'Máquina creada', { description: saved.name });
    setData((current) => [...(current ?? []).filter(({ id }) => id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true })));
    // Cambiar el vehículo de una máquina también cambia otra.
    reload();
  };
  const onDeleted = (id: number) => {
    toast.success('Máquina eliminada', { description: machines?.find((machine) => machine.id === id)?.name });
    setData((current) => current && current.filter((machine) => machine.id !== id));
    if (id === selectedId) select(null);
  };
  const onEdit = canManage ? setEditing : undefined;
  const onDelete = canManage ? setDeletingId : undefined;

  return (
    <div className="space-y-6">
      <title>Máquinas · Agdata</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold">Máquinas</h1>
            <Badge variant={({ connecting: 'outline', live: 'success', reconnecting: 'warning' } as const)[status]} role="status">
              <span aria-hidden className={cn('size-1.5 rounded-full bg-current', status === 'live' && 'motion-safe:animate-pulse')} />
              {{ connecting: 'Conectando…', live: 'En vivo', reconnecting: 'Reconectando…' }[status]}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Último reporte de SmartWay{report && `, ${formatDate(report.fetchedAt)}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canManage && <Button onClick={() => setEditing('new')} disabled={!machines}><Plus /> Nueva máquina</Button>}
          <Button variant="outline" onClick={refresh} disabled={refreshing}>
            <RefreshCw className={refreshing ? 'animate-spin' : undefined} />
            Actualizar
          </Button>
          <div className="inline-flex rounded-md border p-0.5" role="group" aria-label="Vista">
            {(['estado', 'resumen', 'fallas'] as const).map((key) => (
              <Button key={key} variant={section === key ? 'secondary' : 'ghost'} size="sm" aria-pressed={section === key} onClick={() => setSection(key)}>
                {{ estado: 'Estado actual', resumen: 'Resumen de flota', fallas: 'Fallas' }[key]}
                {key === 'fallas' && activeFaults > 0 && <Badge variant="destructive" title="Fallas activas">{activeFaults}</Badge>}
              </Button>
            ))}
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setView((current) => (current === 'table' ? 'map' : 'table'))}
            aria-label={view === 'table' ? 'Ver mapa' : 'Ver tabla'}
            title={view === 'table' ? 'Ver mapa' : 'Ver tabla'}
          >
            {view === 'table' ? <MapIcon /> : <List />}
          </Button>
        </div>
      </div>

      {machinesError && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertTitle>No se pudieron cargar las máquinas</AlertTitle>
          <AlertDescription>
            {machinesError}
            <Button variant="outline" size="sm" className="mt-2" onClick={reload}>Reintentar</Button>
          </AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertTitle>No se pudieron cargar los datos de SmartWay</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {!error && report?.stale && (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>SmartWay no respondió</AlertTitle>
          <AlertDescription>Estos son los últimos datos guardados.</AlertDescription>
        </Alert>
      )}

      {!machines && !machinesError && <Skeleton className="h-64 w-full" />}
      {machines?.length === 0 && section !== 'fallas' && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Tractor /></EmptyMedia>
            <EmptyTitle>Todavía no hay máquinas</EmptyTitle>
            <EmptyDescription>Las que informa SmartWay aparecen solas. {canManage ? 'Las demás se agregan con "Nueva máquina".' : 'Las demás las agrega un administrador.'}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {section === 'estado' && rows.length > 0 && <VehiclesTable vehicles={rows} view={view} changedIds={changedMachines} onSelect={select} onEdit={onEdit} onDelete={onDelete} />}
      {section === 'resumen' && rows.length > 0 && <SummaryTable vehicles={rows} view={view} changedIds={changedMachines} onSelect={select} />}
      {section === 'fallas' && <FaultsTable report={faults} error={live?.faults.error ?? null} loading={!live && !error} vehicles={rows} view={view} onSelect={select} />}

      <MachineSheet row={rows.find(({ id }) => id === selectedId)} onClose={() => select(null)} onEdit={onEdit} onDelete={onDelete} />
      <MachineDialog target={editing === 'new' ? 'new' : (find(editing) ?? null)} onClose={() => setEditing(null)} onSaved={onSaved} />
      <DeleteMachineDialog machine={find(deletingId)} onClose={() => setDeletingId(null)} onDeleted={onDeleted} />
    </div>
  );
}
