import { Link, Outlet, useLocation } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { AppBreadcrumb } from '@/components/app-breadcrumb';
import { AppSidebar } from '@/components/app-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useAuth } from '@/context/AuthContext';
import { useLogOut } from '@/hooks/use-log-out';

/** Marco de la app con sesión: menú lateral, breadcrumb y la página. */
export function AppLayout() {
  const { user } = useAuth();
  const logOut = useLogOut();
  const { pathname } = useLocation();

  return (
    <TooltipProvider delay={300}>
      <SidebarProvider>
        <AppSidebar />
        {/* min-w-0: sin esto una tabla ancha estira la página en vez de desplazarse dentro de su recuadro. */}
        <SidebarInset className="min-w-0">
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-1 data-vertical:h-4 data-vertical:self-center" />
            <AppBreadcrumb />
            {user && (
              <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-3">
                <ThemeToggle />
                <Link to="/cuenta" className="truncate text-sm text-muted-foreground hover:underline" title="Editar mi usuario">{user.username}</Link>
                <Button
                  variant="ghost"
                  onClick={logOut}
                >
                  <LogOut />
                  Salir
                </Button>
              </div>
            )}
          </header>
          <main key={pathname} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8 md:py-8">
            <Outlet />
          </main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
