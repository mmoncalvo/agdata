import { useState } from 'react';
import type { Vehicle } from '@shared/types';
import { VehicleMap } from './vehicle-map';
import { VehicleSheet } from './vehicle-sheet';

/** Mapa con el detalle del vehículo, para las secciones Resumen de flota y Fallas. */
export function VehicleMapView({ vehicles }: { vehicles: Vehicle[] }) {
  const [selectedId, setSelectedId] = useState<number | null>(null);

  return (
    <>
      <VehicleMap vehicles={vehicles} onSelect={setSelectedId} />
      <VehicleSheet vehicle={vehicles.find((vehicle) => vehicle.id === selectedId)} onClose={() => setSelectedId(null)} />
    </>
  );
}
