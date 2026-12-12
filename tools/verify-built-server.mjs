import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { io } from 'socket.io-client';
import { startNode, stopProcess } from './processes.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const data = await mkdtemp(path.join(os.tmpdir(), 'game-built-smoke-'));
const secret = randomBytes(32).toString('hex');
let backend;
const sockets = [];

async function connect(url, auth = {}, cookie = '') {
  const socket = io(url, { auth, transports: ['websocket'], reconnection: false,
    extraHeaders: cookie ? { Cookie: cookie } : undefined });
  await new Promise((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', reject);
  });
  sockets.push(socket);
  return socket;
}

async function ack(socket, event, payload) {
  const result = await socket.timeout(5000).emitWithAck(event, payload);
  if (!result.ok) throw new Error(`${event}: ${result.error?.code}`);
  return result.data;
}

try {
  backend = startNode(['apps/server/dist/index.js'], { cwd: root,
    env: { ...process.env, GAME_ENV_FILE: 'none', GAME_ENV: 'test', GAME_HOST: '127.0.0.1',
      GAME_PORT: '0', GAME_DATA_DIR: data, GAME_WEB_ORIGIN: 'http://localhost:5173',
      GAME_ADDITIONAL_WEB_ORIGINS: '', GAME_HOST_SECRET: secret },
    stdio: ['ignore', 'pipe', 'pipe'] });
  backend.stderr.pipe(process.stderr);
  const port = await new Promise((resolve, reject) => {
    let output = '';
    const timeout = setTimeout(() => reject(new Error('Built server startup timed out')), 10000);
    backend.stdout.on('data', (chunk) => {
      output += chunk;
      const match = output.match(/GAME_READY (\{[^\n]+\})/);
      if (match) { clearTimeout(timeout); resolve(JSON.parse(match[1]).port); }
    });
    backend.once('exit', (code) => { clearTimeout(timeout); reject(new Error(`Built server exited: ${code}`)); });
  });
  const url = `http://127.0.0.1:${port}`;
  const login = await fetch(url + '/api/host/session', { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret }) });
  if (!login.ok) throw new Error(`Built host login failed: ${login.status}`);
  const host = await connect(url, { asHost: true }, login.headers.get('set-cookie').split(';')[0]);
  const playerA = await connect(url);
  const playerB = await connect(url);
  let version = (await fetch(url + '/api/room').then((r) => r.json())).data.snapshot.roomVersion;
  const command = async (event, extra = {}) => {
    const result = await host.timeout(5000).emitWithAck(event, {
      commandId: randomUUID(), expectedVersion: version, ...extra,
    });
    if (!result.ok) throw new Error(`${event}: ${result.error?.code}`);
    version = result.roomVersion;
  };
  await command('host.create', { name: 'Built Water Sort check', capacity: 2, rounds: [{
    roundNumber: 1, gameKey: 'water-sort', difficulty: 'medium', levelRef: 'ws-med-01',
    durationMs: 150000, qualifyingSlots: 1, restartAllowed: true,
  }] });
  await command('host.openLobby');
  const room = (await fetch(url + '/api/room').then((r) => r.json())).data.snapshot;
  await ack(playerA, 'room.join', { code: room.code, name: 'A', requestId: randomUUID() });
  await ack(playerB, 'room.join', { code: room.code, name: 'B', requestId: randomUUID() });
  version = (await fetch(url + '/api/room').then((r) => r.json())).data.snapshot.roomVersion;
  await command('host.startRound');
  let a, b;
  const deadline = Date.now() + 10_000;
  do {
    a = await ack(playerA, 'room.sync', {});
    b = await ack(playerB, 'room.sync', {});
    if (a.player?.board && b.player?.board) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  } while (Date.now() < deadline);
  const board = a.player?.board;
  if (board?.kind !== 'water-sort' || board.capacity !== 4 || board.tubes.length !== 8 ||
      board.tubes.filter((tube) => tube.length === 0).length !== 2 ||
      JSON.stringify(board) !== JSON.stringify(b.player?.board)) {
    throw new Error(`Built server issued an incorrect Water Sort board: ${JSON.stringify({
      kind: board?.kind, capacity: board?.capacity, tubes: board?.tubes?.length,
      empty: board?.tubes?.filter((tube) => tube.length === 0).length,
      same: JSON.stringify(board) === JSON.stringify(b.player?.board),
    })}`);
  }
  console.log('Built server Water Sort: 4 layers, 6 colored bottles, 2 empty bottles, shared board.');
} finally {
  for (const socket of sockets) socket.disconnect();
  if (backend) await stopProcess(backend);
  await rm(data, { recursive: true, force: true });
}
