import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { io, type Socket } from 'socket.io-client';
import { readConfig } from '../../apps/server/src/config.js';
import { createGameServer } from '../../apps/server/src/server.js';
import { validateTournamentConfig } from '../../packages/game-rules/src/catalog.js';
import type { RoundConfig, TournamentView, ProtocolResponse } from '@game/protocol';

const rounds: RoundConfig[] = [
  { roundNumber: 1, gameKey: 'sumo-bumpers', difficulty: 'medium', levelRef: 'sumo-first-to-3', durationMs: 600000, qualifyingSlots: 2, restartAllowed: false },
  { roundNumber: 2, gameKey: 'schulte', difficulty: 'easy', levelRef: 'schulte-10x10', durationMs: 600000, qualifyingSlots: 1, restartAllowed: false },
];
function ok<T>(reply: ProtocolResponse<T>): T { assert(reply.ok, JSON.stringify(reply)); return reply.data; }

test('Sumo config supports host slots and rejects over-capacity or player resets', () => {
  // Schulte's exact catalog ref is supplied in the live fixture below.
  const sumo = { ...rounds[0], roundNumber: 1, qualifyingSlots: 1 };
  assert(validateTournamentConfig({ name: 'Sumo', capacity: 3, rounds: [sumo] }).valid);
  assert(!validateTournamentConfig({ name: 'Sumo', capacity: 31, rounds: [sumo] }).valid);
  assert(!validateTournamentConfig({ name: 'Sumo', capacity: 3, rounds: [{ ...sumo, restartAllowed: true }] }).valid);
});

test('official tournament: three players share Sumo, two qualify at 3 points, then next game and saved results', async (t) => {
  const data = mkdtempSync(path.join(os.tmpdir(), 'sumo-tournament-'));
  let now = Date.now();
  const config = readConfig({ GAME_ENV_FILE: 'none', GAME_ENV: 'test', GAME_DATA_DIR: data,
    GAME_HOST: '127.0.0.1', GAME_PORT: '0', GAME_HOST_SECRET: 'sumo-integration-secret-'.repeat(3) });
  const server = createGameServer(config, undefined, { clock: () => now, countdownMs: 0 });
  const port = await server.listen(), url = `http://127.0.0.1:${port}`;
  const sockets: Socket[] = [];
  t.after(async () => { sockets.forEach((s) => s.disconnect()); await server.close(); rmSync(data, { recursive: true, force: true }); });
  const connect = async (auth = {}, cookie = '') => {
    const s = io(url, { auth, transports: ['websocket'], extraHeaders: cookie ? { Cookie: cookie } : undefined }); sockets.push(s);
    await new Promise<void>((resolve, reject) => { s.once('connect', resolve); s.once('connect_error', reject); }); return s;
  };
  const login = await fetch(`${url}/api/host/session`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret: config.hostSecret }) });
  const host = await connect({ asHost: true }, login.headers.get('set-cookie')!.split(';')[0]);
  const command = async (event: string, extra = {}) => host.timeout(5000).emitWithAck(event, {
    commandId: randomUUID(), expectedVersion: server.tournament.room.roomVersion,
    attemptId: server.tournament.current?.snapshot.attemptId, ...extra,
  });
  const { getDefaultLevelForDifficulty } = await import('../../packages/game-rules/src/catalog.js');
  const configRounds = structuredClone(rounds);
  configRounds[1].levelRef = getDefaultLevelForDifficulty('schulte', 'easy').levelRef;
  ok(await command('host.create', { name: 'Sumo trong giải', capacity: 3, rounds: configRounds }));
  ok(await command('host.openLobby'));
  const clients = await Promise.all([connect(), connect(), connect()]);
  const players: { id: string; token: string; socket: Socket; seq: number }[] = [];
  for (const [index, socket] of clients.entries()) {
    const join = ok<any>(await socket.emitWithAck('room.join', { code: server.tournament.room.code, name: `Player ${index + 1}`, requestId: randomUUID() }));
    players.push({ id: join.participantId, token: join.sessionToken, socket, seq: 0 });
  }
  ok(await command('host.startRound'));
  server.tournament.advance();
  let sumo = server.tournament.sumoSnapshot(players[0].id)!;
  assert(sumo); assert.equal(sumo.players.length, 3); assert.equal(sumo.qualifyingSlots, 2);
  assert(sumo.players.every((p) => players.some((known) => known.id === p.id)), 'no bots or separate Sumo identities');
  assert.equal(server.db.prepare("SELECT game_key FROM rounds WHERE ordinal=1").get()?.game_key, 'sumo-bumpers');
  const step = () => { now += 1000 / 30 + 0.001; server.tournament.advance(); server.tournament.advanceSumo(); };
  step(); step();
  assert.equal(server.tournament.sumoSnapshot(players[0].id)!.phase, 'fight');
  assert.equal(server.tournament.sumoInput(players[0].id, 'fake-socket', { matchId: sumo.matchId, round: 1, seq: 1, mx: 0, mz: 0, dash: false, inputEpoch: 1 }), false);
  const driveUntil = (target: string, count: number) => {
    for (let tick = 0; tick < 5000; tick++) {
      sumo = server.tournament.sumoSnapshot(players[0].id)!;
      if (sumo.qualifiedIds.length >= count) return;
      for (const player of players) {
        const body = sumo.players.find((p) => p.id === player.id)!;
        const r = Math.hypot(body.body.x, body.body.z) || 1;
        const loser = player.id !== target;
        server.tournament.sumoInput(player.id, player.socket.id!, {
          matchId: sumo.matchId, round: sumo.round, seq: ++player.seq,
          mx: loser ? body.body.x / r : 0, mz: loser ? body.body.z / r : 0,
          dash: false, inputEpoch: sumo.inputEpoch,
        });
      }
      step();
    }
    assert.fail('Sumo did not produce the requested qualification');
  };
  driveUntil(players[0].id, 1);
  let view = server.tournament.view(players[0].id);
  assert.equal(view.player!.eligibility, 'FINISHED');
  assert.equal(view.player!.board?.kind, 'sumo-bumpers');
  if (view.player!.board?.kind === 'sumo-bumpers') assert.equal(view.player!.board.score, 3);
  assert.equal(server.tournament.sumoSnapshot(players[0].id)!.phase, 'over', 'first qualification must not end a two-slot round');
  assert.equal(server.db.prepare('SELECT COUNT(*) AS n FROM round_results WHERE result_status=?').get('FINISHED')?.n, 1);
  const premature = await command('host.closeRound'); assert.equal(premature.ok, false);
  ok(await command('host.adjustTime', { newEndsAt: Math.floor(now) + 100 }));
  for (let i = 0; i < 5; i++) step();
  assert.equal(server.tournament.current!.snapshot.status, 'AWAITING_EXTENSION');
  const paused = server.tournament.sumoSnapshot(players[0].id)!;
  now += 5000; server.tournament.advanceSumo();
  assert.equal(server.tournament.sumoSnapshot(players[0].id)!.tick, paused.tick);
  assert.equal(server.tournament.sumoSnapshot(players[0].id)!.phase, 'paused');
  ok(await command('host.adjustTime', { newEndsAt: Math.floor(now) + 600000 }));
  assert.equal(server.tournament.current!.snapshot.inputEpoch, 2);
  assert.equal(server.tournament.sumoInput(players[1].id, players[1].socket.id!, {
    matchId: paused.matchId, round: paused.round, seq: 1e6, mx: 0, mz: 0, dash: false, inputEpoch: 1,
  }), false, 'inputs from before extension are rejected');
  // Wait until the next sub-round and prove the safe player is absent from the arena.
  for (let i = 0; i < 108; i++) step();
  assert(!server.tournament.sumoSnapshot(players[0].id)!.activeIds.includes(players[0].id));
  assert(server.tournament.sumoSnapshot(players[0].id)!.activeIds.includes(players[1].id));
  driveUntil(players[1].id, 2);
  sumo = server.tournament.sumoSnapshot(players[0].id)!;
  assert.equal(sumo.phase, 'results'); assert.deepEqual(sumo.qualifiedIds, [players[0].id, players[1].id]);
  const before = sumo.players.map((p) => p.score); for (let i = 0; i < 300; i++) step();
  assert.deepEqual(server.tournament.sumoSnapshot(players[0].id)!.players.map((p) => p.score), before);
  // The ordinary tournament socket receives the same Sumo arena without another join.
  const received = new Promise<any>((resolve) => {
    const receive = (state: any) => { if (state.tick >= sumo.tick && state.qualifiedIds.length === 2) { clients[2].off('sumo.snapshot', receive); resolve(state); } };
    clients[2].on('sumo.snapshot', receive);
  }); clients[2].emit('sumo.sync');
  assert.deepEqual((await received).qualifiedIds, sumo.qualifiedIds);
  ok(await command('host.closeRound'));
  assert.equal(server.tournament.view(players[2].id).player!.eligibility, 'ELIMINATED');
  const rows = server.db.prepare('SELECT participant_id,qualified,rank FROM round_results ORDER BY rank').all();
  assert.equal(rows.filter((r) => r.qualified === 1).length, 2);
  assert.equal(rows.find((r) => r.participant_id === players[0].id)?.rank, 1);
  ok(await command('host.nextRound'));
  assert.equal(server.tournament.current!.snapshot.gameKey, 'schulte');
  assert.deepEqual(server.tournament.current!.members, [players[0].id, players[1].id]);
  server.tournament.advance();
  view = server.tournament.view(players[0].id);
  assert.equal(view.player!.roundHistory[0].qualified, true);
  const board = server.tournament.view(players[0].id).player!.board;
  assert(board?.kind === 'schulte');
  for (let n = 1; n <= 25; n++) {
    const currentBoard = server.tournament.view(players[0].id).player!.board;
    assert(currentBoard?.kind === 'schulte');
    const result = server.tournament.move(players[0].id, clients[0].id!, {
      attemptId: server.tournament.current!.snapshot.attemptId, inputEpoch: 1, seq: n,
      action: { type: 'schulte.select', index: currentBoard.cells.findIndex((cell) => cell.number === n) },
    });
    assert(result.ok, JSON.stringify(result));
  }
  ok(await command('host.closeRound'));
  const ended: TournamentView = server.tournament.view(players[0].id);
  assert.equal(ended.snapshot.status, 'ENDED'); assert.equal(ended.snapshot.champion?.participantId, players[0].id);
});
