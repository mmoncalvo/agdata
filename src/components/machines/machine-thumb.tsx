import { cn } from 'cn';
import { Tractor } from 'lucide-react';
import type { Machine } from '@shared/machines';
import { useMachinePhoto } from '@/hooks/use-machine-photo';

/** Foto chica de una máquina, o un ícono si no tiene. El nombre va siempre al lado, así que es decorativa. */
export function MachineThumb({ machine, className }: { machine: Pick<Machine, 'id' | 'photoVersion'>; className?: string }) {
  const url = useMachinePhoto(machine);
  return (
    <span className={cn('flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground', className)}>
      {url ? <img src={url} alt="" className="size-full object-cover" /> : <Tractor className="size-4" aria-hidden />}
    </span>
  );
}
