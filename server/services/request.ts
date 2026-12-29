// Lectura de lo que llega en una petición. Nada de lo que envía el cliente tiene un tipo garantizado.
import type { Request } from 'express';
import { HttpError } from '../middleware/errorHandler.js';

export const bodyOf = (req: Request) => (req.body ?? {}) as Record<string, unknown>;
export const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
export const number = (value: unknown) => (typeof value === 'number' ? value : NaN);

/** Responde 400 con un mensaje por campo, si hay alguno. */
export function reject(errors: Record<string, string | undefined>) {
  const fields = Object.fromEntries(Object.entries(errors).filter((entry): entry is [string, string] => !!entry[1]));
  if (Object.keys(fields).length) throw new HttpError(400, 'Revisá los campos marcados.', fields);
}
