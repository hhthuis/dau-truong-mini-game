import type {
  Difficulty,
  TwentyFourBoardView,
  TwentyFourCardView,
  TwentyFourOperator,
} from '@game/protocol';

type Rational = { numerator: number; denominator: number };
type SearchNode = Rational & { expression: string; simple: boolean };

const OPERATORS: Record<Difficulty, TwentyFourOperator[]> = {
  easy: ['+', '-', '×'],
  medium: ['+', '-', '×', '÷'],
  hard: ['+', '-', '×', '÷'],
};

const NUMBER_RANGES: Record<Difficulty, { min: number; max: number }> = {
  easy: { min: 1, max: 9 },
  medium: { min: 1, max: 10 },
  hard: { min: 1, max: 13 },
};

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b !== 0) [a, b] = [b, a % b];
  return a || 1;
}

function rational(numerator: number, denominator = 1): Rational | null {
  if (denominator === 0) return null;
  if (denominator < 0) {
    numerator = -numerator;
    denominator = -denominator;
  }
  const divisor = gcd(numerator, denominator);
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}

function calculate(a: Rational, b: Rational, operator: TwentyFourOperator): Rational | null {
  switch (operator) {
    case '+': return rational(a.numerator * b.denominator + b.numerator * a.denominator, a.denominator * b.denominator);
    case '-': return rational(a.numerator * b.denominator - b.numerator * a.denominator, a.denominator * b.denominator);
    case '×': return rational(a.numerator * b.numerator, a.denominator * b.denominator);
    case '÷': return b.numerator === 0 ? null : rational(a.numerator * b.denominator, a.denominator * b.numerator);
  }
}

function hasSolution(numbers: number[], difficulty: Difficulty): boolean {
  const operators = OPERATORS[difficulty];
  const noNegativeIntermediates = difficulty === 'easy';
  const start: SearchNode[] = numbers.map((number) => ({
    numerator: number,
    denominator: 1,
    expression: String(number),
    simple: true,
  }));

  function search(nodes: SearchNode[]): boolean {
    if (nodes.length === 1) return nodes[0].numerator === 24 * nodes[0].denominator;
    for (let first = 0; first < nodes.length; first++) {
      for (let second = first + 1; second < nodes.length; second++) {
        const a = nodes[first];
        const b = nodes[second];
        const rest = nodes.filter((_, index) => index !== first && index !== second);
        for (const operator of operators) {
          const orderedPairs: Array<[SearchNode, SearchNode]> = operator === '-' || operator === '÷'
            ? [[a, b], [b, a]]
            : [[a, b]];
          for (const [left, right] of orderedPairs) {
            const result = calculate(left, right, operator);
            if (!result || (noNegativeIntermediates && result.numerator < 0)) continue;
            const expression = `${left.simple ? left.expression : `(${left.expression})`}${operator}${right.simple ? right.expression : `(${right.expression})`}`;
            if (search([...rest, { ...result, expression, simple: false }])) return true;
          }
        }
      }
    }
    return false;
  }

  return search(start);
}

function seededRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateTwentyFourNumbers(difficulty: Difficulty, seed: number): number[] {
  const { min, max } = NUMBER_RANGES[difficulty];
  const random = seededRandom(seed ^ 0x24a11ce5);
  for (let attempt = 0; attempt < 512; attempt++) {
    const numbers = Array.from({ length: 4 }, () => min + Math.floor(random() * (max - min + 1)));
    if (hasSolution(numbers, difficulty)) return numbers;
  }
  return [6, 6, 6, 6];
}

function makeCards(numbers: readonly number[]): TwentyFourCardView[] {
  return numbers.map((number, id) => ({
    id,
    numerator: number,
    denominator: 1,
    expression: String(number),
    simple: true,
  }));
}

export function createTwentyFourBoard(difficulty: Difficulty, seed: number): TwentyFourBoardView {
  const initialNumbers = generateTwentyFourNumbers(difficulty, seed);
  return {
    kind: 'twenty-four',
    seed: seed >>> 0,
    difficulty,
    initialNumbers,
    cards: makeCards(initialNumbers),
    history: [],
    moveCount: 0,
  };
}

export function applyTwentyFourMove(
  board: TwentyFourBoardView,
  action: { type: 'twenty-four.combine'; firstId: number; secondId: number; operator: TwentyFourOperator } | { type: 'twenty-four.undo' },
): TwentyFourBoardView | null {
  if (action.type === 'twenty-four.undo') {
    if (board.history.length === 0) return null;
    const history = board.history.slice(0, -1);
    return {
      ...board,
      cards: board.history[board.history.length - 1].map((card) => ({ ...card })),
      history,
      moveCount: board.moveCount + 1,
    };
  }

  if (action.type !== 'twenty-four.combine' || board.cards.length < 2 ||
      !OPERATORS[board.difficulty].includes(action.operator) ||
      !Number.isSafeInteger(action.firstId) || !Number.isSafeInteger(action.secondId) ||
      action.firstId === action.secondId) return null;

  const first = board.cards.find((card) => card.id === action.firstId);
  const second = board.cards.find((card) => card.id === action.secondId);
  if (!first || !second) return null;

  const result = calculate(first, second, action.operator);
  if (!result || (board.difficulty === 'easy' && result.numerator < 0)) return null;
  if (!Number.isSafeInteger(result.numerator) || !Number.isSafeInteger(result.denominator)) return null;

  const history = [...board.history, board.cards.map((card) => ({ ...card }))];
  const expression = `${first.simple ? first.expression : `(${first.expression})`}${action.operator}${second.simple ? second.expression : `(${second.expression})`}`;
  const cards = board.cards
    .filter((card) => card.id !== first.id && card.id !== second.id)
    .concat({
      id: Math.max(...board.cards.map((card) => card.id)) + 1,
      ...result,
      expression,
      simple: false,
    });
  return { ...board, cards, history, moveCount: board.moveCount + 1 };
}

export function resetTwentyFourBoard(board: TwentyFourBoardView): TwentyFourBoardView {
  return {
    ...board,
    cards: makeCards(board.initialNumbers),
    history: [],
    moveCount: 0,
  };
}

export function isTwentyFourWon(board: TwentyFourBoardView): boolean {
  if (board.cards.length !== 1) return false;
  const [card] = board.cards;
  return card.numerator === 24 * card.denominator;
}

export function twentyFourProgress(board: TwentyFourBoardView): string {
  return `${4 - board.cards.length}/3 lần ghép · ${board.cards.length === 1 && !isTwentyFourWon(board) ? 'chưa ra 24' : 'mục tiêu 24'}`;
}
