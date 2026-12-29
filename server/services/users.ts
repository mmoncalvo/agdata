// Cuentas: no hay registro abierto, se manejan desde la terminal con `npm run user`.
import bcrypt from 'bcryptjs';
import type { Role } from '../../shared/roles.js';
import { User } from '../models/index.js';

export const BCRYPT_COST = 12;
export const MIN_PASSWORD_LENGTH = 10;
// Hash fijo (mismo costo) para comparar aunque el usuario no exista y no revelar cuáles existen por el tiempo de respuesta.
const DUMMY_HASH = '$2b$12$tIw4EXiHObqO9ms/NAFp.OHqH4MmJT5hwu7RKQTRW2G7QS3lm/IhC';

export const normalizeUsername = (username: string) => username.trim().toLowerCase();

/** Crea la cuenta (operador si no se indica el rol) o, si ya existe, le cambia la contraseña, y el rol si se indica, y cierra sus sesiones. */
export async function saveUser(name: string, password: string, { allowWeakPassword = false, role }: { allowWeakPassword?: boolean; role?: Role } = {}): Promise<'created' | 'updated'> {
  const username = normalizeUsername(name);
  if (!/^[a-z0-9._@-]{1,100}$/.test(username)) throw new Error('El usuario solo puede tener letras sin tilde, números y los signos . _ @ -');
  if (!allowWeakPassword && password.length < MIN_PASSWORD_LENGTH) throw new Error(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  // bcrypt ignora lo que pase de 72 bytes.
  if (Buffer.byteLength(password) > 72) throw new Error('La contraseña es demasiado larga (máximo 72 bytes).');

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const user = await User.findOne({ where: { username } });
  if (!user) {
    await User.create({ username, passwordHash, ...(role && { role }) });
    return 'created';
  }
  await user.update({ passwordHash, ...(role && { role }), tokenVersion: user.tokenVersion + 1 });
  return 'updated';
}

/** Devuelve la cuenta si la contraseña es correcta, o null. */
export async function checkCredentials(username: string, password: string): Promise<User | null> {
  const user = await User.unscoped().findOne({ where: { username: normalizeUsername(username) } });
  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  return user && valid ? user : null;
}
