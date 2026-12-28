// Datos iniciales. Usuario de una base sin cuentas: admin / admin en SQLite (desarrollo y demo). En Postgres la
// contraseña sale de ADMIN_PASSWORD: nunca una conocida en un sitio publicado.
// Inventario de ejemplo: en SQLite siempre; en Postgres solo con SEED_DEMO_INVENTORY=true, para no mezclar datos
// inventados con los reales sin querer.
import { config } from '../config.js';
import { User } from '../models/index.js';
import { seedInventoryIfEmpty } from './seedInventory.js';
import { saveUser } from './users.js';

const USERNAME = 'admin';
const DEMO_PASSWORD = 'admin';

/** Carga los datos iniciales que falten. Cada parte se carga solo si su tabla está vacía. */
export async function seedIfEmpty() {
  await seedUser();
  if (config.database.dialect !== 'sqlite' && !config.seedDemoInventory) return;
  const items = await seedInventoryIfEmpty(USERNAME);
  if (items) console.log(`[seed] Inventory created: ${items} demo items`);
}

async function seedUser() {
  if (await User.count()) return;

  if (config.adminPassword) {
    await saveUser(USERNAME, config.adminPassword);
    console.log(`[seed] User created: ${USERNAME} (password from ADMIN_PASSWORD)`);
  } else if (config.database.dialect === 'sqlite') {
    await saveUser(USERNAME, DEMO_PASSWORD, { allowWeakPassword: true });
    console.log(`[seed] User created: ${USERNAME} / ${DEMO_PASSWORD}`);
  } else {
    console.warn('[seed] There are no users: set ADMIN_PASSWORD and restart, or run npm run user -- set <username>');
  }
}
