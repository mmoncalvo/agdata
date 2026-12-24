import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo } from 'react';
import type { LatLngTuple } from 'leaflet';
import { CircleMarker, MapContainer, Popup, useMap } from 'react-leaflet';
import type { Vehicle } from '@shared/types';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';
import { BaseLayers } from './base-layers';
import { TOTAL_HOURS } from './columns';

const FALLBACK: LatLngTuple = [-33.5, -57.5];

/** Ajusta el mapa para que se vean todos los puntos, solo cuando cambia qué vehículos se muestran (`fitKey`):
 *  los datos en vivo no mueven el mapa que alguien está mirando. */
function FitBounds({ points, fitKey }: { points: LatLngTuple[]; fitKey: string }) {
  const map = useMap();
  useEffect(() => {
    if (points.length) map.fitBounds(points, { padding: [40, 40], maxZoom: 14 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, fitKey]);
  return null;
}

/** Un punto por vehículo. Al hacer clic muestra los datos de la tabla y un botón para abrir su detalle. */
export function VehicleMap({ vehicles, onSelect }: { vehicles: Vehicle[]; onSelect: (id: number) => void }) {
  const located = useMemo(() => vehicles.filter((vehicle) => vehicle.position), [vehicles]);
  const points = useMemo(() => located.map((vehicle) => [vehicle.position!.lat, vehicle.position!.lng] as LatLngTuple), [located]);

  return (
    <MapContainer center={points[0] ?? FALLBACK} zoom={6} scrollWheelZoom className="z-0 h-[32rem] rounded-lg border">
      <BaseLayers />
      <FitBounds points={points} fitKey={located.map((vehicle) => vehicle.id).sort().join()} />
      {located.map((vehicle) => (
        <CircleMarker key={vehicle.id} center={[vehicle.position!.lat, vehicle.position!.lng]} radius={9} pathOptions={{ color: '#2563eb', fillOpacity: 0.8 }}>
          <Popup>
            <div className="min-w-56 space-y-2 text-sm">
              <p className="font-medium">{vehicle.name}</p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                <dt className="text-muted-foreground">Último mensaje</dt>
                <dd>{vehicle.lastMessageAt ? formatDate(vehicle.lastMessageAt) : 'Sin mensajes'}</dd>
                <dt className="text-muted-foreground">Ubicación</dt>
                <dd>{vehicle.location ?? '—'}</dd>
                <dt className="text-muted-foreground">Horas totales</dt>
                <dd className="tabular-nums">{vehicle.readings.find((reading) => reading.name === TOTAL_HOURS)?.value || '—'}</dd>
              </dl>
              <Button size="sm" className="w-full" onClick={() => onSelect(vehicle.id)}>Ver más</Button>
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
