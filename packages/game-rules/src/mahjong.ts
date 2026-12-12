import type { GameMoveAction, MahjongBoardView } from '@game/protocol';
import { generateSeededRandomMapping } from './vendor/mah/model/random-layout/random-layout';

// ffalt/mah's 36 Riichi matching groups. Flowers and seasons are four
// different pictures within each matching group, as in the source game.
export const MAHJONG_TILE_GROUPS = [
  ...['do', 'ch', 'ba'].flatMap((suit) => Array.from({ length: 9 }, (_, index) => Array(4).fill(`t_${suit}${index + 1}`) as string[])),
  ['t_se_spring', 't_se_summer', 't_se_fall', 't_se_winter'],
  ...['north', 'south', 'east', 'west'].map((wind) => Array(4).fill(`t_wi_${wind}`) as string[]),
  ['t_fl_bamboo', 't_fl_chrysanthemum', 't_fl_orchid', 't_fl_plum'],
  ...['green', 'white', 'red'].map((dragon) => Array(4).fill(`t_dr_${dragon}`) as string[]),
];

function randomFromSeed(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let result = Math.imul(value ^ (value >>> 15), 1 | value);
    result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

export function isMahjongFree(board: MahjongBoardView, index: number): boolean {
  const tile = board.tiles[index];
  if (!tile || tile.removed) return false;
  const active = board.tiles.filter((other, otherIndex) => otherIndex !== index && !other.removed);
  if (active.some((other) => other.z === tile.z + 1 && Math.abs(other.x - tile.x) <= 1 && Math.abs(other.y - tile.y) <= 1)) return false;
  const left = active.some((other) => other.z === tile.z && other.x === tile.x - 2 && Math.abs(other.y - tile.y) <= 1);
  const right = active.some((other) => other.z === tile.z && other.x === tile.x + 2 && Math.abs(other.y - tile.y) <= 1);
  return !left || !right;
}

export function createMahjongBoard(seed: number): MahjongBoardView {
  // Try the source's random families and mirror options until the board is
  // reasonably square. The seed keeps the choice identical for all players.
  let mapping: ReturnType<typeof generateSeededRandomMapping> = [];
  let bestAspect = Number.POSITIVE_INFINITY;
  for (let candidate = 0; candidate < 16; candidate++) {
    const next = generateSeededRandomMapping(`game-${seed}-${candidate}`, 'random', 'random', 'random');
    if (next.length !== 144) continue;
    const positions = next.map(([z, x, y]) => [(77 * x - 16 * z) / 2, (102 * y - 16 * z) / 2]);
    const width = Math.max(...positions.map(([x]) => x + 82)) - Math.min(...positions.map(([x]) => x));
    const height = Math.max(...positions.map(([, y]) => y + 107)) - Math.min(...positions.map(([, y]) => y));
    const aspect = Math.abs(Math.log(width / height));
    if (aspect < bestAspect) { mapping = next; bestAspect = aspect; }
    if (aspect <= Math.log(1.25)) break;
  }
  if (mapping.length !== 144) throw new Error('Mahjong source layout generation failed');
  const random = randomFromSeed(seed ^ 0x6d6168);
  const pairDeck = shuffle(MAHJONG_TILE_GROUPS.flatMap((faces, group) => [
    { group, faces: [faces[0], faces[1]] },
    { group, faces: [faces[2], faces[3]] },
  ]), random);
  for (let attempt = 0; attempt < 100; attempt++) {
    const board: MahjongBoardView = {
      kind: 'mahjong',
      tiles: mapping.map(([z, x, y]) => ({ z, x, y, face: '', group: -1, removed: false })),
      history: [], undoUsed: 0, shuffleUsed: 0, moveCount: 0,
    };
    const remaining = new Set(board.tiles.map((_, index) => index));
    const removalOrder: [number, number][] = [];
    while (remaining.size) {
      const free = [...remaining].filter((index) => isMahjongFree(board, index));
      if (free.length < 2) break;
      const [first, second] = shuffle(free, random).slice(0, 2);
      board.tiles[first].removed = true;
      board.tiles[second].removed = true;
      remaining.delete(first);
      remaining.delete(second);
      removalOrder.push([first, second]);
    }
    if (remaining.size) continue;
    removalOrder.forEach(([first, second], index) => {
      board.tiles[first].face = pairDeck[index].faces[0];
      board.tiles[second].face = pairDeck[index].faces[1];
      board.tiles[first].group = pairDeck[index].group;
      board.tiles[second].group = pairDeck[index].group;
    });
    board.tiles.forEach((tile) => { tile.removed = false; });
    return board;
  }
  throw new Error('Could not construct a solvable Mahjong deal');
}

function findMahjongRemovalOrder(board: MahjongBoardView, indices: number[], random: () => number): [number, number][] | null {
  for (let attempt = 0; attempt < 100; attempt++) {
    const tiles = board.tiles.map((tile) => ({ ...tile }));
    const remaining = new Set(indices);
    const order: [number, number][] = [];
    while (remaining.size) {
      const free = [...remaining].filter((index) => isMahjongFree({ ...board, tiles }, index));
      if (free.length < 2) break;
      const [first, second] = shuffle(free, random).slice(0, 2);
      tiles[first].removed = true;
      tiles[second].removed = true;
      remaining.delete(first);
      remaining.delete(second);
      order.push([first, second]);
    }
    if (!remaining.size) return order;
  }
  return null;
}

function makeFlatMahjongRemovalOrder(indices: number[]): { positions: Map<number, [number, number]>; order: [number, number][] } {
  const positions = new Map<number, [number, number]>();
  const order: [number, number][] = [];
  let offset = 0;
  let row = 0;
  while (offset < indices.length) {
    const count = Math.min(12, indices.length - offset);
    const startColumn = Math.floor((12 - count) / 2);
    const rowIndices = indices.slice(offset, offset + count);
    rowIndices.forEach((index, column) => positions.set(index, [startColumn + column, row]));
    for (let left = 0, right = count - 1; left < right; left++, right--) {
      order.push([rowIndices[left], rowIndices[right]]);
    }
    offset += count;
    row++;
  }
  const verticalOffset = Math.floor((12 - row) / 2);
  for (const [index, [column, tileRow]] of positions) positions.set(index, [column, tileRow + verticalOffset]);
  return { positions, order };
}

export function applyMahjongMove(board: MahjongBoardView, action: GameMoveAction): MahjongBoardView | null {
  if (action.type === 'mahjong.shuffle') {
    const shuffleUsed = board.shuffleUsed ?? 0;
    if (shuffleUsed >= 2) return null;
    const remainingIndices = board.tiles.flatMap((tile, index) => tile.removed ? [] : [index]);
    if (remainingIndices.length < 2) return null;

    const random = randomFromSeed((board.moveCount + 1) ^ ((shuffleUsed + 1) * 0x45d9f3b) ^ 0x4d41484a);
    const assignments = shuffle(remainingIndices.map((index) => ({
      face: board.tiles[index].face,
      group: board.tiles[index].group,
    })), random);
    const tiles = board.tiles.map((tile) => ({ ...tile }));
    let removalOrder = findMahjongRemovalOrder({ ...board, tiles }, remainingIndices, random);
    if (!removalOrder) {
      const flat = makeFlatMahjongRemovalOrder(remainingIndices);
      removalOrder = flat.order;
      const allPositions = Array.from({ length: 144 }, (_, index) => [index % 12, Math.floor(index / 12)] as [number, number]);
      const occupied = new Set<number>();
      for (const [index, [column, row]] of flat.positions) {
        const slot = row * 12 + column;
        occupied.add(slot);
        tiles[index].x = column * 2;
        tiles[index].y = row * 2;
        tiles[index].z = 0;
      }
      const unused = allPositions.filter((_, slot) => !occupied.has(slot));
      let nextUnused = 0;
      board.tiles.forEach((tile, index) => {
        if (!tile.removed) return;
        const [column, row] = unused[nextUnused++];
        tiles[index].x = column * 2;
        tiles[index].y = row * 2;
        tiles[index].z = 0;
      });
    }

    const byGroup = new Map<number, typeof assignments>();
    assignments.forEach((assignment) => {
      const group = byGroup.get(assignment.group) || [];
      group.push(assignment);
      byGroup.set(assignment.group, group);
    });
    const matchingPairs = shuffle([...byGroup.values()].flatMap((group) => {
      const pairs: (typeof assignments)[] = [];
      while (group.length >= 2) pairs.push(group.splice(0, 2));
      return pairs;
    }), random);
    if (matchingPairs.length !== removalOrder.length) return null;
    removalOrder.forEach(([first, second], pairIndex) => {
      const [firstAssignment, secondAssignment] = matchingPairs[pairIndex];
      tiles[first].face = firstAssignment.face;
      tiles[first].group = firstAssignment.group;
      tiles[second].face = secondAssignment.face;
      tiles[second].group = secondAssignment.group;
    });

    return { ...board, tiles, shuffleUsed: shuffleUsed + 1, moveCount: board.moveCount + 1 };
  }
  if (action.type === 'mahjong.undo') {
    if (board.undoUsed >= 2 || board.history.length === 0) return null;
    const history = board.history.slice(0, -1);
    const [first, second] = board.history.at(-1)!;
    return { ...board, tiles: board.tiles.map((tile, index) => index === first || index === second ? { ...tile, removed: false } : tile), history, undoUsed: board.undoUsed + 1, moveCount: board.moveCount + 1 };
  }
  if (action.type !== 'mahjong.match') return null;
  const { first, second } = action;
  if (!Number.isInteger(first) || !Number.isInteger(second) || first === second ||
      first < 0 || second < 0 || first >= board.tiles.length || second >= board.tiles.length ||
      board.tiles[first].group !== board.tiles[second].group ||
      !isMahjongFree(board, first) || !isMahjongFree(board, second)) return null;
  return { ...board, tiles: board.tiles.map((tile, index) => index === first || index === second ? { ...tile, removed: true } : tile), history: [...board.history, [first, second]], undoUsed: board.undoUsed, moveCount: board.moveCount + 1 };
}
