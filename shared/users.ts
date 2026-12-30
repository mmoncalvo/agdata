// Reglas para que un administrador gestione cuentas. Las usan el formulario y el servidor.
import { MAX_PASSWORD_BYTES, MIN_PASSWORD_LENGTH, USERNAME_PATTERN } from './account.js';
import { isRole, type Role } from './roles.js';

export interface ManagedUserInput {
  username: string;
  role: Role;
  /** Obligatoria al crear; vacía al editar = no se cambia. */
  password: string;
  confirmPassword: string;
}

export type ManagedUserErrors = Partial<Record<keyof ManagedUserInput, string>>;

/** Devuelve un mensaje por campo inválido. Sin errores, el objeto queda vacío. */
export function validateManagedUser(input: ManagedUserInput, isNew: boolean): ManagedUserErrors {
  const errors: ManagedUserErrors = {};
  const username = input.username.trim();
  if (username.length < 3) errors.username = 'Mínimo 3 caracteres';
  else if (username.length > 40) errors.username = 'Máximo 40 caracteres';
  else if (!USERNAME_PATTERN.test(username)) errors.username = 'Solo minúsculas, números, punto o guiones';

  if (!isRole(input.role)) errors.role = 'Elegí un rol';

  if (isNew && !input.password) errors.password = 'Obligatoria';
  if (input.password) {
    if (input.password.length < MIN_PASSWORD_LENGTH) errors.password = 'Mínimo 8 caracteres';
    else if (new TextEncoder().encode(input.password).length > MAX_PASSWORD_BYTES) {
      errors.password = 'Máximo 72 caracteres (menos con tildes o emojis)';
    } else if (input.password !== input.confirmPassword) errors.confirmPassword = 'No coincide con la contraseña';
  }
  return errors;
}