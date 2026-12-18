import { defineConfig } from 'vite';
import { resolve } from 'path';
import { readdirSync, existsSync } from 'fs';

// Extra dev/test pages (dev/*.html) are only included when DEV_PAGES=1.
const inputs: Record<string, string> = { main: resolve(__dirname, 'index.html') };
if (process.env.DEV_PAGES && existsSync(resolve(__dirname, 'dev'))) {
  for (const f of readdirSync(resolve(__dirname, 'dev'))) {
    if (f.endsWith('.html')) inputs[f.replace('.html', '')] = resolve(__dirname, 'dev', f);
  }
}

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 4000,
    rollupOptions: { input: inputs },
  },
  server: { host: '127.0.0.1' },
});
