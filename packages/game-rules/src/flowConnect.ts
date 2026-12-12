import type { FlowConnectBoardView, GameMoveAction } from '@game/protocol';
import { decodeLayout } from './vendor/tsunagi/code.ts';
import { checkTsunagiAnswer } from './vendor/tsunagi/check.ts';
import { allJoined, answerOf, dragFinger, letGo, noLines, NO_REACH, pressAt } from './vendor/tsunagi/lines.ts';
export { decodeLayout } from './vendor/tsunagi/code.ts';
export type { Reach } from './vendor/tsunagi/lines.ts';
export { dragFinger, letGo, NO_REACH, pressAt } from './vendor/tsunagi/lines.ts';
export { drawTsunagi } from './vendor/tsunagi/draw.ts';
import { TSUNAGI_MARKS } from './vendor/tsunagi/levels/marks.data.ts';
import { TSUNAGI_4 } from './vendor/tsunagi/levels/size4.data.ts';
import { TSUNAGI_5 } from './vendor/tsunagi/levels/size5.data.ts';
import { TSUNAGI_6 } from './vendor/tsunagi/levels/size6.data.ts';
import { TSUNAGI_7 } from './vendor/tsunagi/levels/size7.data.ts';
import { TSUNAGI_8 } from './vendor/tsunagi/levels/size8.data.ts';
import { TSUNAGI_9 } from './vendor/tsunagi/levels/size9.data.ts';
import { TSUNAGI_10 } from './vendor/tsunagi/levels/size10.data.ts';
import { TSUNAGI_11 } from './vendor/tsunagi/levels/size11.data.ts';
import { TSUNAGI_12 } from './vendor/tsunagi/levels/size12.data.ts';
import { TSUNAGI_13 } from './vendor/tsunagi/levels/size13.data.ts';
import { TSUNAGI_14 } from './vendor/tsunagi/levels/size14.data.ts';
import { TSUNAGI_15 } from './vendor/tsunagi/levels/size15.data.ts';
import { TSUNAGI_20 } from './vendor/tsunagi/levels/size20.data.ts';

export const FLOW_SIZES = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20] as const;
const LEVELS: Record<number, readonly (readonly [string, string])[]> = {
  4: TSUNAGI_4, 5: TSUNAGI_5, 6: TSUNAGI_6, 7: TSUNAGI_7,
  8: TSUNAGI_8, 9: TSUNAGI_9, 10: TSUNAGI_10, 11: TSUNAGI_11,
  12: TSUNAGI_12, 13: TSUNAGI_13, 14: TSUNAGI_14, 15: TSUNAGI_15,
  20: TSUNAGI_20,
};
const optionsCache = new Map<string, number[]>();

export function flowLevelOptions(size: number, mark: number): number[] {
  const rows = LEVELS[size];
  const marks = TSUNAGI_MARKS[size];
  if (!rows || !marks || !Number.isInteger(mark) || mark < 1 || mark > 5) return [];
  const key = `${size}:${mark}`;
  let options = optionsCache.get(key);
  if (!options) {
    options = rows.flatMap(([code], index) => {
      if (marks[index] !== String(mark)) return [];
      const layout = decodeLayout(code, size);
      // Tournament rounds have no UI for stroke limits or explosions.
      return layout && layout.strokes === null && layout.explosions === null ? [index] : [];
    });
    optionsCache.set(key, options);
  }
  return options;
}

export function flowRef(size: number, mark: number): string { return `fc:${size}:${mark}`; }
export function parseFlowRef(ref: string): { size: number; mark: number } | null {
  const match = /^fc:(\d+):([1-5])$/.exec(ref);
  if (!match) return null;
  const size = Number(match[1]);
  const mark = Number(match[2]);
  return flowLevelOptions(size, mark).length ? { size, mark } : null;
}

export function createFlowBoard(ref: string, seed: number): FlowConnectBoardView {
  const choice = parseFlowRef(ref);
  if (!choice) throw new Error(`Unknown Flow Connect level group: ${ref}`);
  const candidates = flowLevelOptions(choice.size, choice.mark);
  const levelIndex = candidates[(seed >>> 0) % candidates.length];
  const layoutCode = LEVELS[choice.size][levelIndex][0];
  const layout = decodeLayout(layoutCode, choice.size);
  if (!layout) throw new Error('Invalid Tsunagi level');
  return { kind: 'flow-connect', size: choice.size, mark: choice.mark, levelNumber: levelIndex + 1,
    layoutCode, lines: noLines(layout).map((line) => [...line]), moveCount: 0, solved: false };
}

export function applyFlowMove(board: FlowConnectBoardView, action: GameMoveAction): FlowConnectBoardView | null {
  if (board.solved || action.type !== 'flow.path' || !Array.isArray(action.path) ||
      action.path.length > board.size * board.size || !Number.isInteger(action.start)) return null;
  const layout = decodeLayout(board.layoutCode, board.size);
  if (!layout || action.start < 0 || action.start >= board.size * board.size) return null;
  const pressed = pressAt(layout, board.lines, action.start);
  if (pressed.drawing === null) return null;
  let lines = pressed.lines;
  let reach = NO_REACH;
  for (const cell of action.path) {
    if (!Number.isInteger(cell) || cell < 0 || cell >= board.size * board.size) return null;
    const dragged = dragFinger(layout, lines, pressed.drawing, cell, reach);
    lines = dragged.lines;
    reach = dragged.reach;
  }
  lines = letGo(lines, layout);
  if (JSON.stringify(lines) === JSON.stringify(board.lines)) return null;
  const solved = allJoined(layout, lines) && checkTsunagiAnswer(board.size, board.layoutCode, answerOf(layout, lines)).ok;
  return { ...board, lines: lines.map((line) => [...line]), moveCount: board.moveCount + 1, solved };
}

export function resetFlowBoard(board: FlowConnectBoardView): FlowConnectBoardView {
  const layout = decodeLayout(board.layoutCode, board.size);
  if (!layout) return board;
  return { ...board, lines: noLines(layout).map((line) => [...line]), moveCount: 0, solved: false };
}
