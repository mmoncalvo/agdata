import { Link, Outlet } from 'react-router-dom';
import { Logo } from '@/components/logo';

/** Páginas sin sesión: inicio de sesión y no encontrado. */
export function RootLayout() {
  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-7xl items-center px-4">
          <Link to="/vehicles"><Logo /></Link>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8">
        <Outlet />
      </main>
    </>
  );
}
