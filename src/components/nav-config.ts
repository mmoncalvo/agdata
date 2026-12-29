import { Package, Tractor, type LucideIcon } from 'lucide-react';

export interface AppLink {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Módulos del menú. */
export const appNav: AppLink[] = [
  { href: '/maquinas', label: 'Máquinas', icon: Tractor },
  { href: '/inventario', label: 'Inventario', icon: Package },
];
