import assert from 'node:assert/strict';

import { test } from 'node:test';


import { SumoMatch } from '../../apps/server/src/games/sumoMatch.js';

import { SUMO, collide, createFloor, spawnBody } from '../../packages/game-rules/src/sumo/physics.js';


function advance(room: SumoMatch, count: number) { for (let i = 0; i < count; i++) room.advance(); }
function fixture() {
  const room = new SumoMatch('ABC123');
  const a = room.join('socket-a', 'A'), b = room.join('socket-b', 'B');
  room.start(a.playerId); advance(room, 107);
  assert.equal(room.phase, 'fight');
  return { room, a, b };
}
function lose(room: SumoMatch, id: string) {
  const p = room.players.get(id)!;
  p.body.falling = true; p.body.y = -5;
  room.advance();
}

test('sumo: seeded floor, non-overlapping 30 spawns and server collision impulses', () => {
  const floor = createFloor(123), same = createFloor(123);
  for (let t = 0; t < 60; t += 0.25) assert.equal(floor(17, 3, t), same(17, 3, t));
  assert.equal(floor(27, 0, 0), false);
  for (let i = 0; i < 30; i++) for (let j = i + 1; j < 30; j++) {
    const a = spawnBody(i, 30), b = spawnBody(j, 30);
    assert(Math.hypot(a.x - b.x, a.z - b.z) > SUMO.radius * 2);
  }
  const a = { ...spawnBody(0, 2), x: -0.8, z: 0, vx: 8 };
  const b = { ...spawnBody(1, 2), x: 0.8, z: 0, vx: -8 };
  const pairs = new Map<string, number>();
  assert.equal(collide([{ id: 'a', body: a }, { id: 'b', body: b }], 1000, pairs).length, 1);
  assert(a.vx < 0 && b.vx > 0);
  assert(a.stun > 0 && b.stun > 0);
});

test('sumo: first-to-three, respawn, results freeze and authorized replay', () => {
  const { room, a, b } = fixture();
  for (let score = 1; score <= 3; score++) {
    lose(room, a.playerId);
    assert.equal(room.players.get(b.playerId)!.score, score);
    assert.equal(room.phase, score === 3 ? 'results' : 'over');
    if (score < 3) {
      advance(room, 212);
      assert.equal(room.phase, 'fight');
      assert.equal(room.players.get(a.playerId)!.out, false);
      assert.equal(room.players.get(a.playerId)!.body.y, 0);
    }
  }
  assert.equal(room.winner, b.playerId);
  advance(room, 600);
  assert.equal(room.phase, 'results');
  assert.equal(room.players.get(b.playerId)!.score, 3);
  assert.throws(() => room.start(b.playerId, true));
  const oldId = room.matchId;
  room.start(a.playerId, true);
  assert.notEqual(room.matchId, oldId);
  assert.equal(room.round, 1);
  assert.equal(room.players.get(b.playerId)!.score, 0);
});

test('sumo: simultaneous falls award no point, including the last falling body', () => {
  const { room, a, b } = fixture();
  const first = room.players.get(a.playerId)!, last = room.players.get(b.playerId)!;
  first.body.falling = true; first.body.y = -5;
  last.body.falling = true; last.body.y = -1;
  room.advance();
  assert.equal(room.phase, 'fight');
  advance(room, 30);
  assert.equal(room.phase, 'over');
  assert.equal(room.roundWinner, null);
  assert.equal(first.score + last.score, 0);
});

test('sumo: input validation, sequencing, cooldown and neutral input timeout', () => {
  const { room, a } = fixture();
  const input = { matchId: room.matchId, round: room.round, seq: 1, mx: 1, mz: 0, dash: false };
  for (const bad of [{ ...input, seq: NaN }, { ...input, mx: Infinity }, { ...input, mz: 2 },
    { ...input, matchId: 'old' }, { ...input, round: 99 }]) assert.equal(room.input(a.playerId, 'socket-a', bad), false);
  assert.equal(room.input(a.playerId, 'someone-else', input), false);
  assert.equal(room.input(a.playerId, 'socket-a', input), true);
  assert.equal(room.input(a.playerId, 'socket-a', input), false);
  room.advance();
  const p = room.players.get(a.playerId)!;
  assert.equal(p.lastSeq, 1); assert(p.body.x > 0);
  advance(room, 20); assert.equal(p.mx, 0);
  room.input(a.playerId, 'socket-a', { ...input, seq: 2, dash: true }); room.advance();
  const cooldown = p.body.dashCd;
  assert(cooldown > 1);
  room.input(a.playerId, 'socket-a', { ...input, seq: 3, dash: true }); room.advance();
  assert(p.body.dashCd < cooldown, 'repeated dash does not reset cooldown');
});

test('sumo: disconnect grace, resume identity, no mid-round resurrection or point farming', () => {
  const { room, a, b } = fixture();
  room.disconnect('socket-a');
  assert.equal(room.controllerId, b.playerId);
  advance(room, 15);
  const before = { ...room.players.get(a.playerId)!.body };
  const resumed = room.join('socket-a2', 'not used', a.token);
  assert.equal(resumed.playerId, a.playerId);
  assert.deepEqual(room.players.get(a.playerId)!.body, before);
  assert.throws(() => room.join('socket-a3', 'A', a.token));
  room.disconnect('socket-a2'); advance(room, 302);
  assert.equal(room.players.get(a.playerId)!.out, true);
  assert.equal(room.players.get(b.playerId)!.score, 1);
  room.join('socket-a3', 'A', a.token);
  assert.equal(room.players.get(a.playerId)!.out, true);
  room.disconnect('socket-a3'); advance(room, 500);
  assert.equal(room.phase, 'waiting');
  assert.equal(room.players.get(b.playerId)!.score, 1);
});

test('sumo: late join spectates until next round, capacity is enforced', () => {
  const { room, a } = fixture();
  const late = room.join('late', 'Late');
  assert(!room.activeIds.includes(late.playerId)); assert(room.players.get(late.playerId)!.out);
  lose(room, a.playerId); advance(room, 106);
  assert(room.activeIds.includes(late.playerId)); assert(!room.players.get(late.playerId)!.out);
  while (room.players.size < 30) room.join(`socket-${room.players.size}`, 'Other');
  assert.throws(() => room.join('extra', 'Extra'), /30/);
  const state = JSON.stringify(room.snapshot());
  assert(!state.includes('tokenHash') && !state.includes('socketId'));
});
