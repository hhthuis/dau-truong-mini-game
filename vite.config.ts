import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, rootDir, 'GAME_'), ...process.env };
  const webPort = Number(env.GAME_DEV_PORT || 5173);
  if (!Number.isInteger(webPort) || webPort < 1 || webPort > 65535) throw new Error('GAME_DEV_PORT phải từ 1 đến 65535.');
  const apiTarget = `http://127.0.0.1:${env.GAME_PORT || 3001}`;
  return {
  root: path.resolve(rootDir, 'apps/web'),
  // Serve only the Tangram source game; the legacy public assets are excluded.
  publicDir: path.resolve(rootDir, 'apps/web/public/tangram-source'),
  plugins: [react()],
  resolve: {
    alias: {
      '@game/protocol': path.resolve(rootDir, 'packages/protocol/src/index.ts'),
      '@game/game-rules': path.resolve(rootDir, 'packages/game-rules/src/index.ts'),
    },
  },
  build: {
    outDir: path.resolve(rootDir, 'dist'),
    emptyOutDir: true,
  },
  server: {
    port: webPort,
    host: true,
    strictPort: true,
    allowedHosts: ['laptop-concrete-goon.ngrok-free.dev', '5dc8-14-187-208-167.ngrok-free.app', '.ngrok-free.app', '.ngrok-free.dev'],
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
      '/socket.io': {
        target: apiTarget,
        ws: true,
      },
    },
  },
  };
});
