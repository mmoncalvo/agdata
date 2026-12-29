import 'reflect-metadata';
import { Transaction } from 'sequelize';
import { DataType, Sequelize } from 'sequelize-typescript';
import { config } from './config.js';
import { Machine, models } from './models/index.js';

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

/** El primer comando toma el bloqueo de escritura: en SQLite, sin esto, dos escrituras a la vez pueden fallar. */
export const inTransaction = <T>(work: (transaction: Transaction) => Promise<T>) =>
  sequelize.transaction({ type: Transaction.TYPES.IMMEDIATE }, work);

/** Crea las tablas que falten y agrega a las que ya existen las columnas nuevas, sin perder datos. */
export async function initDb(opts: { reset?: boolean } = {}) {
  await sequelize.authenticate();
  if (!opts.reset) {
    // inventory_movements.machine_id la referencia: tiene que existir antes de agregar esa columna.
    await Machine.sync();
    await addMissingColumns();
  }
  await sequelize.sync({ force: opts.reset ?? false });
}

/** sync() no modifica las tablas existentes: las columnas agregadas después de la primera versión van acá. */
async function addMissingColumns() {
  const schema = sequelize.getQueryInterface();
  await sequelize.transaction(async (transaction) => {
    const lacks = async (table: string, column: string) =>
      (await schema.tableExists(table, { transaction })) && !(column in (await schema.describeTable(table, { transaction } as object)));

    if (await lacks('users', 'role')) {
      await schema.addColumn('users', 'role', { type: DataType.STRING(20), allowNull: false, defaultValue: 'operator' }, { transaction });
      // Antes de los roles todas las cuentas podían todo: conservan sus permisos.
      await sequelize.query("UPDATE users SET role = 'admin'", { transaction });
    }
    if (await lacks('inventory_movements', 'user_id')) {
      const references = { model: 'users', key: 'id' };
      await schema.addColumn('inventory_movements', 'user_id', { type: DataType.STRING, references, onDelete: 'SET NULL', onUpdate: 'CASCADE' }, { transaction });
      await sequelize.query(
        'UPDATE inventory_movements SET user_id = (SELECT users.id FROM users WHERE users.username = inventory_movements.username)',
        { transaction },
      );
    }
    if (await lacks('inventory_movements', 'machine_id')) {
      const references = { model: 'machines', key: 'id' };
      await schema.addColumn('inventory_movements', 'machine_id', { type: DataType.INTEGER, references }, { transaction });
      await schema.addColumn('inventory_movements', 'general_use', { type: DataType.BOOLEAN, allowNull: false, defaultValue: false }, { transaction });
    }
    if (await lacks('inventory_items', 'deleted_at')) {
      await schema.addColumn('inventory_items', 'deleted_at', { type: DataType.DATE }, { transaction });
      await schema.addColumn('inventory_items', 'deleted_by', { type: DataType.STRING }, { transaction });
      // Contaba también los eliminados: sync() crea el que lo reemplaza.
      await sequelize.query('DROP INDEX IF EXISTS inventory_items_name_location', { transaction });
    }
  });
}
