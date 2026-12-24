import 'reflect-metadata';
import { Sequelize } from 'sequelize-typescript';
import { config } from './config.js';
import { models } from './models/index.js';

const db = config.database;

export const sequelize =
  db.dialect === 'postgres'
    ? new Sequelize(db.url, {
        dialect: 'postgres',
        logging: false,
        models,
        define: { underscored: true },
        // Con TLS el certificado siempre se verifica (DATABASE_SSL_CA para una autoridad propia).
        dialectOptions: db.ssl ? { ssl: { require: true, rejectUnauthorized: true, ...(db.sslCa && { ca: db.sslCa }) } } : {},
      })
    : new Sequelize({ dialect: 'sqlite', storage: db.storage, logging: false, models, define: { underscored: true } });

/** Crea las tablas que falten. No modifica las que ya existen. */
export async function initDb(opts: { reset?: boolean } = {}) {
  await sequelize.authenticate();
  await sequelize.sync({ force: opts.reset ?? false });
}
