import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { applyMahjongMove, createMahjongBoard, isMahjongFree, MAHJONG_TILE_GROUPS } from '../../packages/game-rules/src/mahjong';

test('bundled Riichi artwork contains every tile symbol', () => {
  const svg = readFileSync(new URL('../../apps/web/public/mahjong/riichi.svg', import.meta.url), 'utf8');
  const defs = svg.slice(svg.indexOf('<defs>'), svg.indexOf('</defs>'));
  assert.ok(defs.startsWith('<defs>'));
  for (const face of MAHJONG_TILE_GROUPS.flat()) {
    assert.ok(defs.includes(`id="${face}"`), `missing artwork for ${face}`);
  }
});

test('source layouts produce deterministic, playable 144-tile deals', () => {
  const layouts = new Set<string>();
  for (let seed = 1; seed <= 200; seed++) {
    const board = createMahjongBoard(seed);
    assert.deepEqual(board, createMahjongBoard(seed));
    assert.equal(board.tiles.length, 144);
    const positions = board.tiles.map(({ z, x, y }) => [(77 * x - 16 * z) / 2, (102 * y - 16 * z) / 2]);
    const width = Math.max(...positions.map(([x]) => x + 82)) - Math.min(...positions.map(([x]) => x));
    const height = Math.max(...positions.map(([, y]) => y + 107)) - Math.min(...positions.map(([, y]) => y));
    assert.ok(Math.max(width / height, height / width) <= 1.5, `seed ${seed} is too wide or tall`);
    layouts.add(JSON.stringify(board.tiles.map(({ z, x, y }) => [z, x, y])));
    for (const group of MAHJONG_TILE_GROUPS.keys()) {
      assert.equal(board.tiles.filter((tile) => tile.group === group).length, 4);
    }
    const free = board.tiles.map((_, index) => index).filter((index) => isMahjongFree(board, index));
    assert.ok(free.some((first) => free.some((second) => first !== second && board.tiles[first].group === board.tiles[second].group)), `seed ${seed} has a legal first pair`);
  }
  assert.ok(layouts.size >= 190, 'seeds generate distinct source maps');
});

test('matches require two free identical tiles and each player gets only two undos', () => {
  let board = createMahjongBoard(12345);
  const firstPair = () => {
    const free = board.tiles.map((_, index) => index).filter((index) => isMahjongFree(board, index));
    for (const first of free) for (const second of free) {
      if (first < second && board.tiles[first].group === board.tiles[second].group) return [first, second] as const;
    }
    throw Error('No playable pair');
  };
  assert.equal(applyMahjongMove(board, { type: 'mahjong.undo' }), null);
  assert.equal(applyMahjongMove(board, { type: 'mahjong.match', first: 0, second: 0 }), null);
  assert.equal(applyMahjongMove(board, { type: 'mahjong.hint' } as never), null);
  for (let count = 0; count < 2; count++) {
    const [first, second] = firstPair();
    const matched = applyMahjongMove(board, { type: 'mahjong.match', first, second });
    assert.ok(matched);
    assert.equal(matched.tiles[first].removed, true);
    board = matched;
    const undone = applyMahjongMove(board, { type: 'mahjong.undo' });
    assert.ok(undone);
    assert.equal(undone.tiles[first].removed, false);
    assert.equal(undone.undoUsed, count + 1);
    board = undone;
  }
  const [first, second] = firstPair();
  board = applyMahjongMove(board, { type: 'mahjong.match', first, second })!;
  assert.equal(applyMahjongMove(board, { type: 'mahjong.undo' }), null);
});
