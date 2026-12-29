import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Símbolo de agdata: un lote redondo con surcos. Toma el color del texto; el mismo dibujo, simplificado, está en public/favicon.svg. */
export function LogoMark(props: ComponentProps<'svg'>) {
  return (
    <svg viewBox="3 15 82 82" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M78.33 66.82A25.34 25.34 0 0 0 50.17 91.47A36 36 0 0 0 78.33 66.82ZM44.16 92A31.34 31.34 0 0 1 79.66 60.94A36 36 0 0 0 78.93 47.3A44.84 44.84 0 0 0 30.74 89.47A36 36 0 0 0 44.16 92ZM24.96 86.55A50.84 50.84 0 0 1 76.81 41.18A36 36 0 0 0 66.92 28.24A64.34 64.34 0 0 0 13.44 75.03A36 36 0 0 0 24.96 86.55ZM9.74 67.05A70.34 70.34 0 0 1 59.5 23.51A36 36 0 0 0 9.74 67.05Z" />
    </svg>
  );
}

/** Logo completo: símbolo y nombre. */
export function Logo({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span className={cn('flex items-center gap-1.5 text-lg font-semibold tracking-tight', className)} {...props}>
      {/* El recuadro de 32px centra el símbolo en el menú plegado; "!" porque el botón del menú fija los svg en 16px. */}
      <span className="flex size-8 shrink-0 items-center justify-center text-brand">
        <LogoMark className="size-6!" />
      </span>
      <span className="truncate">agdata</span>
    </span>
  );
}
