import { useEffect, useMemo, useState } from 'react';
import { useTable } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import { ITEM_TYPES, stockStatus, type InventoryItem, type ItemType } from '@shared/inventory';
import { CheckboxFilter } from '@/components/checkbox-filter';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { matches } from '@/lib/format';
import { createColumns, features, type ItemActions } from './columns';

const SORT_ICONS = { asc: ArrowUp, desc: ArrowDown };
const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;
const PAGE_SIZE = 20;

/** Listado del inventario con búsqueda, filtros por tipo, usuario y stock bajo, orden y páginas. */
export function InventoryTable({ items, onSelect, onMove, onEdit, onDelete }: { items: InventoryItem[] } & ItemActions) {
  const [search, setSearch] = useState('');
  const [type, setType] = useState<ItemType | null>(null);
  const [onlyLow, setOnlyLow] = useState(false);
  const [users, setUsers] = useState<string[]>([]);

  // Los ya marcados siguen en la lista aunque otro usuario pase a tener el último movimiento de todos sus ítems.
  const userNames = useMemo(
    () => [...new Set([...items.flatMap((item) => item.lastMovementBy ?? []), ...users])].sort((a, b) => a.localeCompare(b, 'es')),
    [items, users],
  );

  const lowCount = useMemo(() => items.filter((item) => stockStatus(item) !== 'ok').length, [items]);
  const shown = useMemo(
    () =>
      items.filter(
        (item) =>
          (!type || item.type === type) &&
          (!users.length || (item.lastMovementBy !== null && users.includes(item.lastMovementBy))) &&
          (!onlyLow || stockStatus(item) !== 'ok') &&
          matches(`${item.name} ${item.category} ${item.location}`, search),
      ),
    [items, type, onlyLow, users, search],
  );
  const columns = useMemo(() => createColumns({ onSelect, onMove, onEdit, onDelete }), [onSelect, onMove, onEdit, onDelete]);

  const table = useTable({
    features,
    columns,
    data: shown,
    getRowId: (item) => String(item.id),
    initialState: { pagination: { pageIndex: 0, pageSize: PAGE_SIZE } },
    // Registrar un movimiento no debe volver a la primera página; los filtros sí, y lo hacen ellos.
    autoResetPageIndex: false,
  });
  const { rows } = table.getRowModel();
  const pageCount = Math.max(1, table.getPageCount());
  const { pageIndex } = table.state.pagination;

  // Al eliminar el único ítem de la última página, esa página deja de existir.
  useEffect(() => {
    if (pageIndex >= pageCount) table.setPageIndex(pageCount - 1);
  }, [table, pageIndex, pageCount]);

  /** Al filtrar se vuelve a la primera página, porque la actual puede dejar de existir. */
  const filter = (apply: () => void) => () => {
    apply();
    table.setPageIndex(0);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            placeholder="Buscar por nombre, categoría o depósito…"
            aria-label="Buscar en el inventario"
            className="pl-8"
            value={search}
            onChange={(e) => filter(() => setSearch(e.target.value))()}
          />
        </div>
        <div className="inline-flex rounded-md border p-0.5" role="group" aria-label="Tipo">
          {([null, ...Object.keys(ITEM_TYPES)] as (ItemType | null)[]).map((key) => (
            <Button key={key ?? 'all'} size="sm" variant={type === key ? 'secondary' : 'ghost'} aria-pressed={type === key} onClick={filter(() => setType(key))}>
              {key ? `${ITEM_TYPES[key]}s` : 'Todos'}
            </Button>
          ))}
        </div>
        <CheckboxFilter label="Usuario" emptyText="No hay usuarios con ese nombre." names={userNames} selected={users} onChange={(names) => filter(() => setUsers(names))()} />
        <Button variant={onlyLow ? 'secondary' : 'outline'} aria-pressed={onlyLow} onClick={filter(() => setOnlyLow(!onlyLow))}>
          Stock bajo
          {lowCount > 0 && <Badge variant="warning">{lowCount}</Badge>}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map(({ id, column }) => {
                  if (!column.getCanSort()) return <TableHead key={id}><span className="sr-only">{String(column.columnDef.header)}</span></TableHead>;
                  const sorted = column.getIsSorted();
                  const Icon = sorted ? SORT_ICONS[sorted] : ArrowUpDown;
                  return (
                    <TableHead key={id} aria-sort={sorted ? ARIA_SORT[sorted] : undefined}>
                      <Button variant="ghost" size="sm" className="-ml-2" onClick={() => column.toggleSorting(sorted === 'asc')}>
                        {String(column.columnDef.header)}
                        <Icon />
                      </Button>
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                {row.getAllCells().map((cell) => (
                  <TableCell key={cell.id}><table.FlexRender cell={cell} /></TableCell>
                ))}
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">Sin resultados.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span aria-live="polite">{shown.length} de {items.length} ítems</span>
        {pageCount > 1 && (
          <div className="flex items-center gap-2">
            <span>Página {pageIndex + 1} de {pageCount}</span>
            <Button variant="outline" size="sm" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>Anterior</Button>
            <Button variant="outline" size="sm" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>Siguiente</Button>
          </div>
        )}
      </div>
    </div>
  );
}
