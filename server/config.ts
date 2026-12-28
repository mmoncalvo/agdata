// Único lugar que lee el .env.
import os from 'node:os';
import path from 'node:path';
import dotenv from 'dotenv';

const isTest = process.env.NODE_ENV === 'test' || !!process.env.VITEST;
if (!isTest) dotenv.config({ quiet: true });
const isProduction = process.env.NODE_ENV === 'production';

// ------------------------------------------------------------------ base de datos
// Desarrollo: SQLite en ./database.sqlite, que se crea solo. Producción: exige una DATABASE_URL
// de Postgres. Los tests usan un SQLite temporal.
const POSTGRES_URL = /^postgres(ql)?:\/\//i;

type DatabaseConfig = { dialect: 'postgres'; url: string; ssl: boolean; sslCa?: string } | { dialect: 'sqlite'; storage: string };

function database(): DatabaseConfig {
  if (isTest) return { dialect: 'sqlite', storage: path.join(os.tmpdir(), `agdata-test-${process.pid}.sqlite`) };
  const url = process.env.DATABASE_URL?.trim();
  if (url && POSTGRES_URL.test(url)) {
    return { dialect: 'postgres', url, ssl: process.env.DATABASE_SSL === 'true', sslCa: process.env.DATABASE_SSL_CA?.replace(/\\n/g, '\n') };
  }
  if (isProduction) throw new Error('[config] Missing DATABASE_URL in production: set the Postgres connection string (postgres://...)');
  if (url) console.warn('[config] DATABASE_URL is not a Postgres URL: using local SQLite');
  return { dialect: 'sqlite', storage: path.resolve('database.sqlite') };
}

const appUrl = (process.env.APP_URL?.trim() || 'http://localhost:3000').replace(/\/$/, '');


// Firma las sesiones: quien lo conozca puede entrar como cualquier usuario.
const jwtSecret = process.env.JWT_SECRET?.trim() ?? '';
if (isProduction && jwtSecret.length < 32) throw new Error('[config] JWT_SECRET must have at least 32 characters in production');

export const config = {
  isProduction,
  isTest,
  port: Number(process.env.PORT || 3000),
  /** En desarrollo solo escucha en esta computadora; HOST=0.0.0.0 para probar desde otro dispositivo de la red. */
  host: process.env.HOST?.trim() || (isProduction ? '0.0.0.0' : '127.0.0.1'),
  database: database(),
  /** Dirección pública del sitio; en producción, el único origen que puede llamar a la API. */
  appUrl,
  jwtSecret: jwtSecret || 'dev-secret-cambiar',
  /** Contraseña del usuario admin que se crea en una base sin cuentas. Sin ella: admin en SQLite, ninguno en Postgres. */
  adminPassword: process.env.ADMIN_PASSWORD ?? '',
  /** Carga el inventario de ejemplo también en Postgres, si está vacío. En SQLite se carga siempre. */
  seedDemoInventory: process.env.SEED_DEMO_INVENTORY?.trim().toLowerCase() === 'true',
  /**
   * Ingresos fallidos cada 15 minutos: por IP, por usuario desde una misma IP y por usuario en total (ataque
   * desde muchas IP), este más alto para que nadie pueda dejar afuera a otro con pocos intentos.
   */
  loginRateLimit: { perIp: isTest ? 1000 : 20, perUserIp: isTest ? 5 : 10, perUsername: 100 },
  smartwayLogin: {
    username: process.env.SMARTWAY_USERNAME?.trim() ?? '',
    password: process.env.SMARTWAY_PASSWORD ?? '',
  },
  smartway: {
    url: 'https://backend.smartwaypanel.com/api/travel/last_report/',
    dtcsUrl: 'https://backend.smartwaypanel.com/api/travel/last_report/last_dtcs',
    /** Vehículos de la cuenta. */
    vehiclesUrl: 'https://backend.smartwaypanel.com/api/vehicles/list/',
  },
};
