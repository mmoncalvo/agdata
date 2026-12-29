import 'reflect-metadata';
import { InventoryItem } from './InventoryItem.js';
import { InventoryMovement } from './InventoryMovement.js';
import { Machine } from './Machine.js';
import { MachinePhoto } from './MachinePhoto.js';
import { MachineSource } from './MachineSource.js';
import { SmartwayFaultReport } from './SmartwayFaultReport.js';
import { SmartwayReport } from './SmartwayReport.js';
import { User } from './User.js';

export { InventoryItem, InventoryMovement, Machine, MachinePhoto, MachineSource, SmartwayFaultReport, SmartwayReport, User };
export const models = [SmartwayReport, SmartwayFaultReport, User, Machine, MachineSource, MachinePhoto, InventoryItem, InventoryMovement];
