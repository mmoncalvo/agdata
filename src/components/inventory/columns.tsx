import { createColumnHelper, createPaginatedRowModel, createSortedRowModel, rowPaginationFeature, rowSortingFeature, tableFeatures } from '@tanstack/react-table';
import { ArrowRightLeft, Pencil, Trash2 } from 'lucide-react';
import { ITEM_TYPES, unitFor, type InventoryItem } from '@shared/inventory';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatQuantity, StockBadge } from './quantity';

export const features = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
});

const helper = createColumnHelper<typeof features, InventoryItem>();
const byText = (a: { getValue: (id: string) => unknown }, b: { getValue: (id: string) => unknown }, id: string) =>
  String(a.getValue(id)).localeCompare(String(b.getValue(id)), 'es', { numeric: true });

export interface ItemActions {
  onSelect: (id: number) => void;
  onMove: (id: number) => void;
  /** Sin definir si la cuenta no puede editar ni eliminar ítems. */
  onEdit?: (id: number) => void;
  onDelete?: (id: number) => void;
}

export const createColumns = ({ onSelect, onMove, onEdit, onDelete }: ItemActions) =>
  helper.columns([
    helper.accessor('name', {
      header: 'Ítem',
      sortFn: byText,
      cell: ({ row }) => (
        <Button variant="link" className="h-auto min-w-32 shrink justify-start p-0 text-left whitespace-normal" onClick={() => onSelect(row.original.id)}>{row.original.name}</Button>
      ),
    }),
    helper.accessor((item) => ITEM_TYPES[item.type], {
      id: 'type',
      header: 'Tipo',
      sortFn: byText,
      cell: ({ getValue }) => <Badge variant="outline">{getValue()}</Badge>,
    }),
    // Vacío pasa a undefined para que quede siempre al final.
    helper.accessor((item) => item.category || undefined, {
      id: 'category',
      header: 'Categoría',
      sortUndefined: 'last',
      sortFn: byText,
      cell: ({ getValue }) => getValue() ?? '—',
    }),
    helper.accessor((item) => item.location || undefined, {
      id: 'location',
      header: 'Depósito',
      sortUndefined: 'last',
      sortFn: byText,
      cell: ({ getValue }) => getValue() ?? '—',
    }),
    helper.accessor('stock', {
      header: 'Stock',
      sortFn: (a, b) => a.original.stock - b.original.stock,
      cell: ({ row }) => (
        <span className="flex items-center gap-2 tabular-nums">
          {formatQuantity(row.original.stock)} {unitFor(row.original.stock, row.original.unit)}
          <StockBadge item={row.original} />
        </span>
      ),
    }),
    helper.accessor('minStock', {
      header: 'Mínimo',
      sortFn: (a, b) => a.original.minStock - b.original.minStock,
      cell: ({ row }) => <span className="tabular-nums">{row.original.minStock ? formatQuantity(row.original.minStock) : '—'}</span>,
    }),
    helper.accessor((item) => item.lastMovementBy ?? undefined, {
      id: 'lastMovementBy',
      header: 'Usuario',
      sortUndefined: 'last',
      sortFn: byText,
      cell: ({ getValue }) => <span title="Hizo el último movimiento">{getValue() ?? '—'}</span>,
    }),
    helper.display({
      id: 'actions',
      header: 'Acciones',
      cell: ({ row }) => (
        <span className="flex justify-end gap-1">
          {/* En pantallas chicas queda solo el ícono, para que entren todas las columnas. */}
          <Button variant="outline" size="sm" title="Registrar movimiento" onClick={() => onMove(row.original.id)}><ArrowRightLeft /> <span className="sr-only 2xl:not-sr-only">Movimiento</span></Button>
          {onEdit && <Button variant="ghost" size="icon-sm" aria-label={`Editar ${row.original.name}`} title="Editar" onClick={() => onEdit(row.original.id)}><Pencil /></Button>}
          {onDelete && <Button variant="ghost" size="icon-sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" aria-label={`Eliminar ${row.original.name}`} title="Eliminar" onClick={() => onDelete(row.original.id)}><Trash2 /></Button>}
        </span>
      ),
    }),
  ]);
