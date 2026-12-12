// Procedural level generator. Deterministic for a given spec (seed + numbers), always verified by the solver.
//
// How a board is built (the "reverse placement" idea):
//   Arrows are placed one at a time and every new arrow must have a completely clear exit ray at the moment it is
//   placed. Later arrows may land on earlier arrows' rays (that is what makes them blocked), but never the other way
//   round. Therefore removing the arrows in reverse placement order always works: the board is solvable by
//   construction. The generator still runs the real solver on the finished board and retries on any failure.
//
//   Arrows are grown tail-first from the "most cramped" empty cell, which packs the grid densely, and the walk is
//   biased by the level's parameters (arrow length, turniness, how eagerly new arrows block old ones, ...).
//   Special mechanics (locks, twins, bombs, armour, colour bands, gems) are then added with the help of the solver's
//   layer analysis so that they can never make the level unsolvable.

import { RNG } from '../util/rng.js';
import { DX, DY, OPP, SPECIAL, HIT, MAX_BANDS } from './constants.js';
import { createBoard, newArrow, neighbor, castRay, headOf } from './engine.js';
import { solveGreedy, peel } from './solver.js';

const MAX_ATTEMPTS = 24;

export const DEFAULT_SPEC = {
  seed: 'default', w: 8, h: 10, shape: 'rect',
  coverage: 0.8, lenMin: 1, lenMax: 5, lenSkew: 0, turn: 0.3, blockBias: 0.3, rayBias: 0,
  stones: 0, portals: 0, locks: 0, twins: 0, armor: 0, bombs: 0, bands: 1, gems: 0, fog: false,
  minArrows: 3, maxArrows: 100000,
};

/* ------------------------------------------------------------------ shapes */

function applyShape(board, shape, rng) {
  const { w, h } = board;
  const cx = (w - 1) / 2, cy = (h - 1) / 2;
  const keep = (x, y) => {
    switch (shape) {
      case 'diamond': return Math.abs(x - cx) / (w / 2) + Math.abs(y - cy) / (h / 2) <= 1.02;
      case 'oval': { const dx = (x - cx) / (w / 2), dy = (y - cy) / (h / 2); return dx * dx + dy * dy <= 1.0; }
      case 'ring': return !(x >= Math.floor(w * 0.3) && x < Math.ceil(w * 0.7) && y >= Math.floor(h * 0.3) && y < Math.ceil(h * 0.7));
      case 'plus': return (x >= Math.floor(w / 3) && x < Math.ceil((w * 2) / 3)) || (y >= Math.floor(h / 3) && y < Math.ceil((h * 2) / 3));
      default: return true;
    }
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) board.mask[y * w + x] = keep(x, y) ? 1 : 0;
  if (shape === 'holes') {
    const holes = 2 + rng.int(3);
    for (let k = 0; k < holes; k++) {
      const hw = 2 + rng.int(Math.max(1, Math.floor(w / 6))), hh = 2 + rng.int(Math.max(1, Math.floor(h / 6)));
      const x0 = rng.int(Math.max(1, w - hw)), y0 = rng.int(Math.max(1, h - hh));
      for (let y = y0; y < Math.min(h, y0 + hh); y++) for (let x = x0; x < Math.min(w, x0 + hw); x++) board.mask[y * w + x] = 0;
    }
  }
}

/* ------------------------------------------------------------------ core placement */

const usableCell = (board, c) => board.mask[c] === 1 && board.special[c] === SPECIAL.NONE;

function dirBetween(board, a, b) {
  const d = b - a;
  if (d === -board.w) return 0;
  if (d === 1) return 1;
  if (d === board.w) return 2;
  return 3;
}

function buildArrows(board, spec, rng) {
  const n = board.n;
  const occ = new Int16Array(n).fill(-1);       // temp id of the arrow sitting on a cell
  const none = new Int16Array(n).fill(-1);      // "empty board": rays are measured geometrically, ignoring occupancy
  const tmp = new Uint8Array(n);                // cells of the candidate arrow being built
  const cover = Array.from({ length: n }, () => []); // temp ids of arrows whose (geometric) ray passes through a cell
  const nodes = [];                             // { cells, dir, rank }
  const cand = [];
  const where = new Int32Array(n).fill(-1);
  for (let c = 0; c < n; c++) if (usableCell(board, c)) { where[c] = cand.length; cand.push(c); }
  const usableCount = cand.length;
  const removeCand = (c) => {
    const i = where[c];
    if (i < 0) return;
    const last = cand.pop();
    if (last !== c) { cand[i] = last; where[last] = i; }
    where[c] = -1;
  };
  const emptyNb = (c) => {
    let k = 0;
    for (let d = 0; d < 4; d++) { const nb = neighbor(board, c, d); if (nb >= 0 && usableCell(board, nb) && occ[nb] < 0) k++; }
    return k;
  };
  const sampleLen = () => {
    const u = rng.next();
    const v = spec.lenSkew > 0 ? u * u : spec.lenSkew < 0 ? Math.sqrt(u) : u;
    return spec.lenMin + Math.floor(v * (spec.lenMax - spec.lenMin + 1));
  };

  // The removal order is a total order kept as real-valued ranks. Every arrow must come after the arrows sitting on its
  // ray, and before the arrows whose ray runs through its cells. A new arrow fits iff the first set precedes the second.
  const renormalize = () => {
    const ids = nodes.map((_, i) => i).sort((x, y) => nodes[x].rank - nodes[y].rank || x - y);
    ids.forEach((id, k) => { nodes[id].rank = k * 1024; });
  };
  const interval = (path, ray) => {
    let lo = -Infinity, hi = Infinity;
    for (const c of ray.cells) { const o = occ[c]; if (o >= 0 && nodes[o].rank > lo) lo = nodes[o].rank; }
    for (const c of path) for (const x of cover[c]) if (nodes[x].rank < hi) hi = nodes[x].rank;
    return lo < hi ? { lo, hi } : null;
  };
  const evaluate = (path, d, L) => {
    const ray = castRay(board, none, path[path.length - 1], d, tmp);
    if (ray.hit !== HIT.FREE) return null;
    const iv = interval(path, ray);
    if (!iv) return null;
    const blocked = iv.lo > -Infinity, blocks = iv.hi < Infinity;
    const score = -Math.abs(path.length - L)
      + spec.blockBias * (2 * (blocked ? 1 : 0) + 1.5 * (blocks ? 1 : 0)) + (1 - spec.blockBias) * 1.5 * (blocked ? 0 : 1)
      + spec.rayBias * Math.min(ray.cells.length, 24) * 0.15 + rng.float(0, 0.6);
    return { cells: path.slice(), dir: d, ray, iv, score };
  };

  const arrows = [];
  const target = Math.floor(usableCount * spec.coverage);
  let covered = 0;

  const grow = (t, minLen = 1) => {
    const L = Math.max(minLen, sampleLen());
    let best = null;
    for (let walk = 0; walk < 3; walk++) {
      const path = [t];
      tmp[t] = 1;
      let prevDir = -1;
      const consider = () => {
        if (path.length < minLen) return;
        const i = path.length - 1;
        const dirs = i === 0 ? [0, 1, 2, 3] : [dirBetween(board, path[i - 1], path[i])];
        for (const d of dirs) {
          const cd = evaluate(path, d, L);
          if (cd && (!best || cd.score > best.score)) best = cd;
        }
      };
      consider();
      while (path.length < spec.lenMax && !(best && path.length >= L)) {
        const last = path[path.length - 1];
        const opts = [];
        for (let d = 0; d < 4; d++) {
          const nb = neighbor(board, last, d);
          if (nb >= 0 && usableCell(board, nb) && occ[nb] < 0 && !tmp[nb]) opts.push(d);
        }
        if (!opts.length) break;
        let d;
        const canStraight = prevDir >= 0 && opts.includes(prevDir);
        if (canStraight && !rng.chance(spec.turn)) d = prevDir;
        else {
          const side = prevDir >= 0 ? opts.filter((x) => x % 2 !== prevDir % 2) : opts;
          d = side.length ? rng.pick(side) : (canStraight ? prevDir : rng.pick(opts));
        }
        const next = neighbor(board, last, d);
        path.push(next); tmp[next] = 1; prevDir = d;
        consider();
      }
      for (const c of path) tmp[c] = 0;
    }
    return best;
  };

  /** Fallback for cramped cells: breadth-first search for the nearest cell that can serve as a valid head. */
  const bfsGrow = (t) => {
    const cap = Math.max(3, spec.lenMax * 2);
    const parent = new Map([[t, -1]]), level = new Map([[t, 0]]);
    const queue = [t];
    const pathTo = (c) => { const p = []; for (let x = c; x !== -1; x = parent.get(x)) p.push(x); return p.reverse(); };
    for (let qi = 0; qi < queue.length; qi++) {
      const p = queue[qi];
      const lv = level.get(p);
      if (qi === 0) {
        tmp[t] = 1;
        for (const d of rng.shuffle([0, 1, 2, 3])) { const cd = evaluate([t], d, 1); if (cd) { tmp[t] = 0; return cd; } }
        tmp[t] = 0;
      }
      if (lv + 1 >= cap) continue;
      for (const d of rng.shuffle([0, 1, 2, 3])) {
        const nb = neighbor(board, p, d);
        if (nb < 0 || parent.has(nb) || !usableCell(board, nb) || occ[nb] >= 0) continue;
        parent.set(nb, p); level.set(nb, lv + 1);
        queue.push(nb);
        const path = pathTo(nb);
        for (const c of path) tmp[c] = 1;
        const cd = evaluate(path, d, path.length);
        for (const c of path) tmp[c] = 0;
        if (cd) return cd;
      }
    }
    return null;
  };

  const pack = Math.max(0, Math.min(1, (spec.coverage - 0.5) * 2));
  while (cand.length && covered < target && arrows.length < spec.maxArrows) {
    let pick = cand[rng.int(cand.length)];
    if (rng.chance(pack)) { // cramped cells first, so no pocket is left that nothing can cover
      let pe = emptyNb(pick);
      for (let k = 1; k < 5; k++) { const c = cand[rng.int(cand.length)]; const e = emptyNb(c); if (e < pe) { pe = e; pick = c; } }
    }
    const best = grow(pick, spec.lenMin) || (spec.lenMin > 1 ? grow(pick, 1) : null) || bfsGrow(pick);
    if (!best) { removeCand(pick); continue; }
    let { lo, hi } = best.iv;
    if (hi - lo < 1e-6 && Number.isFinite(lo) && Number.isFinite(hi)) { // out of float precision: spread the ranks out again
      renormalize();
      ({ lo, hi } = interval(best.cells, best.ray));
    }
    let rank;
    if (Number.isFinite(lo) && Number.isFinite(hi)) rank = lo + (hi - lo) * rng.float(0.3, 0.7);
    else if (Number.isFinite(lo)) rank = lo + 1 + rng.float(0, 2);
    else if (Number.isFinite(hi)) rank = hi - 1 - rng.float(0, 2);
    else rank = rng.float(-4, 4);
    const id = nodes.length;
    nodes.push({ cells: best.cells, dir: best.dir, rank });
    for (const c of best.cells) { occ[c] = id; removeCand(c); }
    for (const c of best.ray.cells) cover[c].push(id);
    covered += best.cells.length;
  }
  // Final ids follow the removal order, so id 0 is the first arrow of one valid solution.
  const order = nodes.map((_, i) => i).sort((x, y) => nodes[x].rank - nodes[y].rank || x - y);
  order.forEach((tid, k) => arrows.push(newArrow(k, nodes[tid].cells, nodes[tid].dir)));
  return arrows;
}

/* ------------------------------------------------------------------ special features */

function scatterStatic(board, spec, rng) {
  const cells = [];
  for (let c = 0; c < board.n; c++) if (usableCell(board, c)) cells.push(c);
  rng.shuffle(cells);
  let k = 0;
  for (let i = 0; i < spec.stones && k < cells.length; i++) board.special[cells[k++]] = SPECIAL.STONE;
  for (let i = 0; i < spec.portals && k + 1 < cells.length; i++) {
    const a = cells[k++], b = cells[k++];
    board.special[a] = board.special[b] = SPECIAL.PORTAL;
    board.portal[a] = b; board.portal[b] = a;
  }
}

const emptyOcc = (board) => new Int16Array(board.n).fill(-1);

function initialOcc(board) {
  const occ = emptyOcc(board);
  for (const a of board.arrows) for (const c of a.cells) occ[c] = a.id;
  return occ;
}

const flagsOf = (board) => board.arrows.map((a) => ({ band: a.band, armor: a.armor, key: a.key, lock: a.lock, twin: a.twin, bomb: a.bomb }));
function restoreFlags(board, saved) { board.arrows.forEach((a, i) => Object.assign(a, saved[i])); }
const plain = (a) => a.twin < 0 && a.lock < 0 && !a.key && !a.bomb;

function headDist(board, a, b) {
  const ha = headOf(a), hb = headOf(b);
  return Math.abs((ha % board.w) - (hb % board.w)) + Math.abs(((ha / board.w) | 0) - ((hb / board.w) | 0));
}

function addTwins(board, count, rng) {
  const empty = emptyOcc(board);
  let made = 0;
  let { layer } = peel(board);
  for (let tries = 0; made < count && tries < count * 25 + 10; tries++) {
    const a = rng.pick(board.arrows);
    if (!plain(a) || layer[a.id] < 0) continue;
    const pool = board.arrows.filter((b) => b.id !== a.id && plain(b) && layer[b.id] === layer[a.id]);
    if (!pool.length) continue;
    pool.sort((p, q) => headDist(board, a, p) - headDist(board, a, q) || p.id - q.id);
    const b = pool[rng.int(Math.min(3, pool.length))];
    const ra = castRay(board, empty, headOf(a), a.dir).cells, rb = castRay(board, empty, headOf(b), b.dir).cells;
    const own = new Set([...a.cells, ...b.cells]);
    if (ra.some((c) => own.has(c)) || rb.some((c) => own.has(c))) continue;
    const sa = new Set(ra);
    if (rb.some((c) => sa.has(c))) continue;
    a.twin = b.id; b.twin = a.id;
    made++;
    layer = peel(board).layer;
  }
  return made;
}

function addLocks(board, count, rng) {
  let made = 0;
  let { layer } = peel(board);
  for (let tries = 0; made < count && tries < count * 25 + 10; tries++) {
    const early = board.arrows.filter((x) => plain(x) && layer[x.id] >= 0 && layer[x.id] <= 1);
    const lockPool = early.length && rng.chance(0.8) ? early : board.arrows.filter((x) => plain(x) && layer[x.id] >= 0);
    if (!lockPool.length) break;
    const l = rng.pick(lockPool);
    const keys = board.arrows.filter((k) => k.id !== l.id && plain(k) && layer[k.id] >= 0 && layer[k.id] <= layer[l.id]);
    if (!keys.length) continue;
    const k = rng.pick(keys);
    l.lock = k.id; k.key = true;
    made++;
    layer = peel(board).layer;
  }
  return made;
}

function addBombs(board, count, rng) {
  const occ = initialOcc(board);
  const touching = (a) => {
    const set = new Set();
    for (const c of a.cells) for (let d = 0; d < 4; d++) { const nb = neighbor(board, c, d); if (nb >= 0 && occ[nb] >= 0 && occ[nb] !== a.id) set.add(occ[nb]); }
    return set.size;
  };
  const pool = board.arrows.filter((a) => plain(a) && touching(a) >= 2);
  rng.shuffle(pool);
  let made = 0;
  for (const a of pool) { if (made >= count) break; a.bomb = true; made++; }
  return made;
}

function addArmor(board, count, rng) {
  const pool = board.arrows.filter((a) => a.twin < 0 && !a.bomb);
  rng.shuffle(pool);
  let made = 0;
  for (const a of pool) { if (made >= count) break; a.armor = 1 + rng.int(2); made++; }
  return made;
}

function addBands(board, want) {
  const p = peel(board);
  const B = Math.min(want, p.depth, MAX_BANDS);
  if (B < 2) return false;
  for (const a of board.arrows) a.band = Math.min(B - 1, Math.floor((Math.max(0, p.layer[a.id]) * B) / p.depth));
  board.bands = B;
  return true;
}

function addGems(board, count, rng) {
  const occ = initialOcc(board);
  const empty = emptyOcc(board);
  const onRay = new Uint8Array(board.n);
  for (const a of board.arrows) for (const c of castRay(board, empty, headOf(a), a.dir).cells) onRay[c] = 1;
  const cells = [];
  for (let c = 0; c < board.n; c++) if (usableCell(board, c) && occ[c] < 0 && onRay[c]) cells.push(c);
  rng.shuffle(cells);
  board.gems = cells.slice(0, count).sort((x, y) => x - y);
  return board.gems.length;
}

/* ------------------------------------------------------------------ top level */

function tryGenerate(spec, seed) {
  const rng = new RNG(seed);
  const board = createBoard(spec.w, spec.h);
  applyShape(board, spec.shape, rng);
  scatterStatic(board, spec, rng);
  board.arrows = buildArrows(board, spec, rng);
  let usable = 0;
  for (let c = 0; c < board.n; c++) if (usableCell(board, c)) usable++;
  if (board.arrows.length < Math.min(spec.minArrows, Math.max(1, usable >> 2))) return null;
  let sol = solveGreedy(board);
  if (!sol.solvable) return null; // cannot happen by construction; defensive

  // optional mechanics, each verified (and rolled back if it ever made the board unsolvable)
  const steps = [
    (b) => addTwins(b, spec.twins, rng),
    (b) => addLocks(b, spec.locks, rng),
    (b) => addBombs(b, spec.bombs, rng),
    (b) => addArmor(b, spec.armor, rng),
  ];
  for (const step of steps) {
    const saved = flagsOf(board);
    step(board);
    if (!solveGreedy(board).solvable) restoreFlags(board, saved);
  }
  if (spec.bands > 1) {
    const saved = flagsOf(board);
    addBands(board, spec.bands);
    if (!solveGreedy(board).solvable) { restoreFlags(board, saved); board.bands = 1; }
  }
  if (spec.gems > 0) addGems(board, spec.gems, rng);
  board.fog = !!spec.fog;

  sol = solveGreedy(board);
  if (!sol.solvable) return null;
  return { board, solution: sol.order };
}

/** A tiny always-solvable board used only if every attempt somehow failed. */
function fallbackBoard(spec) {
  const board = createBoard(spec.w, spec.h);
  const cols = Math.max(1, Math.min(board.w - 1, Math.round(board.w * spec.coverage)));
  let id = 0;
  for (let x = 0; x < cols; x++) for (let y = 0; y < board.h; y++) {
    board.arrows.push(newArrow(id++, [y * board.w + x], 3));
  }
  return { board, solution: solveGreedy(board).order };
}

/**
 * Generate the puzzle for a spec. Same spec => same board on every device. Never throws and never returns an
 * unsolvable board.
 */
export function generatePuzzle(inputSpec) {
  const spec = { ...DEFAULT_SPEC, ...inputSpec };
  spec.lenMax = Math.max(spec.lenMin, spec.lenMax);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const out = tryGenerate(spec, `${spec.seed}#${attempt}`);
    if (out) return { spec, attempt, fallback: false, ...out };
  }
  const out = fallbackBoard(spec);
  return { spec, attempt: MAX_ATTEMPTS, fallback: true, ...out };
}

export const _internal = { applyShape, buildArrows, DX, DY, OPP };
