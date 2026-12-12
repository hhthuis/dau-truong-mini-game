// The rules of Unspool. Pure and DOM-free: the generator, the solver and the live game all call the same functions,
// so "solvable" means exactly what the player experiences.
//
//   board  — immutable puzzle description (grid, arrows, stones, portals, gems)
//   state  — mutable play state (which arrows are still on the board, armour left, gems left)
//
// An arrow is a snake-like path of orthogonally adjacent cells, tail first. Its head points in `dir` (the direction
// of the last segment). Tapping an arrow slides it out along the straight "ray" leaving its head; the body follows
// the head's trail. The arrow can leave only if every cell on that ray is free.

import { DX, DY, SPECIAL, HIT } from './constants.js';

export function createBoard(w, h) {
  const n = w * h;
  return {
    w, h, n,
    mask: new Uint8Array(n).fill(1),         // 1 = playable cell (0 = void: nothing can sit there, rays pass over it)
    special: new Uint8Array(n),              // SPECIAL.* per cell
    portal: new Int16Array(n).fill(-1),      // partner cell for portal cells
    gems: [],                                // cells holding a collectible gem
    arrows: [],
    bands: 1,                                // >1 => "colour order": only the lowest remaining band can be launched
    fog: false,
  };
}

export function newArrow(id, cells, dir) {
  return { id, cells, dir, band: 0, armor: 0, key: false, lock: -1, twin: -1, bomb: false };
}

/** Neighbour of cell c in direction d, or -1 when it falls off the grid. */
export function neighbor(board, c, d) {
  const w = board.w;
  const x = c % w + DX[d], y = ((c / w) | 0) + DY[d];
  if (x < 0 || y < 0 || x >= w || y >= board.h) return -1;
  return y * w + x;
}

export const headOf = (a) => a.cells[a.cells.length - 1];

/**
 * Follow the straight ray that leaves `head` in direction `dir` until it leaves the board or hits something.
 * Portals teleport the ray to their partner and it carries on in the same direction.
 * `tmp` optionally marks extra cells (used by the generator for the arrow being built).
 * Returns { cells, jumps, hit } where `jumps` holds indices in `cells` at which a teleport lands.
 */
export function castRay(board, occ, head, dir, tmp = null) {
  const cells = [], jumps = [];
  let pos = head, steps = 0;
  const limit = board.n * 2 + 8;
  for (;;) {
    const nx = neighbor(board, pos, dir);
    if (nx < 0) return { cells, jumps, hit: HIT.FREE };
    if (++steps > limit) return { cells, jumps, hit: HIT.LOOP };
    const sp = board.special[nx];
    if (sp === SPECIAL.STONE) return { cells, jumps, hit: HIT.STONE };
    if (sp === SPECIAL.PORTAL) {
      cells.push(nx);
      const dest = board.portal[nx];
      cells.push(dest);
      jumps.push(cells.length - 1);
      pos = dest;
      continue;
    }
    const o = occ[nx];
    if (o >= 0) return { cells, jumps, hit: o };
    if (tmp && tmp[nx]) return { cells, jumps, hit: HIT.SELF };
    cells.push(nx);
    pos = nx;
  }
}

/* ------------------------------------------------------------------ state */

export function createState(board) {
  const occ = new Int16Array(board.n).fill(-1);
  const na = board.arrows.length;
  const alive = new Uint8Array(na).fill(1);
  const armor = new Uint8Array(na);
  for (const a of board.arrows) {
    for (const c of a.cells) occ[c] = a.id;
    armor[a.id] = a.armor | 0;
  }
  const gem = new Uint8Array(board.n);
  for (const g of board.gems) gem[g] = 1;
  const st = { occ, alive, armor, gem, left: na, minBand: 0, gemsLeft: board.gems.length };
  st.minBand = lowestBand(board, st);
  return st;
}

function lowestBand(board, st) {
  if (board.bands <= 1) return 0;
  let m = 1e9;
  for (const a of board.arrows) if (st.alive[a.id] && a.band < m) m = a.band;
  return m === 1e9 ? 0 : m;
}

export const isLocked = (board, st, a) => a.lock >= 0 && st.alive[a.lock] === 1;

/**
 * Can this arrow be launched right now?
 * reasons: gone | locked | band | blocked (with .blocker: arrow id, or HIT.STONE / HIT.LOOP / HIT.SELF)
 */
export function canLaunch(board, st, id) {
  const a = board.arrows[id];
  if (!st.alive[id]) return { ok: false, reason: 'gone' };
  if (isLocked(board, st, a)) return { ok: false, reason: 'locked' };
  if (board.bands > 1 && a.band > st.minBand) return { ok: false, reason: 'band' };
  const ray = castRay(board, st.occ, headOf(a), a.dir);
  if (ray.hit !== HIT.FREE) return { ok: false, reason: 'blocked', blocker: ray.hit, ray };
  let twinRay = null;
  if (a.twin >= 0 && st.alive[a.twin]) {
    const b = board.arrows[a.twin];
    if (isLocked(board, st, b)) return { ok: false, reason: 'locked' };
    twinRay = castRay(board, st.occ, headOf(b), b.dir);
    if (twinRay.hit !== HIT.FREE) return { ok: false, reason: 'blocked', blocker: twinRay.hit, ray: twinRay };
  }
  return { ok: true, ray, twinRay };
}

function removeArrow(board, st, id) {
  const a = board.arrows[id];
  for (const c of a.cells) if (st.occ[c] === id) st.occ[c] = -1;
  st.alive[id] = 0;
  st.left--;
}

/** Launch an arrow that canLaunch() approved. Returns what happened so the UI can animate it. */
export function launch(board, st, id, chk = canLaunch(board, st, id)) {
  const a = board.arrows[id];
  const ids = [id];
  const rays = [chk.ray];
  if (a.twin >= 0 && st.alive[a.twin]) { ids.push(a.twin); rays.push(chk.twinRay); }

  // gems lying on the path of a sliding head are picked up
  const gems = [];
  for (const r of rays) for (const c of r.cells) if (st.gem[c]) { st.gem[c] = 0; st.gemsLeft--; gems.push(c); }

  for (const i of ids) removeArrow(board, st, i);

  // bombs: a launched bomb shatters every arrow touching its original cells (chain reactions included)
  const popped = [];
  const queue = ids.filter((i) => board.arrows[i].bomb);
  while (queue.length) {
    const b = board.arrows[queue.shift()];
    for (const c of b.cells) {
      for (let d = 0; d < 4; d++) {
        const nb = neighbor(board, c, d);
        if (nb < 0) continue;
        const o = st.occ[nb];
        if (o >= 0 && st.alive[o]) {
          removeArrow(board, st, o);
          popped.push(o);
          if (board.arrows[o].bomb) queue.push(o);
        }
      }
    }
  }
  if (board.bands > 1) st.minBand = lowestBand(board, st);
  return { type: 'launch', ids, rays, popped, gems, win: st.left === 0 };
}

/**
 * One player tap. Returns an event:
 *   blocked {id, blocker}  — costs a drop        locked / band {id} — gentle refusal, no drop
 *   crack {id, left}       — armour chipped      launch {...}       — see launch()
 */
export function tap(board, st, id) {
  const chk = canLaunch(board, st, id);
  if (!chk.ok) {
    if (chk.reason === 'gone') return { type: 'gone', id };
    return { type: chk.reason, id, blocker: chk.blocker, ray: chk.ray };
  }
  if (st.armor[id] > 0) {
    st.armor[id]--;
    return { type: 'crack', id, left: st.armor[id] };
  }
  return launch(board, st, id, chk);
}

/** All arrows that could be launched right now. */
export function freeArrows(board, st) {
  const out = [];
  for (const a of board.arrows) if (st.alive[a.id] && canLaunch(board, st, a.id).ok) out.push(a.id);
  return out;
}

/** Cells of the straight path an arrow would travel (own body followed by its ray) — used for animation. */
export function slidePath(board, a, ray) {
  return a.cells.concat(ray.cells);
}

/* ------------------------------------------------------------------ save / resume */

/** Compact, JSON-friendly description of a play state (used to resume a level after the app was closed). */
export function snapshotState(board, st) {
  const alive = [], armor = [], gems = [];
  for (const a of board.arrows) {
    if (!st.alive[a.id]) continue;
    alive.push(a.id);
    if (st.armor[a.id] !== (a.armor | 0)) armor.push([a.id, st.armor[a.id]]);
  }
  for (let c = 0; c < board.n; c++) if (st.gem[c]) gems.push(c);
  return { alive, armor, gems };
}

/** Rebuild a state from snapshotState(); tolerant of garbage (unknown ids are ignored). */
export function restoreState(board, snap) {
  const st = createState(board);
  if (!snap || !Array.isArray(snap.alive)) return st;
  const keep = new Set(snap.alive.filter((i) => Number.isInteger(i) && i >= 0 && i < board.arrows.length));
  for (const a of board.arrows) if (!keep.has(a.id)) removeArrow(board, st, a.id);
  for (const pair of snap.armor || []) {
    if (Array.isArray(pair) && st.alive[pair[0]]) st.armor[pair[0]] = Math.max(0, Math.min(9, pair[1] | 0));
  }
  if (Array.isArray(snap.gems)) {
    st.gem.fill(0);
    let g = 0;
    for (const c of snap.gems) if (Number.isInteger(c) && c >= 0 && c < board.n && !st.gem[c]) { st.gem[c] = 1; g++; }
    st.gemsLeft = g;
  }
  st.minBand = lowestBand(board, st);
  return st;
}
