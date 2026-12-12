// Solver, difficulty analysis and hints.
//
// Every rule in engine.js is "monotone": launching an arrow only ever frees cells, opens locks or advances the colour
// band, and a launchable arrow stays launchable until it is launched. So a board is solvable exactly when greedily
// launching anything launchable clears it — no search is needed, and the order in which free arrows are taken never
// matters. (Rules that depend on move order or time would break this; none are used.)

import { createState, canLaunch, launch, freeArrows, headOf } from './engine.js';

/** Clear the board greedily. Armour is ignored (it only costs extra taps). */
export function solveGreedy(board) {
  const st = createState(board);
  st.armor.fill(0);
  const order = [];
  let progress = true;
  while (st.left > 0 && progress) {
    progress = false;
    for (const a of board.arrows) {
      if (!st.alive[a.id]) continue;
      const chk = canLaunch(board, st, a.id);
      if (!chk.ok) continue;
      const ev = launch(board, st, a.id, chk);
      for (const i of ev.ids) order.push(i);
      for (const i of ev.popped) order.push(i);
      progress = true;
    }
  }
  return { solvable: st.left === 0, order, left: st.left };
}

/**
 * Peel the board in layers: layer 0 is everything launchable right now, layer 1 what becomes launchable once layer 0
 * is gone, and so on. Returns per-arrow layers (-1 = never) and summary numbers used by the difficulty curve.
 */
export function peel(board) {
  const st = createState(board);
  st.armor.fill(0);
  const layer = new Int16Array(board.arrows.length).fill(-1);
  let depth = 0, free0 = 0;
  while (st.left > 0) {
    const batch = freeArrows(board, st);
    if (!batch.length) break;
    if (depth === 0) free0 = batch.length;
    for (const id of batch) {
      if (!st.alive[id]) continue;
      const chk = canLaunch(board, st, id);
      if (!chk.ok) continue;
      const ev = launch(board, st, id, chk);
      for (const i of ev.ids) layer[i] = depth;
      for (const i of ev.popped) if (layer[i] < 0) layer[i] = depth;
    }
    depth++;
  }
  return { layer, depth, free0, solvable: st.left === 0, left: st.left };
}

export function metrics(board) {
  const p = peel(board);
  let covered = 0, usable = 0;
  for (let i = 0; i < board.n; i++) if (board.mask[i] && board.special[i] === 0) usable++;
  for (const a of board.arrows) covered += a.cells.length;
  let turns = 0;
  for (const a of board.arrows) {
    for (let i = 2; i < a.cells.length; i++) {
      const d1 = a.cells[i - 1] - a.cells[i - 2], d2 = a.cells[i] - a.cells[i - 1];
      if (d1 !== d2) turns++;
    }
  }
  return {
    arrows: board.arrows.length, cells: board.n, usable, covered, coverage: usable ? covered / usable : 0,
    free0: p.free0, depth: p.depth, solvable: p.solvable, turns,
    avgLen: board.arrows.length ? covered / board.arrows.length : 0,
  };
}

/**
 * Pick the arrow a hint should highlight: among arrows that are free right now, the one that is directly in the way of
 * the most other arrows (so taking it opens up the most). Ties go to the lowest id, keeping hints deterministic.
 */
export function pickHint(board, st) {
  const free = freeArrows(board, st);
  if (!free.length) return -1;
  const score = new Map(free.map((i) => [i, 0]));
  for (const a of board.arrows) {
    if (!st.alive[a.id]) continue;
    const chk = canLaunch(board, st, a.id);
    if (!chk.ok && chk.reason === 'blocked' && score.has(chk.blocker)) score.set(chk.blocker, score.get(chk.blocker) + 1);
    if (!chk.ok && chk.reason === 'locked' && a.lock >= 0 && score.has(a.lock)) score.set(a.lock, score.get(a.lock) + 2);
  }
  let best = free[0];
  for (const i of free) if (score.get(i) > score.get(best)) best = i;
  return best;
}

export { headOf };
