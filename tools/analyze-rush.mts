import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { solveSlidingPuzzle } from '../packages/game-rules/src/m4';

const source = readFileSync(new URL('../vendor/rush/cmd/forty/main.go', import.meta.url), 'utf8');
const levels = source.split('var Levels = [][]string{')[1];
if (!levels) throw new Error('Rush Hour source levels missing');
const boards = [...levels.matchAll(/\{\s*((?:"[A-Z.]{6}",?\s*){6})\}/g)].map((match) =>
  [...match[1].matchAll(/"([A-Z.]{6})"/g)].map((row) => row[1]));
const verified: Array<{ layout: string[]; shortestMoves: number }> = [];
for (const [index, rows] of boards.entries()) {
  const blocks = [...new Set(rows.join('').replaceAll('.', ''))].sort().map((letter) => {
    const cells = rows.flatMap((row, y) => [...row].flatMap((char, x) => char === letter ? [{ x, y }] : []));
    const minX = Math.min(...cells.map((cell) => cell.x));
    const minY = Math.min(...cells.map((cell) => cell.y));
    const maxX = Math.max(...cells.map((cell) => cell.x));
    const maxY = Math.max(...cells.map((cell) => cell.y));
    return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, axis: maxX > minX ? 'x' as const : 'y' as const };
  });
  const started = performance.now();
  const solution = solveSlidingPuzzle(blocks, 50000);
  if (!solution) throw new Error(`Rush Hour source puzzle ${index + 1} could not be verified`);
  verified.push({ layout: rows, shortestMoves: solution.length });
  console.log(`${index + 1}\t${solution?.length ?? '-'}\t${blocks.length - 1}\t${Math.round(performance.now() - started)}ms\t${rows.join('/')}`);
}
if (process.argv.includes('--write')) {
  const header = `// Boards from fogleman/rush, cmd/forty/main.go, commit 3e3b8396891d1802b30cb3129ae31fdedb319480.\n// MIT license: vendor/rush/LICENSE.md. shortestMoves verified by solveSlidingPuzzle.\n`;
  const body = `export const RUSH_PUZZLES: ReadonlyArray<{ layout: readonly string[]; shortestMoves: number }> = ${JSON.stringify(verified, null, 2)};\n`;
  const output = new URL('../packages/game-rules/src/vendor/rush/forty.ts', import.meta.url);
  mkdirSync(new URL('../packages/game-rules/src/vendor/rush/', import.meta.url), { recursive: true });
  writeFileSync(output, header + body);
}
