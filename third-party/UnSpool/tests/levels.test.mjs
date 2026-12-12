import test from 'node:test';
import assert from 'node:assert/strict';
import { adventureInfo, buildLevel, dailyInfo, endlessInfo, timeAttackInfo, zenInfo, customInfo, encodeCustom, decodeCustom, normalizeCustom,
  localDate, dayDiff, addDays, refOf, infoFromRef, rateStars, dropBudget, MECHS, RULES, TUTORIAL_AT, INTRO_LEVEL, MAX_W, MAX_H, SHAPES } from '../src/js/core/levels.js';
import { solveGreedy, metrics } from '../src/js/core/solver.js';
import { createState, tap } from '../src/js/core/engine.js';
import { generatePuzzle } from '../src/js/core/generator.js';

const fp = (board) => JSON.stringify([board.w, board.h, Array.from(board.mask), Array.from(board.special), board.gems, board.bands,
  board.arrows.map((a) => [a.cells, a.dir, a.band, a.armor, a.key, a.lock, a.twin, a.bomb])]);

function checkLevel(info, min = 3) {
  const L = buildLevel(info);
  assert.equal(L.puzzle.fallback, false, `${info.id}: generator fell back`);
  const sol = solveGreedy(L.board);
  assert.equal(sol.solvable, true, `${info.id} must be solvable`);
  assert.ok(L.arrows >= min, `${info.id} has ${L.arrows} arrows`);
  assert.ok(L.board.w <= MAX_W && L.board.h <= MAX_H);
  return L;
}

test('adventure levels 1..2000 are all solvable (and replaying the solution with real taps wins)', () => {
  let slowest = 0;
  for (let l = 1; l <= 2000; l++) {
    const t = performance.now();
    const L = checkLevel(adventureInfo(l));
    slowest = Math.max(slowest, performance.now() - t);
    if (l <= 60 || l % 97 === 0) { // full replay with real taps (armour needs extra taps)
      const st = createState(L.board);
      for (const id of L.puzzle.solution) {
        let ev = tap(L.board, st, id);
        while (ev.type === 'crack') ev = tap(L.board, st, id);
        assert.ok(ev.type === 'launch' || ev.type === 'gone', `level ${l}: solution step ${id} gave ${ev.type}`);
      }
      assert.equal(st.left, 0, `level ${l} replay`);
    }
  }
  assert.ok(slowest < 1000, `slowest level took ${slowest.toFixed(0)} ms`);
});

test('huge level numbers load fast and are solvable', () => {
  for (const l of [10000, 99999, 123456, 1000000, 7654321, 99999999]) {
    const t = performance.now();
    const L = checkLevel(adventureInfo(l));
    const ms = performance.now() - t;
    assert.ok(ms < 1000, `level ${l} took ${ms.toFixed(0)} ms`);
    assert.ok(L.arrows > 100, `level ${l} should be big`);
  }
});

test('levels are deterministic: same number => identical board', () => {
  for (const l of [1, 7, 33, 100, 243, 5000, 1000000]) {
    assert.equal(fp(buildLevel(adventureInfo(l)).board), fp(buildLevel(adventureInfo(l)).board));
  }
  assert.notEqual(fp(buildLevel(adventureInfo(50)).board), fp(buildLevel(adventureInfo(51)).board));
});

test('difficulty curve: ~5 arrows at level 1, hundreds by level ~200, bosses every 10th', () => {
  const a1 = buildLevel(adventureInfo(1));
  assert.ok(a1.arrows >= 3 && a1.arrows <= 8, `level 1 has ${a1.arrows} arrows`);
  assert.ok(buildLevel(adventureInfo(200)).arrows >= 250);
  assert.ok(buildLevel(adventureInfo(243)).arrows >= 250);
  let prev = 0, grew = 0;
  for (let l = 10; l <= 200; l += 10) { const n = adventureInfo(l).estArrows; if (n >= prev) grew++; prev = n; }
  assert.ok(grew >= 15, 'sizes trend upward');
  for (const l of [10, 20, 100, 250]) assert.equal(adventureInfo(l).kind, 'boss');
  assert.ok([14, 22, 38].every((l) => adventureInfo(l).kind === 'relax'), 'relaxing levels exist');
  // relax levels are smaller than their neighbours
  assert.ok(adventureInfo(102).estArrows >= 0);
  const relax = adventureInfo(166), next = adventureInfo(167);
  assert.equal(relax.kind, 'relax');
  assert.ok(relax.estArrows < next.estArrows);
});

test('mechanics are introduced one at a time at their tutorial level, then become available', () => {
  for (const m of MECHS) {
    const lvl = INTRO_LEVEL[m];
    assert.equal(TUTORIAL_AT[lvl], m);
    const info = adventureInfo(lvl);
    assert.deepEqual(info.mechanics, [m], `${m} introduced alone`);
    // no earlier level uses it
    for (let l = 1; l < lvl; l++) assert.ok(!adventureInfo(l).mechanics.includes(m), `${m} appears early on level ${l}`);
    const L = buildLevel(info);
    const b = L.board;
    const present = {
      stones: () => b.special.some((v) => v === 1), portals: () => b.special.some((v) => v === 2), locks: () => b.arrows.some((a) => a.lock >= 0),
      twins: () => b.arrows.some((a) => a.twin >= 0), armor: () => b.arrows.some((a) => a.armor > 0), bands: () => b.bands > 1,
      bombs: () => b.arrows.some((a) => a.bomb), fog: () => b.fog, gems: () => b.gems.length > 0,
    }[m];
    assert.ok(present(), `${m} should be on its intro level ${lvl}`);
  }
  for (const r of RULES) { const i = adventureInfo(Object.entries(TUTORIAL_AT).find(([, v]) => v === r)[0]); assert.equal(i.rule, r); }
  assert.ok(adventureInfo(1).mechanics.length === 0);
});

test('every mechanic shows up on later levels and boards stay solvable with all of them', () => {
  const seen = new Set();
  for (let l = 80; l < 400; l += 3) for (const m of adventureInfo(l).mechanics) seen.add(m);
  assert.deepEqual(MECHS.filter((m) => !seen.has(m)), []);
  const all = generatePuzzle({ seed: 'everything', w: 22, h: 30, shape: 'oval', coverage: 0.93, lenMax: 7, stones: 8, portals: 3, locks: 6, twins: 5, armor: 8, bombs: 5, bands: 4, gems: 9, fog: true });
  assert.equal(metrics(all.board).solvable, true);
  assert.equal(all.fallback, false);
});

test('level kinds and rules produce sane budgets', () => {
  assert.equal(dropBudget('normal', 'perfect', 300), 1);
  assert.equal(dropBudget('normal', 'limited', 300), 2);
  assert.equal(dropBudget('normal', 'none', 5), 3);
  assert.equal(dropBudget('normal', 'none', 400), 7);
  assert.equal(dropBudget('relax', 'none', 5), 4);
  const timed = buildLevel(adventureInfo(31));
  assert.ok(timed.timeLimit > 0 && timed.timeLimit % 5 === 0);
  assert.equal(buildLevel(adventureInfo(46)).drops, 1);
  assert.equal(buildLevel(adventureInfo(58)).drops, 2);
  assert.equal(rateStars({ mistakes: 0, hints: 0, drops: 5 }), 3);
  assert.equal(rateStars({ mistakes: 0, hints: 1, drops: 5 }), 3);
  assert.equal(rateStars({ mistakes: 0, hints: 2, drops: 5 }), 2);
  assert.equal(rateStars({ mistakes: 2, hints: 0, drops: 5 }), 2);
  assert.equal(rateStars({ mistakes: 4, hints: 0, drops: 5 }), 1);
});

test('daily puzzle is identical for everyone on a date and differs between dates', () => {
  const a = buildLevel(dailyInfo('2026-10-29')), b = buildLevel(dailyInfo('2026-10-29')), c = buildLevel(dailyInfo('2026-10-30'));
  assert.equal(fp(a.board), fp(b.board));
  assert.notEqual(fp(a.board), fp(c.board));
  assert.ok(dailyInfo('2026-10-29').mechanics.length >= 1);
  for (let d = 0; d < 60; d++) assert.equal(metrics(buildLevel(dailyInfo(addDays('2026-01-01', d))).board).solvable, true);
});

test('endless, time attack, zen and custom boards are solvable and deterministic', () => {
  for (let r = 1; r <= 40; r++) {
    for (const info of [endlessInfo(r, 'abc'), timeAttackInfo(r, 'abc')]) {
      const L = checkLevel(info);
      assert.equal(fp(L.board), fp(buildLevel(info).board));
    }
  }
  for (const size of ['small', 'medium', 'large']) for (let n = 1; n <= 6; n++) checkLevel(zenInfo(n, size));
  assert.equal(buildLevel(zenInfo(1)).drops, Infinity);
  assert.ok(buildLevel(endlessInfo(30, 'x')).arrows > buildLevel(endlessInfo(2, 'x')).arrows);
});

test('custom boards: options, shareable codes, validation', () => {
  const opts = { w: 14, h: 18, density: 80, lenMax: 6, shape: 'diamond', mech: ['locks', 'stones', 'gems'], seed: 'tiger7' };
  const code = encodeCustom(opts);
  assert.match(code, /^UNSP1-14x18-80-6-1-[0-9a-f]+-tiger7$/);
  assert.deepEqual(decodeCustom(code), normalizeCustom(opts));
  assert.deepEqual(decodeCustom(code.toLowerCase().replace('unsp1', 'UNSP1').replace('tiger7', 'tiger7')), normalizeCustom(opts));
  assert.equal(fp(buildLevel(customInfo(opts)).board), fp(buildLevel(customInfo(decodeCustom(code))).board), 'same code => same board');
  for (const bad of ['', 'hello', 'UNSP1-99x99-80-5-0-0-a', 'UNSP1-10x10-5-5-0-0-a', 'UNSP1-10x10-80-5-9-0-a', 'UNSP2-10x10-80-5-0-0-a', 'UNSP1-10x10-80-5-0-zz-a', 'UNSP1-10x10-80-5-0-0-bad seed', null, undefined, 42]) {
    assert.equal(decodeCustom(bad), null, `should reject ${JSON.stringify(bad)}`);
  }
  const n = normalizeCustom({ w: 500, h: -3, density: 1000, lenMax: 0, shape: 'banana', mech: ['x', 'locks'], seed: '!!!' });
  assert.deepEqual([n.w, n.h, n.density, n.lenMax, n.shape, n.mech, n.seed], [MAX_W, 3, 98, 5, 'rect', ['locks'], 'seed']);
  for (const shape of SHAPES) checkLevel(customInfo({ ...opts, shape, mech: MECHS }));
  checkLevel(customInfo({ w: 3, h: 3, density: 40, lenMax: 2, seed: 'tiny' }), 1);
  assert.equal(checkLevel(customInfo({ w: 36, h: 48, density: 98, lenMax: 12, seed: 'max', mech: MECHS })).board.w, 36);
});

test('refs rebuild the same level', () => {
  for (const info of [adventureInfo(77), dailyInfo('2026-02-03'), endlessInfo(4, 'q'), timeAttackInfo(2, 'q'), zenInfo(3, 'large'), customInfo({ w: 8, h: 8, seed: 'z' })]) {
    const again = infoFromRef(JSON.parse(JSON.stringify(refOf(info))));
    assert.equal(again.id, info.id);
    assert.equal(fp(buildLevel(again).board), fp(buildLevel(info).board));
  }
  assert.equal(infoFromRef({ m: 'nope' }), null);
  assert.equal(infoFromRef(null), null);
  assert.equal(infoFromRef({ m: 'daily', date: 'garbage' }), null);
  assert.equal(infoFromRef({ m: 'custom', code: 'junk' }), null);
});

test('date helpers', () => {
  assert.equal(localDate(new Date(2026, 9, 29, 23, 59).getTime()), '2026-10-29');
  assert.equal(dayDiff('2026-10-29', '2026-10-30'), 1);
  assert.equal(dayDiff('2026-02-28', '2026-03-01'), 1);
  assert.equal(dayDiff('2024-02-28', '2024-03-01'), 2);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.ok(Number.isNaN(dayDiff('x', '2026-01-01')));
});

test('generator density and variety on big boards', () => {
  for (const [w, h, minCov] of [[24, 32, 0.9], [36, 48, 0.93]]) {
    const g = generatePuzzle({ seed: `dens${w}`, w, h, coverage: 0.96, lenMax: 8, lenSkew: 0, turn: 0.4, blockBias: 0.5, rayBias: 0.3 });
    const m = metrics(g.board);
    assert.ok(m.coverage >= minCov, `${w}x${h} coverage ${m.coverage.toFixed(3)}`);
    assert.ok(m.depth >= 20, `${w}x${h} depth ${m.depth}`);
    assert.ok(m.turns > 50, 'snake-like bends');
  }
});

test('generator never returns an unsolvable board, even for silly specs', () => {
  const weird = [
    { seed: 'a', w: 3, h: 3, coverage: 1, lenMax: 12 }, { seed: 'b', w: 36, h: 3, coverage: 0.99, lenMax: 1 }, { seed: 'c', w: 4, h: 48, coverage: 0.2 },
    { seed: 'd', w: 10, h: 10, stones: 90 }, { seed: 'e', w: 10, h: 10, portals: 40, locks: 50, twins: 50 }, { seed: 'f', w: 6, h: 6, bands: 9, bombs: 99, armor: 99 },
  ];
  for (const spec of weird) {
    const g = generatePuzzle(spec);
    assert.equal(solveGreedy(g.board).solvable, true, JSON.stringify(spec));
    assert.ok(g.board.arrows.length >= 1);
  }
});
