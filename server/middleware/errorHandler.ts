import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ValidationError } from 'sequelize';

export class HttpError extends Error {
  /** Mensajes por campo de un formulario, para mostrarlos junto a cada uno. */
  constructor(public status: number, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}

/** Express 4 no atrapa errores de handlers async: los pasa a errorHandler. */
export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}

export function notFound(_req: Request, res: Response) {
  res.status(404).json({ success: false, error: 'No encontrado' });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) return res.status(err.status).json({ success: false, error: err.message, ...(err.fields && { fields: err.fields }) });
  if (err instanceof ValidationError) return res.status(400).json({ success: false, error: 'Datos inválidos' });
  if (err instanceof SyntaxError) return res.status(400).json({ success: false, error: 'JSON inválido' });
  // Errores de body-parser y similares (cuerpo demasiado grande, codificación no admitida): traen su propio 4xx.
  const status = (err as { status?: unknown; expose?: unknown } | null)?.status;
  if (typeof status === 'number' && status >= 400 && status < 500 && (err as { expose?: unknown }).expose) {
    return res.status(status).json({ success: false, error: status === 413 ? 'El contenido es demasiado grande.' : 'Petición inválida' });
  }
  console.error(err);
  res.status(500).json({ success: false, error: 'Error interno' });
}
