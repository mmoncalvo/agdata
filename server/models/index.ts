import 'reflect-metadata';
import { InventoryItem } from './InventoryItem.js';
import { InventoryMovement } from './InventoryMovement.js';
import { SmartwayFaultReport } from './SmartwayFaultReport.js';
import { SmartwayReport } from './SmartwayReport.js';
import { User } from './User.js';

export { InventoryItem, InventoryMovement, SmartwayFaultReport, SmartwayReport, User };
export const models = [SmartwayReport, SmartwayFaultReport, User, InventoryItem, InventoryMovement];
