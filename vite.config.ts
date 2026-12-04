import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { aircraftProxy } from './server/aircraftProxy.ts';

const REPO_BASE = '/taiwan-airspace-3d/';

export default defineConfig(({ command }) => ({
  base: command === 'build' ? REPO_BASE : '/',
  plugins: [
    react(),
    {
      name: 'aircraft-dev-proxy',
      configureServer(server) {
        server.middlewares.use('/api/aircraft', aircraftProxy());
      },
    },
  ],
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 5000,
  },
}));
