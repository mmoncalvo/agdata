// Maneja las cuentas desde la terminal. Usa la misma base que el servidor (DATABASE_URL o SQLite).
import readline from 'node:readline/promises';
import { Writable } from 'node:stream';
import { isRole, ROLES } from '../shared/roles.js';
import { initDb, sequelize } from '../server/db.js';
import { User } from '../server/models/index.js';
import { normalizeUsername, saveUser } from '../server/services/users.js';

const USAGE = `Uso:
  npm run user -- set <usuario> [rol]   Crea la cuenta (operator si no se indica el rol) o le cambia la contraseña
  npm run user -- role <usuario> <rol>  Le cambia el rol
  npm run user -- delete <usuario>      Elimina la cuenta
  npm run user -- list                  Muestra las cuentas

Roles: ${Object.entries(ROLES).map(([role, label]) => `${role} (${label})`).join(', ')}`;

/** Pide la contraseña sin mostrarla. */
async function askPassword(): Promise<string> {
  process.stdout.write('Contraseña (no se muestra): ');
  const muted = new Writable({ write: (_chunk, _encoding, done) => done() });
  const input = readline.createInterface({ input: process.stdin, output: muted, terminal: process.stdin.isTTY });
  // Ctrl+C o el fin de la entrada cierran sin respuesta.
  const cancelled = new Promise<never>((_resolve, reject) => input.once('close', () => reject(new Error('Cancelado.'))));
  try {
    return await Promise.race([input.question(''), cancelled]);
  } finally {
    input.close();
    process.stdout.write('\n');
  }
}

async function main() {
  const [command, username, role] = process.argv.slice(2);
  if (command !== 'list' && !(['set', 'role', 'delete'].includes(command) && username)) throw new Error(USAGE);
  if ((role !== undefined || command === 'role') && !isRole(role)) throw new Error(USAGE);
  await initDb();

  if (command === 'set') {
    const result = await saveUser(username, await askPassword(), { role });
    console.log(result === 'created' ? 'Cuenta creada.' : 'Contraseña cambiada; se cerraron sus sesiones.');
  } else if (command === 'role') {
    const [updated] = await User.update({ role }, { where: { username: normalizeUsername(username) } });
    if (!updated) throw new Error('No existe esa cuenta.');
    console.log('Rol cambiado.');
  } else if (command === 'delete') {
    const deleted = await User.destroy({ where: { username: normalizeUsername(username) } });
    if (!deleted) throw new Error('No existe esa cuenta.');
    console.log('Cuenta eliminada.');
  } else {
    const users = await User.findAll({ order: [['username', 'ASC']] });
    console.log(users.map((user) => `${user.username} (${ROLES[user.role]})`).join('\n') || 'Todavía no hay cuentas.');
  }
}

main()
  .catch((err: Error) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
