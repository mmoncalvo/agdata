import { AllowNull, AutoIncrement, BelongsTo, Column, DataType, Default, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript';
import type { MovementType } from '../../shared/inventory.js';
import { InventoryItem } from './InventoryItem.js';
import { User } from './User.js';

/** Entradas y salidas. No se editan: un error se corrige con otro movimiento. Solo se borran junto con su ítem. */
@Table({ tableName: 'inventory_movements', updatedAt: false, indexes: [{ fields: ['item_id'] }] })
export class InventoryMovement extends Model {
  @PrimaryKey @AutoIncrement @Column(DataType.INTEGER) declare id: number;
  @AllowNull(false) @ForeignKey(() => InventoryItem) @Column(DataType.INTEGER) declare itemId: number;
  @AllowNull(false) @Column(DataType.STRING(10)) declare type: MovementType;
  /** Siempre positiva: el signo lo da el tipo. */
  @AllowNull(false) @Column(DataType.DECIMAL(14, 3)) declare quantity: number | string;
  @AllowNull(false) @Column(DataType.DECIMAL(14, 3)) declare stockAfter: number | string;
  @AllowNull(false) @Default('') @Column(DataType.STRING(200)) declare note: string;
  /** Cuenta que lo registró, o null si se eliminó. */
  @ForeignKey(() => User) @Column(DataType.STRING) declare userId: string | null;
  @BelongsTo(() => User, { onDelete: 'SET NULL' }) declare user?: User | null;
  /** Nombre de usuario en ese momento: el historial se conserva aunque se elimine la cuenta. */
  @AllowNull(false) @Column(DataType.STRING) declare username: string;
}
