import type { Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { canManageItems, canManageMachines, canManageUsers } from '../../shared/roles.js';
import { config } from '../config.js';
import { User } from '../models/index.js';
import { asyncHandler, HttpError } from './errorHandler.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

interface TokenPayload {
  id: string;
  /** User.tokenVersion al firmar el token. */
  v: number;
}

/** Una sesión sin usar vence a los 7 días; abrir la web la renueva (GET /api/auth/me). */
const SESSION_DAYS = 7;

export function signToken(user: User): string {
  const payload: TokenPayload = { id: user.id, v: user.tokenVersion };
  return jwt.sign(payload, config.jwtSecret, { algorithm: 'HS256', expiresIn: `${SESSION_DAYS}d` });
}

/** Usuario del token, o un 401 si no hay token, venció o ya no vale. */
async function authenticate(token: string | undefined): Promise<User> {
  if (!token) throw new HttpError(401, 'Iniciá sesión para continuar.');

  const expired = new HttpError(401, 'Tu sesión venció, iniciá sesión de nuevo.');
  let payload: TokenPayload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }) as TokenPayload;
  } catch {
    throw expired;
  }

  // Un usuario eliminado o una contraseña cambiada cierran la sesión.
  const user = await User.findByPk(payload.id);
  if (!user || user.tokenVersion !== payload.v) throw expired;
  return user;
}

/** Exige el token Bearer y completa req.user. */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  req.user = await authenticate(req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]);
  next();
});

/** Exige un rol que pueda crear, editar y eliminar ítems. Va después de requireAuth. */
export const requireItemManager: RequestHandler = (req, _res, next) => {
  next(canManageItems(currentUser(req).role) ? undefined : new HttpError(403, 'Solo un administrador puede crear, editar o eliminar ítems.'));
};

/** Exige un rol que pueda crear, editar y eliminar máquinas. Va después de requireAuth. */
export const requireMachineManager: RequestHandler = (req, _res, next) => {
  next(canManageMachines(currentUser(req).role) ? undefined : new HttpError(403, 'Solo un administrador puede crear, editar o eliminar máquinas.'));
};

/** Exige un rol que pueda gestionar cuentas de usuario. Va después de requireAuth. */
export const requireUserManager: RequestHandler = (req, _res, next) => {
  next(canManageUsers(currentUser(req).role) ? undefined : new HttpError(403, 'Solo un administrador puede gestionar usuarios.'));
};

// EventSource no puede enviar la cabecera Authorization, y el token en la URL quedaría en los registros.
// Por eso el envío en vivo usa una cookie que JavaScript no puede leer y que solo viaja a esa ruta.
const STREAM_COOKIE = 'agdata_stream';
const streamCookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: config.appUrl.startsWith('https:'),
  path: '/api/smartway/stream',
} as const;

export function setStreamCookie(res: Response, token: string) {
  res.cookie(STREAM_COOKIE, token, { ...streamCookieOptions, maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000 });
}

export function clearStreamCookie(res: Response) {
  res.clearCookie(STREAM_COOKIE, streamCookieOptions);
}

/** Exige la cookie del envío en vivo. Devuelve cómo comprobar, con la conexión ya abierta, que la sesión sigue vigente. */
export async function authenticateStream(req: Request): Promise<() => Promise<boolean>> {
  const token = req.headers.cookie?.match(new RegExp(`(?:^|;\\s*)${STREAM_COOKIE}=([^;]+)`))?.[1];
  await authenticate(token);
  return () => authenticate(token).then(() => true, () => false);
}

/** Usuario de la sesión en una ruta protegida con requireAuth. */
export function currentUser(req: Request): User {
  if (!req.user) throw new HttpError(401, 'Iniciá sesión para continuar.');
  return req.user;
}
