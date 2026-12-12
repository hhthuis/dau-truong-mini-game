import type {
  Difficulty,
  GameMoveAction,
  SchulteBoardView,
  SchulteCellView,
  SchulteOptions,
} from '@game/protocol';

export const SCHULTE_SIZE_BY_DIFFICULTY: Record<Difficulty, 5 | 7 | 10> = {
  easy: 5,
  medium: 7,
  hard: 10,
};
export const SCHULTE_SIZE = SCHULTE_SIZE_BY_DIFFICULTY.hard;
export const SCHULTE_CELL_COUNT = SCHULTE_SIZE * SCHULTE_SIZE;

export const DEFAULT_SCHULTE_OPTIONS: SchulteOptions = {
  shuffleNumbers: false,
  turnNumbers: false,
  spinNumbers: false,
  show69Dot: false,
};

export function isSchulteOptions(value: unknown): value is SchulteOptions {
  return Boolean(value) && typeof value === 'object' &&
    ['shuffleNumbers', 'turnNumbers', 'spinNumbers', 'show69Dot'].every(
      (key) => typeof (value as Record<string, unknown>)[key] === 'boolean',
    );
}

function nextRandom(state: number): { state: number; value: number } {
  let next = state >>> 0;
  next ^= next << 13;
  next ^= next >>> 17;
  next ^= next << 5;
  next >>>= 0;
  return { state: next || 0x9e3779b9, value: (next >>> 0) / 0x100000000 };
}

function shuffleCells(cells: SchulteCellView[], state: number): number {
  let nextState = state || 0x9e3779b9;
  for (let index = cells.length - 1; index > 0; index -= 1) {
    const random = nextRandom(nextState);
    nextState = random.state;
    const swap = Math.floor(random.value * (index + 1));
    [cells[index], cells[swap]] = [cells[swap], cells[index]];
  }
  return nextState;
}

export function createSchulteBoard(seed: number, options: SchulteOptions = DEFAULT_SCHULTE_OPTIONS, size: 5 | 7 | 10 = SCHULTE_SIZE): SchulteBoardView {
  let state = (seed >>> 0) || 0x6d2b79f5;
  const cellCount = size * size;
  const cells: SchulteCellView[] = Array.from({ length: cellCount }, (_, index) => {
    const turnRandom = nextRandom(state);
    state = turnRandom.state;
    const spinRandom = nextRandom(state);
    state = spinRandom.state;
    const turn = ([0, 90, 180, 270] as const)[Math.floor(turnRandom.value * 4)];
    const spin = spinRandom.value < 0.5 ? -1 : 1;
    return { number: index + 1, traced: false, turn, spin };
  });
  state = shuffleCells(cells, state);
  return {
    kind: 'schulte',
    size,
    seed: seed >>> 0,
    cells,
    nextNumber: 1,
    correctClicks: 0,
    wrongClicks: 0,
    moveCount: 0,
    shuffleState: state,
    options: { ...(isSchulteOptions(options) ? options : DEFAULT_SCHULTE_OPTIONS) },
  };
}

export function applySchulteMove(
  board: SchulteBoardView,
  action: GameMoveAction,
): SchulteBoardView | null {
  if (board.nextNumber > board.cells.length) return null;

  if (action.type !== 'schulte.select' ||
      !Number.isInteger(action.index) ||
      action.index < 0 || action.index >= board.cells.length) return null;

  const cells = board.cells.map((cell) => ({ ...cell }));
  const selected = cells[action.index];
  let nextNumber = board.nextNumber;
  let correctClicks = board.correctClicks;
  let wrongClicks = board.wrongClicks;
  let shuffleState = board.shuffleState;

  if (selected.traced) {
    wrongClicks += 1;
  } else if (selected.number !== board.nextNumber) {
    wrongClicks += 1;
  } else {
    selected.traced = true;
    nextNumber += 1;
    correctClicks += 1;
    if (board.options.shuffleNumbers && nextNumber <= board.cells.length) {
      shuffleState = shuffleCells(cells, shuffleState);
    }
  }

  return {
    ...board,
    cells,
    nextNumber,
    correctClicks,
    wrongClicks,
    moveCount: board.moveCount + 1,
    shuffleState,
  };
}

export function resetSchulteBoard(board: SchulteBoardView): SchulteBoardView {
  return createSchulteBoard(board.seed, board.options, board.size as 5 | 7 | 10);
}

export function isSchulteWon(board: SchulteBoardView): boolean {
  return board.nextNumber > board.cells.length;
}

export function schulteProgress(board: SchulteBoardView): string {
  return `${board.correctClicks}/${board.cells.length} đúng · ${board.wrongClicks} lần chọn sai`;
}
