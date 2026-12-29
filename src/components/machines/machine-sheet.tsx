import { useState } from 'react';
import { machineTypeLabel } from '@shared/machines';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useMachinePhoto } from '@/hooks/use-machine-photo';
import { formatDate, matches } from '@/lib/format';
import type { MachineRow } from '@/lib/machine-rows';

interface Props {
  row: MachineRow | undefined;
  onClose: () => void;
  /** Sin definir si la cuenta no puede editar ni eliminar máquinas. */
  onEdit?: (id: number) => void;
  onDelete?: (id: number) => void;
}

/** Ficha de una máquina: foto, datos y mediciones. */
export function MachineSheet({ row, onClose, onEdit, onDelete }: Props) {
  return (
    <Sheet open={!!row} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        {row && <MachineDetail key={row.id} row={row} onEdit={onEdit} onDelete={onDelete} />}
      </SheetContent>
    </Sheet>
  );
}

function MachineDetail({ row, onEdit, onDelete }: { row: MachineRow } & Pick<Props, 'onEdit' | 'onDelete'>) {
  const { machine } = row;
  const photo = useMachinePhoto(machine);
  const facts = [machineTypeLabel(machine.type), [machine.brand, machine.model].filter(Boolean).join(' '), row.summary.plate].filter(Boolean);

  return (
    <>
      <SheetHeader className="pr-12">
        <SheetTitle>{machine.name}</SheetTitle>
        <SheetDescription>{facts.join(' · ')}</SheetDescription>
      </SheetHeader>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
        {photo && <img src={photo} alt={`Foto de ${machine.name}`} className="max-h-64 w-full rounded-lg border bg-muted object-contain" />}
        {(onEdit || onDelete) && (
          <div className="flex flex-wrap gap-2">
            {onEdit && <Button variant="outline" onClick={() => onEdit(machine.id)}>Editar</Button>}
            {onDelete && <Button variant="destructive" onClick={() => onDelete(machine.id)}>Eliminar</Button>}
          </div>
        )}
        {machine.notes && <p className="text-sm whitespace-pre-line">{machine.notes}</p>}
        {machine.vehicle ? <Readings row={row} /> : <p className="text-sm text-muted-foreground">Esta máquina no recibe datos de SmartWay.</p>}
      </div>
    </>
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
