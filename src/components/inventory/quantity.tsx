import { stockStatus, type InventoryItem } from '@shared/inventory';
import { Badge } from '@/components/ui/badge';

const format = new Intl.NumberFormat('es', { maximumFractionDigits: 3 });
export const formatQuantity = (value: number) => format.format(value);

/** Valor inicial de un campo numérico, como se escribe en español. */
export const quantityText = (value: number) => String(value).replace('.', ',');

/** Aviso de stock bajo. Sin nada que avisar, no muestra nada. */
export function StockBadge({ item }: { item: InventoryItem }) {
  const status = stockStatus(item);
  if (status === 'ok') return null;
  return status === 'empty' ? <Badge variant="destructive">Sin stock</Badge> : <Badge variant="warning">Bajo mínimo</Badge>;
}
