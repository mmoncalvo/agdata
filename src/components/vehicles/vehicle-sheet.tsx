import { useState } from 'react';
import type { Vehicle } from '@shared/types';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatDate, matches } from '@/lib/format';

/** Todas las mediciones de un vehículo, con la hora de cada una. */
export function VehicleSheet({ vehicle, onClose }: { vehicle: Vehicle | undefined; onClose: () => void }) {
  return (
    <Sheet open={!!vehicle} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        {vehicle && <VehicleDetail key={vehicle.id} vehicle={vehicle} />}
      </SheetContent>
    </Sheet>
  );
}

function VehicleDetail({ vehicle }: { vehicle: Vehicle }) {
  const [search, setSearch] = useState('');
  const readings = vehicle.readings
    .filter((reading) => matches(reading.name, search))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));

  return (
    <>
      <SheetHeader className="pr-12">
        <SheetTitle>{vehicle.name}</SheetTitle>
        <SheetDescription>
          {vehicle.lastMessageAt ? `Último mensaje: ${formatDate(vehicle.lastMessageAt)}` : 'Sin mensajes'}
          {vehicle.location && <><br />{vehicle.location}</>}
        </SheetDescription>
      </SheetHeader>
      <div className="px-4">
        <Input
          type="search"
          placeholder="Buscar medición…"
          aria-label="Buscar medición"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Medición</TableHead>
              <TableHead>Valor</TableHead>
              <TableHead>Medido</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {readings.map((reading) => (
              <TableRow key={reading.name}>
                <TableCell className="whitespace-normal">{reading.name}</TableCell>
                <TableCell className="tabular-nums">{reading.value || '—'}</TableCell>
                <TableCell className="text-muted-foreground">{reading.timestamp ? formatDate(reading.timestamp) : '—'}</TableCell>
              </TableRow>
            ))}
            {readings.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">Sin resultados.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
