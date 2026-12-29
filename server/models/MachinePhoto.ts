import { AllowNull, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript';
import { Machine } from './Machine.js';

/**
 * Foto de cada máquina, en la base porque el disco del hosting se pierde en cada despliegue.
 * En tabla aparte: los listados no cargan las imágenes.
 */
@Table({ tableName: 'machine_photos' })
export class MachinePhoto extends Model {
  @PrimaryKey @ForeignKey(() => Machine) @Column(DataType.INTEGER) declare machineId: number;
  @AllowNull(false) @Column(DataType.STRING(20)) declare mime: string;
  @AllowNull(false) @Column(DataType.BLOB) declare data: Buffer;
}
