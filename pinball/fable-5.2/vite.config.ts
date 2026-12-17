import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
// @ts-ignore plain JS module shared with the production server
import { tablesHandler } from './server.mjs';

export default defineConfig({
  plugins: [react(), tailwind(), { name: 'tables', configureServer(s) { s.middlewares.use((req, res, next) => { if (!tablesHandler(req, res)) next(); }); } }],
  worker: { format: 'es' },
  build: { target: 'es2023', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
  server: { host: '127.0.0.1' },
  cacheDir: process.env.VITE_CACHE ?? 'node_modules/.vite',
});
