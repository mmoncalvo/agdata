import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TableHead } from '@/components/ui/table';

export type SortState = { key: string; dir: 'asc' | 'desc' } | null;
type Value = string | number | null | undefined;

/** Ordena filas por una columna: primer clic ascendente, segundo descendente, tercero sin orden. */
export function useSort<T>(rows: T[], valueOf: (row: T, key: string) => Value) {
  const [sort, setSort] = useState<SortState>(null);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const sign = sort.dir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = valueOf(a, sort.key);
      const y = valueOf(b, sort.key);
      if (x == null || x === '') return y == null || y === '' ? 0 : 1;
      if (y == null || y === '') return -1;
      const diff = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es', { numeric: true });
      return diff * sign;
    });
  }, [rows, sort, valueOf]);

  const toggle = (key: string) =>
    setSort((current) => {
      if (current?.key !== key) return { key, dir: 'asc' };
      return current.dir === 'asc' ? { key, dir: 'desc' } : null;
    });
  return { sorted, sort, toggle };
}

const ICONS = { asc: ArrowUp, desc: ArrowDown };
const ARIA = { asc: 'ascending', desc: 'descending' } as const;

/** Encabezado clicable con el mismo estilo que la tabla de Estado actual. */
export function SortHead({ label, sortKey, sort, onSort }: { label: string; sortKey: string; sort: SortState; onSort: (key: string) => void }) {
  const active = sort?.key === sortKey ? sort.dir : undefined;
  const Icon = active ? ICONS[active] : ArrowUpDown;
  return (
    <TableHead aria-sort={active ? ARIA[active] : undefined}>
      <Button variant="ghost" size="sm" className="-ml-2" onClick={() => onSort(sortKey)}>
        {label}
        <Icon />
      </Button>
    </TableHead>
  );
}
