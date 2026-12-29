// Datos iniciales. Usuario de una base sin cuentas: admin / admin en SQLite (desarrollo y demo). En Postgres la
// contraseña sale de ADMIN_PASSWORD: nunca una conocida en un sitio publicado.
// Operadores de ejemplo (red / red123, green / green123, blue / blue123): en Postgres la
// contraseña sale de DEMO_USERS_PASSWORD, por la misma razón. Al crearlos registran algunos movimientos de ejemplo.
// Inventario de ejemplo: igual en SQLite y en Postgres, solo si el inventario está vacío.
import { UniqueConstraintError } from 'sequelize';
import { config } from '../config.js';
import { InventoryItem, User } from '../models/index.js';
import { seedInventoryIfEmpty, seedOperatorMovements } from './seedInventory.js';
import { MIN_PASSWORD_LENGTH, saveUser } from './users.js';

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
  if (await User.count({ where: { role: 'operator' } })) return [];
  const shared = config.demoUsersPassword;
  if (!shared && config.database.dialect !== 'sqlite') {
    console.warn('[seed] Demo operators not created: set DEMO_USERS_PASSWORD and restart');
    return [];
  }
  if (shared && shared.length < MIN_PASSWORD_LENGTH) {
    console.warn(`[seed] Demo operators not created: DEMO_USERS_PASSWORD needs at least ${MIN_PASSWORD_LENGTH} characters`);
    return [];
  }

  const created: User[] = [];
  for (const username of DEMO_OPERATORS) {
    // Una cuenta que ya existe con ese nombre no se toca.
    if (await User.count({ where: { username } })) continue;
    await saveUser(username, shared || `${username}123`, { allowWeakPassword: !shared, role: 'operator' });
    created.push((await User.findOne({ where: { username } }))!);
    console.log(`[seed] User created: ${username} ${shared ? '(password from DEMO_USERS_PASSWORD)' : `/ ${username}123`}`);
  }
  return created;
}
