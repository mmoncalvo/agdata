// Cabeceras de seguridad (helmet). La Content Security Policy rige solo en producción: el servidor
// de desarrollo de Vite inyecta scripts inline para la recarga en caliente, y los tests no tienen HTML.
import crypto from 'node:crypto';
import type { RequestHandler } from 'express';
import helmet from 'helmet';
import { config } from '../config.js';

/** Hashes CSP de los scripts inline de una página (index.html aplica el modo de color antes de que cargue React). */
export function inlineScriptHashes(html: string): string[] {
  const hashes: string[] = [];
  for (const match of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
    hashes.push(`'sha256-${crypto.createHash('sha256').update(match[1], 'utf8').digest('base64')}'`);
  }
  return hashes;
}

export function securityHeaders({ scriptHashes = [] as string[] } = {}): RequestHandler {
  const { protocol } = new URL(config.appUrl);
  const https = protocol === 'https:';
  return helmet({
    contentSecurityPolicy: config.isProduction
      ? {
          useDefaults: false,
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", ...scriptHashes],
            // React y los componentes de la interfaz ponen estilos inline.
            styleSrc: ["'self'", "'unsafe-inline'"],
            // Fotos de las máquinas (blob:) y las dos capas de los mapas (src/components/vehicles/base-layers.tsx).
            imgSrc: ["'self'", 'data:', 'blob:', 'https://*.tile.openstreetmap.org', 'https://server.arcgisonline.com'],
            // Las fuentes se sirven desde el sitio (Fontsource), nunca desde Google.
            fontSrc: ["'self'", 'data:'],
            connectSrc: ["'self'"],
            objectSrc: ["'none'"],
            baseUri: ["'self'"],
            formAction: ["'self'"],
            frameAncestors: ["'none'"],
            // Solo con https: en un build de producción local por http rompería todos los recursos.
            ...(https ? { upgradeInsecureRequests: [] } : {}),
          },
        }
      : false,
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    strictTransportSecurity: config.isProduction && https ? { maxAge: 60 * 60 * 24 * 365, includeSubDomains: false } : false,
    xFrameOptions: { action: 'deny' },
  });
}

/** Funciones del navegador que el sitio nunca usa. */
export const permissionsPolicy: RequestHandler = (_req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()');
  next();
};
