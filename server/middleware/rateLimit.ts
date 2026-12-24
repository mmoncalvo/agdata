import type { NextFunction, Request, Response } from 'express';

interface RateLimitOptions {
  windowMs: number;
  max: number;
  message: string;
  /** Qué se cuenta junto. Por defecto, la IP del cliente. */
  key?: (req: Request) => string;
}

/**
 * Límite de intentos fallidos en memoria. Alcanza para un solo proceso.
 * Se cuentan al llegar y se descuentan los que salen bien: si se contaran al terminar, muchas
 * peticiones simultáneas pasarían todas antes de que el contador suba.
 */
export function limitFailures({ windowMs, max, message, key = (req) => req.ip ?? 'unknown' }: RateLimitOptions) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  let lastSweep = 0;

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    // Cada tanto se borran las entradas vencidas, para que el mapa no crezca sin límite.
    if (hits.size > 10_000 && now - lastSweep > 60_000) {
      lastSweep = now;
      for (const [id, entry] of hits) if (entry.resetAt < now) hits.delete(id);
    }

    const id = key(req);
    let entry = hits.get(id);
    if (!entry || entry.resetAt < now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(id, entry);
    }
    if (entry.count >= max) return res.status(429).json({ success: false, error: message });

    const counted = entry;
    counted.count += 1;
    res.on('finish', () => {
      if (res.statusCode < 400 && counted.count > 0) counted.count -= 1;
    });
    next();
  };
}
