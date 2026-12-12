import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyM4Move, createM4Board, isM4Won, JIGSAW_IMAGES, JIGSAW_PIECES, jigsawGrid, publicM4Board, resetM4Board } from '@game/game-rules';
import { jigsawMergeAction, jigsawSolution } from './jigsaw-helpers';
import { GENERATED_RUSH_PUZZLES } from '../../packages/game-rules/src/vendor/rush/generated';
import { parseSlidingLayout } from '../../packages/game-rules/src/m4';
import { solveSlidingPuzzle } from '../../packages/game-rules/src/m4';
import { solve } from '../../packages/game-rules/src/vendor/decanta/solver';
import { WATER_LEVELS } from '../../packages/game-rules/src/vendor/decanta/levels';
import type { JigsawBoardView, MemoryBoardView, SlidingBlockBoardView } from '@game/protocol';

test('Memoria: only opened cards are visible; third card waits for mismatch flip-back', () => {
  let board = createM4Board('memory-match', 'easy', 'mem-easy-01', 42) as MemoryBoardView;
  assert.equal(board.kind, 'memory-match');
  if (board.kind !== 'memory-match') return;
  assert.equal((publicM4Board(board, 0) as MemoryBoardView).cards.every((card) => card.symbol === null), true);
  const a = 0;
  const b = board.cards.findIndex((card) => card.symbol !== board.cards[a].symbol);
  board = applyM4Move(board, { type: 'memory.flip', index: a }, 100)! as MemoryBoardView;
  assert.equal((publicM4Board(board, 100) as MemoryBoardView).cards.filter((card) => card.symbol !== null).length, 1);
  board = applyM4Move(board, { type: 'memory.flip', index: b }, 200)! as MemoryBoardView;
  assert.equal(applyM4Move(board, { type: 'memory.flip', index: 2 }, 300), null);
  assert.equal((publicM4Board(board, 1100) as MemoryBoardView).cards.every((card) => card.symbol === null), true);
  assert.ok(applyM4Move(board, { type: 'memory.flip', index: 2 }, 1101));
  const pairs = new Map<string, number[]>();
  const fresh = resetM4Board(board);
  assert.equal(fresh.kind, 'memory-match');
  if (fresh.kind !== 'memory-match') return;
  fresh.cards.forEach((card, id) => pairs.set(card.symbol!, [...(pairs.get(card.symbol!) || []), id]));
  let solved = fresh;
  for (const [first, second] of pairs.values()) {
    solved = applyM4Move(solved, { type: 'memory.flip', index: first }, 2000)! as typeof solved;
    solved = applyM4Move(solved, { type: 'memory.flip', index: second }, 2001)! as typeof solved;
  }
  assert.equal(isM4Won(solved), true);
});

test('Decanta: four-layer random boards are reproducible, solvable and conserve color units', () => {
  for (const [difficulty, colors, ref] of [
    ['easy', 4, 'ws-easy-01'], ['medium', 6, 'ws-med-01'], ['hard', 8, 'ws-hard-01'],
  ] as const) {
    let board = createM4Board('water-sort', difficulty, ref, 120_000 + colors);
    assert.equal(board.kind, 'water-sort');
    if (board.kind !== 'water-sort') continue;
    assert.equal(board.capacity, 4);
    assert.equal(board.tubes.length, colors + 2);
    assert.equal(board.tubes.filter((tube) => tube.length === 0).length, 2);
    assert.ok(board.tubes.every((tube) => tube.length === 0 || tube.length === 4));
    assert.deepEqual(createM4Board('water-sort', difficulty, ref, 120_000 + colors), board);
    assert.notDeepEqual(createM4Board('water-sort', difficulty, ref, 120_001 + colors), board);
    const solution = solve({ tubes: board.tubes, capacity: board.capacity });
    assert.equal(solution.solved, true, ref);
    assert.ok((solution.moves?.length ?? 0) > 0, ref);
    const initialColors = board.tubes.flat().sort((a, b) => a - b);
    assert.equal(applyM4Move(board, { type: 'water.pour', from: 0, to: 0 }, 0), null);
    for (const move of solution.moves || []) {
      const next = applyM4Move(board, { type: 'water.pour', from: move.from, to: move.to }, 0);
      assert.ok(next, ref);
      board = next as typeof board;
      assert.deepEqual(board.tubes.flat().sort((a, b) => a - b), initialColors);
    }
    assert.equal(isM4Won(board), true, ref);
  }
});

test('Decanta: all pinned four-layer fallback boards remain solvable', () => {
  for (const [ref, source] of Object.entries(WATER_LEVELS)) {
    const colors = ref.includes('easy') ? 4 : ref.includes('med') ? 6 : 8;
    assert.equal(source.tubes.length, colors + 2, ref);
    assert.equal(source.tubes.flat().length, colors * 4, ref);
    const solution = solve({ tubes: source.tubes, capacity: 4 });
    assert.equal(solution.solved, true, ref);
    assert.equal(solution.moves?.length, source.optimalMoves, ref);
  }
});

test('Jigsaw source: shared photo, source grid, connected merges and completion at every difficulty', () => {
  for (const [difficulty, ref] of [['easy', 'jig-easy-01'], ['medium', 'jig-med-01'], ['hard', 'jig-hard-01']] as const) {
    let board = createM4Board('jigsaw', difficulty, ref, 7) as JigsawBoardView;
    assert.equal(board.kind, 'jigsaw');
    if (board.kind !== 'jigsaw') continue;
    const image = JIGSAW_IMAGES.find((item) => item.key === board.imageKey)!;
    assert.deepEqual({ rows: board.rows, columns: board.columns }, jigsawGrid(
      JIGSAW_PIECES[difficulty], image.width, image.height));
    assert.equal(board.rows * board.columns, JIGSAW_PIECES[difficulty]);
    assert.equal(board.groups.length, board.rows * board.columns);
    assert.equal(applyM4Move(board, jigsawMergeAction(board, [[0, 2], ...board.groups.slice(1).filter((g) => g[0] !== 2)]), 0), null);
    const ids = Array.from({ length: board.rows * board.columns }, (_, id) => id);
    assert.equal(applyM4Move(board, jigsawMergeAction(board, [ids]), 0), null,
      'A fabricated single move must not complete the puzzle');
    assert.equal(applyM4Move(board, jigsawMergeAction(board, [[0, 1, 2], ...ids.slice(3).map((id) => [id])]), 0), null,
      'One move must not merge three groups');
    const validFirstMerge = jigsawMergeAction(board, [[0, 1], ...ids.slice(2).map((id) => [id])]);
    if (validFirstMerge.type !== 'jigsaw.merge') throw new Error('Unexpected action');
    assert.equal(applyM4Move(board, { ...validFirstMerge, groups: [null, ...validFirstMerge.groups.slice(1)] } as never, 0), null);
    assert.equal(applyM4Move(board, { ...validFirstMerge, sourceState: 'null' }, 0), null);
    for (const action of jigsawSolution(board)) board = applyM4Move(board, action, 0)! as typeof board;
    assert.equal(isM4Won(board), true);
    assert.equal(board.groups.length, 1);
    assert.equal(applyM4Move(board, jigsawMergeAction(board, board.groups), 0), null);
  }
});

test('Rush Hour: seeded boards are reproducible, solvable, and server-validated', () => {
  assert.equal(GENERATED_RUSH_PUZZLES.length, 100);
  assert.equal(new Set(GENERATED_RUSH_PUZZLES.map((puzzle) => puzzle.layout.join(''))).size, 100);
  for (const puzzle of GENERATED_RUSH_PUZZLES) {
    const { blocks, walls } = parseSlidingLayout(puzzle.layout);
    assert.ok(walls.length >= 1 && walls.length <= 2);
    const answer = solveSlidingPuzzle(blocks, 50000, walls);
    assert.equal(answer?.length, puzzle.shortestMoves);
  }
  const wallCase: SlidingBlockBoardView = {
    kind: 'sliding-block',
    blocks: [{ x: 0, y: 2, w: 2, h: 1, axis: 'x' }, { x: 2, y: 1, w: 1, h: 2, axis: 'y' }],
    initialBlocks: [{ x: 0, y: 2, w: 2, h: 1, axis: 'x' }, { x: 2, y: 1, w: 1, h: 2, axis: 'y' }],
    walls: [2], moveCount: 0, exited: false,
  };
  assert.equal(applyM4Move(wallCase, { type: 'block.slide', blockId: 1, x: 2, y: 0 }, 0), null);
  assert.ok(applyM4Move(wallCase, { type: 'block.slide', blockId: 1, x: 2, y: 2 }, 0));
  for (const [difficulty, ref, minimum, maximum] of [
    ['easy', 'rush-easy-01', 9, 16], ['medium', 'rush-medium-01', 18, 30], ['hard', 'rush-hard-01', 31, 51],
  ] as const) {
    for (const seed of [0, 1, 42, 20261210]) {
      const candidate = createM4Board('sliding-block', difficulty, ref, seed) as SlidingBlockBoardView;
      const repeated = createM4Board('sliding-block', difficulty, ref, seed) as SlidingBlockBoardView;
      assert.deepEqual(candidate.blocks, repeated.blocks);
      assert.deepEqual(candidate.walls, repeated.walls);
      assert.ok(candidate.walls.length > 0);
      const solution = solveSlidingPuzzle(candidate.blocks, 50000, candidate.walls);
      assert.ok(solution, `${difficulty} seed ${seed} has no solution`);
      assert.ok(solution.length >= minimum && solution.length <= maximum,
        `${difficulty} seed ${seed} needs ${solution.length} moves; expected ${minimum}–${maximum}`);
    }
    let board = createM4Board('sliding-block', difficulty, ref, 20261210) as SlidingBlockBoardView;
    const shortest = solveSlidingPuzzle(board.blocks, 50000, board.walls);
    assert.ok(shortest, `${difficulty} board has no verified solution`);
    const target = board.blocks[0];
    assert.equal(applyM4Move(board, { type: 'block.slide', blockId: 0, x: target.x, y: target.y + 1 }, 0), null);
    for (const [blockId, block] of board.blocks.entries()) for (const direction of [-1, 1]) {
      const x = block.x + (block.axis === 'x' ? direction : 0);
      const y = block.y + (block.axis === 'y' ? direction : 0);
      if (x < 0 || y < 0 || x + block.w > 6 || y + block.h > 6) continue;
      if (board.walls.some((cell) => x <= cell % 6 && cell % 6 < x + block.w && y <= Math.floor(cell / 6) && Math.floor(cell / 6) < y + block.h))
        assert.equal(applyM4Move(board, { type: 'block.slide', blockId, x, y }, 0), null);
    }
    const path = shortest;
    for (const state of path) {
      const blockId = state.findIndex((block, id) => block.x !== board.blocks[id].x || block.y !== board.blocks[id].y);
      const moved = state[blockId];
      const next = applyM4Move(board, { type: 'block.slide', blockId, x: moved.x, y: moved.y }, 0);
      assert.ok(next, `${difficulty}: generated solution move was rejected`);
      board = next as SlidingBlockBoardView;
    }
    assert.equal(isM4Won(board), true, difficulty);
    assert.equal(resetM4Board(board).kind, 'sliding-block');
  }
});
