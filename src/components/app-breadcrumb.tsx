import { Link, useLocation } from 'react-router-dom';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { appNav } from './nav-config';

/** Agdata › Módulo: refleja la ruta actual. */
export function AppBreadcrumb() {
  const { pathname } = useLocation();
  const current = appNav.find((link) => link.href === pathname) ?? (pathname === '/cuenta' ? { label: 'Mi usuario' } : undefined);

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          {current ? <BreadcrumbLink render={<Link to="/vehicles" />}>Agdata</BreadcrumbLink> : <BreadcrumbPage>Agdata</BreadcrumbPage>}
        </BreadcrumbItem>
        {current && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{current.label}</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
