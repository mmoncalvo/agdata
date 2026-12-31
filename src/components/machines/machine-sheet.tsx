import { useEffect, useState } from 'react';
import { ChevronDown, TriangleAlert } from 'lucide-react';
import { consumptionByItem, unitFor, type MachineMovement } from '@shared/inventory';
import { machineTypeLabel } from '@shared/machines';
import { formatQuantity } from '@/components/inventory/quantity';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useMachinePhoto } from '@/hooks/use-machine-photo';
import { useFetch } from '@/hooks/useFetch';
import { formatDate, matches } from '@/lib/format';
import type { MachineRow } from '@/lib/machine-rows';
import { MachineThumb } from './machine-thumb';

interface Props {
  row: MachineRow | undefined;
  onClose: () => void;
  /** Sin definir si la cuenta no puede editar ni eliminar máquinas. */
  onEdit?: (id: number) => void;
  onDelete?: (id: number) => void;
}

/** Ficha de una máquina: foto, datos, mediciones y consumos. */
export function MachineSheet({ row, onClose, onEdit, onDelete }: Props) {
  const machineId = row?.machine.id ?? null;
  const { data: movements, error: movementsError } = useFetch<MachineMovement[]>(machineId ? `/machines/${machineId}/movements` : null);
  const [detailId, setDetailId] = useState<number | null>(null);
  useEffect(() => setDetailId(null), [machineId]);

  return (
    <>
      <Sheet open={!!row} onOpenChange={(open) => !open && onClose()}>
        <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
          {row && (
            <MachineDetail
              key={row.id}
              row={row}
              onEdit={onEdit}
              onDelete={onDelete}
              movements={movements}
              movementsError={movementsError}
              onOpenDetail={setDetailId}
            />
          )}
        </SheetContent>
      </Sheet>
      {/* Fuera del Sheet: anidado, Base UI no dibuja su overlay y el panel no quedaría atenuado detrás. */}
      <ConsumptionDetailDialog detailId={row ? detailId : null} movements={movements ?? []} onClose={() => setDetailId(null)} />
    </>
  );
}

function MachineDetail({ row, onEdit, onDelete, movements, movementsError, onOpenDetail }: { row: MachineRow; movements: MachineMovement[] | null; movementsError: string | null; onOpenDetail: (id: number) => void } & Pick<Props, 'onEdit' | 'onDelete'>) {
  const { machine } = row;
  const photo = useMachinePhoto(machine);
  const [section, setSection] = useState<'mediciones' | 'consumos'>(machine.vehicle ? 'mediciones' : 'consumos');
  const facts = [machineTypeLabel(machine.type), [machine.brand, machine.model].filter(Boolean).join(' '), row.summary.plate].filter(Boolean);

  return (
    <>
      <SheetHeader className="pr-12">
        <SheetTitle>{machine.name}</SheetTitle>
        <SheetDescription>{facts.join(' · ')}</SheetDescription>
      </SheetHeader>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
        {photo && <img src={photo} alt={`Foto de ${machine.name}`} className="max-h-64 max-w-full rounded-lg border" />}
        {!machine.photoVersion && <MachineThumb machine={machine} className="size-48 rounded-lg [&>svg]:size-16" />}
        {machine.notes && <p className="text-sm whitespace-pre-line">{machine.notes}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-md border p-0.5" role="group" aria-label="Datos de la máquina">
            {(['mediciones', 'consumos'] as const).map((key) => (
              <Button key={key} variant={section === key ? 'secondary' : 'ghost'} size="sm" aria-pressed={section === key} onClick={() => setSection(key)}>
                {{ mediciones: 'Mediciones', consumos: 'Consumos' }[key]}
              </Button>
            ))}
          </div>
          {(onEdit || onDelete) && (
            <div className="flex gap-2">
              {onEdit && <Button variant="outline" size="sm" onClick={() => onEdit(machine.id)}>Editar</Button>}
              {onDelete && <Button variant="destructive" size="sm" onClick={() => onDelete(machine.id)}>Eliminar</Button>}
            </div>
          )}
        </div>
        {section === 'consumos' && <Consumption movements={movements} error={movementsError} onOpenDetail={onOpenDetail} />}
        {section === 'mediciones' && (machine.vehicle ? <Readings row={row} /> : <p className="text-sm text-muted-foreground">Esta máquina no recibe datos de SmartWay.</p>)}
      </div>
    </>
  );
}

/** Lo que usó la máquina: el total de cada ítem y cada salida o devolución. */
function Consumption({ movements, error, onOpenDetail }: { movements: MachineMovement[] | null; error: string | null; onOpenDetail: (id: number) => void }) {
  if (error) {
    return (
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }
  if (!movements) return <Skeleton className="h-40" />;
  if (!movements.length) return <p className="text-sm text-muted-foreground">Todavía no se le asignó ninguna salida del inventario.</p>;
  const totals = consumptionByItem(movements);
  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h3 className="text-sm font-medium">Total por ítem</h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ítem</TableHead>
              <TableHead className="text-right">Consumo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {totals.map(({ item, quantity }) => (
              <TableRow key={item.id}>
                <TableCell className="whitespace-normal">
                  <Button variant="link" className="h-auto justify-start p-0 text-left whitespace-normal" onClick={() => onOpenDetail(item.id)}>
                    {item.name}
                  </Button>
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatQuantity(quantity)} {unitFor(quantity, item.unit)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
      <Collapsible defaultOpen={false} className="space-y-2">
        <CollapsibleTrigger className="group flex w-full items-center gap-1.5 rounded-md text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring">
          <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-open:rotate-180" aria-hidden />
          Historial
          <span className="font-normal text-muted-foreground">({movements.length})</span>
        </CollapsibleTrigger>
        <CollapsiblePanel>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Ítem</TableHead>
                <TableHead className="text-right">Cantidad</TableHead>
                <TableHead>Usuario</TableHead>
                <TableHead>Detalle</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {movements.map((movement) => (
                <TableRow key={movement.id}>
                  <TableCell className="text-muted-foreground">{formatDate(movement.createdAt)}</TableCell>
                  <TableCell className="min-w-32 whitespace-normal">{movement.item.name}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {movement.type === 'in' && <span className="text-muted-foreground">Devolvió </span>}
                    {formatQuantity(movement.quantity)} {unitFor(movement.quantity, movement.item.unit)}
                  </TableCell>
                  <TableCell className="font-medium">{movement.username}</TableCell>
                  <TableCell className="min-w-32 whitespace-normal">{movement.note || '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CollapsiblePanel>
      </Collapsible>
    </div>
  );
}

/** Detalle de un ítem consumido: sus movimientos con fecha. Se monta fuera del Sheet para tener overlay propio. */
function ConsumptionDetailDialog({ detailId, movements, onClose }: { detailId: number | null; movements: MachineMovement[]; onClose: () => void }) {
  const detail = consumptionByItem(movements).find(({ item }) => item.id === detailId);
  const detailMovements = movements.filter((movement) => movement.item.id === detailId);
  return (
    <Dialog open={detailId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{detail?.item.name}</DialogTitle>
          {detail && (
            <DialogDescription>
              Consumo total: {formatQuantity(detail.quantity)} {unitFor(detail.quantity, detail.item.unit)} · {detailMovements.length} {detailMovements.length === 1 ? 'movimiento' : 'movimientos'}
            </DialogDescription>
          )}
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead className="text-right">Cantidad</TableHead>
                <TableHead>Usuario</TableHead>
                <TableHead>Detalle</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {detailMovements.map((movement) => (
                <TableRow key={movement.id}>
                  <TableCell className="text-muted-foreground">{formatDate(movement.createdAt)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {movement.type === 'in' && <span className="text-muted-foreground">Devolvió </span>}
                    {formatQuantity(movement.quantity)} {unitFor(movement.quantity, movement.item.unit)}
                  </TableCell>
                  <TableCell className="font-medium">{movement.username}</TableCell>
                  <TableCell className="min-w-32 whitespace-normal">{movement.note || '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Lo último que informó SmartWay, con la hora de cada medición. */
function Readings({ row }: { row: MachineRow }) {
  const [search, setSearch] = useState('');
  const readings = row.readings.filter((reading) => matches(reading.name, search)).sort((a, b) => a.name.localeCompare(b.name, 'es'));

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        SmartWay: {row.machine.vehicle!.name}
        <br />
        {row.lastMessageAt ? `Último mensaje: ${formatDate(row.lastMessageAt)}` : 'Sin mensajes'}
        {row.location && <><br />{row.location}</>}
      </p>
      <Input type="search" placeholder="Buscar medición…" aria-label="Buscar medición" value={search} onChange={(e) => setSearch(e.target.value)} />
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
  );
}
