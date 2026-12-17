import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

// In `vite dev`, serve ./tables the same way server.mjs does in production.
function tablesPlugin() {
  return {
    name: 'serve-tables',
    configureServer(server: any) {
      server.middlewares.use('/tables', (req: any, res: any, next: any) => {
        const dir = path.resolve(import.meta.dirname, 'tables');
        const url = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\//, '');
        res.setHeader('content-type', 'application/json');
        if (url === 'index.json') {
          res.end(JSON.stringify(fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()));
        } else if (/^[\w.-]+\.json$/.test(url) && fs.existsSync(path.join(dir, url))) {
          res.end(fs.readFileSync(path.join(dir, url)));
        } else next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), tablesPlugin()],
  build: { target: 'es2023', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
});
