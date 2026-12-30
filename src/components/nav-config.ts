import { Package, Tractor, Users, type LucideIcon } from 'lucide-react';

export interface AppLink {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Solo se muestra a los administradores. */
  adminOnly?: boolean;
}

/** Módulos del menú. */
export const appNav: AppLink[] = [
  { href: '/maquinas', label: 'Máquinas', icon: Tractor },
  { href: '/inventario', label: 'Inventario', icon: Package },
  { href: '/usuarios', label: 'Usuarios', icon: Users, adminOnly: true },
];
