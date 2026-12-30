// Cuentas: no hay registro abierto. Se gestionan desde la UI (un administrador) o desde la terminal con `npm run user`.
import bcrypt from 'bcryptjs';
import { UniqueConstraintError } from 'sequelize';
import type { Role } from '../../shared/roles.js';
import type { SessionUser } from '../../shared/types.js';
import type { ManagedUserInput } from '../../shared/users.js';
import { HttpError } from '../middleware/errorHandler.js';
import { User } from '../models/index.js';

export const BCRYPT_COST = 12;
const MIN_PASSWORD_LENGTH = 10;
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

const toSummary = (user: User): SessionUser => ({ id: user.id, username: user.username, role: user.role });

/** Todas las cuentas, sin la contraseña, ordenadas por usuario. */
export async function listUsers(): Promise<SessionUser[]> {
  return (await User.findAll({ order: [['username', 'ASC']] })).map(toSummary);
}

async function findUser(id: string): Promise<User> {
  const user = await User.findByPk(id);
  if (!user) throw new HttpError(404, 'Esa cuenta no existe.');
  return user;
}

const duplicate = (): never => {
  throw new HttpError(409, 'Ya existe una cuenta con ese usuario.', { username: 'Ya existe' });
};

export async function createManagedUser(input: ManagedUserInput): Promise<SessionUser> {
  const username = normalizeUsername(input.username);
  if (await User.findOne({ where: { username } })) duplicate();
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);
  const user = await User.create({ username, passwordHash, role: input.role }).catch((err) => {
    if (err instanceof UniqueConstraintError) duplicate();
    throw err;
  });
  return toSummary(user);
}

/** Edita usuario, rol y, si se indica, contraseña. Cambiar la contraseña cierra las sesiones de esa cuenta. */
export async function updateManagedUser(id: string, input: ManagedUserInput, actor: User): Promise<SessionUser> {
  const user = await findUser(id);
  const username = normalizeUsername(input.username);
  if (username !== user.username && (await User.findOne({ where: { username } }))) duplicate();

  // Solo un admin gestiona cuentas y no puede quitarse el rol a sí mismo: así siempre queda un administrador.
  if (input.role !== user.role && user.id === actor.id) {
    throw new HttpError(400, 'No podés cambiar tu propio rol desde acá.', { role: 'No podés cambiar tu propio rol' });
  }

  const passwordChanged = !!input.password;
  await user
    .update({
      username,
      role: input.role,
      ...(passwordChanged && { passwordHash: await bcrypt.hash(input.password, BCRYPT_COST), tokenVersion: user.tokenVersion + 1 }),
    })
    .catch((err) => {
      if (err instanceof UniqueConstraintError) duplicate();
      throw err;
    });
  return toSummary(user);
}

/** Elimina la cuenta. El historial de movimientos conserva su nombre de usuario. */
export async function deleteManagedUser(id: string, actor: User): Promise<void> {
  const user = await findUser(id);
  // No puede eliminarse a sí mismo: así siempre queda un administrador (quien gestiona).
  if (user.id === actor.id) throw new HttpError(400, 'No podés eliminar tu propia cuenta.');
  await user.destroy();
}
