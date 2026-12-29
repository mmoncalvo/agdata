import { TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ITEM_TYPES, MOVEMENT_TYPES, unitFor, type InventoryItem, type InventoryMovement } from '@shared/inventory';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useFetch } from '@/hooks/useFetch';
import { formatDate } from '@/lib/format';
import { formatQuantity, StockBadge } from './quantity';

interface Props {
  item: InventoryItem | undefined;
  onClose: () => void;
  onMove: (id: number) => void;
  /** Sin definir si la cuenta no puede editar ni eliminar ítems. */
  onEdit?: (id: number) => void;
  onDelete?: (id: number) => void;
}

/** Detalle de un ítem con su historial de movimientos. */
export function ItemSheet({ item, onClose, onMove, onEdit, onDelete }: Props) {
  return (
    <Sheet open={!!item} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-3xl">
        {item && (
          <>
            <SheetHeader className="pr-12">
              <SheetTitle>{item.name}</SheetTitle>
              <SheetDescription>{[ITEM_TYPES[item.type], item.category, item.location].filter(Boolean).join(' · ')}</SheetDescription>
            </SheetHeader>
            <div className="flex flex-wrap items-center justify-between gap-4 px-4">
              <div>
                <p className="flex items-center gap-2 text-2xl font-semibold tabular-nums">
                  {formatQuantity(item.stock)} <span className="text-sm font-normal text-muted-foreground">{unitFor(item.stock, item.unit)}</span>
                  <StockBadge item={item} />
                </p>
                {item.minStock > 0 && <p className="text-sm text-muted-foreground">Mínimo: {formatQuantity(item.minStock)}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {onDelete && <Button variant="destructive" onClick={() => onDelete(item.id)}>Eliminar</Button>}
                {onEdit && <Button variant="outline" onClick={() => onEdit(item.id)}>Editar</Button>}
                <Button onClick={() => onMove(item.id)}>Registrar movimiento</Button>
              </div>
            </div>
            {/* La clave cambia con el stock: al registrar un movimiento se vuelve a pedir el historial. */}
            <Movements key={`${item.id}:${item.stock}`} itemId={item.id} />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Movements({ itemId }: { itemId: number }) {
  const { data, error } = useFetch<InventoryMovement[]>(`/inventory/${itemId}/movements`);

  if (error) {
    return (
      <Alert variant="destructive" className="mx-4 w-auto">
        <TriangleAlert />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }
  if (!data) return <Skeleton className="mx-4 h-40" />;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Fecha</TableHead>
            <TableHead>Movimiento</TableHead>
            <TableHead className="text-right">Cantidad</TableHead>
            <TableHead className="text-right">Stock</TableHead>
            <TableHead>Máquina</TableHead>
            <TableHead>Usuario</TableHead>
            <TableHead>Detalle</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((movement) => (
            <TableRow key={movement.id}>
              <TableCell className="text-muted-foreground">{formatDate(movement.createdAt)}</TableCell>
              <TableCell><Badge variant={movement.type === 'in' ? 'success' : 'secondary'}>{MOVEMENT_TYPES[movement.type]}</Badge></TableCell>
              <TableCell className="text-right tabular-nums">{movement.type === 'in' ? '+' : '−'}{formatQuantity(movement.quantity)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatQuantity(movement.stockAfter)}</TableCell>
              <TableCell className="min-w-28 whitespace-normal"><MovementMachine movement={movement} /></TableCell>
              <TableCell className="font-medium">{movement.username}</TableCell>
              <TableCell className="min-w-32 whitespace-normal">{movement.note || '—'}</TableCell>
            </TableRow>
          ))}
          {data.length === 0 && (
            <TableRow>
              <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">Todavía no hay movimientos.</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

/** La máquina con enlace a su ficha, si todavía existe. */
function MovementMachine({ movement: { machine, generalUse } }: { movement: InventoryMovement }) {
  if (!machine) return generalUse ? <span className="text-muted-foreground">Uso general</span> : '—';
  if (machine.deleted) return <span className="text-muted-foreground">{machine.name} (eliminada)</span>;
  return <Link to={`/maquinas?ver=${machine.id}`} className="font-medium underline-offset-4 hover:underline">{machine.name}</Link>;
}
