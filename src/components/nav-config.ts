import { Package, Truck, type LucideIcon } from 'lucide-react';

export interface AppLink {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Módulos del menú. */
export const appNav: AppLink[] = [
  { href: '/vehicles', label: 'Vehículos', icon: Truck },
  { href: '/inventario', label: 'Inventario', icon: Package },
];
