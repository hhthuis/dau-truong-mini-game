import type {
  Difficulty,
  GameMoveAction,
  UnspoolArrowView,
  UnspoolBoardView,
} from '@game/protocol';

// UnSpool is a DOM-free ES-module game engine. We reuse its generator and
// rules directly so the server and browser build the same deterministic board.
// @ts-expect-error The upstream repository is plain JavaScript without declarations.
import { adventureInfo } from '../../../third-party/UnSpool/src/js/core/levels.js';
// @ts-expect-error The upstream repository is plain JavaScript without declarations.
import { generatePuzzle } from '../../../third-party/UnSpool/src/js/core/generator.js';
// @ts-expect-error The upstream repository is plain JavaScript without declarations.
import { createState, tap } from '../../../third-party/UnSpool/src/js/core/engine.js';

export const UNSPOOL_LEVEL_RANGES: Record<Difficulty, { min: number; max: number }> = {
  easy: { min: 1, max: 50 },
  medium: { min: 51, max: 200 },
  hard: { min: 201, max: 500 },
};
export const UNSPOOL_LEVEL_COUNT = UNSPOOL_LEVEL_RANGES.hard.max;
export const UNSPOOL_POOL_REFS: Record<Difficulty, string> = {
  easy: 'unspool-easy-pool',
  medium: 'unspool-medium-pool',
  hard: 'unspool-hard-pool',
};

export interface UnspoolLevelOption {
  index: number;
  levelRef: string;
  label: string;
  difficulty: Difficulty;
}

export const UNSPOOL_LEVELS: Record<Difficulty, UnspoolLevelOption[]> = {
  easy: Array.from({ length: UNSPOOL_LEVEL_RANGES.easy.max - UNSPOOL_LEVEL_RANGES.easy.min + 1 }, (_, i) => ({
    index: i + UNSPOOL_LEVEL_RANGES.easy.min,
    levelRef: `unspool-easy-${String(i + UNSPOOL_LEVEL_RANGES.easy.min).padStart(4, '0')}`,
    label: `Màn ${i + UNSPOOL_LEVEL_RANGES.easy.min} · Dễ`,
    difficulty: 'easy' as const,
  })),
  medium: Array.from({ length: UNSPOOL_LEVEL_RANGES.medium.max - UNSPOOL_LEVEL_RANGES.medium.min + 1 }, (_, i) => ({
    index: i + UNSPOOL_LEVEL_RANGES.medium.min,
    levelRef: `unspool-medium-${String(i + UNSPOOL_LEVEL_RANGES.medium.min).padStart(4, '0')}`,
    label: `Màn ${i + UNSPOOL_LEVEL_RANGES.medium.min} · Vừa`,
    difficulty: 'medium' as const,
  })),
  hard: Array.from({ length: UNSPOOL_LEVEL_RANGES.hard.max - UNSPOOL_LEVEL_RANGES.hard.min + 1 }, (_, i) => ({
    index: i + UNSPOOL_LEVEL_RANGES.hard.min,
    levelRef: `unspool-hard-${String(i + UNSPOOL_LEVEL_RANGES.hard.min).padStart(4, '0')}`,
    label: `Màn ${i + UNSPOOL_LEVEL_RANGES.hard.min} · Khó`,
    difficulty: 'hard' as const,
  })),
};

function sourceLevelFor(_difficulty: Difficulty, level: number): number {
  return level;
}

function indexForRef(levelRef: string, difficulty: Difficulty, seed: number): number {
  const range = UNSPOOL_LEVEL_RANGES[difficulty];
  const count = range.max - range.min + 1;
  if (levelRef === UNSPOOL_POOL_REFS[difficulty]) return range.min + ((seed >>> 0) % count);
  const match = new RegExp(`^unspool-${difficulty}-(\\d{4})$`).exec(levelRef);
  const parsed = match ? Number(match[1]) : 1;
  return Number.isInteger(parsed) && parsed >= range.min && parsed <= range.max
    ? parsed
    : range.min + ((seed >>> 0) % count);
}

function sourceBoard(view: UnspoolBoardView) {
  return {
    w: view.width,
    h: view.height,
    n: view.width * view.height,
    mask: Uint8Array.from(view.mask),
    special: Uint8Array.from(view.special),
    portal: Int16Array.from(view.portal),
    gems: [...view.gems],
    arrows: view.arrows.map((arrow) => ({ ...arrow, cells: [...arrow.cells] })),
    bands: view.bands,
    fog: view.fog,
  };
}

function sourceState(view: UnspoolBoardView) {
  const board = sourceBoard(view);
  const state = createState(board);
  state.alive = Uint8Array.from(view.alive.map((alive) => alive ? 1 : 0));
  // createState starts with every arrow occupying the board. Rebuild the
  // occupancy map from the live arrows so removed arrows no longer block rays.
  state.occ.fill(-1);
  for (const arrow of board.arrows) {
    if (!state.alive[arrow.id]) continue;
    for (const cell of arrow.cells) state.occ[cell] = arrow.id;
  }
  state.armor = Uint8Array.from(view.armor);
  state.gem = Uint8Array.from(view.gemState);
  state.left = view.left;
  state.minBand = view.minBand;
  state.gemsLeft = view.gemsLeft;
  return state;
}

function serializeBoard(
  board: any,
  state: any,
  difficulty: Difficulty,
  levelRef: string,
  level: number,
  seed: number,
  moveCount: number,
  solved = false,
  lastAction?: UnspoolBoardView['lastAction'],
): UnspoolBoardView {
  return {
    kind: 'unspool',
    level,
    difficulty,
    levelRef,
    seed: seed >>> 0,
    width: board.w,
    height: board.h,
    mask: Array.from(board.mask),
    special: Array.from(board.special),
    portal: Array.from(board.portal),
    gems: [...board.gems],
    bands: board.bands,
    fog: Boolean(board.fog),
    arrows: board.arrows.map((arrow: UnspoolArrowView) => ({
      id: arrow.id,
      cells: [...arrow.cells],
      dir: arrow.dir,
      band: arrow.band,
      armor: arrow.armor,
      key: arrow.key,
      lock: arrow.lock,
      twin: arrow.twin,
      bomb: arrow.bomb,
    })),
    alive: Array.from(state.alive, (value: number) => value === 1),
    armor: Array.from(state.armor),
    gemState: Array.from(state.gem),
    left: state.left,
    minBand: state.minBand,
    gemsLeft: state.gemsLeft,
    moveCount,
    solved,
    lastAction,
  };
}

export function isUnspoolLevelRef(levelRef: string, difficulty?: Difficulty): boolean {
  if (difficulty && levelRef === UNSPOOL_POOL_REFS[difficulty]) return true;
  return /^(unspool-(easy|medium|hard)-(?:pool|\d{4}))$/.test(levelRef);
}

export function createUnspoolBoard(
  difficulty: Difficulty,
  levelRef: string,
  seed: number,
): UnspoolBoardView {
  const index = indexForRef(levelRef, difficulty, seed);
  const sourceLevel = sourceLevelFor(difficulty, index);
  const info = adventureInfo(sourceLevel);
  const spec = {
    ...info.spec,
    seed: `unspool/${difficulty}/${index}`,
  };
  const puzzle = generatePuzzle(spec);
  const state = createState(puzzle.board);
  return serializeBoard(puzzle.board, state, difficulty, levelRef, sourceLevel, seed, 0);
}

export function applyUnspoolMove(
  board: UnspoolBoardView,
  action: GameMoveAction,
): UnspoolBoardView | null {
  if (board.solved || action.type !== 'unspool.tap' ||
      !Number.isInteger(action.id) || action.id < 0 || action.id >= board.arrows.length) return null;
  const puzzle = sourceBoard(board);
  const state = sourceState(board);
  const event = tap(puzzle, state, action.id);
  const solved = event.type === 'launch' && state.left === 0;
  return serializeBoard(
    puzzle,
    state,
    board.difficulty,
    board.levelRef,
    board.level,
    board.seed,
    board.moveCount + 1,
    solved,
    { id: action.id, result: event.type },
  );
}

export function resetUnspoolBoard(board: UnspoolBoardView): UnspoolBoardView {
  return createUnspoolBoard(board.difficulty, board.levelRef, board.seed);
}

export function isUnspoolWon(board: UnspoolBoardView): boolean {
  return board.solved;
}

export function unspoolProgress(board: UnspoolBoardView): string {
  return board.solved ? 'Đã hoàn tất' : `Còn ${board.left} mũi tên`;
}
