import crypto from 'node:crypto';
import { AllowNull, Column, DataType, Default, DefaultScope, Model, PrimaryKey, Table, Unique } from 'sequelize-typescript';
import type { Role } from '../../shared/roles.js';

/** Personas que pueden entrar. Lo que puede hacer cada una depende de su rol; se crean con `npm run user`. */
@DefaultScope(() => ({ attributes: { exclude: ['passwordHash'] } }))
@Table({ tableName: 'users' })
export class User extends Model {
  @PrimaryKey @Default(() => crypto.randomUUID()) @Column(DataType.STRING) declare id: string;
  /** Siempre en minúsculas. */
  @AllowNull(false) @Unique @Column(DataType.STRING) declare username: string;
  @AllowNull(false) @Column(DataType.STRING) declare passwordHash: string;
  @AllowNull(false) @Default('operator') @Column(DataType.STRING(20)) declare role: Role;
  /** Sube al cambiar la contraseña o cerrar sesión: los tokens firmados con un valor anterior dejan de valer. */
  @AllowNull(false) @Default(0) @Column(DataType.INTEGER) declare tokenVersion: number;
}
