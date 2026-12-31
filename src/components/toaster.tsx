import { Toast } from '@base-ui/react/toast';
import { CheckCircle2, Info, TriangleAlert, X, XCircle } from 'lucide-react';
import { cn } from 'cn';
import { toastManager } from '@/lib/toast';

const STYLES = {
  success: { icon: CheckCircle2, border: 'border-success/40', color: 'text-success' },
  error: { icon: XCircle, border: 'border-destructive/40', color: 'text-destructive' },
  warning: { icon: TriangleAlert, border: 'border-warning/40', color: 'text-warning' },
  info: { icon: Info, border: 'border-border', color: 'text-muted-foreground' },
} as const;

/** Notificaciones abajo a la derecha: éxitos, errores globales, sesión y datos en vivo. */
export function Toaster() {
  return (
    <Toast.Provider toastManager={toastManager} limit={5} timeout={5000}>
      <ToastList />
    </Toast.Provider>
  );
}

function ToastList() {
  const { toasts } = Toast.useToastManager();
  return (
    <Toast.Viewport className="fixed right-4 bottom-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 outline-none">
      {toasts.map((toast) => {
        const style = STYLES[(toast.type as keyof typeof STYLES) ?? 'info'] ?? STYLES.info;
        const Icon = style.icon;
        return (
          <Toast.Root
            key={toast.id}
            toast={toast}
            className={cn(
              'pointer-events-auto relative flex items-start gap-3 rounded-lg border bg-background p-4 pr-9 shadow-lg',
              'transition-all duration-200 motion-reduce:transition-none',
              'data-starting-style:translate-y-2 data-starting-style:opacity-0',
              'data-ending-style:translate-x-4 data-ending-style:opacity-0',
              'data-[limited=true]:hidden',
              style.border,
            )}
          >
            <Icon className={cn('mt-0.5 size-5 shrink-0', style.color)} aria-hidden />
            <div className="grid gap-0.5 text-sm">
              <Toast.Title className="font-medium text-foreground" />
              <Toast.Description className="text-muted-foreground" />
            </div>
            <Toast.Close
              aria-label="Cerrar notificación"
              className="absolute top-2 right-2 rounded-md p-1 text-muted-foreground opacity-70 transition-opacity hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X className="size-4" />
            </Toast.Close>
          </Toast.Root>
        );
      })}
    </Toast.Viewport>
  );
}