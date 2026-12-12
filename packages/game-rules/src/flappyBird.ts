import type {
  FlappyBirdBoardView,
  FlappyBirdOptions,
  GameMoveAction,
} from '@game/protocol';

export function isFlappyBirdOptions(value: unknown): value is FlappyBirdOptions {
  return Boolean(value && typeof value === 'object' &&
    Number.isSafeInteger((value as FlappyBirdOptions).targetScore) &&
    (value as FlappyBirdOptions).targetScore >= 1 &&
    (value as FlappyBirdOptions).targetScore <= 999);
}

export const DEFAULT_FLAPPY_BIRD_OPTIONS: FlappyBirdOptions = { targetScore: 10 };

export function createFlappyBirdBoard(seed: number, options?: FlappyBirdOptions): FlappyBirdBoardView {
  return {
    kind: 'flappy-bird',
    seed: seed >>> 0,
    targetScore: isFlappyBirdOptions(options) ? options.targetScore : DEFAULT_FLAPPY_BIRD_OPTIONS.targetScore,
    score: 0,
    status: 'playing',
    runCount: 0,
    moveCount: 0,
  };
}

export function applyFlappyBirdMove(board: FlappyBirdBoardView, action: GameMoveAction): FlappyBirdBoardView | null {
  if (action.type !== 'flappy-bird.game-over' || board.status !== 'playing' ||
      !Number.isSafeInteger(action.score) || action.score < 0 || action.score > 100_000) return null;
  const won = action.score >= board.targetScore;
  return {
    ...board,
    score: action.score,
    status: won ? 'won' : 'playing',
    runCount: board.runCount + 1,
    moveCount: board.moveCount + 1,
  };
}

export function resetFlappyBirdBoard(board: FlappyBirdBoardView): FlappyBirdBoardView {
  return createFlappyBirdBoard(board.seed, { targetScore: board.targetScore });
}

export function isFlappyBirdWon(board: FlappyBirdBoardView): boolean {
  return board.status === 'won';
}

export function flappyBirdProgress(board: FlappyBirdBoardView): string {
  return `${board.score}/${board.targetScore} điểm · ${board.runCount} lượt`;
}

export function publicFlappyBirdBoard(board: FlappyBirdBoardView): FlappyBirdBoardView {
  return { ...board };
}
