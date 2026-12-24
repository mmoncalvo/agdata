import { cn } from 'cn';
import { List, Map as MapIcon, RefreshCw, TriangleAlert } from 'lucide-react';
import { FaultsTable } from '@/components/vehicles/faults-table';
import { SummaryTable } from '@/components/vehicles/summary-table';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { VehiclesTable, type VehicleView } from '@/components/vehicles/vehicles-table';
import { useSmartwayLive } from '@/hooks/use-smartway-live';
import { useState } from 'react';
import { formatDate } from '@/lib/format';

export default function Vehicles() {
  const { live, status, changedIds, refresh, refreshing, refreshError } = useSmartwayLive();
  const report = live?.vehicles.data ?? null;
  const error = live?.vehicles.error ?? refreshError ?? (!live && status === 'reconnecting' ? 'No pudimos conectarnos. Volvemos a intentar solos.' : null);
  const loading = !live && !error;
  const [section, setSection] = useState<'estado' | 'resumen' | 'fallas'>('estado');
  const [view, setView] = useState<VehicleView>('table');
  const vehicles = report?.vehicles ?? [];
  const activeFaults = live?.faults.data?.faults.filter((fault) => fault.active).length ?? 0;

  return (
    <div className="space-y-6">
      <title>Vehículos · Agdata</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold">Vehículos</h1>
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
          {section === 'estado' && (
          <Button
            variant="outline"
            size="icon"
            onClick={() => setView((current) => (current === 'table' ? 'map' : 'table'))}
            aria-label={view === 'table' ? 'Ver mapa' : 'Ver tabla'}
            title={view === 'table' ? 'Ver mapa' : 'Ver tabla'}
          >
            {view === 'table' ? <MapIcon /> : <List />}
          </Button>
          )}
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertTitle>No se pudieron cargar los datos</AlertTitle>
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

      {!report && loading && <Skeleton className="h-64 w-full" />}
      {report && vehicles.length === 0 && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Sin datos</EmptyTitle>
            <EmptyDescription>SmartWay no devolvió reportes para estos vehículos.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {section === 'estado' && vehicles.length > 0 && <VehiclesTable vehicles={vehicles} view={view} changedIds={changedIds} />}
      {section === 'resumen' && vehicles.length > 0 && <SummaryTable vehicles={vehicles} changedIds={changedIds} />}
      {section === 'fallas' && <FaultsTable report={live?.faults.data ?? null} error={live?.faults.error ?? null} loading={loading} vehicleNames={vehicles.map((v) => v.name)} />}
    </div>
  );
}
