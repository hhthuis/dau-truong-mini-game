// Economy and meta-progression. Every function mutates the save object it is given and returns a plain summary the
// UI can show. No DOM, no clock reads (callers pass `now`/`today`), so everything is unit-testable.

import { RNG } from '../util/rng.js';
import { dayDiff, addDays, rateStars } from '../core/levels.js';
import { SHOP, SLOTS, findItem, ACHIEVEMENTS, QUEST_TEMPLATES, charmForBoss } from './catalog.js';

export const BULB_CAP = 3;
export const BULB_MS = 20 * 60 * 1000;
export const BULB_PRICE = 40;
export const CONTINUE_PRICE = 30;
export const ZEN_DAILY_COIN_CAP = 30;

/* ------------------------------------------------------------------ coins and stats */

export function addCoins(save, n) {
  n = Math.floor(n);
  if (n <= 0) return 0;
  save.coins += n;
  save.stats.coinsEarned += n;
  return n;
}

export function spendCoins(save, n) {
  if (!(n >= 0) || save.coins < n) return false;
  save.coins -= n;
  return true;
}

/** Add to a lifetime stat and to every open quest that tracks it. */
export function bump(save, key, n = 1) {
  save.stats[key] = (save.stats[key] || 0) + n;
  for (const q of save.quests.list) {
    if (q.stat !== key || q.done || q.max) continue;
    q.progress = Math.min(q.goal, q.progress + n);
    if (q.progress >= q.goal) q.done = true;
  }
}

/** Track a "best so far" stat (e.g. highest combo). */
export function noteMax(save, key, v) {
  if (v > (save.stats[key] || 0)) save.stats[key] = v;
  for (const q of save.quests.list) {
    if (q.stat !== key || q.done || !q.max) continue;
    q.progress = Math.min(q.goal, Math.max(q.progress, v));
    if (q.progress >= q.goal) q.done = true;
  }
}

/* ------------------------------------------------------------------ hint bulbs */

/** Advance the refill timer. Bulbs below the cap come back one per BULB_MS; at/above the cap the timer idles. */
export function tickBulbs(save, now) {
  if (save.bulbs >= BULB_CAP) { save.bulbAt = now; return 0; }
  if (now < save.bulbAt) { save.bulbAt = now; return 0; } // clock went backwards
  const gain = Math.min(BULB_CAP - save.bulbs, Math.floor((now - save.bulbAt) / BULB_MS));
  if (gain > 0) {
    save.bulbs += gain;
    save.bulbAt = save.bulbs >= BULB_CAP ? now : save.bulbAt + gain * BULB_MS;
  }
  return gain;
}
export function bulbCountdown(save, now) {
  if (save.bulbs >= BULB_CAP) return 0;
  return Math.max(0, BULB_MS - (now - save.bulbAt));
}

/** Take one hint. `free` hints (the level's complimentary one) cost nothing. */
export function takeHint(save, free) {
  if (!free) {
    if (save.bulbs <= 0) return false;
    save.bulbs--;
  }
  bump(save, 'hints');
  return true;
}

export function buyBulb(save) {
  if (!spendCoins(save, BULB_PRICE)) return false;
  save.bulbs++;
  return true;
}

/* ------------------------------------------------------------------ login streak and daily gift */

export function login(save, today) {
  const L = save.login;
  if (L.last === today) return { first: false, streak: L.streak };
  const gap = L.last ? dayDiff(L.last, today) : NaN;
  if (Number.isFinite(gap) && gap < 0) return { first: false, streak: L.streak }; // clock moved back: ignore
  L.streak = Number.isFinite(gap) && gap === 1 ? L.streak + 1 : 1;
  L.last = today;
  return { first: true, streak: L.streak };
}

export function giftFor(streak) {
  const s = Math.max(1, streak);
  return { coins: 20 + 10 * Math.min(s, 7), bulbs: s % 7 === 0 ? 2 : 1 };
}
export const giftReady = (save, today) => save.login.claimed !== today;

export function claimGift(save, today) {
  if (!giftReady(save, today)) return null;
  const g = giftFor(save.login.streak);
  save.login.claimed = today;
  addCoins(save, g.coins);
  save.bulbs += g.bulbs;
  return g;
}

/* ------------------------------------------------------------------ quests */

export function questsFor(date) {
  const r = new RNG(`unspool/quests/${date}`);
  const pool = r.shuffle(QUEST_TEMPLATES.slice()).slice(0, 3);
  return pool.map((t) => {
    const goal = t.goals[r.int(t.goals.length)];
    return { id: t.id, stat: t.stat, goal, progress: 0, reward: t.reward + (t.goals.length > 1 ? 5 * t.goals.indexOf(goal) : 0), done: false, claimed: false, max: !!t.max };
  });
}

export function ensureQuests(save, today) {
  if (save.quests.date === today && save.quests.list.length) return false;
  save.quests.date = today;
  save.quests.list = questsFor(today);
  return true;
}

export function claimQuest(save, index) {
  const q = save.quests.list[index];
  if (!q || !q.done || q.claimed) return 0;
  q.claimed = true;
  return addCoins(save, q.reward);
}

/* ------------------------------------------------------------------ achievements */

export function achievementProgress(save, a) {
  return Math.max(0, Math.min(a.goal, Math.floor(a.progress(save) || 0)));
}

/** Unlock anything newly earned. Returns the list of achievements unlocked by this call. */
export function checkAchievements(save, now = Date.now()) {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (save.achievements[a.id]) continue;
    if ((a.progress(save) || 0) >= a.goal) {
      save.achievements[a.id] = now;
      addCoins(save, a.reward);
      fresh.push(a);
    }
  }
  return fresh;
}

/* ------------------------------------------------------------------ finishing a level */

export function coinsForLevel({ kind, arrows, stars, flawless, gems, bestCombo }) {
  const parts = [{ key: 'clear', amount: 8 + Math.min(30, Math.floor(arrows / 12)) }];
  if (stars === 3) parts.push({ key: 'stars', amount: 10 });
  else if (stars === 2) parts.push({ key: 'stars', amount: 4 });
  if (flawless) parts.push({ key: 'flawless', amount: 10 });
  if (bestCombo >= 10) parts.push({ key: 'combo', amount: 10 });
  else if (bestCombo >= 5) parts.push({ key: 'combo', amount: 5 });
  if (gems > 0) parts.push({ key: 'gems', amount: gems * 2 });
  const mult = kind === 'boss' ? 2 : 1;
  return parts.map((p) => ({ ...p, amount: p.amount * mult }));
}

const sum = (parts) => parts.reduce((n, p) => n + p.amount, 0);

/**
 * Record a won level and pay out. `r` is a summary of the finished Session:
 *   { info, mistakes, hints, drops, arrows, cleared, gems, bestCombo, seconds }
 * Returns { stars, coins, parts, firstClear, improved, charm, achievements, ... } for the results screen.
 */
export function finishLevel(save, r, today, now = Date.now()) {
  const info = r.info;
  const stars = info.mode === 'zen' ? 0 : rateStars({ mistakes: r.mistakes, hints: r.hints, drops: r.drops });
  const flawless = r.mistakes === 0 && r.hints === 0;
  const out = { stars, flawless, coins: 0, parts: [], firstClear: false, improved: false, charm: null, practice: false, skipped: false, achievements: [], bossWin: info.kind === 'boss' };

  // Levels beyond the player's current one can be tried for fun, but they never unlock progress or pay out
  if (info.mode === 'adventure' && info.level > save.adventure.highest) {
    out.practice = true; out.skipped = true;
    noteMax(save, 'bestCombo', r.bestCombo);
    return out;
  }

  bump(save, 'wins');
  bump(save, 'arrows', 0); // keep key present (arrow counts are added per tap)
  bump(save, 'gems', 0);
  if (flawless && info.mode !== 'zen') bump(save, 'flawless');
  noteMax(save, 'bestCombo', r.bestCombo);
  noteMax(save, 'comboMax', r.bestCombo);
  if (info.rule === 'perfect') bump(save, 'perfectWins');
  if (info.rule === 'timed') bump(save, 'timedWins');

  let parts = [];
  switch (info.mode) {
    case 'adventure': {
      const rec = save.adventure.levels[info.level];
      out.firstClear = !rec;
      const prev = rec ? rec.stars : 0;
      out.improved = stars > prev;
      save.adventure.levels[info.level] = {
        stars: Math.max(prev, stars),
        best: rec ? Math.min(rec.best, r.mistakes) : r.mistakes,
        time: rec ? Math.min(rec.time, Math.round(r.seconds)) : Math.round(r.seconds),
        plays: (rec ? rec.plays : 0) + 1,
      };
      if (stars > prev) { save.stats.stars += stars - prev; bump(save, 'starsEarned', stars - prev); }
      save.adventure.highest = Math.max(save.adventure.highest, info.level + 1);
      save.adventure.history.push({ l: info.level, s: stars, t: now });
      save.adventure.history = save.adventure.history.slice(-30);
      if (info.kind === 'boss') {
        bump(save, 'bossWins');
        const cid = charmForBoss(info.level);
        if (!save.charms.includes(cid)) { save.charms.push(cid); out.charm = cid; }
      }
      parts = coinsForLevel({ kind: info.kind, arrows: r.arrows, stars, flawless, gems: r.gems, bestCombo: r.bestCombo });
      if (!out.firstClear) { out.practice = true; parts = [{ key: 'replay', amount: Math.max(1, Math.ceil(sum(parts) * 0.4)) }]; }
      break;
    }
    case 'daily': {
      const done = save.daily.done[info.date];
      out.firstClear = !done;
      if (!done) {
        save.daily.done[info.date] = { stars, mistakes: r.mistakes, time: Math.round(r.seconds) };
        const gap = save.daily.last ? dayDiff(save.daily.last, info.date) : NaN;
        save.daily.streak = Number.isFinite(gap) && gap === 1 ? save.daily.streak + 1 : (save.daily.last === info.date ? save.daily.streak : 1);
        save.daily.last = info.date;
        save.daily.best = Math.max(save.daily.best, save.daily.streak);
        bump(save, 'dailyWins');
        save.stats.stars += stars; bump(save, 'starsEarned', stars);
        parts = coinsForLevel({ kind: 'normal', arrows: r.arrows, stars, flawless, gems: r.gems, bestCombo: r.bestCombo });
        parts = parts.map((p) => ({ ...p, amount: Math.ceil(p.amount * 1.5) }));
        parts.push({ key: 'streak', amount: 5 * Math.min(save.daily.streak, 7) });
      } else { out.practice = true; }
      break;
    }
    case 'zen': {
      bump(save, 'zenBoards');
      save.zen.count++;
      if (save.zen.coinDay !== today) { save.zen.coinDay = today; save.zen.coinsToday = 0; }
      const room = Math.max(0, ZEN_DAILY_COIN_CAP - save.zen.coinsToday);
      const c = Math.min(3, room);
      save.zen.coinsToday += c;
      if (c > 0) parts = [{ key: 'zen', amount: c }];
      out.practice = true;
      break;
    }
    case 'custom':
      bump(save, 'customWins');
      save.custom.played++;
      out.practice = true; // custom boards never pay coins (they could be made trivially small)
      break;
    default: break;
  }
  out.parts = parts;
  out.coins = addCoins(save, sum(parts));
  out.achievements = checkAchievements(save, now);
  return out;
}

export function recordLoss(save) {
  bump(save, 'losses');
}

/** Called for every launch (arrows removed). */
export function noteLaunch(save, cleared, gems, combo) {
  bump(save, 'arrows', cleared);
  if (gems) bump(save, 'gems', gems);
  noteMax(save, 'bestCombo', combo);
  noteMax(save, 'comboMax', combo);
}
export function noteBump(save) { bump(save, 'bumps'); }

/* ------------------------------------------------------------------ runs and leaderboards */

export function insertScore(list, entry, cap = 10) {
  list.push(entry);
  list.sort((a, b) => b.score - a.score || a.t - b.t);
  list.length = Math.min(list.length, cap);
  return list.indexOf(entry) + 1; // 0 when it fell off the end
}

export function finishRun(save, run, today, now = Date.now()) {
  const key = run.mode === 'endless' ? 'endless' : 'timeattack';
  const rec = save[key];
  const newBest = run.score > rec.best;
  rec.best = Math.max(rec.best, run.score);
  rec.bestRound = Math.max(rec.bestRound, run.boards);
  rec.runs++;
  bump(save, run.mode === 'endless' ? 'endlessRounds' : 'taRounds', run.boards);
  const rank = run.score > 0 ? insertScore(save.boards[key], { score: run.score, round: run.boards, date: today, t: now }) : 0;
  const coins = addCoins(save, run.mode === 'endless' ? Math.min(80, Math.floor(run.score / 100)) : Math.min(80, Math.floor(run.score / 150)));
  const achievements = checkAchievements(save, now);
  return { newBest, rank, coins, achievements };
}

/* ------------------------------------------------------------------ shop */

export function owns(save, slot, id) { return save.inv[slot].includes(id); }

export function buyItem(save, slot, id) {
  const item = findItem(slot, id);
  if (!item || !SLOTS.includes(slot)) return { ok: false, reason: 'unknown' };
  if (owns(save, slot, id)) return { ok: false, reason: 'owned' };
  if (!spendCoins(save, item.cost)) return { ok: false, reason: 'coins' };
  save.inv[slot].push(id);
  checkAchievements(save);
  return { ok: true, item };
}

export function equipItem(save, slot, id) {
  if (!SLOTS.includes(slot) || !owns(save, slot, id)) return false;
  save.equip[slot] = id;
  return true;
}

export function shopCatalog(save) {
  return SLOTS.map((slot) => ({
    slot,
    items: SHOP[slot].map((it) => ({ ...it, slot, owned: owns(save, slot, it.id), equipped: save.equip[slot] === it.id })),
  }));
}

/* ------------------------------------------------------------------ misc helpers */

/** Current Daily Puzzle streak as the player should see it (a missed day resets it). */
export function dailyStreakNow(save, today) {
  const last = save.daily.last;
  if (!last) return 0;
  const gap = dayDiff(last, today);
  return gap === 0 || gap === 1 ? save.daily.streak : 0;
}

export function recentDays(today, n) {
  return Array.from({ length: n }, (_, i) => addDays(today, -(n - 1 - i)));
}
