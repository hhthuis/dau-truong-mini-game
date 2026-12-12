import type {
  Difficulty,
  GameMoveAction,
  MentalMathBoardView,
  MentalMathMode,
  MentalMathOperation,
  MentalMathQuestionView,
} from '@game/protocol';

export const MENTAL_MATH_QUESTION_COUNT = 20;
export const MENTAL_MATH_MODES: readonly MentalMathMode[] = ['addSub', 'mulDiv', 'mixed'];

const MODE_OPERATIONS: Record<MentalMathMode, MentalMathOperation[]> = {
  addSub: ['add', 'subtract'],
  mulDiv: ['multiply', 'divide'],
  mixed: ['add', 'subtract', 'multiply', 'divide'],
};

const NUMBER_RANGES: Record<Difficulty, { addSub: number; multiply: number; divide: number }> = {
  easy: { addSub: 20, multiply: 10, divide: 10 },
  medium: { addSub: 30, multiply: 15, divide: 10 },
  hard: { addSub: 40, multiply: 20, divide: 15 },
};

function seededRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInteger(random: () => number, min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1));
}

function formatNumber(value: number): string {
  return value < 0 ? `(${value})` : String(value);
}

function makeQuestion(
  operation: MentalMathOperation,
  difficulty: Difficulty,
  random: () => number,
  doubleNegativeDivision = false,
): MentalMathQuestionView {
  const ranges = NUMBER_RANGES[difficulty];
  let first: number;
  let second: number;
  let answer: number;
  let symbol: string;
  if (operation === 'add' || operation === 'subtract') {
    first = randomInteger(random, -ranges.addSub, ranges.addSub);
    second = randomInteger(random, -ranges.addSub, ranges.addSub);
    symbol = operation === 'add' ? '+' : '−';
    answer = operation === 'add' ? first + second : first - second;
  } else if (operation === 'multiply') {
    first = randomInteger(random, -ranges.multiply, ranges.multiply);
    second = randomInteger(random, -ranges.multiply, ranges.multiply);
    symbol = '×';
    answer = first * second;
  } else if (doubleNegativeDivision) {
    answer = randomInteger(random, 1, ranges.divide);
    second = randomInteger(random, -ranges.divide, -1);
    first = answer * second;
    symbol = '÷';
  } else {
    answer = randomInteger(random, -ranges.divide, ranges.divide);
    second = randomInteger(random, -ranges.divide, ranges.divide);
    if (second === 0) second = 1;
    first = answer * second;
    symbol = '÷';
  }
  return { operation, answer, display: `${first} ${symbol} ${formatNumber(second)}` };
}

function createQuestionSet(mode: MentalMathMode, difficulty: Difficulty, seed: number): MentalMathQuestionView[] {
  const random = seededRandom((seed >>> 0) ^ 0x20a7e5ed);
  const operations = MODE_OPERATIONS[mode];
  const questions: MentalMathQuestionView[] = [];
  const used = new Set<string>();
  if (operations.includes('divide')) {
    const question = makeQuestion('divide', difficulty, random, true);
    questions.push(question);
    used.add(`${question.operation}|${question.display}`);
  }
  while (questions.length < MENTAL_MATH_QUESTION_COUNT) {
    const operation = operations[randomInteger(random, 0, operations.length - 1)];
    const question = makeQuestion(operation, difficulty, random);
    const key = `${question.operation}|${question.display}`;
    if (!used.has(key)) {
      used.add(key);
      questions.push(question);
    }
  }
  for (let index = questions.length - 1; index > 0; index -= 1) {
    const swap = randomInteger(random, 0, index);
    [questions[index], questions[swap]] = [questions[swap], questions[index]];
  }
  return questions;
}

export function createMentalMathBoard(
  difficulty: Difficulty,
  mode: MentalMathMode,
  seed: number,
): MentalMathBoardView {
  const questions = createQuestionSet(mode, difficulty, seed);
  return {
    kind: 'mental-math',
    seed: seed >>> 0,
    difficulty,
    mode,
    questionText: questions[0].display,
    questionNumber: 1,
    totalQuestions: MENTAL_MATH_QUESTION_COUNT,
    correctCount: 0,
    wrongCount: 0,
    lastAnswerCorrect: null,
    questions,
    status: 'playing',
    moveCount: 0,
  };
}

export function applyMentalMathMove(
  board: MentalMathBoardView,
  action: GameMoveAction,
): MentalMathBoardView | null {
  if (board.status !== 'playing' || action.type !== 'mental-math.answer' ||
      !Number.isSafeInteger(action.answer) || !board.questions?.length) return null;
  const current = board.questions[board.questionNumber - 1];
  if (!current) return null;
  const isCorrect = action.answer === current.answer;
  const correctCount = board.correctCount + (isCorrect ? 1 : 0);
  const questionNumber = isCorrect ? Math.min(board.questionNumber + 1, board.totalQuestions) : board.questionNumber;
  const complete = isCorrect && board.questionNumber === board.totalQuestions;
  const next = complete ? current : board.questions[questionNumber - 1];
  return {
    ...board,
    questionText: next.display,
    questionNumber,
    correctCount,
    wrongCount: board.wrongCount + (isCorrect ? 0 : 1),
    lastAnswerCorrect: isCorrect,
    status: complete ? 'complete' : 'playing',
    moveCount: board.moveCount + 1,
  };
}

export function publicMentalMathBoard(board: MentalMathBoardView): MentalMathBoardView {
  const { questions: _questions, ...publicBoard } = board;
  return publicBoard;
}

export function resetMentalMathBoard(board: MentalMathBoardView): MentalMathBoardView {
  return createMentalMathBoard(board.difficulty, board.mode, board.seed);
}

export function isMentalMathWon(board: MentalMathBoardView): boolean {
  return board.status === 'complete';
}

export function mentalMathProgress(board: MentalMathBoardView): string {
  return `${board.correctCount}/${board.totalQuestions} correct`;
}
