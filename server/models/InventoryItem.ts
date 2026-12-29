import { AllowNull, AutoIncrement, Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';
import type { ItemType } from '../../shared/inventory.js';

/** Insumos y repuestos: un ítem por producto y depósito. */
@Table({
  tableName: 'inventory_items',
  // Eliminar solo marca la fila (deletedAt), para conservar el historial. Las consultas la ignoran, y su nombre queda libre.
  paranoid: true,
  indexes: [{ name: 'inventory_items_live_name_location', unique: true, fields: ['name', 'location'], where: { deleted_at: null } }],
})
export class InventoryItem extends Model {
  @PrimaryKey @AutoIncrement @Column(DataType.INTEGER) declare id: number;
  @AllowNull(false) @Column(DataType.STRING(120)) declare name: string;
  @AllowNull(false) @Column(DataType.STRING(20)) declare type: ItemType;
  @AllowNull(false) @Default('') @Column(DataType.STRING(60)) declare category: string;
  @AllowNull(false) @Column(DataType.STRING(20)) declare unit: string;
  /** Depósito, o vacío. */
  @AllowNull(false) @Default('') @Column(DataType.STRING(60)) declare location: string;
  // Postgres devuelve los DECIMAL como texto: se convierten con Number() al armar la respuesta.
  /** Solo lo cambia registerMovement, junto con el movimiento que lo explica. */
  @AllowNull(false) @Default(0) @Column(DataType.DECIMAL(14, 3)) declare stock: number | string;
  @AllowNull(false) @Default(0) @Column(DataType.DECIMAL(14, 3)) declare minStock: number | string;
  /** Usuario que lo eliminó. */
  @Column(DataType.STRING) declare deletedBy: string | null;
}
