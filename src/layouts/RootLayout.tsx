import { Link, Outlet } from 'react-router-dom';
import { Logo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-toggle';

/** Páginas sin sesión: inicio de sesión y no encontrado. */
export function RootLayout() {
  return (
    <>
      <header className="border-b">
        <div className="flex h-14 items-center px-4">
          <Link to="/maquinas"><Logo /></Link>
          <div className="ml-auto"><ThemeToggle /></div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8">
        <Outlet />
      </main>
    </>
  );
}
