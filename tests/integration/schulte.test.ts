import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applySchulteMove,
  createSchulteBoard,
  isSchulteWon,
  SCHULTE_CELL_COUNT,
} from '../../packages/game-rules/src/schulte';

test('Schulte creates a reproducible 10x10 permutation of 1->100', () => {
  const first = createSchulteBoard(12345);
  const second = createSchulteBoard(12345);
  assert.deepEqual(first, second);
  assert.equal(first.size, 10);
  assert.equal(first.cells.length, SCHULTE_CELL_COUNT);
  assert.deepEqual(
    [...first.cells].map((cell) => cell.number).sort((a, b) => a - b),
    Array.from({ length: 100 }, (_, i) => i + 1),
  );
  assert.equal(first.nextNumber, 1);
  assert.equal(isSchulteWon(first), false);
});

test('Schulte validates wrong clicks, host options and a full 1->100 solve', () => {
  let board = createSchulteBoard(9876, {
    shuffleNumbers: true,
    turnNumbers: true,
    spinNumbers: true,
    show69Dot: true,
  });
  const wrongIndex = board.cells.findIndex((cell) => cell.number !== 1);
  const wrongResult = applySchulteMove(board, { type: 'schulte.select', index: wrongIndex });
  assert.ok(wrongResult);
  board = wrongResult;
  assert.equal(board.wrongClicks, 1);
  assert.equal(board.nextNumber, 1);
  assert.deepEqual(board.options, {
    shuffleNumbers: true,
    turnNumbers: true,
    spinNumbers: true,
    show69Dot: true,
  });

  for (let number = 1; number <= 100; number += 1) {
    const index = board.cells.findIndex((cell) => cell.number === number);
    assert.notEqual(index, -1, `missing number ${number}`);
    const next = applySchulteMove(board, { type: 'schulte.select', index });
    assert.ok(next);
    board = next;
  }

  assert.equal(board.correctClicks, 100);
  assert.equal(board.nextNumber, 101);
  assert.equal(isSchulteWon(board), true);
  assert.equal(applySchulteMove(board, { type: 'schulte.select', index: 0 }), null);
});
