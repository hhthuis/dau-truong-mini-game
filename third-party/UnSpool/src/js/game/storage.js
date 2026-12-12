// Versioned, defensive persistence. Works with localStorage and falls back to memory when storage is blocked.

import { DEFAULT_INV, DEFAULT_EQUIP, SLOTS } from './catalog.js';

export const SAVE_KEY = 'unspool.save';
export const SAVE_VERSION = 2;

export function defaultSave() {
  const now = Date.now();
  return {
    v: SAVE_VERSION,
    created: now,
    coins: 50,
    bulbs: 3,                 // hint bulbs
    bulbAt: now,              // when the refill timer last advanced
    adventure: { highest: 1, levels: {}, history: [] },
    daily: { done: {}, streak: 0, best: 0, last: '' },
    login: { last: '', streak: 0, claimed: '' },
    endless: { best: 0, bestRound: 0, runs: 0 },
    timeattack: { best: 0, bestRound: 0, runs: 0 },
    zen: { count: 0, size: 'medium', coinDay: '', coinsToday: 0 },
    custom: { opts: null, played: 0, recent: [] },
    boards: { endless: [], timeattack: [] },
    stats: {
      wins: 0, stars: 0, starsEarned: 0, arrows: 0, bumps: 0, hints: 0, playSeconds: 0, gems: 0, coinsEarned: 0,
      flawless: 0, bossWins: 0, bestCombo: 0, comboMax: 0, perfectWins: 0, timedWins: 0, dailyWins: 0, zenBoards: 0,
      customWins: 0, endlessRounds: 0, taRounds: 0, plays: 0, losses: 0,
    },
    achievements: {},
    quests: { date: '', list: [] },
    charms: [],
    inv: JSON.parse(JSON.stringify(DEFAULT_INV)),
    equip: { ...DEFAULT_EQUIP },
    seen: {},
    settings: {
      music: 0.35, sfx: 0.7, mute: false, haptics: true, reduceMotion: 'auto', dark: 'auto',
      patterns: false, showTimer: true, ads: false, hintAssist: true,
    },
    resume: null,
    updated: now,
  };
}

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

/** Deep-merge `raw` over defaults, keeping only keys that exist in defaults (unknown keys dropped, wrong types fixed). */
function merge(def, raw) {
  if (Array.isArray(def)) return Array.isArray(raw) ? raw : def;
  if (def === null) return raw === undefined ? null : raw; // open slot (e.g. resume)
  if (!isObj(def)) {
    if (typeof def === typeof raw && (typeof raw !== 'number' || Number.isFinite(raw))) return raw;
    return def;
  }
  const out = {};
  const src = isObj(raw) ? raw : {};
  for (const k of Object.keys(def)) out[k] = merge(def[k], src[k]);
  return out;
}

// Free-form maps that the defaults template cannot describe.
const OPEN_MAPS = [['adventure', 'levels'], ['daily', 'done'], ['achievements'], ['seen']];

/** Migrate any older/corrupt payload to the current schema. Never throws. */
export function migrate(raw) {
  const def = defaultSave();
  if (!isObj(raw)) return def;
  const data = JSON.parse(JSON.stringify(raw));
  const ver = Number.isInteger(data.v) ? data.v : 0;

  // v0/v1 -> v2: "level" became adventure.highest, "hints" became bulbs, "theme" moved into equip
  if (ver < 2) {
    if (Number.isInteger(data.level) && !data.adventure) data.adventure = { highest: data.level };
    if (Number.isInteger(data.hints) && data.bulbs === undefined) data.bulbs = data.hints;
    if (typeof data.theme === 'string' && !data.equip) data.equip = { theme: data.theme };
  }
  const out = merge(def, data);
  for (const path of OPEN_MAPS) {
    let src = data, dst = out;
    for (let i = 0; i < path.length - 1; i++) { src = src && src[path[i]]; dst = dst[path[i]]; }
    const last = path[path.length - 1];
    if (isObj(src && src[last])) dst[last] = src[last];
  }
  out.v = SAVE_VERSION;

  // sanity clamps
  out.coins = Math.max(0, Math.floor(out.coins));
  out.bulbs = Math.max(0, Math.floor(out.bulbs));
  out.adventure.highest = Math.max(1, Math.floor(out.adventure.highest));
  for (const k of ['music', 'sfx']) out.settings[k] = Math.min(1, Math.max(0, out.settings[k]));
  for (const slot of SLOTS) {
    out.inv[slot] = Array.from(new Set([...DEFAULT_INV[slot], ...out.inv[slot].filter((x) => typeof x === 'string')]));
    if (typeof out.equip[slot] !== 'string' || !out.inv[slot].includes(out.equip[slot])) out.equip[slot] = DEFAULT_EQUIP[slot];
  }
  out.charms = Array.from(new Set(out.charms.filter((x) => Number.isInteger(x) && x >= 0)));
  out.adventure.history = out.adventure.history.filter((h) => isObj(h)).slice(-30);
  for (const b of ['endless', 'timeattack']) out.boards[b] = out.boards[b].filter((e) => isObj(e) && Number.isFinite(e.score)).slice(0, 10);
  // never accept a highest level lower than a recorded clear
  for (const k of Object.keys(out.adventure.levels)) {
    const n = Number(k);
    if (Number.isInteger(n) && n >= out.adventure.highest) out.adventure.highest = n + 1;
  }
  if (!isObj(out.resume) || !out.resume.ref) out.resume = null;
  return out;
}

/** Storage backend with graceful fallback. */
export function createStore(storage) {
  let backend = storage;
  const mem = new Map();
  const test = () => {
    try { backend.setItem('__us_test', '1'); backend.removeItem('__us_test'); return true; } catch { return false; }
  };
  if (!backend || !test()) {
    backend = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
  }
  const persistent = backend === storage && !!storage;
  return {
    persistent,
    load() {
      let text = null;
      try { text = backend.getItem(SAVE_KEY); } catch { text = null; }
      if (!text) return defaultSave();
      try { return migrate(JSON.parse(text)); } catch {
        try { backend.setItem(`${SAVE_KEY}.corrupt`, text); } catch { /* ignore */ }
        return defaultSave();
      }
    },
    save(data) {
      try { data.updated = Date.now(); backend.setItem(SAVE_KEY, JSON.stringify(data)); return true; } catch { return false; }
    },
    clear() { try { backend.removeItem(SAVE_KEY); } catch { /* ignore */ } },
    exportText(data) { return JSON.stringify(data); },
    importText(text) {
      const parsed = JSON.parse(text); // throws on bad JSON -> the caller shows an error
      if (!isObj(parsed) || !('v' in parsed || 'adventure' in parsed || 'coins' in parsed)) throw new Error('Not an Unspool save');
      return migrate(parsed);
    },
  };
}
