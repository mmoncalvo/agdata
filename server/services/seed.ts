// Datos iniciales. Usuario de una base sin cuentas: admin / admin en SQLite (desarrollo y demo). En Postgres la
// contraseña sale de ADMIN_PASSWORD: nunca una conocida en un sitio publicado.
// Operadores de ejemplo (red / red123, green / green123, blue / blue123), con algunos movimientos a su nombre: igual en
// SQLite y en Postgres por decisión del dueño, si no hay ningún operador. Hay que cambiarles la contraseña antes de usar
// el sitio en serio.
// Inventario de ejemplo: igual en SQLite y en Postgres, solo si el inventario está vacío.
import { UniqueConstraintError } from 'sequelize';
import { config } from '../config.js';
import { InventoryItem, User } from '../models/index.js';
import { seedInventoryIfEmpty, seedOperatorMovements } from './seedInventory.js';
import { saveUser } from './users.js';

const USERNAME = 'admin';
const DEMO_PASSWORD = 'admin';
const DEMO_OPERATORS = ['red', 'green', 'blue'];

/** Carga los datos iniciales que falten. Cada parte se carga solo si no hay nada de lo suyo. */
export async function seedIfEmpty() {
  await seedUser();
  const operators = await seedOperators();
  const admin = await User.findOne({ where: { username: USERNAME } });
  const items = await seedInventoryIfEmpty(USERNAME, admin?.id).catch(async (err) => {
    // Otra instancia que arrancó a la vez lo cargó primero (por ejemplo, durante un despliegue).
    if (err instanceof UniqueConstraintError && (await InventoryItem.count())) return 0;
    throw err;
  });
  if (items) console.log(`[seed] Inventory created: ${items} demo items`);
  const movements = await seedOperatorMovements(operators);
  if (movements) console.log(`[seed] Inventory movements created: ${movements} by demo operators`);
}

async function seedUser() {
  if (await User.count()) return;

  if (config.adminPassword) {
    await saveUser(USERNAME, config.adminPassword, { role: 'admin' });
    console.log(`[seed] User created: ${USERNAME} (password from ADMIN_PASSWORD)`);
  } else if (config.database.dialect === 'sqlite') {
    await saveUser(USERNAME, DEMO_PASSWORD, { allowWeakPassword: true, role: 'admin' });
    console.log(`[seed] User created: ${USERNAME} / ${DEMO_PASSWORD}`);
  } else {
    console.warn('[seed] There are no users: set ADMIN_PASSWORD and restart, or run npm run user -- set <username> admin');
  }
}

/** También en una base que ya tenía al admin de antes de los roles. Devuelve las cuentas que creó. */
async function seedOperators(): Promise<User[]> {
  // Sin ninguna cuenta falta el admin: se espera, porque seedUser solo lo crea en una base sin cuentas.
  if (!(await User.count()) || (await User.count({ where: { role: 'operator' } }))) return [];
  const created: User[] = [];
  for (const username of DEMO_OPERATORS) {
    // Una cuenta que ya existe con ese nombre no se toca.
    if (await User.count({ where: { username } })) continue;
    await saveUser(username, `${username}123`, { allowWeakPassword: true, role: 'operator' });
    created.push((await User.findOne({ where: { username } }))!);
    console.log(`[seed] User created: ${username} / ${username}123`);
  }
  return created;
}
