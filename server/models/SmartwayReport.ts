import { AllowNull, AutoIncrement, Column, DataType, Model, PrimaryKey, Table } from 'sequelize-typescript';
import type { RawVehicle } from '../services/smartwayReport.js';

/** Cada respuesta distinta de SmartWay. La más nueva se muestra cuando SmartWay no responde. */
@Table({ tableName: 'smartway_reports' })
export class SmartwayReport extends Model {
  @PrimaryKey @AutoIncrement @Column(DataType.INTEGER) declare id: number;
  /** Vehículos consultados, separados por comas. */
  @AllowNull(false) @Column(DataType.TEXT) declare vehicleIds: string;
  /** Respuesta de SmartWay tal como llegó. */
  @AllowNull(false) @Column(DataType.JSON) declare payload: RawVehicle[];
  /** Última vez que SmartWay devolvió esta respuesta. */
  @AllowNull(false) @Column(DataType.DATE) declare fetchedAt: Date;
}
