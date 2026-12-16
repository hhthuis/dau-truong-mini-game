import type {
  Difficulty, GameBoardView, GameKey, GameMoveAction, MemoryBoardView,
} from '@game/protocol';
import type { FlappyBirdOptions, SchulteOptions } from '@game/protocol';
import { applyMove as pour, canPour, isWin as waterWon } from './vendor/decanta/engine';
import { createWaterSortBoard } from './waterSort';
import { GENERATED_RUSH_PUZZLES } from './vendor/rush/generated';
import { applyMahjongMove, createMahjongBoard } from './mahjong';
import { createJigsawBoard, mergeJigsawGroups } from './jigsaw';
import { applyTangramMove, createTangramBoard } from './tangram';
import { applyFlowMove, createFlowBoard, resetFlowBoard } from './flowConnect';
import { applySchulteMove, createSchulteBoard, isSchulteWon, resetSchulteBoard, schulteProgress, SCHULTE_SIZE_BY_DIFFICULTY } from './schulte';
import { applyUnspoolMove, createUnspoolBoard, isUnspoolWon, resetUnspoolBoard, unspoolProgress } from './unspool';
import { applyFlappyBirdMove, createFlappyBirdBoard, flappyBirdProgress, isFlappyBirdWon, publicFlappyBirdBoard, resetFlappyBirdBoard } from './flappyBird';
import { applyMentalMathMove, createMentalMathBoard, isMentalMathWon, mentalMathProgress, publicMentalMathBoard, resetMentalMathBoard, MENTAL_MATH_MODES } from './mentalMath';
import { applyTwentyFourMove, createTwentyFourBoard, isTwentyFourWon, resetTwentyFourBoard, twentyFourProgress } from './twentyFour';

// Fisher–Yates deck construction and symbols adapted from Memoria (MIT).
const SYMBOLS = ['🦊','🐉','🌵','🎸','🔮','🍄','🦋','🌙','🎯','🚀','🌊','🎪','🦄','⚡','🍕','🎭'];
function rng(seed: number) {
  let n = seed >>> 0;
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

type SlidingBlock = { x: number; y: number; w: number; h: number; axis: 'x' | 'y' };
export function solveSlidingPuzzle(blocks: SlidingBlock[], maxStates = 50000, walls: readonly number[] = []): SlidingBlock[][] | null {
  const key = (state: SlidingBlock[]) => state.map((b) => `${b.x},${b.y}`).join(';');
  const start = blocks.map((b) => ({ ...b }));
  const queue: Array<{ state: SlidingBlock[]; parent: number; move: SlidingBlock[] | null }> = [{ state: start, parent: -1, move: null }];
  const seen = new Set([key(start)]);
  for (let head = 0; head < queue.length && seen.size <= maxStates; head++) {
    const { state } = queue[head];
    const hero = state[0];
    if (hero.x + hero.w === 6 && hero.y === 2) {
      const path: SlidingBlock[][] = [];
      for (let cursor = head; queue[cursor].parent >= 0; cursor = queue[cursor].parent) path.push(queue[cursor].state);
      return path.reverse();
    }
    for (let id = 0; id < state.length; id++) {
      const block = state[id];
      for (const direction of [-1, 1]) for (let distance = 1; distance <= 6; distance++) {
        const x = block.x + (block.axis === 'x' ? direction * distance : 0);
        const y = block.y + (block.axis === 'y' ? direction * distance : 0);
        if (x < 0 || y < 0 || x + block.w > 6 || y + block.h > 6) break;
        if (state.some((other, otherId) => otherId !== id && x < other.x + other.w && x + block.w > other.x && y < other.y + other.h && y + block.h > other.y)) break;
        if (walls.some((cell) => x <= cell % 6 && cell % 6 < x + block.w && y <= Math.floor(cell / 6) && Math.floor(cell / 6) < y + block.h)) break;
        const next = state.map((b, i) => i === id ? { ...b, x, y } : b);
        const nextKey = key(next);
        if (seen.has(nextKey)) continue;
        seen.add(nextKey);
        queue.push({ state: next, parent: head, move: next });
      }
    }
  }
  return null;
}

export function parseSlidingLayout(layout: readonly string[]): { blocks: SlidingBlock[]; walls: number[] } {
  if (layout.length !== 6 || layout.some((row) => row.length !== 6)) throw new Error('Rush Hour layout must be 6×6');
  const walls = layout.flatMap((row, y) => [...row].flatMap((value, x) => value === 'x' ? [y * 6 + x] : []));
  const letters = [...new Set(layout.join('').replace(/[.x]/g, ''))].sort();
  if (letters[0] !== 'A') throw new Error('Rush Hour layout has no red car');
  const blocks = letters.map((letter) => {
    const cells = layout.flatMap((row, y) => [...row].flatMap((value, x) => value === letter ? [{ x, y }] : []));
    const x = Math.min(...cells.map((cell) => cell.x));
    const y = Math.min(...cells.map((cell) => cell.y));
    const w = Math.max(...cells.map((cell) => cell.x)) - x + 1;
    const h = Math.max(...cells.map((cell) => cell.y)) - y + 1;
    if (cells.length < 2 || (w > 1 && h > 1) || cells.length !== Math.max(w, h)) throw new Error(`Invalid Rush Hour car ${letter}`);
    return { x, y, w, h, axis: w > 1 ? 'x' as const : 'y' as const };
  });
  if (blocks[0].axis !== 'x' || blocks[0].y !== 2) throw new Error('Rush Hour red car must be horizontal on row 3');
  return { blocks, walls };
}

function createSlidingBlock(difficulty: Difficulty, seed: number): { blocks: SlidingBlock[]; walls: number[] } {
  const candidates = GENERATED_RUSH_PUZZLES.filter((puzzle) => difficulty === 'easy'
    ? puzzle.shortestMoves >= 9 && puzzle.shortestMoves <= 16
    : difficulty === 'medium'
      ? puzzle.shortestMoves >= 17 && puzzle.shortestMoves <= 30
      : puzzle.shortestMoves >= 31 && puzzle.shortestMoves <= 51);
  const selected = candidates[Math.floor(rng(seed ^ 0xa511e9b3)() * candidates.length)];
  if (!selected) throw new Error(`No verified ${difficulty} Rush Hour puzzle`);
  return parseSlidingLayout(selected.layout);
}

export function createM4Board(gameKey: GameKey, difficulty: Difficulty, levelRef: string, seed: number, schulteOptions?: SchulteOptions, flappyBirdOptions?: FlappyBirdOptions): GameBoardView {
  if (gameKey === 'sumo-bumpers') return { kind: 'sumo-bumpers', seed, participantId: '', score: 0, targetScore: 3, round: 0, moveCount: 0, matchComplete: false, qualified: null, status: 'playing' };
  if (gameKey === 'mahjong') return createMahjongBoard(seed);
  if (gameKey === 'tangram') return createTangramBoard(seed);
  if (gameKey === 'flow-connect') return createFlowBoard(levelRef, seed);
  if (gameKey === 'schulte') return createSchulteBoard(seed, schulteOptions, SCHULTE_SIZE_BY_DIFFICULTY[difficulty]);
  if (gameKey === 'unspool') return createUnspoolBoard(difficulty, levelRef, seed);
  if (gameKey === 'flappy-bird') return createFlappyBirdBoard(seed, flappyBirdOptions);
  if (gameKey === 'mental-math') {
    const mode = levelRef.replace('mental-math-', '') as import('@game/protocol').MentalMathMode;
    return createMentalMathBoard(difficulty, MENTAL_MATH_MODES.includes(mode) ? mode : 'addSub', seed);
  }
  if (gameKey === 'twenty-four') return createTwentyFourBoard(difficulty, seed);
  const random = rng(seed);
  if (gameKey === 'memory-match') {
    const pairs = difficulty === 'easy' ? 6 : difficulty === 'medium' ? 10 : 15;
    const columns = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 4 : 5;
    const symbols = shuffle(SYMBOLS, random).slice(0, pairs);
    return {
      kind: 'memory-match', columns,
      cards: shuffle([...symbols, ...symbols], random).map((symbol, id) => ({ id, symbol, matched: false })),
      revealed: [], hideAt: null, matchedPairs: 0, moveCount: 0,
    };
  }
  if (gameKey === 'water-sort') {
    return createWaterSortBoard(difficulty, levelRef, seed);
  }
  if (gameKey === 'jigsaw') {
    return createJigsawBoard(difficulty, seed);
  }
  if (gameKey === 'sliding-block') {
    const levelSalt = [...levelRef].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261);
    const { blocks, walls } = createSlidingBlock(difficulty, seed ^ levelSalt);
    return { kind: 'sliding-block', blocks, initialBlocks: blocks.map((block) => ({ ...block })), walls, moveCount: 0, exited: false };
  }
  throw new Error('Game is not available in M4');
}

export function publicM4Board(board: GameBoardView, now: number): GameBoardView {
  if (board.kind === 'flappy-bird') return publicFlappyBirdBoard(board);
  if (board.kind === 'mental-math') return publicMentalMathBoard(board);
  if (board.kind === 'twenty-four') return structuredClone(board);
  if (board.kind !== 'memory-match') return structuredClone(board);
  const visible = new Set(board.hideAt !== null && now >= board.hideAt ? [] : board.revealed);
  return {
    ...board,
    cards: board.cards.map((card) => ({ ...card, symbol: card.matched || visible.has(card.id) ? card.symbol : null })),
    revealed: [...visible],
  };
}

export function applyM4Move(board: GameBoardView, action: GameMoveAction, now: number): GameBoardView | null {
  if (board.kind === 'mahjong') return applyMahjongMove(board, action);
  if (board.kind === 'tangram') return applyTangramMove(board, action);
  if (board.kind === 'flow-connect') return applyFlowMove(board, action);
  if (board.kind === 'schulte') return applySchulteMove(board, action);
  if (board.kind === 'unspool') return applyUnspoolMove(board, action);
  if (board.kind === 'flappy-bird') return applyFlappyBirdMove(board, action);
  if (board.kind === 'mental-math') return applyMentalMathMove(board, action);
  if (board.kind === 'twenty-four' && (action.type === 'twenty-four.combine' || action.type === 'twenty-four.undo')) {
    return applyTwentyFourMove(board, action);
  }
  if (board.kind === 'memory-match' && action.type === 'memory.flip') {
    const index = action.index;
    if (!Number.isInteger(index) || index < 0 || index >= board.cards.length) return null;
    if (board.hideAt !== null && now < board.hideAt) return null;
    const revealed = board.hideAt !== null ? [] : board.revealed;
    if (revealed.length >= 2 || revealed.includes(index) || board.cards[index].matched) return null;
    const next: MemoryBoardView = { ...board, cards: board.cards.map((card) => ({ ...card })), revealed: [...revealed, index], hideAt: null, moveCount: board.moveCount + 1 };
    if (next.revealed.length === 2) {
      const [a, b] = next.revealed;
      if (next.cards[a].symbol === next.cards[b].symbol) {
        next.cards[a].matched = true; next.cards[b].matched = true;
        next.matchedPairs++; next.revealed = [];
      } else next.hideAt = now + 900;
    }
    return next;
  }
  if (board.kind === 'water-sort' && action.type === 'water.pour') {
    if (!Number.isInteger(action.from) || !Number.isInteger(action.to) ||
      action.from < 0 || action.to < 0 || action.from >= board.tubes.length || action.to >= board.tubes.length ||
      !canPour(board, action.from, action.to)) return null;
    const next = pour(board, action.from, action.to);
    return { ...board, tubes: next.tubes, moveCount: board.moveCount + 1 };
  }
  if (board.kind === 'jigsaw' && action.type === 'jigsaw.merge') {
    return mergeJigsawGroups(board, action.groups, action.sourceState);
  }
  if (board.kind === 'sliding-block' && action.type === 'block.slide') {
    const { blockId, x, y } = action;
    if (!Number.isInteger(blockId) || blockId < 0 || blockId >= board.blocks.length ||
      !Number.isInteger(x) || !Number.isInteger(y) || board.exited) return null;
    const b = board.blocks[blockId];
    if ((b.axis === 'x' && y !== b.y) || (b.axis === 'y' && x !== b.x)) return null;
    const exit = blockId === 0 && x + b.w === 6 && y === 2;
    if (!exit && (x < 0 || y < 0 || x + b.w > 6 || y + b.h > 6)) return null;
    const steps = b.axis === 'x' ? x - b.x : y - b.y;
    if (steps === 0) return null;
    for (let step = 1; step <= Math.abs(steps); step++) {
      const nextX = b.x + (b.axis === 'x' ? Math.sign(steps) * step : 0);
      const nextY = b.y + (b.axis === 'y' ? Math.sign(steps) * step : 0);
      if (!exit && (nextX < 0 || nextY < 0 || nextX + b.w > 6 || nextY + b.h > 6)) return null;
      if (exit && nextX + b.w > 6 && step !== Math.abs(steps)) continue;
      for (let i = 0; i < board.blocks.length; i++) {
        if (i === blockId) continue;
        const other = board.blocks[i];
        if (nextX < other.x + other.w && nextX + b.w > other.x && nextY < other.y + other.h && nextY + b.h > other.y) return null;
      }
      if ((board.walls ?? []).some((cell) => nextX <= cell % 6 && cell % 6 < nextX + b.w && nextY <= Math.floor(cell / 6) && Math.floor(cell / 6) < nextY + b.h)) return null;
    }
    const blocks = board.blocks.map((block) => ({ ...block }));
    blocks[blockId] = { ...b, x, y };
    return { ...board, blocks, moveCount: board.moveCount + 1, exited: exit };
  }
  return null;
}

export function resetM4Board(board: GameBoardView): GameBoardView {
  if (board.kind === 'flow-connect') return resetFlowBoard(board);
  if (board.kind === 'schulte') return resetSchulteBoard(board);
  if (board.kind === 'unspool') return resetUnspoolBoard(board);
  if (board.kind === 'flappy-bird') return resetFlappyBirdBoard(board);
  if (board.kind === 'mental-math') return resetMentalMathBoard(board);
  if (board.kind === 'twenty-four') return resetTwentyFourBoard(board);
  if (board.kind === 'memory-match') return { ...board, cards: board.cards.map((card) => ({ ...card, matched: false })), revealed: [], hideAt: null, matchedPairs: 0, moveCount: 0 };
  if (board.kind === 'water-sort') return { ...board, tubes: board.initialTubes.map((tube) => [...tube]), moveCount: 0 };
  if (board.kind === 'jigsaw') return { ...board, groups: Array.from({ length: board.rows * board.columns }, (_, id) => [id]), sourceState: null, moveCount: 0 };
  if (board.kind === 'sliding-block') return { ...board, blocks: board.initialBlocks.map((block) => ({ ...block })), moveCount: 0, exited: false };
  return board;
}

export function isM4Won(board: GameBoardView): boolean {
  if (board.kind === 'sumo-bumpers') return board.matchComplete && board.qualified === true;
  if (board.kind === 'flow-connect') return board.solved;
  if (board.kind === 'schulte') return isSchulteWon(board);
  if (board.kind === 'unspool') return isUnspoolWon(board);
  if (board.kind === 'flappy-bird') return isFlappyBirdWon(board);
  if (board.kind === 'mental-math') return isMentalMathWon(board);
  if (board.kind === 'twenty-four') return isTwentyFourWon(board);
  if (board.kind === 'mahjong') return board.tiles.every((tile) => tile.removed);
  if (board.kind === 'tangram') return board.solved;
  if (board.kind === 'memory-match') return board.matchedPairs === board.cards.length / 2;
  if (board.kind === 'water-sort') return waterWon(board);
  if (board.kind === 'jigsaw') return board.groups.length === 1;
  if (board.kind === 'sliding-block') return board.exited;
  return false;
}

export function m4Progress(board: GameBoardView): string {
  if (board.kind === 'sumo-bumpers') return `${board.score}/3 điểm · Lượt ${board.round}${board.matchComplete ? (board.qualified ? ' · AN TOÀN' : ' · BỊ LOẠI') : ''}`;
  if (board.kind === 'flow-connect') return `${board.lines.filter((line) => line.length > 1).length} đường đã vẽ · ${board.size}×${board.size}`;
  if (board.kind === 'schulte') return schulteProgress(board);
  if (board.kind === 'unspool') return unspoolProgress(board);
  if (board.kind === 'flappy-bird') return flappyBirdProgress(board);
  if (board.kind === 'mental-math') return mentalMathProgress(board);
  if (board.kind === 'twenty-four') return twentyFourProgress(board);
  if (board.kind === 'mahjong') return `${board.history.length}/72 cặp · Hoàn tác ${board.undoUsed}/2 · Xáo ${board.shuffleUsed ?? 0}/2`;
  if (board.kind === 'tangram') return board.solved ? 'Đã ghép xong 7 mảnh' : `${board.snapped.filter(Boolean).length}/7 mảnh đã khớp · ${board.moveCount} lượt`;
  if (board.kind === 'memory-match') return `${board.matchedPairs}/${board.cards.length / 2} cặp · ${board.moveCount} lần lật`;
  if (board.kind === 'water-sort') return `${board.tubes.filter((tube) => tube.length === board.capacity && tube.every((color) => color === tube[0])).length}/${board.tubes.length - 2} ống đúng · ${board.moveCount} lần rót`;
  if (board.kind === 'jigsaw') return `${Math.max(...board.groups.map((group) => group.length))}/${board.rows * board.columns} mảnh đã nối`;
  if (board.kind === 'sliding-block') return `${board.moveCount} lượt trượt${board.exited ? ' · Đã mở lối' : ''}`;
  return 'Đang chơi';
}
