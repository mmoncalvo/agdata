import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(root, 'src'), '@shared': path.resolve(root, 'shared') },
    dedupe: ['react', 'react-dom'],
  },
  server: {
    // Los cambios del servidor los atiende tsx, que lo reinicia. Si Vite también los siguiera, recargaría la página
    // justo mientras el servidor está apagado y quedaría en blanco.
    watch: { ignored: ['**/database.sqlite*', path.join(root, 'server.ts'), ...['server', 'scripts', 'test'].map((dir) => path.join(root, dir, '**'))] },
    // En desarrollo Vite sirve los archivos del proyecto: estos tienen datos o credenciales.
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', 'database.sqlite*', path.join(root, 'data.ts'), path.join(root, 'data.sh')] },
  },
  build: { outDir: 'dist', emptyOutDir: true },
});
