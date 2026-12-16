import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { io, type Socket } from 'socket.io-client';
import { buildFiveRoundTemplate } from '@game/game-rules';
import { solve as solveWater } from '../../packages/game-rules/src/vendor/decanta/solver';
import { solveSlidingPuzzle } from '../../packages/game-rules/src/m4';
import { jigsawSolution } from './jigsaw-helpers';
import type { GameMoveAction, GameAckResult, JoinRoomResult, ProtocolResponse, RoomSnapshot, TournamentView } from '@game/protocol';
import { readConfig } from '../../apps/server/src/config.js';
import { createGameServer } from '../../apps/server/src/server.js';

function ok<T>(result: ProtocolResponse<T>): T { assert.ok(result.ok, JSON.stringify(result)); return result.data; }
let lastPacketAt = 0;
async function ack<T>(socket: Socket, event: string, payload: unknown): Promise<ProtocolResponse<T>> {
  // Keep this fast end-to-end run below the transport's 60 packets/second limit.
  const waitMs = Math.max(0, 20 - (Date.now() - lastPacketAt));
  if (waitMs) await new Promise((resolve) => setTimeout(resolve, waitMs));
  lastPacketAt = Date.now();
  return socket.timeout(5000).emitWithAck(event, payload);
}
async function connect(url: string, auth: object = {}, cookie = '') {
  const socket = io(url, { auth, transports: ['websocket'], reconnection: false,
    extraHeaders: cookie ? { Cookie: cookie } : undefined });
  await new Promise<void>((resolve, reject) => { socket.once('connect', resolve); socket.once('connect_error', reject); });
  return socket;
}
test('full five-round real protocol: one shared board, server-validated moves, ranking and champion', async (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'game-m4-'));
  const config = readConfig({ GAME_ENV_FILE: 'none', GAME_ENV: 'test', GAME_DATA_DIR: dir,
    GAME_HOST: '127.0.0.1', GAME_PORT: '0', GAME_HOST_SECRET: 'M4-secret-'.repeat(5) });
  let now = Date.now();
  const server = createGameServer(config, undefined, { clock: () => now, countdownMs: 0 });
  const port = await server.listen();
  const url = `http://127.0.0.1:${port}`;
  const sockets: Socket[] = [];
  t.after(async () => { sockets.forEach((s) => s.disconnect()); await server.close(); rmSync(dir, { recursive: true, force: true }); });
  const login = await fetch(url + '/api/host/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret: config.hostSecret }) });
  const cookie = login.headers.get('set-cookie')!.split(';')[0];
  const host = await connect(url, { asHost: true }, cookie); sockets.push(host);
  let a = await connect(url);
  const b = await connect(url);
  sockets.push(a, b);
  const command = async (event: string, extra: Record<string, unknown> = {}) => ok(await ack<RoomSnapshot>(host, event, {
    commandId: randomUUID(), expectedVersion: server.tournament.room.roomVersion,
    attemptId: server.tournament.current?.snapshot.attemptId, ...extra,
  }));
  const rounds = buildFiveRoundTemplate(2).map((round) => ({ ...round, durationMs: 600_000 }));
  await command('host.create', { name: 'Giải M4 đủ năm game', capacity: 2, rounds });
  await command('host.openLobby');
  const joinedA = ok(await ack<JoinRoomResult>(a, 'room.join', { code: server.tournament.room.code, name: 'Người A', requestId: randomUUID() }));
  ok(await ack<JoinRoomResult>(b, 'room.join', { code: server.tournament.room.code, name: 'Người B', requestId: randomUUID() }));
  await command('host.startRound');
  for (let round = 0; round < 5; round++) {
    // Transport intentionally limits each socket to 60 packets/second.
    if (round === 4) await new Promise((resolve) => setTimeout(resolve, 1100));
    server.tournament.advance();
    let va = ok(await ack<TournamentView>(a, 'room.sync', {}));
    let vb = ok(await ack<TournamentView>(b, 'room.sync', {}));
    let attempt = va.snapshot.currentAttempt!;
    assert.equal(attempt.gameKey, rounds[round].gameKey);
    assert.deepEqual(va.player!.board, vb.player!.board);
    assert.equal(attempt.status, 'RUNNING');
    const board = va.player!.board!;
    let actions: GameMoveAction[] = [];
    if (board.kind === 'schulte') {
      assert.equal(board.options.shuffleNumbers, false);
      actions = Array.from({ length: board.cells.length }, (_, index) => ({
        type: 'schulte.select', index: board.cells.findIndex((cell) => cell.number === index + 1),
      }));
    }
    if (board.kind === 'memory-match') {
      assert.equal(board.cards.every((card) => card.symbol === null), true);
      const secret = server.tournament.current!.initial;
      assert.equal(secret.kind, 'memory-match');
      if (secret.kind !== 'memory-match') throw new Error('Missing deck');
      const bySymbol = new Map<string, number[]>();
      secret.cards.forEach((card, id) => bySymbol.set(card.symbol!, [...(bySymbol.get(card.symbol!) || []), id]));
      actions = [...bySymbol.values()].flatMap(([x, y]) => [{ type: 'memory.flip', index: x } as const, { type: 'memory.flip', index: y } as const]);
    }
    if (board.kind === 'water-sort') {
      const solution = solveWater({ tubes: board.tubes, capacity: board.capacity });
      assert.equal(solution.solved, true);
      actions = solution.moves!.map(({ from, to }) => ({ type: 'water.pour', from, to }));
    }
    if (board.kind === 'jigsaw') actions = jigsawSolution(board);
    if (board.kind === 'sliding-block') {
      let previous = board.blocks;
      actions = solveSlidingPuzzle(previous, 50000, board.walls)!.map((state) => {
        const blockId = state.findIndex((block, id) => block.x !== previous[id].x || block.y !== previous[id].y);
        const moved = state[blockId];
        previous = state;
        return { type: 'block.slide', blockId, x: moved.x, y: moved.y };
      });
    }
    assert.ok(actions.length > 0);
    const invalid = await ack<GameAckResult>(a, 'game.move', { attemptId: attempt.attemptId, inputEpoch: attempt.inputEpoch, seq: 1,
      action: { type: 'preview.step', index: 0 } });
    assert.equal(invalid.ok, false);
    if (round === 1) {
      // A reveals one card, loses the socket, then resumes the same private board.
      const first = actions[0];
      const flipped = ok(await ack<GameAckResult>(a, 'game.move', { attemptId: attempt.attemptId,
        inputEpoch: attempt.inputEpoch, seq: 1, action: first }));
      assert.equal(flipped.board.kind, 'memory-match');
      if (flipped.board.kind !== 'memory-match') throw new Error('Missing deck');
      assert.equal(flipped.board.cards.filter((card) => card.symbol !== null).length, 1);
      const otherPlayer = ok(await ack<TournamentView>(b, 'room.sync', {}));
      assert.equal(otherPlayer.player!.board!.kind, 'memory-match');
      if (otherPlayer.player!.board!.kind === 'memory-match')
        assert.equal(otherPlayer.player!.board!.cards.every((card) => card.symbol === null), true);
      const forbiddenRestart = await ack<GameAckResult>(a, 'game.restart', { attemptId: attempt.attemptId,
        inputEpoch: attempt.inputEpoch, seq: 2, action: first });
      if (forbiddenRestart.ok) throw new Error('Memory restart unexpectedly allowed');
      assert.equal(forbiddenRestart.error.code, 'FORBIDDEN');
      a.disconnect();
      a = await connect(url);
      sockets.push(a);
      va = ok(await ack<TournamentView>(a, 'room.resume', { code: server.tournament.room.code, sessionToken: joinedA.sessionToken }));
      assert.deepEqual(va.player!.board, flipped.board);
      assert.equal(va.player!.lastAcceptedSeq, 1);

      // The server pauses the round at the original deadline and restores the board after host extension.
      now = attempt.endsAt;
      server.tournament.advance();
      assert.equal(server.tournament.current!.snapshot.status, 'AWAITING_EXTENSION');
      const paused = await ack<GameAckResult>(a, 'game.move', { attemptId: attempt.attemptId,
        inputEpoch: attempt.inputEpoch, seq: 2, action: actions[1] });
      assert.equal(paused.ok && paused.data, false);
      if (!paused.ok) assert.equal(paused.error.code, 'ROUND_PAUSED');
      now += 5_000;
      await command('host.adjustTime', { newEndsAt: now + 600_000 });
      va = ok(await ack<TournamentView>(a, 'room.sync', {}));
      vb = ok(await ack<TournamentView>(b, 'room.sync', {}));
      attempt = va.snapshot.currentAttempt!;
      assert.equal(attempt.totalPausedMs, 5_000);
      assert.equal(va.player!.board!.kind, 'memory-match');
    }
    if (round === 2) {
      const first = ok(await ack<GameAckResult>(a, 'game.move', { attemptId: attempt.attemptId,
        inputEpoch: attempt.inputEpoch, seq: 1, action: actions[0] }));
      assert.notDeepEqual(first.board, board);
      const reset = ok(await ack<GameAckResult>(a, 'game.restart', { attemptId: attempt.attemptId,
        inputEpoch: attempt.inputEpoch, seq: 2, action: actions[0] }));
      assert.deepEqual(reset.board, board);
      assert.equal(server.tournament.current!.snapshot.endsAt, attempt.endsAt);
      va = ok(await ack<TournamentView>(a, 'room.sync', {}));
    }
    if (board.kind === 'jigsaw') {
      const forged = await ack<GameAckResult>(a, 'game.move', { attemptId: attempt.attemptId,
        inputEpoch: attempt.inputEpoch, seq: 1,
        action: jigsawSolution(board).at(-1) });
      assert.equal(forged.ok, false);
      if (!forged.ok) assert.equal(forged.error.code, 'INVALID_MOVE');
      const merged = ok(await ack<GameAckResult>(a, 'game.move', { attemptId: attempt.attemptId,
        inputEpoch: attempt.inputEpoch, seq: 1, action: actions[0] }));
      assert.equal(merged.board.kind, 'jigsaw');
      if (merged.board.kind === 'jigsaw') {
        assert.equal(merged.board.groups.length, board.groups.length - 1);
        assert.ok(merged.board.sourceState);
      }
      a.disconnect();
      a = await connect(url);
      sockets.push(a);
      va = ok(await ack<TournamentView>(a, 'room.resume', { code: server.tournament.room.code, sessionToken: joinedA.sessionToken }));
      assert.deepEqual(va.player?.board, merged.board);
    }
    for (const [socket, view] of [[a, va], [b, vb]] as const) {
      if (round === 4 && socket === b) break;
      let seq = view.player!.lastAcceptedSeq;
      let result: GameAckResult | null = null;
      for (const action of (round === 1 || board.kind === 'jigsaw') && socket === a ? actions.slice(1) : actions) {
        now += 2;
        result = ok(await ack<GameAckResult>(socket, 'game.move', { attemptId: attempt.attemptId,
          inputEpoch: attempt.inputEpoch, seq: ++seq, action }));
      }
      assert.equal(result?.justFinished, true, `round ${round + 1}`);
    }
    await command('host.closeRound');
    if (round < 4) await command('host.nextRound');
  }
  assert.equal(server.tournament.room.status, 'ENDED');
  assert.equal(server.tournament.room.champion?.displayName, 'Người A');
});

test('Water Sort retry issues a different four-layer board to the same finalists', async (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'game-water-retry-'));
  const config = readConfig({ GAME_ENV_FILE: 'none', GAME_ENV: 'test', GAME_DATA_DIR: dir,
    GAME_HOST: '127.0.0.1', GAME_PORT: '0', GAME_HOST_SECRET: 'water-retry-secret'.repeat(3) });
  const server = createGameServer(config, undefined, { countdownMs: 0 });
  const port = await server.listen();
  const url = `http://127.0.0.1:${port}`;
  const sockets: Socket[] = [];
  t.after(async () => { sockets.forEach((s) => s.disconnect()); await server.close(); rmSync(dir, { recursive: true, force: true }); });
  const login = await fetch(url + '/api/host/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret: config.hostSecret }) });
  const host = await connect(url, { asHost: true }, login.headers.get('set-cookie')!.split(';')[0]); sockets.push(host);
  const a = await connect(url), b = await connect(url); sockets.push(a, b);
  const command = async (event: string, extra: Record<string, unknown> = {}) => ok(await ack<RoomSnapshot>(host, event, {
    commandId: randomUUID(), expectedVersion: server.tournament.room.roomVersion,
    attemptId: server.tournament.current?.snapshot.attemptId, ...extra,
  }));
  const round = { ...buildFiveRoundTemplate(2)[2], roundNumber: 1, qualifyingSlots: 1 };
  await command('host.create', { name: 'Water Sort retry', capacity: 2, rounds: [round] });
  await command('host.openLobby');
  const code = server.tournament.room.code;
  ok(await ack<JoinRoomResult>(a, 'room.join', { code, name: 'A', requestId: randomUUID() }));
  ok(await ack<JoinRoomResult>(b, 'room.join', { code, name: 'B', requestId: randomUUID() }));
  await command('host.startRound');
  server.tournament.advance();
  const first = ok(await ack<TournamentView>(a, 'room.sync', {}));
  assert.equal(first.player?.board?.kind, 'water-sort');
  if (first.player?.board?.kind !== 'water-sort') return;
  assert.equal(first.player.board.capacity, 4);
  assert.equal(first.player.board.tubes.length, 8);
  await command('host.closeRound');
  await command('host.retryRound');
  server.tournament.advance();
  const nextA = ok(await ack<TournamentView>(a, 'room.sync', {}));
  const nextB = ok(await ack<TournamentView>(b, 'room.sync', {}));
  assert.deepEqual(nextA.player?.board, nextB.player?.board);
  assert.equal(nextA.player?.board?.kind, 'water-sort');
  assert.notDeepEqual(nextA.player?.board, first.player.board);
  assert.equal(nextA.snapshot.currentAttempt?.levelRef, first.snapshot.currentAttempt?.levelRef);
});
