// Level and mode definitions: turn "level 243" (or a daily date, or a custom code) into a generator spec.
//
// Everything that feeds the generator uses only + - * / sqrt and rounding, so every device builds the same board
// (Math.exp / pow / sin are allowed to differ in the last bit between engines, so they are never used here).

import { RNG } from '../util/rng.js';
import { generatePuzzle } from './generator.js';
import { MAX_BANDS } from './constants.js';

export const MECHS = ['stones', 'portals', 'locks', 'twins', 'armor', 'bands', 'bombs', 'fog', 'gems'];
export const RULES = ['timed', 'perfect', 'limited'];
export const SHAPES = ['rect', 'diamond', 'oval', 'ring', 'plus', 'holes'];

export const MAX_W = 36;
export const MAX_H = 48;

/** First level at which each mechanic can appear (its tutorial level, where it appears alone and gently). */
export const INTRO_LEVEL = { gems: 9, stones: 12, locks: 18, twins: 26, portals: 34, armor: 42, bands: 52, bombs: 66, fog: 78 };
export const RULE_INTRO = { timed: 31, perfect: 46, limited: 58 };
/** Tutorial shown on a given adventure level. */
export const TUTORIAL_AT = {
  1: 'tap', 2: 'bump', 3: 'hint', 9: 'gems', 12: 'stones', 15: 'zoom', 18: 'locks', 26: 'twins', 31: 'timed',
  34: 'portals', 42: 'armor', 46: 'perfect', 52: 'bands', 58: 'limited', 66: 'bombs', 78: 'fog',
};

const SHAPE_FROM = { diamond: 7, oval: 12, ring: 25, plus: 35, holes: 45 };

const ADJ = ['Quiet', 'Tangled', 'Amber', 'Gentle', 'Hidden', 'Silver', 'Windy', 'Mossy', 'Lazy', 'Bright', 'Hollow', 'Velvet', 'Distant', 'Crimson', 'Misty', 'Sleepy', 'Rolling', 'Golden', 'Secret', 'Little'];
const NOUN = ['Reef', 'Garden', 'Knot', 'Meadow', 'Canyon', 'Harbor', 'Orchard', 'Lantern', 'Brook', 'Maze', 'Thicket', 'Ridge', 'Lagoon', 'Atlas', 'Weave', 'Spiral', 'Grove', 'Tide', 'Loom', 'Trail'];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Smooth 0..1 growth curve of board size: ~0.07 at level 10, 0.42 at 60, 0.81 at 200, 0.93 at 500, ~1 beyond. */
export function smooth(level) {
  const x = Math.max(0, level - 1);
  return 0.5 * (x / (x + 60)) + 0.5 * ((x * x) / (x * x + 6400));
}

export function levelName(level) {
  const r = new RNG(`unspool/name/${level}`);
  return `${r.pick(ADJ)} ${r.pick(NOUN)}`;
}

export function normalizeLevel(n) {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) ? clamp(v, 1, 99999999) : 1;
}

export const isBoss = (level) => level >= 10 && level % 10 === 0;

/** Rough number of arrows a board will end up with (used before generation, e.g. for sizing mechanic counts). */
export function estimateArrows(w, h, coverage, lenMin, lenMax) {
  return Math.max(3, Math.round((w * h * coverage) / Math.max(1, (lenMin + lenMax) / 2 * 0.9)));
}

/** Turn a list of active mechanics into the generator's numeric knobs. */
export function mechSpec(active, w, h, est, tiny = false) {
  const area = w * h;
  const has = (m) => active.includes(m);
  const lim = (v, lo, hi) => clamp(Math.round(v), lo, hi);
  return {
    stones: has('stones') ? (tiny ? 3 : lim(area * 0.02, 3, 60)) : 0,
    portals: has('portals') ? (tiny ? 1 : lim(area / 120, 1, 8)) : 0,
    locks: has('locks') ? (tiny ? 1 : lim(est * 0.05, 1, 30)) : 0,
    twins: has('twins') ? (tiny ? 1 : lim(est * 0.04, 1, 25)) : 0,
    armor: has('armor') ? (tiny ? 2 : lim(est * 0.06, 1, 40)) : 0,
    bombs: has('bombs') ? (tiny ? 1 : lim(est * 0.035, 1, 20)) : 0,
    bands: has('bands') ? (tiny ? 2 : Math.min(MAX_BANDS, 2 + Math.floor(est / 80))) : 1,
    gems: has('gems') ? (tiny ? 3 : lim(est * 0.08, 3, 25)) : 0,
    fog: has('fog'),
  };
}

function dims(s, rho, shape) {
  let area = (4 + 32 * s) * (5 + 43 * s);
  if (shape !== 'rect') area *= 1.3;
  const w = clamp(Math.round(Math.sqrt(area * rho)), 4, MAX_W);
  const h = clamp(Math.round(area / w), 5, MAX_H);
  return { w, h };
}

/* ------------------------------------------------------------------ adventure */

export function adventureInfo(levelIn) {
  const level = normalizeLevel(levelIn);
  const r = new RNG(`unspool/adv/${level}`);
  const tutorial = TUTORIAL_AT[level] || null;
  const introMech = tutorial && MECHS.includes(tutorial) ? tutorial : null;
  const introRule = tutorial && RULES.includes(tutorial) ? tutorial : null;
  const boss = isBoss(level);
  let kind = 'normal';
  if (boss) kind = 'boss';
  else if (tutorial && level > 3) kind = 'intro';
  else if (level > 6 && level % 8 === 6) kind = 'relax';

  // size
  const ruleScale = { timed: 0.55, perfect: 0.4, limited: 0.5 }[introRule];
  const kindScale = ruleScale ?? (kind === 'relax' ? 0.6 : kind === 'boss' ? 1.12 : kind === 'intro' ? 0.7 : 1);
  const s = clamp(smooth(level) * kindScale * (1 + r.float(-0.08, 0.08)), 0, 1);

  // shape
  let shape = 'rect';
  const shapes = Object.keys(SHAPE_FROM).filter((k) => SHAPE_FROM[k] <= level);
  if (shapes.length && kind !== 'intro' && (boss && level >= 20 ? true : r.chance(Math.min(0.55, (level - 6) / 110)))) shape = r.pick(shapes);

  const rho = level < 4 ? 0.8 : r.float(0.55, 0.78);
  const { w, h } = dims(s, rho, shape);

  const coverage = clamp(0.5 + 0.46 * Math.min(1, (level - 1) / 50) - (kind === 'relax' ? 0.1 : 0), 0.45, 0.97);
  const sm = smooth(level);
  let lenMax = Math.round(2 + 7 * sm) + (level > 4 ? r.int(2) : 0) + (boss ? 1 : 0);
  if (kind === 'relax') lenMax = Math.max(2, lenMax - 2);
  const lenMin = Math.min(lenMax, level < 12 ? 2 : level < 60 ? 2 : 3);
  const turn = level <= 3 ? 0 : Math.min(0.5, 0.08 + level / 200);
  const blockBias = kind === 'relax' ? 0.1 : Math.min(0.7, 0.1 + level / 250 + (boss ? 0.1 : 0));
  const rayBias = kind === 'relax' ? 0 : Math.min(0.75, level / 300 + (boss ? 0.15 : 0));
  const lenSkew = level < 80 ? 0.5 : 0;

  // mechanics
  const unlocked = MECHS.filter((m) => INTRO_LEVEL[m] <= level);
  let active = [];
  if (introMech) active = [introMech];
  else if (unlocked.length) {
    const maxActive = Math.min(4, 1 + Math.floor(level / 70)) + (boss ? 1 : 0);
    let k;
    if (kind === 'relax') k = r.chance(0.5) ? 0 : 1;
    else if (boss) k = Math.min(unlocked.length, maxActive);
    else k = r.chance(0.2) ? 0 : r.range(1, maxActive);
    active = r.shuffle(unlocked.slice()).slice(0, Math.min(k, unlocked.length));
  }
  let rule = 'none';
  if (introRule) rule = introRule;
  else if (kind === 'normal') {
    const rules = RULES.filter((x) => RULE_INTRO[x] <= level);
    if (rules.length && r.chance(0.12)) rule = r.pick(rules);
  }

  const est = estimateArrows(w, h, coverage, lenMin, lenMax);
  const tiny = kind === 'intro' || est < 14;
  const spec = {
    seed: `unspool/adv/${level}`, w, h, shape, coverage, lenMin, lenMax, lenSkew, turn, blockBias, rayBias,
    ...mechSpec(active, w, h, est, tiny),
  };
  return {
    mode: 'adventure', id: `adv:${level}`, level, kind, rule, tutorial, mechanics: active,
    name: levelName(level), spec, estArrows: est, hintsFree: 1,
  };
}

/* ------------------------------------------------------------------ date helpers */

const pad2 = (n) => String(n).padStart(2, '0');
/** Local calendar date as YYYY-MM-DD. */
export function localDate(now = Date.now()) {
  const d = new Date(now);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
export function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s));
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { y, mo, d };
}
/** Whole days between two YYYY-MM-DD strings (b - a); calendar arithmetic, immune to DST. */
export function dayDiff(a, b) {
  const pa = parseDate(a), pb = parseDate(b);
  if (!pa || !pb) return NaN;
  return Math.round((Date.UTC(pb.y, pb.mo - 1, pb.d) - Date.UTC(pa.y, pa.mo - 1, pa.d)) / 86400000);
}
export function addDays(date, n) {
  const p = parseDate(date);
  const t = new Date(Date.UTC(p.y, p.mo - 1, p.d + n));
  return `${t.getUTCFullYear()}-${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())}`;
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function prettyDate(date) {
  const p = parseDate(date);
  return p ? `${MONTHS[p.mo - 1]} ${p.d}` : String(date);
}

/* ------------------------------------------------------------------ other modes */

function modeSpec(seed, s, r, { pool, lenCap = 9, shapeChance = 0.3, maxMech = 2, tiny = false } = {}) {
  const shapes = ['diamond', 'oval', 'ring', 'plus', 'holes'];
  const shape = r.chance(shapeChance) ? r.pick(shapes) : 'rect';
  const { w, h } = dims(s, r.float(0.58, 0.8), shape);
  const coverage = clamp(0.62 + 0.34 * Math.min(1, s * 2), 0.5, 0.96);
  const lenMax = clamp(Math.round(2 + 7 * s) + r.int(2), 2, lenCap);
  const lenMin = Math.min(lenMax, s > 0.4 ? 3 : 2);
  const est = estimateArrows(w, h, coverage, lenMin, lenMax);
  const k = pool.length ? Math.min(pool.length, r.range(0, maxMech)) : 0;
  const active = r.shuffle(pool.slice()).slice(0, k);
  return {
    active,
    spec: {
      seed, w, h, shape, coverage, lenMin, lenMax, lenSkew: s < 0.5 ? 0.4 : 0, turn: Math.min(0.5, 0.1 + s * 0.4),
      blockBias: Math.min(0.6, 0.15 + s * 0.4), rayBias: Math.min(0.6, s * 0.7), ...mechSpec(active, w, h, est, tiny),
    },
    est,
  };
}

export function dailyInfo(date) {
  const r = new RNG(`unspool/daily/${date}`);
  const s = r.float(0.3, 0.6);
  const pool = r.shuffle(MECHS.slice());
  const { active, spec, est } = modeSpec(`unspool/daily/${date}`, s, r, { pool, shapeChance: 0.6, maxMech: 2 });
  if (!active.length) { const m = r.pick(MECHS); Object.assign(spec, mechSpec([m], spec.w, spec.h, est)); active.push(m); }
  return { mode: 'daily', id: `daily:${date}`, date, kind: 'daily', rule: 'none', tutorial: null, mechanics: active, name: `Daily · ${prettyDate(date)}`, spec, estArrows: est, hintsFree: 1 };
}

const ENDLESS_AT = { gems: 2, stones: 3, locks: 5, twins: 7, portals: 9, armor: 11, bombs: 14, bands: 17, fog: 20 };
export function endlessInfo(round, runSeed) {
  const r = new RNG(`unspool/endless/${runSeed}/${round}`);
  const s = Math.min(0.5, 0.04 + round * 0.03);
  const pool = MECHS.filter((m) => ENDLESS_AT[m] <= round);
  const { active, spec, est } = modeSpec(`unspool/endless/${runSeed}/${round}`, s, r, { pool, maxMech: 1 + Math.floor(round / 12), shapeChance: Math.min(0.5, round / 30), lenCap: 7 });
  return { mode: 'endless', id: `endless:${runSeed}:${round}`, round, kind: 'endless', rule: 'none', tutorial: null, mechanics: active, name: `Board ${round}`, spec, estArrows: est, hintsFree: 0 };
}

export function timeAttackInfo(round, runSeed) {
  const r = new RNG(`unspool/time/${runSeed}/${round}`);
  const s = Math.min(0.3, 0.03 + round * 0.02);
  const pool = ['stones', 'portals', 'locks', 'gems'].filter((m, i) => round >= (i + 1) * 3);
  const { active, spec, est } = modeSpec(`unspool/time/${runSeed}/${round}`, s, r, { pool, maxMech: 1, shapeChance: 0.2, lenCap: 6 });
  return { mode: 'timeattack', id: `time:${runSeed}:${round}`, round, kind: 'time', rule: 'none', tutorial: null, mechanics: active, name: `Dash ${round}`, spec, estArrows: est, hintsFree: 0 };
}

export const ZEN_SIZES = { small: 0.08, medium: 0.28, large: 0.55 };
export function zenInfo(n, size = 'medium') {
  const r = new RNG(`unspool/zen/${size}/${n}`);
  const s = ZEN_SIZES[size] ?? ZEN_SIZES.medium;
  const { active, spec, est } = modeSpec(`unspool/zen/${size}/${n}`, s, r, { pool: ['stones', 'portals', 'gems'], maxMech: 1, shapeChance: 0.45, lenCap: 7 });
  return { mode: 'zen', id: `zen:${size}:${n}`, n, kind: 'zen', rule: 'none', tutorial: null, mechanics: active, name: `Zen ${n}`, spec, estArrows: est, hintsFree: 99 };
}

/* ------------------------------------------------------------------ custom boards and shareable codes */

export const DEFAULT_CUSTOM = { w: 12, h: 16, density: 85, lenMax: 5, shape: 'rect', mech: [], seed: 'hello' };
const CODE_PREFIX = 'UNSP1';

export function sanitizeSeed(s) {
  const t = String(s ?? '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 24);
  return t || 'seed';
}

export function normalizeCustom(o = {}) {
  const d = DEFAULT_CUSTOM;
  const shape = SHAPES.includes(o.shape) ? o.shape : d.shape;
  const mech = MECHS.filter((m) => Array.isArray(o.mech) && o.mech.includes(m));
  return {
    w: clamp(Math.floor(Number(o.w ?? d.w)) || d.w, 3, MAX_W),
    h: clamp(Math.floor(Number(o.h ?? d.h)) || d.h, 3, MAX_H),
    density: clamp(Math.round(Number(o.density ?? d.density)) || d.density, 40, 98),
    lenMax: clamp(Math.floor(Number(o.lenMax ?? d.lenMax)) || d.lenMax, 2, 12),
    shape, mech, seed: sanitizeSeed(o.seed ?? d.seed),
  };
}

export function encodeCustom(opts) {
  const o = normalizeCustom(opts);
  let bits = 0;
  MECHS.forEach((m, i) => { if (o.mech.includes(m)) bits |= 1 << i; });
  return [CODE_PREFIX, `${o.w}x${o.h}`, o.density, o.lenMax, SHAPES.indexOf(o.shape), bits.toString(16), o.seed].join('-');
}

/** Returns the options, or null when the text is not a valid board code. */
export function decodeCustom(text) {
  const parts = String(text ?? '').trim().split('-');
  if (parts.length !== 7 || parts[0].toUpperCase() !== CODE_PREFIX) return null;
  const m = /^(\d{1,2})x(\d{1,2})$/.exec(parts[1]);
  if (!m) return null;
  const density = Number(parts[2]), lenMax = Number(parts[3]), shapeIdx = Number(parts[4]);
  if (![density, lenMax, shapeIdx].every(Number.isInteger) || shapeIdx < 0 || shapeIdx >= SHAPES.length) return null;
  if (!/^[0-9a-f]{1,3}$/i.test(parts[5]) || !/^[A-Za-z0-9_]{1,24}$/.test(parts[6])) return null;
  const bits = parseInt(parts[5], 16);
  const w = Number(m[1]), h = Number(m[2]);
  if (w < 3 || w > MAX_W || h < 3 || h > MAX_H || density < 40 || density > 98 || lenMax < 2 || lenMax > 12) return null;
  return normalizeCustom({ w, h, density, lenMax, shape: SHAPES[shapeIdx], mech: MECHS.filter((_, i) => bits & (1 << i)), seed: parts[6] });
}

export function customInfo(optsIn) {
  const o = normalizeCustom(optsIn);
  const coverage = o.density / 100;
  const lenMin = Math.min(o.lenMax, 2);
  const est = estimateArrows(o.w, o.h, coverage, lenMin, o.lenMax);
  const code = encodeCustom(o);
  const sm = clamp((o.w * o.h) / 600, 0, 1);
  const spec = {
    seed: `unspool/custom/${code}`, w: o.w, h: o.h, shape: o.shape, coverage, lenMin, lenMax: o.lenMax, lenSkew: 0.3,
    turn: 0.25 + 0.2 * sm, blockBias: 0.2 + 0.3 * sm, rayBias: 0.4 * sm, ...mechSpec(o.mech, o.w, o.h, est, est < 14),
  };
  return { mode: 'custom', id: `custom:${code}`, kind: 'custom', rule: 'none', tutorial: null, mechanics: o.mech.slice(), name: 'Custom board', code, custom: o, spec, estArrows: est, hintsFree: 2 };
}

/* ------------------------------------------------------------------ budget, stars, loading */

/** Drops (allowed mistakes) for a board with this many arrows. */
export function dropBudget(kind, rule, arrows) {
  if (rule === 'perfect') return 1;
  if (rule === 'limited') return 2;
  let d = 3 + Math.min(4, Math.floor(arrows / 45));
  if (kind === 'relax') d += 1;
  return d;
}
export function timeLimitFor(rule, arrows) {
  return rule === 'timed' ? Math.ceil((15 + arrows * 1.1) / 5) * 5 : 0;
}

/** 1–3 stars from mistakes (drops lost) and hints used. The free hint of a level does not cost the third star. */
export function rateStars({ mistakes, hints, drops }) {
  if (mistakes === 0 && hints <= 1) return 3;
  if (mistakes <= Math.floor(drops / 2) && hints <= 3) return 2;
  return 1;
}

/** Generate the board for a level description and attach drops/time rules. */
export function buildLevel(info) {
  const puzzle = generatePuzzle(info.spec);
  const arrows = puzzle.board.arrows.length;
  return {
    info, puzzle, board: puzzle.board,
    drops: info.mode === 'zen' ? Infinity : dropBudget(info.kind, info.rule, arrows),
    timeLimit: timeLimitFor(info.rule, arrows),
    arrows,
  };
}

/** Everything a mode can ask the player to learn about: mechanics on the board plus a special rule. */
export function conceptsOf(info) {
  const list = info.mechanics.slice();
  if (info.rule && info.rule !== 'none') list.push(info.rule);
  return list;
}

/* ------------------------------------------------------------------ references (for resuming and history) */

/** A small JSON-able pointer from which the exact same level description can be rebuilt. */
export function refOf(info) {
  switch (info.mode) {
    case 'adventure': return { m: 'adventure', level: info.level };
    case 'daily': return { m: 'daily', date: info.date };
    case 'endless': return { m: 'endless', round: info.round, seed: info.id.split(':')[1] };
    case 'timeattack': return { m: 'timeattack', round: info.round, seed: info.id.split(':')[1] };
    case 'zen': return { m: 'zen', n: info.n, size: info.id.split(':')[1] };
    case 'custom': return { m: 'custom', code: info.code };
    default: return null;
  }
}

export function infoFromRef(ref) {
  if (!ref || typeof ref !== 'object') return null;
  try {
    switch (ref.m) {
      case 'adventure': return adventureInfo(ref.level);
      case 'daily': return parseDate(ref.date) ? dailyInfo(ref.date) : null;
      case 'endless': return endlessInfo(Math.max(1, ref.round | 0), String(ref.seed));
      case 'timeattack': return timeAttackInfo(Math.max(1, ref.round | 0), String(ref.seed));
      case 'zen': return zenInfo(Math.max(1, ref.n | 0), ZEN_SIZES[ref.size] !== undefined ? ref.size : 'medium');
      case 'custom': { const o = decodeCustom(ref.code); return o ? customInfo(o) : null; }
      default: return null;
    }
  } catch { return null; }
}
