import { AllowNull, AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript';
import { Machine } from './Machine.js';

/** Sistemas que informan sobre una máquina. Cada sistema nuevo es otro valor. */
export type Provider = 'smartway';

/**
 * Vínculo entre una máquina y su registro en otro sistema: uno por sistema, y cada registro externo en una sola máquina.
 * Si la máquina se elimina el vínculo queda, para que el sistema externo no la cree de nuevo.
 */
@Table({
  tableName: 'machine_sources',
  indexes: [
    { name: 'machine_sources_external', unique: true, fields: ['provider', 'external_id'] },
    { name: 'machine_sources_machine', unique: true, fields: ['machine_id', 'provider'] },
  ],
})
export class MachineSource extends Model {
  @PrimaryKey @AutoIncrement @Column(DataType.INTEGER) declare id: number;
  @AllowNull(false) @ForeignKey(() => Machine) @Column(DataType.INTEGER) declare machineId: number;
  @BelongsTo(() => Machine) declare machine?: Machine | null;
  @AllowNull(false) @Column(DataType.STRING(30)) declare provider: Provider;
  /** Id en el otro sistema. Texto, porque no todos usan números. */
  @AllowNull(false) @Column(DataType.STRING(100)) declare externalId: string;
  /** Último nombre que informó el otro sistema. */
  @AllowNull(false) @Column(DataType.STRING(255)) declare externalName: string;
}
