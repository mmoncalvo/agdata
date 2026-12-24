// Cliente de la API. Desarma { success, data } y lanza ApiError con el mensaje para el usuario.
import type { ApiResponse } from '@shared/types';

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

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(options.body !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'No pudimos conectarnos. Revisá tu conexión e intentá de nuevo.');
  }
  const json = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!json) throw new ApiError(res.status, 'Algo salió mal. Intentá de nuevo.');
  if (!json.success) {
    // Si mientras tanto se inició otra sesión, este 401 es de la anterior.
    if (res.status === 401 && token && token === getToken()) onUnauthorized?.();
    throw new ApiError(res.status, json.error, json.fields);
  }
  return json.data;
}
