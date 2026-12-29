import { AllowNull, AutoIncrement, BelongsTo, Column, DataType, Default, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript';
import type { MovementType } from '../../shared/inventory.js';
import { InventoryItem } from './InventoryItem.js';
import { Machine } from './Machine.js';
import { User } from './User.js';

/** Entradas y salidas. No se editan ni se borran: un error se corrige con otro movimiento. */
@Table({ tableName: 'inventory_movements', updatedAt: false, indexes: [{ fields: ['item_id'] }, { fields: ['machine_id'] }] })
export class InventoryMovement extends Model {
  @PrimaryKey @AutoIncrement @Column(DataType.INTEGER) declare id: number;
  @AllowNull(false) @ForeignKey(() => InventoryItem) @Column(DataType.INTEGER) declare itemId: number;
  @BelongsTo(() => InventoryItem) declare item?: InventoryItem;
  @AllowNull(false) @Column(DataType.STRING(10)) declare type: MovementType;
  /** Siempre positiva: el signo lo da el tipo. */
  @AllowNull(false) @Column(DataType.DECIMAL(14, 3)) declare quantity: number | string;
  @AllowNull(false) @Column(DataType.DECIMAL(14, 3)) declare stockAfter: number | string;
  @AllowNull(false) @Default('') @Column(DataType.STRING(200)) declare note: string;
  /** Máquina donde se usó o, en una entrada, la que lo devolvió. */
  @ForeignKey(() => Machine) @Column(DataType.INTEGER) declare machineId: number | null;
  @BelongsTo(() => Machine) declare machine?: Machine | null;
  /** Salida que no es para ninguna máquina, dicho por quien la registró. */
  @AllowNull(false) @Default(false) @Column(DataType.BOOLEAN) declare generalUse: boolean;
  /** Cuenta que lo registró, o null si se eliminó. */
  @ForeignKey(() => User) @Column(DataType.STRING) declare userId: string | null;
  @BelongsTo(() => User, { onDelete: 'SET NULL' }) declare user?: User | null;
  /** Nombre de usuario en ese momento: el historial se conserva aunque se elimine la cuenta. */
  @AllowNull(false) @Column(DataType.STRING) declare username: string;
}
