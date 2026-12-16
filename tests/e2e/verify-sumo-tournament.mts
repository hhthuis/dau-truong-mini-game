import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { readConfig } from '../../apps/server/src/config.js';
import { createGameServer } from '../../apps/server/src/server.js';

const reservation = createServer();
await new Promise<void>((resolve) => reservation.listen(0, '127.0.0.1', resolve));
const port = (reservation.address() as { port: number }).port;
await new Promise<void>((resolve) => reservation.close(() => resolve()));
const data = mkdtempSync(path.join(os.tmpdir(), 'sumo-ui-'));
const origin = `http://127.0.0.1:${port}`;
let now = Date.now();
const secret = 'sumo-browser-fixture-secret-'.repeat(3);
const config = readConfig({ GAME_ENV_FILE: 'none', GAME_ENV: 'test', GAME_DATA_DIR: data,
  GAME_HOST: '127.0.0.1', GAME_PORT: String(port), GAME_WEB_ORIGIN: origin, GAME_HOST_SECRET: secret });
const server = createGameServer(config, undefined, { clock: () => now, countdownMs: 0 });
await server.listen();
server.io.engine.on('connection_error', (error) => console.error('Browser connection error:', error.code, error.message));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling'] });
const errors: string[] = [];
mkdirSync('test-results', { recursive: true });
try {
  const hostContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await hostContext.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) => route.abort());
  const host = await hostContext.newPage(); host.on('pageerror', (e) => errors.push(e.message));
  await host.goto(`${origin}/host`);
  await host.locator('#host-secret').fill(secret);
  await host.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await host.locator('#cfg-tournament-name').fill('Giải có Sumo');
  await host.locator('#cfg-capacity').fill('3');
  await host.locator('#cfg-round-count').selectOption('2');
  await host.locator('#round-0-game').selectOption('sumo-bumpers');
  await host.locator('#round-0-slots').fill('2');
  await host.locator('#round-1-game').selectOption('schulte');
  assert.equal(await host.getByLabel('Độ khó vòng 1', { exact: true }).count(), 0);
  await host.getByRole('button', { name: 'Mở phòng & Khóa cấu hình', exact: true }).click();
  await host.getByRole('button', { name: 'Xác nhận Mở phòng', exact: true }).click();
  await host.getByRole('button', { name: 'Bắt đầu Vòng 1 & Khóa đăng ký', exact: true }).waitFor();
  console.log('Host selected Sumo and opened the normal tournament lobby.');
  const code = server.tournament.room.code;
  const players: { page: any; id: string; seq: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) => route.abort());
    const page = await context.newPage(); page.on('pageerror', (e: Error) => errors.push(e.message));
    page.on('websocket', (ws: any) => ws.on('socketerror', (e: string) => console.error(`Player ${i + 1} socket: ${e}`)));
    page.on('requestfailed', (request: any) => { if (request.url().includes('/api/') || request.url().includes('/socket.io')) console.error(`Player ${i + 1} request failed:`, request.url(), request.failure()?.errorText); });
    await page.goto(origin);
    await page.locator('#join-room-code').fill(code);
    await page.locator('#join-display-name').fill(`Sumo ${i + 1}`);
    await page.getByRole('button', { name: 'Tham gia giải', exact: true }).click();
    await page.getByText(`Xin chào`, { exact: false }).waitFor();
    const vm = server.tournament.view(undefined, true);
    const joined = vm.hostOverview;
    assert(joined.registeredCount >= i + 1);
    const socket = [...server.io.sockets.sockets.values()].find((s) => {
      const p = server.tournament.view(s.data.playerId).player;
      return p?.displayName === `Sumo ${i + 1}`;
    });
    assert(socket?.data.playerId);
    players.push({ page, id: socket.data.playerId, seq: 0 });
    console.log(`Player ${i + 1} joined the tournament.`);
  }
  await host.getByRole('button', { name: 'Bắt đầu Vòng 1 & Khóa đăng ký', exact: true }).click();
  server.tournament.advance(); server.tournament.sumoSnapshot(players[0].id);
  const step = () => { now += 1000 / 30 + 0.001; server.tournament.advance(); server.tournament.advanceSumo(); };
  step(); step();
  const frame = players[0].page.frameLocator('iframe[title="Sumo Bumpers — vòng thi"]');
  await frame.locator('canvas').waitFor();
  // Exercise the real iframe -> existing tournament socket -> server input path.
  const beforeX = server.tournament.sumoSnapshot(players[0].id)!.players.find((p) => p.id === players[0].id)!.body.x;
  await players[0].page.bringToFront();
  await frame.locator('canvas').click({ position: { x: 350, y: 220 } });
  await players[0].page.keyboard.down('d');
  for (let i = 0; i < 20; i++) { step(); await new Promise((resolve) => setTimeout(resolve, 35)); }
  await players[0].page.keyboard.up('d');
  assert(server.tournament.sumoSnapshot(players[0].id)!.players.find((p) => p.id === players[0].id)!.body.x > beforeX + 0.2);
  await players[0].page.screenshot({ path: 'test-results/sumo-tournament-playing.png', fullPage: true });
  const drive = async (target: string, count: number) => {
    for (let i = 0; i < 5000; i++) {
      const state = server.tournament.sumoSnapshot(players[0].id)!;
      if (state.qualifiedIds.length >= count) break;
      for (const player of players) {
        const socket = [...server.io.sockets.sockets.values()].find((s) => s.data.playerId === player.id);
        const p = state.players.find((p) => p.id === player.id)!;
        const r = Math.hypot(p.body.x, p.body.z) || 1;
        server.tournament.sumoInput(player.id, socket!.id, { matchId: state.matchId, round: state.round, seq: ++player.seq,
          mx: player.id !== target ? p.body.x / r : 0, mz: player.id !== target ? p.body.z / r : 0,
          dash: false, inputEpoch: state.inputEpoch });
      }
      step();
      if (i % 30 === 0) await new Promise((resolve) => setTimeout(resolve, 2));
    }
    assert.equal(server.tournament.sumoSnapshot(players[0].id)!.qualifiedIds.length, count);
  };
  await drive(players[0].id, 1);
  await players[0].page.getByRole('status').getByText('AN TOÀN', { exact: true }).waitFor();
  await players[0].page.screenshot({ path: 'test-results/sumo-tournament-safe.png', fullPage: true });
  assert.notEqual(server.tournament.sumoSnapshot(players[0].id)!.phase, 'results');
  for (let i = 0; i < 108; i++) step();
  assert(!server.tournament.sumoSnapshot(players[0].id)!.activeIds.includes(players[0].id));
  await drive(players[1].id, 2);
  await players[2].page.getByRole('status').getByText('BỊ LOẠI', { exact: true }).waitFor();
  await host.getByRole('button', { name: 'Chốt vòng ngay', exact: true }).click();
  await host.getByRole('button', { name: 'Mở Vòng 2 / 2', exact: true }).waitFor();
  await host.getByRole('button', { name: 'Mở Vòng 2 / 2', exact: true }).click();
  assert.equal(server.tournament.current!.snapshot.gameKey, 'schulte');
  assert.deepEqual(server.tournament.current!.members, [players[0].id, players[1].id]);
  assert.deepEqual(errors, []);
  console.log('PASS: host picks Sumo in normal configuration; three regular players share arena with no bots; keyboard controls traverse the tournament socket; 3 points gives AN TOÀN and removes player from later rounds; enough host slots stops game; host closes and advances to the next mini game.');
} catch (error) {
  console.error('Browser errors:', errors);
  console.error('Connected sockets:', server.io.engine.clientsCount);
  throw error;
} finally {
  await browser.close(); await server.close(); rmSync(data, { recursive: true, force: true });
}
