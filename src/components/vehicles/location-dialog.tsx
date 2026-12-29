import 'leaflet/dist/leaflet.css';
import { CircleMarker, MapContainer } from 'react-leaflet';
import type { Vehicle } from '@shared/types';
import { BaseLayers } from './base-layers';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';


/** Ubicación de una máquina en un mapa, centrada en su punto. */
export function LocationDialog({ vehicle, onClose }: { vehicle: Vehicle | undefined; onClose: () => void }) {
  const position = vehicle?.position;
  return (
    <Dialog open={!!vehicle} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Ubicación</DialogTitle>
          <DialogDescription>{vehicle && `${vehicle.name}${vehicle.location ? ` · ${vehicle.location}` : ''}`}</DialogDescription>
        </DialogHeader>
        {position ? (
          <MapContainer key={vehicle!.id} center={[position.lat, position.lng]} zoom={13} className="z-0 h-[min(32rem,65svh)] rounded-lg border">
            <BaseLayers />
            <CircleMarker center={[position.lat, position.lng]} radius={9} pathOptions={{ color: '#2563eb', fillOpacity: 0.8 }} />
          </MapContainer>
        ) : (
          <p className="text-sm text-muted-foreground">Esta máquina no tiene una posición válida.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
