// Cliente de la API. Desarma { success, data } y lanza ApiError con el mensaje para el usuario.
import type { ApiResponse } from '@shared/types';
import { toast } from '@/lib/toast';

const TOKEN_KEY = 'agdata.token';

export class ApiError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* almacenamiento no disponible */
  }
}

let onUnauthorized: (() => void) | null = null;

/** Se llama cuando una petición con sesión recibe un 401, por ejemplo una sesión vencida. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

/** Una petición a la API con la sesión. Un Blob se envía tal cual; cualquier otro cuerpo, como JSON. */
async function send(path: string, { method = 'GET', body }: { method?: string; body?: unknown }): Promise<Response> {
  const token = getToken();
  const type = body instanceof Blob ? body.type : 'application/json';
  try {
    return await fetch(`/api${path}`, {
      method,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body !== undefined && { 'Content-Type': type }) },
      body: body === undefined || body instanceof Blob ? body : JSON.stringify(body),
    });
  } catch {
    if (method !== 'GET') toast.error('No pudimos conectarnos', { description: 'Revisá tu conexión e intentá de nuevo.' });
    throw new ApiError(0, 'No pudimos conectarnos. Revisá tu conexión e intentá de nuevo.');
  }
}

/** Un archivo de la API. Una etiqueta <img> no puede enviar la sesión, así que las fotos se piden con esto. */
export async function apiBlob(path: string): Promise<Blob> {
  const res = await send(path, {});
  if (!res.ok) throw new ApiError(res.status, 'No pudimos cargar el archivo.');
  return res.blob();
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = getToken();
  const isMutation = (options.method ?? 'GET') !== 'GET';
  const res = await send(path, options);
  const json = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!json) {
    if (isMutation) toast.error('Algo salió mal', { description: 'Intentá de nuevo.' });
    throw new ApiError(res.status, 'Algo salió mal. Intentá de nuevo.');
  }
  if (!json.success) {
    // Si mientras tanto se inició otra sesión, este 401 es de la anterior.
    if (res.status === 401 && token && token === getToken()) onUnauthorized?.();
    // Los errores de validación (con campos) se muestran inline en el formulario, no como toast.
    if (isMutation && res.status !== 401 && !json.fields) toast.error(json.error);
    throw new ApiError(res.status, json.error, json.fields);
  }
  return json.data;
}
