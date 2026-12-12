// Shared helpers for the unit tests: tiny board builder and a fake localStorage.
import { createBoard, newArrow } from '../src/js/core/engine.js';
import { SPECIAL } from '../src/js/core/constants.js';

const DIRS = { U: 0, R: 1, D: 2, L: 3 };

/**
 * Build a board from a compact description.
 *   arrows: array of { cells: [[x,y],...] tail->head, dir: 'U'|'R'|'D'|'L', ...flags }
 * Ids are the array indices.
 */
export function mk(w, h, arrows, { stones = [], portals = [], gems = [], bands = 1 } = {}) {
  const b = createBoard(w, h);
  const idx = ([x, y]) => y * w + x;
  arrows.forEach((a, i) => {
    const ar = newArrow(i, a.cells.map(idx), DIRS[a.dir]);
    for (const k of ['band', 'armor', 'key', 'lock', 'twin', 'bomb']) if (a[k] !== undefined) ar[k] = a[k];
    b.arrows.push(ar);
  });
  for (const s of stones) b.special[idx(s)] = SPECIAL.STONE;
  for (const [p, q] of portals) {
    b.special[idx(p)] = b.special[idx(q)] = SPECIAL.PORTAL;
    b.portal[idx(p)] = idx(q); b.portal[idx(q)] = idx(p);
  }
  b.gems = gems.map(idx);
  b.bands = bands;
  return b;
}

export class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
