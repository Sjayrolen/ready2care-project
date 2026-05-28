import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const previewHost = process.env.LOCUS_PREVIEW_HOST;
const apiProxyTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:4100';

export default defineConfig({
  root: resolve(__dirname, 'frontend'),
  plugins: [react()],
  server: {
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      '/api': apiProxyTarget,
    },
    hmr: previewHost
      ? {
          host: previewHost,
          clientPort: 443,
          protocol: 'wss',
        }
      : undefined,
  },
  build: {
    outDir: resolve(__dirname, 'frontend/dist'),
    emptyOutDir: true,
  },
});
