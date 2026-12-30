import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { ok } from '../services/response.js';
import { authRoutes } from './auth.js';
import { inventoryRoutes } from './inventory.js';
import { machineRoutes } from './machines.js';
import { smartwayRoutes, smartwayStream } from './smartway.js';
import { userRoutes } from './users.js';

export const apiRoutes = Router();
apiRoutes.get('/health', (_req, res) => ok(res, { status: 'ok' }));
apiRoutes.use('/auth', authRoutes);
// Se autentica con su propia cookie, porque EventSource no envía el token.
apiRoutes.get('/smartway/stream', smartwayStream);
// Todo lo que sigue exige sesión: las rutas nuevas con datos van debajo de esta línea.
apiRoutes.use(requireAuth);
apiRoutes.use('/smartway', smartwayRoutes);
apiRoutes.use('/inventory', inventoryRoutes);
apiRoutes.use('/machines', machineRoutes);
apiRoutes.use('/users', userRoutes);
