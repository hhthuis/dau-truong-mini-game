import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { io } from 'socket.io-client';
import { startNode, stopProcess } from './processes.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const data = await mkdtemp(path.join(os.tmpdir(), 'game-e2e-'));
const hostSecret = randomBytes(32).toString('hex');
let backend;
let frontend;
let verifier;
let stopping = false;
async function cleanup() {
  if (stopping) return;
  stopping = true;
  if (verifier) await stopProcess(verifier);
  await frontend?.close();
  if (backend) await stopProcess(backend);
  await rm(data, { recursive: true, force: true });
}
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    void cleanup().then(() => {
      process.exitCode = 1;
    });
  });
try {
  // Start the frontend first to know the exact allowed origin for the backend.
  frontend = await createViteServer({
    configFile: path.join(root, 'vite.config.ts'),
    server: { host: '127.0.0.1', port: 0, open: false },
  });
  await frontend.listen();
  const address = frontend.httpServer.address();
  const webUrl = `http://127.0.0.1:${address.port}`;
  backend = startNode(['--import', 'tsx', 'apps/server/src/index.ts'], {
    cwd: root,
    env: {
      ...process.env,
      GAME_ENV_FILE: 'none',
      GAME_ENV: 'test',
      GAME_HOST: '127.0.0.1',
      GAME_PORT: '0',
      GAME_DATA_DIR: data,
      GAME_WEB_ORIGIN: webUrl,
      GAME_HOST_SECRET: hostSecret,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  backend.stderr.pipe(process.stderr);
  const port = await new Promise((resolve, reject) => {
    let output = '';
    const timer = setTimeout(
      () => reject(new Error('Server E2E không khởi động sau 20 giây.')),
      20_000,
    );
    backend.stdout.on('data', (chunk) => {
      output += chunk;
      const match = output.match(/GAME_READY (\{[^\n]+\})/);
      if (match) {
        clearTimeout(timer);
        resolve(JSON.parse(match[1]).port);
      }
    });
    backend.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    backend.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Server E2E đã dừng, mã ${code}.`));
    });
  });
  // Update Vite's runtime proxy object before the first request.
  for (const prefix of ['/api', '/socket.io'])
    frontend.config.server.proxy[prefix].target = `http://127.0.0.1:${port}`;
  const health = await fetch(`${webUrl}/api/health`).then((response) =>
    response.json(),
  );
  if (!health.ok || health.data.environment !== 'test')
    throw new Error('Proxy /api/health không trả server test.');
  const socket = io(webUrl, {
    transports: ['websocket'],
    extraHeaders: { Origin: webUrl },
    timeout: 5000,
    reconnection: false,
  });
  try {
    await new Promise((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
    });
    const clock = await socket
      .timeout(5000)
      .emitWithAck('room.clock', { clientSentAt: 123 });
    if (!clock.ok || clock.data.clientSentAt !== 123)
      throw new Error('Proxy Socket.IO không hoạt động.');
  } finally {
    socket.disconnect();
  }
  console.log(
    'HTTP và WebSocket qua Vite proxy đạt. Đang chạy kiểm tra giao diện...',
  );
  const files = process.argv.includes('--m4')
    ? ['tests/e2e/verify-m4.mjs']
    : process.argv.includes('--live')
    ? ['tests/e2e/verify-live.mjs']
    : ['tests/e2e/verify-ui.mjs', 'tests/e2e/verify-m4.mjs', 'tests/e2e/verify-live.mjs'];
  for (const file of files) {
    verifier = startNode([file], {
      cwd: root,
      stdio: 'inherit',
      env: {
        ...process.env,
        GAME_WEB_URL: webUrl,
        GAME_E2E_HOST_SECRET: hostSecret,
      },
    });
    const code = await new Promise((resolve, reject) => {
      verifier.once('exit', resolve);
      verifier.once('error', reject);
    });
    if (code !== 0) throw new Error(`Kiểm tra ${file} thất bại, mã ${code}.`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await cleanup();
}
