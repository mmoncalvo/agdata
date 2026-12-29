import { AllowNull, AutoIncrement, Column, DataType, Default, HasMany, HasOne, Model, PrimaryKey, Table } from 'sequelize-typescript';
import type { MachineType } from '../../shared/machines.js';
import { MachinePhoto } from './MachinePhoto.js';
import { MachineSource } from './MachineSource.js';

/** Máquinas que administra la empresa. Los datos de otros sistemas nunca pisan esta tabla: se vinculan con MachineSource. */
@Table({
  tableName: 'machines',
  // Eliminar solo marca la fila (deletedAt), para conservar sus consumos. Su nombre queda libre.
  paranoid: true,
  indexes: [{ name: 'machines_live_name', unique: true, fields: ['name'], where: { deleted_at: null } }],
})
export class Machine extends Model {
  @PrimaryKey @AutoIncrement @Column(DataType.INTEGER) declare id: number;
  @AllowNull(false) @Column(DataType.STRING(120)) declare name: string;
  /** Vacío si se creó desde SmartWay y todavía no se completó. */
  @AllowNull(false) @Default('') @Column(DataType.STRING(20)) declare type: MachineType | '';
  @AllowNull(false) @Default('') @Column(DataType.STRING(60)) declare brand: string;
  // "model" ya es un nombre de Sequelize en las instancias.
  @AllowNull(false) @Default('') @Column({ type: DataType.STRING(60), field: 'model' }) declare modelName: string;
  @AllowNull(false) @Default('') @Column(DataType.STRING(60)) declare plate: string;
  @AllowNull(false) @Default('') @Column(DataType.STRING(500)) declare notes: string;
  /** Usuario que la eliminó. */
  @Column(DataType.STRING) declare deletedBy: string | null;
  @HasMany(() => MachineSource) declare sources?: MachineSource[];
  @HasOne(() => MachinePhoto) declare photo?: MachinePhoto | null;
}
