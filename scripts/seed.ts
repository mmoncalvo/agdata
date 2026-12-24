// Reinicia la base local: borra todas las tablas y carga los datos iniciales.
// Uso: npm run db:seed  (borra todos los datos). Solo SQLite, para no vaciar por error la base de producción.
import { config } from '../server/config.js';
import { initDb, sequelize } from '../server/db.js';
import { seedIfEmpty } from '../server/services/seed.js';

async function main() {
  if (config.database.dialect !== 'sqlite') throw new Error('db:seed borra todos los datos: solo funciona con SQLite.');
  await initDb({ reset: true });
  await seedIfEmpty();
}

main()
  .catch((err: Error) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
