import test from 'node:test';
import assert from 'node:assert/strict';
import { mk } from './helpers.mjs';
import { createState, castRay, canLaunch, tap, launch, freeArrows, snapshotState, restoreState, headOf } from '../src/js/core/engine.js';
import { solveGreedy, peel, pickHint, metrics } from '../src/js/core/solver.js';
import { HIT } from '../src/js/core/constants.js';

test('a ray that leaves the board is free', () => {
  const b = mk(4, 1, [{ cells: [[0, 0], [1, 0]], dir: 'R' }]);
  const st = createState(b);
  const ray = castRay(b, st.occ, headOf(b.arrows[0]), b.arrows[0].dir);
  assert.equal(ray.hit, HIT.FREE);
  assert.deepEqual(ray.cells, [2, 3]);
});

test('tapping a free arrow launches it and frees its cells', () => {
  const b = mk(4, 1, [{ cells: [[0, 0], [1, 0]], dir: 'R' }]);
  const st = createState(b);
  const ev = tap(b, st, 0);
  assert.equal(ev.type, 'launch');
  assert.equal(ev.win, true);
  assert.equal(st.left, 0);
  assert.ok(st.occ.every((v) => v === -1));
  assert.equal(tap(b, st, 0).type, 'gone');
});

test('an arrow in the way blocks the launch and names the blocker', () => {
  const b = mk(5, 1, [{ cells: [[0, 0], [1, 0]], dir: 'R' }, { cells: [[3, 0]], dir: 'R' }]);
  const st = createState(b);
  const ev = tap(b, st, 0);
  assert.equal(ev.type, 'blocked');
  assert.equal(ev.blocker, 1);
  assert.equal(st.left, 2, 'a bump changes nothing');
  assert.equal(tap(b, st, 1).type, 'launch');
  assert.equal(tap(b, st, 0).type, 'launch');
});

test('a stone blocks forever', () => {
  const b = mk(5, 1, [{ cells: [[0, 0], [1, 0]], dir: 'R' }], { stones: [[3, 0]] });
  const st = createState(b);
  const ev = tap(b, st, 0);
  assert.equal(ev.type, 'blocked');
  assert.equal(ev.blocker, HIT.STONE);
  assert.equal(solveGreedy(b).solvable, false);
});

test('portals teleport the ray and it keeps its direction', () => {
  // arrow at x=0 pointing right, portal pair at (2,0) and (2,2): the ray continues along row 2 -> wait, same direction
  // (right) from the destination, so it travels along row 2.
  const b = mk(5, 3, [{ cells: [[0, 0], [1, 0]], dir: 'R' }, { cells: [[4, 2]], dir: 'U' }], { portals: [[[2, 0], [2, 2]]] });
  const st = createState(b);
  const ray = castRay(b, st.occ, headOf(b.arrows[0]), b.arrows[0].dir);
  assert.equal(ray.hit, 1, 'ray re-emerges on row 2 and hits the arrow at (4,2)');
  assert.equal(ray.jumps.length, 1);
  assert.equal(tap(b, st, 1).type, 'launch');
  assert.equal(tap(b, st, 0).type, 'launch');
});

test('lock and key: a locked arrow cannot move until its key arrow is gone', () => {
  const b = mk(4, 3, [
    { cells: [[0, 0], [1, 0]], dir: 'R', lock: 1 },
    { cells: [[0, 2], [1, 2]], dir: 'R', key: true },
  ]);
  const st = createState(b);
  assert.equal(tap(b, st, 0).type, 'locked');
  assert.equal(tap(b, st, 1).type, 'launch');
  assert.equal(tap(b, st, 0).type, 'launch');
});

test('twins launch together and are blocked together', () => {
  const b = mk(5, 3, [
    { cells: [[0, 0], [1, 0]], dir: 'R', twin: 1 },
    { cells: [[0, 2], [1, 2]], dir: 'R', twin: 0 },
    { cells: [[3, 2]], dir: 'U' },
  ]);
  const st = createState(b);
  const ev = tap(b, st, 0);
  assert.equal(ev.type, 'blocked', 'the twin is blocked, so tapping the free one fails too');
  assert.equal(ev.blocker, 2);
  tap(b, st, 2);
  const ok = tap(b, st, 0);
  assert.equal(ok.type, 'launch');
  assert.deepEqual(ok.ids.sort(), [0, 1]);
  assert.equal(st.left, 0);
});

test('armour takes extra taps', () => {
  const b = mk(3, 1, [{ cells: [[0, 0]], dir: 'R', armor: 2 }]);
  const st = createState(b);
  assert.deepEqual([tap(b, st, 0).type, tap(b, st, 0).type, tap(b, st, 0).type], ['crack', 'crack', 'launch']);
});

test('colour order: only the lowest remaining band can move', () => {
  const b = mk(4, 3, [
    { cells: [[0, 0]], dir: 'R', band: 1 },
    { cells: [[0, 2]], dir: 'R', band: 0 },
  ], { bands: 2 });
  const st = createState(b);
  assert.equal(tap(b, st, 0).type, 'band');
  assert.equal(tap(b, st, 1).type, 'launch');
  assert.equal(tap(b, st, 0).type, 'launch');
});

test('bombs shatter touching arrows, chains included', () => {
  const b = mk(5, 3, [
    { cells: [[0, 1], [1, 1]], dir: 'R', bomb: true },
    { cells: [[1, 0]], dir: 'U', bomb: true },     // touches the first bomb: pops, and is itself a bomb
    { cells: [[2, 0]], dir: 'U' },                 // touches the second: chain pop
    { cells: [[4, 2]], dir: 'D' },                 // far away: survives
  ]);
  const st = createState(b);
  const ev = tap(b, st, 0);
  assert.equal(ev.type, 'launch');
  assert.deepEqual(ev.popped.sort(), [1, 2]);
  assert.equal(st.left, 1);
});

test('gems on the path of a sliding arrow are collected', () => {
  const b = mk(5, 1, [{ cells: [[0, 0]], dir: 'R' }], { gems: [[2, 0], [3, 0]] });
  const st = createState(b);
  const ev = tap(b, st, 0);
  assert.equal(ev.gems.length, 2);
  assert.equal(st.gemsLeft, 0);
});

test('solver: head-on arrows are an unsolvable deadlock, greedy order solves normal boards', () => {
  const dead = mk(4, 1, [{ cells: [[0, 0]], dir: 'R' }, { cells: [[1, 0]], dir: 'L' }]);
  assert.equal(solveGreedy(dead).solvable, false);
  const ok = mk(4, 2, [{ cells: [[0, 0]], dir: 'R' }, { cells: [[2, 0]], dir: 'R' }, { cells: [[1, 1]], dir: 'D' }]);
  const sol = solveGreedy(ok);
  assert.equal(sol.solvable, true);
  assert.equal(sol.order.length, 3);
  // replaying the order with real taps must clear the board
  const st = createState(ok);
  for (const id of sol.order) assert.equal(tap(ok, st, id).type, 'launch');
  assert.equal(st.left, 0);
});

test('peel layers and hints: hint points at a free arrow that unblocks the most', () => {
  const b = mk(6, 2, [
    { cells: [[0, 0]], dir: 'R' },   // blocked by 1
    { cells: [[2, 0]], dir: 'R' },   // blocked by 2
    { cells: [[4, 0]], dir: 'R' },   // free
    { cells: [[0, 1]], dir: 'D' },   // free, unrelated
  ]);
  const p = peel(b);
  assert.deepEqual(Array.from(p.layer), [2, 1, 0, 0]);
  const st = createState(b);
  assert.deepEqual(freeArrows(b, st), [2, 3]);
  assert.equal(pickHint(b, st), 2);
  const m = metrics(b);
  assert.equal(m.depth, 3);
  assert.equal(m.free0, 2);
});

test('snapshot / restore round trip', () => {
  const b = mk(5, 3, [
    { cells: [[0, 0]], dir: 'R', armor: 2 },
    { cells: [[0, 2]], dir: 'R' },
    { cells: [[4, 1]], dir: 'U' },
  ], { gems: [[2, 2]] });
  const st = createState(b);
  tap(b, st, 0); // crack
  tap(b, st, 1); // launch (collects the gem)
  const snap = JSON.parse(JSON.stringify(snapshotState(b, st)));
  const st2 = restoreState(b, snap);
  assert.equal(st2.left, st.left);
  assert.deepEqual(Array.from(st2.alive), Array.from(st.alive));
  assert.deepEqual(Array.from(st2.armor), Array.from(st.armor));
  assert.equal(st2.gemsLeft, 0);
  assert.deepEqual(Array.from(st2.occ), Array.from(st.occ));
  // garbage snapshots never throw
  assert.doesNotThrow(() => restoreState(b, { alive: [99, -1, 'x'], armor: [[7, 3]], gems: [1e9] }));
  assert.doesNotThrow(() => restoreState(b, null));
});

test('canLaunch reports reasons', () => {
  const b = mk(4, 1, [{ cells: [[0, 0]], dir: 'R' }, { cells: [[2, 0]], dir: 'R' }]);
  const st = createState(b);
  assert.equal(canLaunch(b, st, 0).reason, 'blocked');
  launch(b, st, 1);
  assert.equal(canLaunch(b, st, 1).reason, 'gone');
  assert.equal(canLaunch(b, st, 0).ok, true);
});
