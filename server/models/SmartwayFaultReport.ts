import { AllowNull, AutoIncrement, Column, DataType, Model, PrimaryKey, Table } from 'sequelize-typescript';
import type { RawDtcVehicle } from '../services/smartwayReport.js';

/** Cada respuesta distinta de SmartWay con fallas. La más nueva se muestra cuando SmartWay no responde. */
@Table({ tableName: 'smartway_fault_reports' })
export class SmartwayFaultReport extends Model {
  @PrimaryKey @AutoIncrement @Column(DataType.INTEGER) declare id: number;
  /** Vehículos consultados, separados por comas. */
  @AllowNull(false) @Column(DataType.TEXT) declare vehicleIds: string;
  /** Respuesta de SmartWay (last_dtcs) tal como llegó. */
  @AllowNull(false) @Column(DataType.JSON) declare payload: RawDtcVehicle[];
  /** Última vez que SmartWay devolvió esta respuesta. */
  @AllowNull(false) @Column(DataType.DATE) declare fetchedAt: Date;
}
