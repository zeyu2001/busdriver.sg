import { defineConfig } from 'vite';
// hmr is off on purpose: many agents edit at once, and a reload in the middle of a robot test ruins the run.
export default defineConfig({
  base: './',
  server: { host: 'localhost', port: 5180, strictPort: true, hmr: false },
  preview: { host: 'localhost', port: 5181, strictPort: true },
  build: { target: 'es2022', outDir: 'dist', assetsInlineLimit: 2048, chunkSizeWarningLimit: 2500 },
  worker: { format: 'es' },
});
