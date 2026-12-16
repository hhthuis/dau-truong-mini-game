import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test, type TestContext } from 'node:test';
import { io } from 'socket.io-client';
import { buildTwoRoundTemplate } from '@game/game-rules';
import { DIFFICULTY_LABELS } from '@game/protocol';
import { readConfig, type GameEnvironment } from '../../apps/server/src/config.js';
import { openDatabase } from '../../apps/server/src/db/database.js';
import { migrate } from '../../apps/server/src/db/migrate.js';
import { seedDemo } from '../../apps/server/src/db/seed.js';
import { createGameServer } from '../../apps/server/src/server.js';
import { Tournament } from '../../apps/server/src/tournament.js';

const temporaryRoots: string[] = [];
after(() => {
  for (const root of temporaryRoots) rmSync(root, { recursive: true, force: true });
});

function fixture(_t: TestContext, environment: GameEnvironment = 'test') {
  const root = mkdtempSync(path.join(os.tmpdir(), 'game-foundation-'));
  temporaryRoots.push(root);
  const env = { GAME_ENV_FILE: 'none', GAME_ENV: environment, GAME_DATA_DIR: root,
    GAME_HOST: '127.0.0.1', GAME_PORT: environment === 'test' ? '0' : '3001', GAME_HOST_SECRET: 'test-secret-'.repeat(4) };
  return { root, env, config: readConfig(env, root) };
}

test('workspace packages resolve from installed workspace links', () => {
  assert.equal(buildTwoRoundTemplate(3).length, 2);
  assert.equal(Object.keys(DIFFICULTY_LABELS).length, 3);
});

test('config rejects invalid values without exposing the secret', t => {
  const { env, root } = fixture(t);
  for (const invalid of [
    { GAME_ENV: 'production-typo' }, { GAME_HOST: 'http://localhost' },
    { GAME_PORT: '-1' }, { GAME_PORT: '3.5' }, { GAME_PORT: '65536' },
    { GAME_WEB_ORIGIN: 'http://localhost/path' }, { GAME_WEB_ORIGIN: 'file:///tmp' },
    { GAME_ADDITIONAL_WEB_ORIGINS: 'https://host.example/path' },
    { GAME_HOST_SECRET: '' },
  ]) assert.throws(() => readConfig({ ...env, ...invalid }, root));
  const secret = 'private';
  assert.throws(() => readConfig({ ...env, GAME_HOST_SECRET: secret }, root), error => {
    assert.ok(error instanceof Error);
    assert.ok(!error.message.includes(secret));
    return true;
  });
});

test('env file is loaded from project root and process values override it', t => {
  const { root, env } = fixture(t);
  writeFileSync(path.join(root, '.env'), 'GAME_PORT=4001\nGAME_ENV=load\nGAME_HOST_SECRET=' + 'a'.repeat(40));
  const config = readConfig({ GAME_HOST: '127.0.0.1' }, root);
  assert.equal(config.environment, 'load');
  assert.equal(config.port, 4001);
  assert.equal(readConfig({ ...env, GAME_ENV_FILE: '.env', GAME_PORT: '4002' }, root).port, 4002);
});

test('all data environments are isolated and demo seed refuses tournament data', t => {
  const { root, env } = fixture(t);
  const paths = ['demo', 'test', 'load', 'tournament'].map(environment => readConfig({ ...env, GAME_ENV: environment, GAME_PORT: '3001' }, root).databasePath);
  assert.equal(new Set(paths).size, 4);
  const demoConfig = readConfig({ ...env, GAME_ENV: 'demo', GAME_PORT: '3001' }, root);
  const db = openDatabase(demoConfig.databasePath);
  try {
    migrate(db);
    assert.throws(() => seedDemo(db, { ...demoConfig, environment: 'tournament' }));
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tournaments').get()?.n, 0);
    seedDemo(db, demoConfig);
  } finally { db.close(); }
  assert.ok(!existsSync(paths[3]));
});

test('migrations and seeds are repeatable, survive reopen, enforce storage invariants', t => {
  const { config } = fixture(t, 'demo');
  let db = openDatabase(config.databasePath);
  try {
    const migrationCount = readdirSync(path.resolve('db/migrations')).filter((name) => /^\d+.*\.sql$/.test(name)).length;
    assert.equal(migrate(db), migrationCount);
    assert.equal(migrate(db), 0);
    assert.equal(seedDemo(db, config), true);
    assert.equal(seedDemo(db, config), false);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM rounds').get()?.n, 2);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM participants').get()?.n, 3);
    assert.throws(() => db.prepare("INSERT INTO tournaments (id,name,room_code,status,capacity,created_at) VALUES ('other','Other','ABC123','LOBBY',3,0)").run());
    assert.throws(() => db.prepare("UPDATE rounds SET qualifying_slots = 0 WHERE id = 'demo-round-1'").run());
    assert.throws(() => db.prepare("UPDATE rounds SET tournament_id = 'missing' WHERE id = 'demo-round-1'").run());
    assert.throws(() => db.prepare("UPDATE rounds SET ordinal = 1 WHERE id = 'demo-round-2'").run());
    db.prepare(`INSERT INTO attempts (id,tournament_id,round_id,attempt_no,status,seed,level_ref,initial_state_json,starts_at,ends_at,effective_slots)
      VALUES ('a','demo-tournament','demo-round-1',1,'RUNNING','1','lo-easy-01','{}',0,100,2)`).run();
    db.prepare("INSERT INTO attempt_players VALUES ('a','demo-player-1','demo-tournament','ELIGIBLE','lo-easy-01')").run();
    db.prepare("INSERT INTO round_results (attempt_id,participant_id,result_status,elapsed_ms,finish_order,progress_summary) VALUES ('a','demo-player-1','FINISHED',10,1,'done')").run();
    assert.throws(() => db.prepare("INSERT INTO round_results (attempt_id,participant_id,result_status,progress_summary) VALUES ('a','demo-player-1','UNFINISHED','')").run());
    assert.throws(() => db.prepare("INSERT INTO round_results (attempt_id,participant_id,result_status,progress_summary) VALUES ('a','demo-player-2','UNFINISHED','')").run());
    assert.throws(() => db.exec("BEGIN; UPDATE attempts SET status='CLOSED', closed_at=100 WHERE id='a'; INSERT INTO host_events (command_id) VALUES ('invalid'); COMMIT;"));
    db.exec('ROLLBACK');
    assert.equal(db.prepare("SELECT status FROM attempts WHERE id='a'").get()?.status, 'RUNNING');
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
    db.close();
    db = openDatabase(config.databasePath);
    assert.equal(migrate(db), 0);
    assert.equal(seedDemo(db, config), false);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tournaments').get()?.n, 1);
  } finally { db.close(); }
});

test('a previously seeded demo uses its stored round identifiers when starting', t => {
  const { config } = fixture(t, 'demo');
  const db = openDatabase(config.databasePath);
  let tournament: Tournament | undefined;
  try {
    migrate(db);
    seedDemo(db, config);
    tournament = new Tournament(db, config.hostSecret, undefined, 0);
    const result = tournament.command('demo-host', 'host.startRound', {
      commandId: 'seed-start-command',
      expectedVersion: tournament.room.roomVersion,
    });
    assert.equal(result.ok, true);
    assert.equal(
      db.prepare('SELECT round_id FROM attempts WHERE tournament_id=?')
        .get('demo-tournament')?.round_id,
      'demo-round-1',
    );
  } finally {
    tournament?.stop();
    db.close();
  }
});

test('joins newer than the room checkpoint survive a server restart', t => {
  const { config } = fixture(t);
  const db = openDatabase(config.databasePath);
  migrate(db);
  db.prepare('INSERT INTO host_sessions (id,token_hash,created_at,expires_at) VALUES (?,?,?,?)')
    .run('host-test', 'host-recovery-hash', Date.now(), Date.now() + 60_000);
  let tournament = new Tournament(db, config.hostSecret, undefined, 0);
  try {
    const rounds = buildTwoRoundTemplate(3);
    const created = tournament.command('host-test', 'host.create', {
      commandId: 'create-recovery-room', expectedVersion: 0,
      name: 'Recovery', capacity: 3, rounds,
    });
    assert.equal(created.ok, true, JSON.stringify(created));
    assert.equal(tournament.command('host-test', 'host.openLobby', {
      commandId: 'open-recovery-room', expectedVersion: tournament.room.roomVersion,
    }).ok, true);
    const code = tournament.room.code;
    const joined = tournament.join({ code, name: 'Recovered', requestId: 'recovery-request-001' }, 'socket-1', () => false);
    tournament.stop();
    tournament = new Tournament(db, config.hostSecret, undefined, 0);
    assert.equal(tournament.view().snapshot.registeredCount, 1);
    assert.equal(tournament.resume(joined.token, 'socket-2', () => false), joined.playerId);
  } finally {
    tournament.stop();
    db.close();
  }
});

test('failed migrations rollback and modified migration files are detected', t => {
  const { root, config } = fixture(t);
  const directory = path.join(root, 'migrations');
  mkdirSync(directory);
  const file = path.join(directory, '001.sql');
  writeFileSync(file, 'CREATE TABLE sample (id INTEGER); INVALID SQL;');
  const db = openDatabase(config.databasePath);
  try {
    assert.throws(() => migrate(db, directory));
    assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE name='sample'").get(), undefined);
    writeFileSync(file, 'CREATE TABLE sample (id INTEGER);');
    assert.equal(migrate(db, directory), 1);
    writeFileSync(file, 'CREATE TABLE sample (id TEXT);');
    assert.throws(() => migrate(db, directory), /Migration/);
  } finally { db.close(); }
});

test('HTTP health, websocket, polling, origin restrictions and graceful close', async t => {
  const { config, root } = fixture(t);
  const web = path.join(root, 'web');
  mkdirSync(web);
  writeFileSync(path.join(web, 'index.html'), '<main>GAME test</main>');
  const server = createGameServer(config, web);
  t.after(() => server.close());
  const port = await server.listen();
  const url = `http://127.0.0.1:${port}`;
  const health = await fetch(url + '/api/health');
  assert.equal(health.status, 200);
  const body = await health.text();
  assert.equal(JSON.parse(body).data.database, 'ok');
  assert.ok(!body.includes(config.hostSecret) && !body.includes(config.databasePath));
  assert.equal((await fetch(url + '/api/health', { method: 'POST' })).status, 405);
  assert.equal((await fetch(url + '/api/missing')).status, 404);
  assert.equal(await fetch(url + '/host').then(response => response.text()), '<main>GAME test</main>');
  assert.equal((await fetch(url + '/missing.js')).status, 404);
  for (const transport of ['websocket', 'polling']) {
    const client = io(url, { transports: [transport], reconnection: false, timeout: 3000, extraHeaders: { Origin: config.webOrigin } });
    try {
      await new Promise<void>((resolve, reject) => { client.once('connect', () => resolve()); client.once('connect_error', reject); });
      const clock = await client.timeout(3000).emitWithAck('room.clock', { clientSentAt: 123 });
      assert.equal(clock.data.clientSentAt, 123);
      const invalid = await client.timeout(3000).emitWithAck('room.clock', { clientSentAt: 'bad' });
      assert.equal(invalid.ok, false);
    } finally { client.disconnect(); }
  }
  const blocked = io(url, { transports: ['websocket'], reconnection: false, timeout: 3000, extraHeaders: { Origin: 'http://untrusted.invalid' } });
  try {
    await new Promise<void>((resolve, reject) => { blocked.once('connect_error', () => resolve()); blocked.once('connect', () => reject(new Error('Unexpected origin accepted'))); });
  } finally { blocked.disconnect(); }
  const live = io(url, { transports: ['websocket'], reconnection: false });
  await new Promise<void>((resolve, reject) => { live.once('connect', () => resolve()); live.once('connect_error', reject); });
  const disconnected = new Promise<void>(resolve => live.once('disconnect', () => resolve()));
  await server.close();
  await disconnected;
  live.disconnect();
  assert.equal(server.http.listening, false);
  await server.close();
});

test('additional HTTPS origin can log in as host while unknown origins stay blocked', async t => {
  const { env, root } = fixture(t);
  const extraOrigin = 'https://host.example';
  const config = readConfig({ ...env, GAME_ADDITIONAL_WEB_ORIGINS: extraOrigin }, root);
  assert.deepEqual(config.additionalWebOrigins, [extraOrigin]);
  const server = createGameServer(config);
  t.after(() => server.close());
  const port = await server.listen();
  const url = `http://127.0.0.1:${port}`;
  const denied = await fetch(url + '/api/host/session', { method: 'POST', headers: {
    Origin: 'https://untrusted.example', 'Content-Type': 'application/json',
  }, body: JSON.stringify({ secret: config.hostSecret }) });
  assert.equal(denied.status, 403);
  const login = await fetch(url + '/api/host/session', { method: 'POST', headers: {
    Origin: extraOrigin, 'Content-Type': 'application/json',
  }, body: JSON.stringify({ secret: config.hostSecret }) });
  assert.equal(login.status, 200);
  assert.match(login.headers.get('set-cookie') || '', /Secure/);
  const cookie = login.headers.get('set-cookie')!.split(';')[0];
  const session = await fetch(url + '/api/host/session', { headers: { Cookie: cookie } });
  const sessionBody = await session.json() as { data: { authenticated: boolean } };
  assert.equal(sessionBody.data.authenticated, true);
  const client = io(url, { transports: ['websocket'], reconnection: false,
    extraHeaders: { Origin: extraOrigin, Cookie: cookie }, auth: { asHost: true } });
  try {
    await new Promise<void>((resolve, reject) => { client.once('connect', resolve); client.once('connect_error', reject); });
  } finally { client.disconnect(); }
});

test('port conflicts surface to caller and cleanup releases the database', async t => {
  const first = createGameServer(fixture(t).config);
  t.after(() => first.close());
  const port = await first.listen();
  const second = createGameServer({ ...fixture(t).config, port });
  t.after(() => second.close());
  await assert.rejects(second.listen(), (error: NodeJS.ErrnoException) => error.code === 'EADDRINUSE');
  await second.close();
});
