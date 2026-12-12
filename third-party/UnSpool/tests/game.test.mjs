import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, Run, TA_START_MS, TA_BONUS_MS, TA_PENALTY_MS, ENDLESS_DROPS, ENDLESS_MAX_DROPS } from '../src/js/game/session.js';
import * as P from '../src/js/game/progression.js';
import { defaultSave, migrate, createStore, SAVE_KEY, SAVE_VERSION } from '../src/js/game/storage.js';
import { adventureInfo, buildLevel, dailyInfo, zenInfo, customInfo } from '../src/js/core/levels.js';
import { solveGreedy } from '../src/js/core/solver.js';
import { mk, FakeStorage } from './helpers.mjs';

const TODAY = '2026-03-10';

/** A level wrapper around a hand-made board: A (id 0) is blocked by B (id 1); B is free. */
function tiny(extra = {}) {
  const board = mk(4, 2, [
    { cells: [[0, 0], [1, 0]], dir: 'R' },        // 0: blocked by 1
    { cells: [[2, 0], [3, 0]], dir: 'R' },        // 1: free (exits right)
    { cells: [[1, 1], [0, 1]], dir: 'L' },        // 2: free (exits left)
  ]);
  return { board, info: { mode: 'adventure', level: 1, kind: 'normal', ...extra }, drops: 3, timeLimit: 0, arrows: 3 };
}
const bumpOnce = (s) => s.tap(0);

test('session: bump costs a drop, three bumps lose, extend gives another chance', () => {
  const s = new Session(tiny());
  assert.equal(bumpOnce(s).type, 'blocked');
  assert.equal(s.drops, 2);
  bumpOnce(s); bumpOnce(s);
  assert.equal(s.status, 'lost');
  assert.equal(s.loseReason, 'drops');
  assert.equal(s.tap(1), null, 'no taps accepted after losing');
  assert.ok(s.extend(3));
  assert.equal(s.status, 'playing');
  assert.equal(s.drops, 3);
});

test('session: clearing everything wins; order matters and scoring/combos work', () => {
  const s = new Session(tiny());
  assert.equal(s.tap(1).type, 'launch');
  assert.equal(s.tap(0).type, 'launch');
  const ev = s.tap(2);
  assert.ok(ev.win);
  assert.equal(s.status, 'won');
  assert.equal(s.cleared, 3);
  assert.equal(s.bestCombo, 3);
  assert.ok(s.points > 30);
  assert.ok(s.flawless);
});

test('session: combo resets after the window and after a bump', () => {
  const s = new Session(tiny());
  s.tap(1); s.tick(5000); s.tap(2);
  assert.equal(s.combo, 1);
  const s2 = new Session(tiny());
  s2.tap(2); assert.equal(s2.combo, 1); bumpOnce(s2);
  assert.equal(s2.combo, 0);
});

test('session: hints point at a launchable arrow and mark the run as assisted', () => {
  const s = new Session(tiny());
  const id = s.useHint();
  assert.ok([1, 2].includes(id));
  assert.equal(s.hintsUsed, 1);
  assert.equal(s.flawless, false);
  assert.equal(s.peekHint(), id, 'peek has no side effects and is deterministic');
  assert.equal(s.hintsUsed, 1);
});

test('session: zen never loses drops; time limit loses on timeout and can be extended', () => {
  const z = new Session(tiny({ mode: 'zen' }));
  for (let i = 0; i < 10; i++) bumpOnce(z);
  assert.equal(z.status, 'playing');
  const t = new Session(tiny(), { timeLimitMs: 5000 });
  t.tick(4000); assert.equal(t.status, 'playing');
  t.tick(1500); assert.equal(t.status, 'lost'); assert.equal(t.loseReason, 'time');
  assert.ok(t.extendTime(20000));
  assert.ok(Math.abs(t.timeLeftMs - 20000) < 1);
});

test('session: snapshot/restore resumes mid-board exactly', () => {
  const s = new Session(tiny());
  bumpOnce(s); s.tap(1);
  const data = JSON.parse(JSON.stringify(s.snapshot()));
  const r = Session.restore(tiny(), data);
  assert.equal(r.drops, s.drops);
  assert.equal(r.arrowsLeft, s.arrowsLeft);
  assert.equal(r.mistakes, 1);
  assert.equal(r.tap(0).type, 'launch', 'arrow 1 is already gone so arrow 0 is free');
});

test('run: endless shares drops, flawless boards regain one, game over at zero', () => {
  const run = new Run('endless', 'seed');
  assert.equal(run.drops, ENDLESS_DROPS);
  let s = new Session(tiny(), run.sessionOpts());
  bumpOnce(s); s.tap(1); s.tap(0); s.tap(2);
  let out = run.finishRound(s);
  assert.equal(run.drops, ENDLESS_DROPS - 1);
  assert.equal(out.regained, false);
  s = new Session(tiny(), run.sessionOpts());
  s.tap(1); s.tap(0); s.tap(2);
  out = run.finishRound(s);
  assert.ok(out.regained && run.drops === ENDLESS_DROPS);
  assert.equal(run.round, 3);
  for (let i = 0; i < 10; i++) { run.drops = ENDLESS_MAX_DROPS; const f = new Session(tiny(), run.sessionOpts()); f.tap(1); f.tap(0); f.tap(2); run.finishRound(f); }
  assert.ok(run.drops <= ENDLESS_MAX_DROPS);
  const l = new Session(tiny(), { drops: 1 }); bumpOnce(l);
  run.finishRound(l);
  assert.ok(run.over);
});

test('run: time attack adds time per board and bumps cost time', () => {
  const run = new Run('timeattack', 'seed');
  const o = run.sessionOpts();
  assert.equal(o.timeLimitMs, TA_START_MS);
  const s = new Session(tiny(), o);
  bumpOnce(s);
  assert.equal(s.penaltyMs, TA_PENALTY_MS);
  s.tick(1000); s.tap(1); s.tap(0); s.tap(2);
  run.finishRound(s);
  assert.equal(Math.round(run.timeMs), TA_START_MS - 1000 - TA_PENALTY_MS + TA_BONUS_MS);
  const back = Run.restore(JSON.parse(JSON.stringify(run.snapshot())));
  assert.equal(back.round, run.round);
  assert.equal(Run.restore({ mode: 'nope' }), null);
});

test('bulbs refill one per 20 minutes up to the cap, and survive clock changes', () => {
  const save = defaultSave();
  save.bulbs = 0; save.bulbAt = 1000;
  assert.equal(P.tickBulbs(save, 1000 + P.BULB_MS - 1), 0);
  assert.equal(P.tickBulbs(save, 1000 + P.BULB_MS), 1);
  assert.equal(P.tickBulbs(save, 1000 + P.BULB_MS * 10), P.BULB_CAP - 1);
  assert.equal(save.bulbs, P.BULB_CAP);
  save.bulbs = 0; save.bulbAt = 5e6;
  P.tickBulbs(save, 1e6); // clock moved back
  assert.equal(save.bulbs, 0); assert.equal(save.bulbAt, 1e6);
  assert.equal(P.takeHint(save, false), false);
  assert.equal(P.takeHint(save, true), true);
  save.coins = P.BULB_PRICE; assert.ok(P.buyBulb(save)); assert.equal(save.bulbs, 1); assert.equal(save.coins, 0);
  assert.equal(P.buyBulb(save), false);
});

test('login streak: consecutive days grow, a gap resets, same day is idempotent, gift claims once', () => {
  const save = defaultSave();
  assert.deepEqual(P.login(save, '2026-03-01'), { first: true, streak: 1 });
  assert.equal(P.login(save, '2026-03-01').first, false);
  assert.equal(P.login(save, '2026-03-02').streak, 2);
  assert.equal(P.login(save, '2026-03-05').streak, 1);
  assert.equal(P.login(save, '2026-03-04').first, false, 'clock moving backwards is ignored');
  const c0 = save.coins;
  assert.ok(P.claimGift(save, '2026-03-05'));
  assert.equal(P.claimGift(save, '2026-03-05'), null);
  assert.ok(save.coins > c0);
  assert.equal(P.giftFor(7).bulbs, 2);
});

function win(save, info, over = {}) {
  return P.finishLevel(save, { info, mistakes: 0, hints: 0, drops: 3, arrows: 30, cleared: 30, gems: 0, bestCombo: 2, seconds: 20, ...over }, TODAY);
}

test('adventure: first clear pays, unlocks the next level, improves stars; replays pay little', () => {
  const save = defaultSave();
  const info = adventureInfo(1);
  const a = win(save, info);
  assert.equal(a.stars, 3); assert.ok(a.firstClear && a.coins > 0);
  assert.equal(save.adventure.highest, 2);
  assert.equal(save.stats.stars, 3);
  const c = save.coins;
  const b = win(save, info, { mistakes: 1, drops: 2 });
  assert.ok(!b.firstClear && b.practice);
  assert.ok(save.coins - c <= 8, 'replays pay a token amount');
  assert.equal(save.adventure.levels[1].stars, 3, 'stars never go down');
  assert.equal(save.stats.stars, 3, 'stars are not double counted');
});

test('adventure: levels beyond the current one are practice only (no progress, no coins)', () => {
  const save = defaultSave();
  const out = win(save, adventureInfo(50));
  assert.ok(out.skipped && out.practice);
  assert.equal(save.adventure.highest, 1); assert.equal(save.coins, defaultSave().coins);
  assert.equal(save.adventure.levels[50], undefined);
});

test('boss win awards a charm once and double coins', () => {
  const save = defaultSave();
  save.adventure.highest = 10;
  const out = win(save, adventureInfo(10));
  assert.ok(out.charm !== null && save.charms.includes(out.charm));
  assert.ok(P.coinsForLevel({ kind: 'boss', arrows: 30, stars: 3, flawless: true, gems: 0, bestCombo: 0 })[0].amount === 2 * P.coinsForLevel({ kind: 'normal', arrows: 30, stars: 3, flawless: true, gems: 0, bestCombo: 0 })[0].amount);
  const again = win(save, adventureInfo(10));
  assert.equal(again.charm, null);
  assert.equal(save.charms.length, 1);
});

test('daily: pays once per day, streak counts consecutive days only', () => {
  const save = defaultSave();
  const d = (date) => P.finishLevel(save, { info: dailyInfo(date), mistakes: 0, hints: 0, drops: 3, arrows: 30, cleared: 30, gems: 0, bestCombo: 1, seconds: 10 }, date);
  assert.ok(d('2026-03-01').firstClear);
  assert.ok(!d('2026-03-01').firstClear);
  d('2026-03-02'); assert.equal(save.daily.streak, 2);
  d('2026-03-05'); assert.equal(save.daily.streak, 1);
  assert.equal(save.daily.best, 2);
  assert.equal(P.dailyStreakNow(save, '2026-03-05'), 1);
  assert.equal(P.dailyStreakNow(save, '2026-03-09'), 0);
});

test('zen coins are capped per day; custom boards never pay', () => {
  const save = defaultSave();
  let zenPaid = 0;
  for (let i = 0; i < 40; i++) zenPaid += P.finishLevel(save, { info: zenInfo(i, 'small'), mistakes: 0, hints: 0, drops: 3, arrows: 5, cleared: 5, gems: 0, bestCombo: 1, seconds: 3 }, TODAY).parts.reduce((n, p) => n + p.amount, 0);
  assert.equal(zenPaid, P.ZEN_DAILY_COIN_CAP, 'zen pays out exactly the daily cap, no more');
  assert.equal(save.zen.coinsToday, P.ZEN_DAILY_COIN_CAP);
  const s2 = defaultSave();
  const out = P.finishLevel(s2, { info: customInfo({ w: 6, h: 6 }), mistakes: 0, hints: 0, drops: 3, arrows: 5, cleared: 5, gems: 0, bestCombo: 1, seconds: 3 }, TODAY);
  assert.equal(out.coins, 0);
});

test('achievements unlock once and pay once', () => {
  const save = defaultSave();
  win(save, adventureInfo(1));
  const unlocked = Object.keys(save.achievements);
  assert.ok(unlocked.length >= 1);
  const coins = save.coins;
  assert.equal(P.checkAchievements(save).length, 0);
  assert.equal(save.coins, coins);
});

test('quests are deterministic per date and claimable once', () => {
  assert.deepEqual(P.questsFor('2026-04-01'), P.questsFor('2026-04-01'));
  const save = defaultSave();
  assert.ok(P.ensureQuests(save, TODAY)); assert.ok(!P.ensureQuests(save, TODAY));
  assert.equal(P.claimQuest(save, 0), 0, 'not done yet');
  save.quests.list[0].done = true;
  assert.ok(P.claimQuest(save, 0) > 0);
  assert.equal(P.claimQuest(save, 0), 0);
});

test('shop: buy needs coins, cannot double-buy, equip needs ownership', () => {
  const save = defaultSave();
  const cat = P.shopCatalog(save);
  const slot = cat.find((c) => c.items.some((i) => !i.owned && i.cost > 0));
  const item = slot.items.find((i) => !i.owned && i.cost > 0);
  assert.deepEqual(P.buyItem(save, slot.slot, item.id), { ok: false, reason: 'coins' });
  assert.equal(P.equipItem(save, slot.slot, item.id), false);
  save.coins = item.cost + 5;
  assert.ok(P.buyItem(save, slot.slot, item.id).ok);
  assert.equal(save.coins, 5);
  assert.equal(P.buyItem(save, slot.slot, item.id).reason, 'owned');
  assert.ok(P.equipItem(save, slot.slot, item.id));
  assert.equal(P.buyItem(save, 'nope', 'x').ok, false);
});

test('leaderboards keep the top 10 sorted and finishRun records bests', () => {
  const list = [];
  for (let i = 0; i < 15; i++) P.insertScore(list, { score: i * 10, t: i });
  assert.equal(list.length, 10); assert.equal(list[0].score, 140);
  const save = defaultSave();
  const run = new Run('endless', 's'); run.score = 1234; run.boards = 4;
  const r = P.finishRun(save, run, TODAY);
  assert.ok(r.newBest && r.rank === 1);
  assert.equal(save.endless.best, 1234);
});

test('storage: defaults, round trip, migration from v1, corrupt data and unavailable storage', () => {
  const fs = new FakeStorage();
  const store = createStore(fs);
  const s = store.load();
  assert.equal(s.v, SAVE_VERSION);
  s.coins = 77; s.adventure.levels[3] = { stars: 2, best: 1, time: 9, plays: 1 };
  assert.ok(store.save(s));
  const back = createStore(fs).load();
  assert.equal(back.coins, 77); assert.equal(back.adventure.levels[3].stars, 2);
  assert.ok(back.adventure.highest >= 4, 'highest is never below a recorded clear');

  const old = migrate({ v: 1, level: 42, hints: 5, theme: 'mint', coins: 12 });
  assert.equal(old.adventure.highest, 42); assert.equal(old.bulbs, 5); assert.equal(old.coins, 12);
  assert.equal(old.v, SAVE_VERSION);

  const bad = new FakeStorage(); bad.setItem(SAVE_KEY, '{not json');
  const lo = createStore(bad).load();
  assert.equal(lo.coins, defaultSave().coins);
  assert.equal(bad.getItem(`${SAVE_KEY}.corrupt`), '{not json');

  for (const junk of [null, 5, 'x', [], { coins: -9, bulbs: 'a', settings: { music: 9 } }]) {
    const m = migrate(junk);
    assert.ok(m.coins >= 0 && Number.isFinite(m.bulbs) && m.settings.music <= 1);
  }

  const dead = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
  const mem = createStore(dead);
  assert.equal(mem.persistent, false);
  const ms = mem.load(); ms.coins = 5;
  assert.ok(mem.save(ms));
  assert.equal(mem.load().coins, 5, 'falls back to in-memory storage');
  assert.throws(() => store.importText('{"hello":1}'));
  assert.equal(store.importText(store.exportText(back)).coins, 77);
});

test('daily puzzle is identical for everyone and solvable', () => {
  const a = buildLevel(dailyInfo('2026-06-15')), b = buildLevel(dailyInfo('2026-06-15'));
  assert.equal(JSON.stringify(a.board.arrows), JSON.stringify(b.board.arrows));
  assert.ok(solveGreedy(a.board).solvable);
  assert.notEqual(JSON.stringify(a.board.arrows), JSON.stringify(buildLevel(dailyInfo('2026-06-16')).board.arrows));
});
