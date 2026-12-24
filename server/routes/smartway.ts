import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { authenticateStream } from '../middleware/requireAuth.js';
import { ok } from '../services/response.js';
import { getSmartwayFaults, getSmartwayVehicles } from '../services/smartway.js';
import { refreshSmartway, streamSmartway } from '../services/smartwayLive.js';

export const smartwayRoutes = Router();

smartwayRoutes.get('/', asyncHandler(async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  ok(res, await getSmartwayVehicles());
}));

smartwayRoutes.get('/faults', asyncHandler(async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  ok(res, await getSmartwayFaults());
}));

// Botón Actualizar: consulta ahora y el resultado llega a todos los clientes conectados.
smartwayRoutes.post('/refresh', asyncHandler(async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  ok(res, await refreshSmartway());
}));

/** GET /api/smartway/stream: los datos en vivo, por Server-Sent Events. */
export const smartwayStream = asyncHandler(async (req, res) => {
  streamSmartway(res, await authenticateStream(req));
});
