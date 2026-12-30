// Roles de las cuentas. Los usan el servidor, que es quien los hace cumplir, y la web, que oculta lo que no se puede usar.
export const ROLES = { admin: 'Administrador', operator: 'Operador' } as const;
export type Role = keyof typeof ROLES;

export const isRole = (value: unknown): value is Role => typeof value === 'string' && Object.hasOwn(ROLES, value);

/** Crear, editar y eliminar ítems. Ver el inventario y registrar entradas y salidas lo puede hacer cualquier cuenta. */
export const canManageItems = (role: Role) => role === 'admin';

/** Crear, editar y eliminar máquinas, con su foto y su vehículo de SmartWay. Verlas lo puede hacer cualquier cuenta. */
export const canManageMachines = (role: Role) => role === 'admin';

/** Crear, editar y eliminar cuentas de usuario. Solo un administrador. */
export const canManageUsers = (role: Role) => role === 'admin';
