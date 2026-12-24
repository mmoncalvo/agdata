import crypto from 'node:crypto';
import { AllowNull, Column, DataType, Default, DefaultScope, Model, PrimaryKey, Table, Unique } from 'sequelize-typescript';

/** Personas que pueden ver los datos. Todas tienen los mismos permisos; se crean con `npm run user`. */
@DefaultScope(() => ({ attributes: { exclude: ['passwordHash'] } }))
@Table({ tableName: 'users' })
export class User extends Model {
  @PrimaryKey @Default(() => crypto.randomUUID()) @Column(DataType.STRING) declare id: string;
  /** Siempre en minúsculas. */
  @AllowNull(false) @Unique @Column(DataType.STRING) declare username: string;
  @AllowNull(false) @Column(DataType.STRING) declare passwordHash: string;
  /** Sube al cambiar la contraseña o cerrar sesión: los tokens firmados con un valor anterior dejan de valer. */
  @AllowNull(false) @Default(0) @Column(DataType.INTEGER) declare tokenVersion: number;
}
