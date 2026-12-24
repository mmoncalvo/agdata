// Reglas de la cuenta propia. Las usan el formulario y el servidor, así no se contradicen.
export const USERNAME_PATTERN = /^[a-z0-9._-]+$/;
export const MIN_PASSWORD_LENGTH = 8;
// bcrypt usa solo los primeros 72 bytes: más largo, lo que sobra no cuenta.
export const MAX_PASSWORD_BYTES = 72;

export interface AccountInput {
  username: string;
  /** Obligatoria solo si se cambia la contraseña. */
  currentPassword: string;
  /** Vacía = no se cambia. */
  password: string;
  confirmPassword: string;
}

export type AccountErrors = Partial<Record<keyof AccountInput, string>>;

/** Devuelve un mensaje por campo inválido. Sin errores, el objeto queda vacío. */
export function validateAccount(input: AccountInput): AccountErrors {
  const errors: AccountErrors = {};
  const username = input.username.trim();
  if (username.length < 3) errors.username = 'Mínimo 3 caracteres';
  else if (username.length > 40) errors.username = 'Máximo 40 caracteres';
  else if (!USERNAME_PATTERN.test(username)) errors.username = 'Solo minúsculas, números, punto o guiones';

  if (input.password) {
    if (input.password.length < MIN_PASSWORD_LENGTH) errors.password = 'Mínimo 8 caracteres';
    else if (new TextEncoder().encode(input.password).length > MAX_PASSWORD_BYTES) {
      errors.password = 'Máximo 72 caracteres (menos con tildes o emojis)';
    } else if (input.password !== input.confirmPassword) errors.confirmPassword = 'No coincide con la contraseña';
    if (!input.currentPassword) errors.currentPassword = 'Obligatoria para cambiar tu contraseña';
  }
  return errors;
}
