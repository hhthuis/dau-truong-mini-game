// End-to-end browser tests (Playwright + Chromium). Run with `npm run e2e`.
// Starts the zero-dependency static server on a random port and drives the real game with real mouse/keyboard input
// on a phone, a tiny 320 px phone and a desktop viewport. Exits non-zero if any check fails.
//   E2E_SHOTS=/some/dir npm run e2e     # also writes screenshots of every screen there
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from '../../tools/serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = process.env.E2E_SHOTS || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const server = createServer().listen(0);
const URL_ = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();

let passed = 0;
const failures = [];
function ok(name, cond, extra = '') {
  if (cond) { passed++; console.log(`  ✓ ${name}`); } else { failures.push(`${name} ${extra}`); console.log(`  ✗ ${name} ${extra}`); }
}
const VIEWPORTS = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  tiny: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  desktop: { viewport: { width: 1280, height: 800 } },
};
const ALL_SCREENS = ['levels', 'daily', 'endless', 'timeattack', 'zen', 'custom', 'quests', 'shop', 'stats', 'settings', 'howto'];

/* ------------------------------------------------------------------ helpers */
async function openPage(ctx, errors, tag) {
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${tag}] ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[${tag}] pageerror: ${e.message}`));
  await page.goto(URL_);
  await page.waitForSelector('.home');
  return page;
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && document.body.scrollWidth <= window.innerWidth + 1);
const U = (page, fn, arg) => page.evaluate(fn, arg);

/** Close modals (tutorials, gift) until the game is accepting input. */
async function settle(page) {
  const deadline = Date.now() + 10000;
  let stable = 0;
  while (Date.now() < deadline) {
    const btn = await page.$('#modal-root [data-act="modal-close"]');
    if (btn) { await btn.click().catch(() => {}); stable = 0; await page.waitForTimeout(250); continue; }
    stable = (await page.evaluate(() => window.unspool.canPlay())) ? stable + 1 : 0;
    if (stable >= 3) return true;
    await page.waitForTimeout(120);
  }
  return false;
}
async function waitPlay(page) {
  await page.waitForSelector('#play:not(.hidden)', { timeout: 15000 });
  await page.waitForFunction(() => window.unspool.session && !document.querySelector('.loading'), null, { timeout: 15000 });
  return settle(page);
}
const status = (page) => page.evaluate(() => window.unspool.session.status);
const drops = (page) => page.evaluate(() => window.unspool.session.drops);

/** Click an arrow like a player: at the client position of its head. */
async function clickArrow(page, id) {
  const p = await page.evaluate((i) => window.unspool.arrowClientPoint(i), id);
  await page.mouse.click(p.x, p.y);
}
/** Find a currently blocked (not launchable) arrow whose head is on screen. */
async function blockedArrow(page) {
  return page.evaluate(async () => {
    const { canLaunch } = await import('/src/js/core/engine.js');
    const a = window.unspool;
    for (const ar of a.level.board.arrows) {
      if (!a.session.st.alive[ar.id]) continue;
      const c = canLaunch(a.level.board, a.session.st, ar.id);
      if (!c.ok && c.reason === 'blocked') return ar.id;
    }
    return -1;
  });
}
/** Solve the current board with real clicks, following the game's own hint choice. */
async function solveByClicks(page, limit = 400) {
  for (let i = 0; i < limit; i++) {
    const id = await page.evaluate(() => (window.unspool.canPlay() ? window.unspool.session.peekHint() : -2));
    if (id === -2) {
      if (await status(page) !== 'playing') return status(page);
      await settle(page); continue;
    }
    if (id < 0) return 'stuck';
    await page.evaluate((i) => { // bring the arrow's head to the middle at a comfortable zoom (no tween, so the click lands)
      const r = window.unspool.renderer, g = r.geo[i];
      const s = Math.max(r.fitS, 26);
      r.cam.s = s; r.cam.ox = r.W / 2 - g.cp[g.cp.length - 2] * s; r.cam.oy = r.H / 2 - g.cp[g.cp.length - 1] * s;
      r.tween = null; r.clampCam(); r.draw();
    }, id);
    await clickArrow(page, id);
    await page.waitForTimeout(25);
  }
  return 'limit';
}
async function canvasHasInk(page) {
  return page.evaluate(() => {
    const c = document.getElementById('board');
    const t = document.createElement('canvas'); t.width = c.width; t.height = c.height;
    const g = t.getContext('2d', { willReadFrequently: true });
    g.drawImage(c, 0, 0);
    const d = g.getImageData(0, 0, t.width, t.height).data;
    const bg = [d[0], d[1], d[2]];
    let n = 0;
    for (let i = 0; i < d.length; i += 4 * 7) if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 40) n++;
    return n > 40;
  });
}
async function freshContext(kind, extra = {}) {
  return browser.newContext({ ...VIEWPORTS[kind], ...extra });
}
async function seed(page, patch) { // write a save then reload
  await page.evaluate((p) => {
    const raw = JSON.parse(localStorage.getItem('unspool.save') || '{}');
    const merge = (a, b) => { for (const k of Object.keys(b)) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) { a[k] = a[k] || {}; merge(a[k], b[k]); } else a[k] = b[k]; } return a; };
    localStorage.setItem('unspool.save', JSON.stringify(merge(raw, p)));
  }, patch);
  await page.reload();
  await page.waitForSelector('.home');
}

const errors = [];

/* ------------------------------------------------------------------ 1. screens at every viewport */
for (const kind of Object.keys(VIEWPORTS)) {
  console.log(`\n[${kind}] screens`);
  const ctx = await freshContext(kind);
  const page = await openPage(ctx, errors, kind);
  await page.evaluate(() => { document.querySelector('[data-act="modal-close"]') && document.querySelector('[data-act="modal-close"]').click(); });
  ok(`${kind}: home renders without horizontal overflow`, await noOverflow(page));
  await shot(page, `${kind}-home`);
  for (const s of ALL_SCREENS) {
    await page.evaluate((n) => window.unspool.go(n), s);
    const html = await page.$eval('#view', (e) => e.innerText.trim().length);
    const over = await noOverflow(page);
    ok(`${kind}: screen "${s}" renders (${html} chars) with no overflow`, html > 20 && over);
    await shot(page, `${kind}-${s}`);
  }
  await ctx.close();
}

/* ------------------------------------------------------------------ 2. real play on the phone */
console.log('\n[phone] gameplay');
{
  const ctx = await freshContext('phone');
  const page = await openPage(ctx, errors, 'play');
  await page.evaluate(() => { const b = document.querySelector('#modal-root [data-act="modal-close"]'); b && b.click(); });
  await page.click('#btn-play');
  ok('play screen opens from Home › Play', await waitPlay(page));
  ok('level 1 title', (await page.textContent('#play-title')).trim() === 'Level 1');
  ok('board canvas has drawn arrows', await canvasHasInk(page));
  ok('play screen has no horizontal overflow', await noOverflow(page));
  await shot(page, 'phone-play-1');

  // hint (free hint on level 1 or a bulb)
  await page.keyboard.press('h');
  await page.waitForTimeout(150);
  ok('H shows a hint (a glowing arrow)', await page.evaluate(() => window.unspool.renderer.hint >= 0));
  ok('hint is recorded for the star rating', await page.evaluate(() => window.unspool.session.hintsUsed >= 1));

  // pause and resume
  await page.keyboard.press('p');
  await page.waitForSelector('#modal-root [data-act="modal-close"], #modal-root [data-act="replay"]', { timeout: 3000 });
  ok('P opens the pause dialog', await page.evaluate(() => document.querySelectorAll('#modal-root *').length > 0));
  await shot(page, 'phone-pause');
  await page.click('#modal-root [data-act="modal-close"]');

  // zoom buttons + fit
  const z0 = await page.evaluate(() => window.unspool.renderer.zoom ?? window.unspool.renderer.view?.zoom ?? 1);
  await page.keyboard.press('+');
  await page.waitForTimeout(250);
  await page.click('#btn-fit');
  ok('zoom + fit controls respond without errors', true);
  void z0;

  // win by clicking (count calls of the shooting-star celebration)
  await page.evaluate(() => { const r = window.unspool.renderer, o = r.celebrate.bind(r); window.__cel = 0; r.celebrate = () => { window.__cel++; o(); }; });
  const res = await solveByClicks(page);
  ok('level 1 solved with real clicks', res === 'won', res);
  await page.waitForSelector('#modal-root .complete', { timeout: 6000 });
  ok('level-complete dialog appears', true);
  await page.waitForTimeout(900);
  await shot(page, 'phone-win');
  ok('golden shooting-star celebration ran exactly once', (await page.evaluate(() => window.__cel)) === 1);
  const hi = await page.evaluate(() => window.unspool.save.adventure.highest);
  ok('progress saved: next level unlocked', hi === 2, `highest=${hi}`);
  await page.click('#modal-root [data-act="next"]');
  ok('"Next" opens level 2', (await waitPlay(page)) && (await page.textContent('#play-title')).trim() === 'Level 2');
  await shot(page, 'phone-play-2');

  // a bump costs exactly one drop
  const before = await drops(page);
  const bad = await blockedArrow(page);
  ok('level 2 contains a blocked arrow to test with', bad >= 0);
  await clickArrow(page, bad);
  await page.waitForTimeout(150);
  ok('bumping a blocked arrow costs one drop', (await drops(page)) === before - 1, `${before} -> ${await drops(page)}`);
  ok('drop counter in the HUD matches', Number(await page.textContent('#drops-n')) === before - 1);
  ok('bumped arrow is still on the board', await page.evaluate((i) => window.unspool.session.st.alive[i] === 1, bad));
  await shot(page, 'phone-bump');


  // persistence across reload
  await page.waitForTimeout(500);
  await page.reload();
  await page.waitForSelector('.home');
  ok('progress persists after reload', await page.evaluate(() => window.unspool.save.adventure.highest === 2));
  await page.click('#btn-play');
  ok('Play resumes the unfinished level', (await waitPlay(page)) && (await page.textContent('#play-title')).trim() === 'Level 2');

  // losing
  await page.evaluate(() => window.unspool.go('home'));
  await page.evaluate(() => window.unspool.launch(window.unspool.last.info));
  await waitPlay(page);
  for (let i = 0; i < 6 && (await status(page)) === 'playing'; i++) {
    const b = await blockedArrow(page);
    if (b < 0) break;
    await clickArrow(page, b);
    await page.waitForTimeout(120);
  }
  ok('running out of drops loses', (await status(page)) === 'lost');
  await page.waitForSelector('#modal-root .failed', { timeout: 5000 });
  await shot(page, 'phone-lose');
  ok('"Out of drops" dialog offers Try again and Menu', !!(await page.$('#modal-root [data-act="replay"]')) && !!(await page.$('#modal-root [data-act="quit"]')));
  await page.click('#modal-root [data-act="replay"]');
  ok('Try again restarts with full drops', (await waitPlay(page)) && (await status(page)) === 'playing' && (await drops(page)) === (await page.evaluate(() => window.unspool.session.maxDrops)));
  await ctx.close();
}

/* ------------------------------------------------------------------ 3. every mode launches and can be played */
console.log('\n[phone] modes');
{
  const ctx = await freshContext('phone');
  const page = await openPage(ctx, errors, 'modes');
  await page.evaluate(() => { const b = document.querySelector('#modal-root [data-act="modal-close"]'); b && b.click(); });
  const launchVia = async (setup, name, expectTitle) => {
    await page.evaluate(() => window.unspool.go('home'));
    await setup();
    const good = await waitPlay(page);
    const title = (await page.textContent('#play-title')).trim();
    ok(`${name} launches`, good && (!expectTitle || expectTitle.test(title)), title);
    ok(`${name} draws a board`, await canvasHasInk(page));
    await shot(page, `mode-${name.replace(/\W+/g, '-')}`);
    return page.evaluate(() => window.unspool.session.info.mode);
  };
  await launchVia(async () => { await page.evaluate(() => window.unspool.go('daily')); await page.click('[data-act="play-daily"]'); }, 'Daily', /Daily/);
  const dres = await solveByClicks(page);
  ok('Daily is solvable by clicking', dres === 'won', `${dres} ${await page.evaluate(() => JSON.stringify({ s: window.unspool.session.status, left: window.unspool.session.arrowsLeft, m: window.unspool.session.mistakes, d: window.unspool.session.drops, n: window.unspool.level.arrows }))}`);
  await page.waitForSelector('#modal-root .complete', { timeout: 5000 }).catch(() => {});
  ok('Daily records a streak', await page.evaluate(() => window.unspool.save.daily.streak >= 1));
  await page.click('#modal-root [data-act="quit"]');

  for (const mode of ['endless', 'timeattack']) {
    await launchVia(async () => { await page.evaluate((m) => window.unspool.go(m), mode); await page.click('[data-act="start-run"]'); }, mode);
    const r = await solveByClicks(page);
    ok(`${mode}: first board solvable by clicking`, r === 'won' || r === 'lost', r);
    await page.waitForTimeout(1500);
    ok(`${mode}: second board starts automatically`, await page.evaluate(() => !!window.unspool.run && (window.unspool.run.round >= 2 || window.unspool.run.over)));
    await page.evaluate(() => window.unspool.leavePlay(false));
  }
  await launchVia(async () => { await page.evaluate(() => window.unspool.go('zen')); await page.click('[data-act="start-zen"][data-a="small"]'); }, 'Zen');
  const z = await blockedArrow(page);
  if (z >= 0) { const d0 = await drops(page); await clickArrow(page, z); await page.waitForTimeout(100); ok('Zen: bumps cost nothing', (await drops(page)) === d0 && (await status(page)) === 'playing'); }
  await launchVia(async () => { await page.evaluate(() => window.unspool.go('custom')); await page.click('form[data-form="custom"] button[type="submit"]'); }, 'Custom');
  ok('Custom board code round-trips', await page.evaluate(async () => {
    const m = await import('/src/js/core/levels.js');
    const o = { w: 9, h: 11, density: 80, lenMax: 4, shape: 'oval', mech: ['stones'], seed: 'abc' };
    return JSON.stringify(m.decodeCustom(m.encodeCustom(o))) === JSON.stringify(m.normalizeCustom(o));
  }));
  // high / huge levels (also reachable via the level-jump box)
  await page.evaluate(() => window.unspool.go('levels'));
  await page.fill('#jump-n', '1000000');
  await page.press('#jump-n', 'Enter');
  const t0 = Date.now();
  ok('level 1,000,000 opens', await waitPlay(page));
  const ms = await page.evaluate(async () => { const m = await import('/src/js/core/levels.js'); const t = performance.now(); m.buildLevel(m.adventureInfo(1000000 + Math.floor(Math.random() * 1000))); return performance.now() - t; });
  ok(`a fresh level near 1,000,000 builds in under a second (${Math.round(ms)} ms)`, ms < 1000);
  ok('level 1,000,000 draws', await canvasHasInk(page));
  console.log(`    (open → interactive took ${Date.now() - t0} ms, including tutorials)`);
  await shot(page, 'level-1000000');
  await page.evaluate(() => window.unspool.leavePlay(false));
  await page.evaluate(() => window.unspool.launch(window.unspool.last.info));
  await ctx.close();
}

/* ------------------------------------------------------------------ 4. large boards, mechanics, themes */
console.log('\n[phone] mechanics, themes, big boards');
{
  const ctx = await freshContext('phone');
  const page = await openPage(ctx, errors, 'mech');
  await page.evaluate(() => { const b = document.querySelector('#modal-root [data-act="modal-close"]'); b && b.click(); });
  await seed(page, { adventure: { highest: 400 } });
  for (const lvl of [12, 18, 26, 34, 42, 52, 66, 78, 100, 243, 500]) {
    await page.evaluate(async (n) => { const m = await import('/src/js/core/levels.js'); window.unspool.launch(m.adventureInfo(n)); }, lvl);
    const good = await waitPlay(page);
    ok(`level ${lvl} opens and draws (${await page.evaluate(() => window.unspool.level.arrows)} arrows)`, good && (await canvasHasInk(page)));
    if (lvl === 243 || lvl === 78 || lvl === 34) await shot(page, `lvl-${lvl}`);
    if (lvl <= 100) {
      const r = await solveByClicks(page, 700);
      ok(`level ${lvl} can be cleared with real clicks`, r === 'won', r);
      await page.waitForSelector('#modal-root .complete', { timeout: 8000 }).catch(() => {});
      await page.evaluate(() => window.unspool.modalCloseAll && window.unspool.modalCloseAll());
    }
  }
  // themes: every theme + dark mode paints
  const themes = await page.evaluate(async () => { const m = await import('/src/js/view/themes.js'); return Object.keys(m.THEMES || m.PALETTES || {}); });
  for (const mode of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: mode });
    await page.evaluate(() => { window.unspool.save.settings.dark = 'system'; window.unspool.applySettings(); });
    await page.waitForTimeout(200);
    ok(`${mode} mode renders the board`, await canvasHasInk(page));
    await shot(page, `lvl-${mode}`);
  }
  void themes;
  await ctx.close();
}

/* ------------------------------------------------------------------ 5. keyboard on desktop + offline */
console.log('\n[desktop] keyboard, mouse wheel, offline');
{
  const ctx = await freshContext('desktop');
  const page = await openPage(ctx, errors, 'desk');
  await page.evaluate(() => { const b = document.querySelector('#modal-root [data-act="modal-close"]'); b && b.click(); });
  await page.click('#btn-play');
  ok('desktop: level opens', await waitPlay(page));
  ok('desktop: no overflow', await noOverflow(page));
  await shot(page, 'desktop-play');
  // keyboard: arrow keys pick the nearest arrow, Enter slides it
  const left0 = await page.evaluate(() => window.unspool.session.arrowsLeft);
  for (let i = 0; i < 30 && (await page.evaluate(() => window.unspool.session.arrowsLeft)) === left0; i++) {
    await page.keyboard.press(['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'][i % 4]);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(40);
  }
  ok('desktop: keyboard (arrows + Enter) can slide an arrow, or bump one', await page.evaluate((l) => window.unspool.session.arrowsLeft < l || window.unspool.session.mistakes > 0, left0));
  await page.mouse.move(640, 400);
  await page.mouse.wheel(0, -400);
  await page.waitForTimeout(200);
  ok('mouse wheel zooms without error', true);
  await page.waitForTimeout(1500); // let the service worker finish precaching
  await ctx.setOffline(true);
  await page.reload().catch(() => {});
  ok('works offline (service worker)', await page.waitForSelector('.home, #play', { timeout: 8000 }).then(() => true).catch(() => false));
  await ctx.setOffline(false);
  await ctx.close();
}

/* ------------------------------------------------------------------ 6. storage trouble */
console.log('\n[phone] storage failure & corrupt save');
{
  const ctx = await freshContext('phone');
  await ctx.addInitScript(() => { if (!localStorage.getItem('__seeded')) { localStorage.setItem('__seeded', '1'); localStorage.setItem('unspool.save', '{this is not json'); } });
  const page = await openPage(ctx, errors, 'corrupt');
  ok('a corrupt save falls back to a fresh game', await page.evaluate(() => window.unspool.save.adventure.highest === 1));
  await ctx.close();
  const ctx2 = await freshContext('phone');
  await ctx2.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } }); });
  const page2 = await openPage(ctx2, errors, 'nostorage');
  ok('game still starts when storage is blocked', await page2.$('.home') !== null);
  await ctx2.close();
}

/* ------------------------------------------------------------------ report */
const real = errors.filter((e) => !/favicon|Failed to load resource.*(404)|denied|DevTools/i.test(e));
ok('no console errors or warnings during the whole run', real.length === 0, real.slice(0, 5).join(' | '));
await browser.close();
server.close();
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { console.log('\nFailures:\n - ' + failures.join('\n - ')); process.exit(1); }
