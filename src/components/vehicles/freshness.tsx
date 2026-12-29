import { cn } from 'cn';
import { TimeAgo } from '@/components/time-ago';
import { Badge } from '@/components/ui/badge';
import { formatDate, freshnessOf } from '@/lib/format';
import type { MachineRow } from '@/lib/machine-rows';

/** Color según la antigüedad del último mensaje: última hora, últimas 24 horas o más. */
const DOT = { recent: 'bg-success', today: 'bg-warning', old: 'bg-muted-foreground' };

/** Fecha del último mensaje con su color y hace cuánto llegó. */
export function LastMessage({ vehicle }: { vehicle: MachineRow }) {
  if (!vehicle.machine.vehicle) return '—';
  if (!vehicle.lastMessageAt) return <Badge variant="outline">Sin mensajes</Badge>;
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden className={cn('size-2 shrink-0 rounded-full', DOT[freshnessOf(vehicle.lastMessageAt)])} />
      {formatDate(vehicle.lastMessageAt)}
      <span className="text-xs text-muted-foreground"><TimeAgo iso={vehicle.lastMessageAt} everyMs={10_000} /></span>
    </span>
  );
}
