import test from 'node:test';
import assert from 'node:assert/strict';
import {
  UNSPOOL_LEVELS,
  applyUnspoolMove,
  createUnspoolBoard,
} from '../../packages/game-rules/src/unspool';
// @ts-expect-error Upstream solver is plain JavaScript.
import { solveGreedy } from '../../third-party/UnSpool/src/js/core/solver.js';

test('UnSpool restricts deterministic levels to the configured difficulty ranges', () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(UNSPOOL_LEVELS).map(([difficulty, levels]) => [difficulty, levels.length])),
    { easy: 50, medium: 150, hard: 300 },
  );

  const first = createUnspoolBoard('medium', 'unspool-medium-pool', 42);
  const second = createUnspoolBoard('medium', 'unspool-medium-pool', 42);
  assert.equal(first.level, second.level);
  assert.equal(first.width, second.width);
  assert.equal(first.height, second.height);
  assert.deepEqual(first.arrows, second.arrows);
  assert.deepEqual(first.mask, second.mask);
  assert.equal(first.left, first.arrows.length);
});

test('UnSpool keeps the board playable after a blocked tap', () => {
  const board = createUnspoolBoard('easy', 'unspool-easy-0001', 7);
  const blocked = board.arrows
    .filter((arrow) => board.alive[arrow.id])
    .map((arrow) => applyUnspoolMove(board, { type: 'unspool.tap', id: arrow.id }))
    .find((candidate) => candidate && candidate.left === board.left);
  assert.ok(blocked);
  let next = board;
  for (let i = 0; i < 50; i++) {
    next = applyUnspoolMove(next, { type: 'unspool.tap', id: blocked.lastAction!.id })!;
    assert.equal(next.left, board.left);
  }
  const free = board.arrows.find((arrow) => {
    const result = applyUnspoolMove(next, { type: 'unspool.tap', id: arrow.id });
    return result && result.left < next.left;
  });
  assert.ok(free);
  assert.ok(applyUnspoolMove(next, { type: 'unspool.tap', id: free.id })!.left < board.left);
});

test('UnSpool level 500 remains solvable after hundreds of moves', () => {
  let board = createUnspoolBoard('hard', 'unspool-hard-0500', 7);
  const source = {
    w: board.width, h: board.height, n: board.width * board.height,
    mask: Uint8Array.from(board.mask), special: Uint8Array.from(board.special),
    portal: Int16Array.from(board.portal), gems: board.gems,
    arrows: board.arrows, bands: board.bands, fog: board.fog,
  };
  const order: number[] = solveGreedy(source).order;
  assert.ok(board.arrows.some((arrow) => arrow.cells.length === 1));
  for (const id of order) {
    while (board.alive[id]) {
      const next = applyUnspoolMove(board, { type: 'unspool.tap', id });
      assert.ok(next);
      assert.ok(next.left < board.left || next.armor[id] < board.armor[id], String(id));
      board = next;
    }
  }
  assert.equal(board.left, 0);
  assert.equal(board.solved, true);
});
