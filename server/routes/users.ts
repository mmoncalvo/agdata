import { Router } from 'express';
import type { Role } from '../../shared/roles.js';
import { validateManagedUser, type ManagedUserInput } from '../../shared/users.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { currentUser, requireUserManager } from '../middleware/requireAuth.js';
import { createManagedUser, deleteManagedUser, listUsers, updateManagedUser } from '../services/users.js';
import { bodyOf, reject, text } from '../services/request.js';
import { ok } from '../services/response.js';

export const userRoutes = Router();
// Datos de cuentas: nunca se guardan en la caché del navegador ni de un proxy.
userRoutes.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
// Gestionar cuentas es solo de administradores.
userRoutes.use(requireUserManager);

function inputOf(body: Record<string, unknown>): ManagedUserInput {
  return {
    username: text(body.username),
    role: text(body.role) as Role,
    // La contraseña no se recorta: un espacio puede ser intencional.
    password: typeof body.password === 'string' ? body.password : '',
    confirmPassword: typeof body.confirmPassword === 'string' ? body.confirmPassword : '',
  };
}

userRoutes.get('/', asyncHandler(async (_req, res) => ok(res, await listUsers())));

userRoutes.post('/', asyncHandler(async (req, res) => {
  const input = inputOf(bodyOf(req));
  reject(validateManagedUser(input, true));
  ok(res, await createManagedUser(input), 201);
}));

userRoutes.put('/:id', asyncHandler(async (req, res) => {
  const input = inputOf(bodyOf(req));
  reject(validateManagedUser(input, false));
  ok(res, await updateManagedUser(req.params.id, input, currentUser(req)));
}));

userRoutes.delete('/:id', asyncHandler(async (req, res) => {
  await deleteManagedUser(req.params.id, currentUser(req));
  ok(res, null);
}));