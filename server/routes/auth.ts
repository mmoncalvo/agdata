import bcrypt from 'bcryptjs';
import { Router, type Request, type Response } from 'express';
import { validateAccount, type AccountErrors } from '../../shared/account.js';
import type { Session } from '../../shared/types.js';
import { config } from '../config.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { limitFailures } from '../middleware/rateLimit.js';
import { clearStreamCookie, currentUser, requireAuth, setStreamCookie, signToken } from '../middleware/requireAuth.js';
import { User } from '../models/index.js';
import { ok } from '../services/response.js';
import { BCRYPT_COST, checkCredentials, normalizeUsername } from '../services/users.js';

export const authRoutes = Router();
// Las respuestas llevan tokens: nunca se guardan en la caché del navegador ni de un proxy.
authRoutes.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

/** Sesión con un token nuevo. También renueva la cookie del envío en vivo de /vehicles. */
function startSession(res: Response, user: User): Session {
  const token = signToken(user);
  setStreamCookie(res, token);
  return { token, user: { id: user.id, username: user.username, role: user.role } };
}

const limit = { windowMs: 15 * 60 * 1000, message: 'Demasiados intentos. Probá de nuevo en 15 minutos.' };
const usernameOf = (req: Request) => (typeof req.body?.username === 'string' ? normalizeUsername(req.body.username).slice(0, 100) : '');
const limits = [
  limitFailures({ ...limit, max: config.loginRateLimit.perIp }),
  limitFailures({ ...limit, max: config.loginRateLimit.perUserIp, key: (req) => `${usernameOf(req)}:${req.ip}` }),
  limitFailures({ ...limit, max: config.loginRateLimit.perUsername, key: usernameOf }),
];

authRoutes.post('/login', limits, asyncHandler(async (req, res) => {
  const { username, password } = (req.body ?? {}) as Record<string, unknown>;
  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
    throw new HttpError(400, 'Completá usuario y contraseña.');
  }
  const user = await checkCredentials(username, password);
  if (!user) throw new HttpError(401, 'Usuario o contraseña incorrectos.');
  ok(res, startSession(res, user));
}));

// Al abrir la web se renueva el token: una sesión que se usa no vence, una abandonada sí.
authRoutes.get('/me', requireAuth, (req, res) => ok(res, startSession(res, currentUser(req))));

// Cerrar sesión invalida el token en el servidor, y con él las sesiones de ese usuario en otros dispositivos.
authRoutes.post('/logout', requireAuth, asyncHandler(async (req, res) => {
  await User.increment('tokenVersion', { where: { id: currentUser(req).id } });
  clearStreamCookie(res);
  ok(res, null);
}));

// Editar la propia cuenta: usuario y, si se cambia, contraseña con la actual. Límite por usuario.
const accountLimit = limitFailures({ ...limit, max: config.loginRateLimit.perUsername, key: (req) => `me:${currentUser(req).id}` });
const text = (value: unknown) => (typeof value === 'string' ? value : '');

authRoutes.put('/me', requireAuth, accountLimit, asyncHandler(async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const input = {
    username: text(body.username).trim(),
    currentPassword: text(body.currentPassword),
    password: text(body.password),
    confirmPassword: text(body.confirmPassword),
  };
  const user = await User.unscoped().findByPk(currentUser(req).id);
  if (!user) throw new HttpError(404, 'El usuario ya no existe.');

  const errors: AccountErrors = validateAccount(input);
  if (input.password && !errors.currentPassword && !(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
    errors.currentPassword = 'Incorrecta';
  }
  if (!errors.username && input.username !== user.username && (await User.findOne({ where: { username: input.username } }))) {
    errors.username = 'Ya existe';
  }
  if (Object.keys(errors).length) throw new HttpError(400, 'Revisá los campos marcados.', errors as Record<string, string>);

  const passwordChanged = !!input.password;
  await user.update({
    username: input.username,
    ...(passwordChanged && { passwordHash: await bcrypt.hash(input.password, BCRYPT_COST), tokenVersion: user.tokenVersion + 1 }),
  });
  // Con contraseña nueva se cierran las sesiones en otros dispositivos; esta recibe un token nuevo.
  ok(res, { ...startSession(res, user), passwordChanged });
}));
