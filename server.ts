// Punto de entrada: Express sirve la API en /api y la web en el mismo puerto.
// En desarrollo monta Vite como middleware; en producción sirve dist/.
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
import express from 'express';
import { config } from './server/config.js';
import { initDb } from './server/db.js';
import { createApp } from './server/app.js';
import { inlineScriptHashes } from './server/middleware/security.js';
import { seedIfEmpty } from './server/services/seed.js';
import { startSmartwayPolling } from './server/services/smartwayLive.js';

const root = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  await initDb();
  await seedIfEmpty();
  const dist = path.join(root, 'dist');
  const html = config.isProduction ? await fs.readFile(path.join(dist, 'index.html'), 'utf8') : '';
  const app = createApp({ scriptHashes: inlineScriptHashes(html) });
  const server = http.createServer(app);

  if (config.isProduction) {
    app.use(express.static(dist, { index: false }));
    app.get(/^(?!\/api(\/|$)).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  } else {
    const { createServer: createViteServer } = await import('vite');
    // La recarga en caliente usa el mismo puerto que la web.
    const vite = await createViteServer({ server: { middlewareMode: true, hmr: { server } }, appType: 'spa' });
    app.use(vite.middlewares);
  }

  server.listen(config.port, config.host, () => {
    console.log(`agdata listening on http://localhost:${config.port}`);
    startSmartwayPolling();
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
