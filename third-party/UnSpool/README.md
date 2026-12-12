# Unspool — slide the arrows free

An endless arrow-sliding puzzle. Every board is a tangle of thin, snake-like arrows. Tap one and it slides out along the
direction its head points, the body following. If another arrow is in the way it bumps, shakes and costs you a **drop**.
Clear the board without running out of drops and a golden shooting star crosses the screen.

Vanilla JavaScript (ES modules) + Canvas 2D. No frameworks, no backend, no build step. Installable PWA that works offline.
All names, art and wording are original.

## Run it

```bash
npm start            # serves the folder at http://localhost:8080 (zero-dependency static server)
# or: any static server, e.g.  python3 -m http.server 8080
```

Open it on a phone on the same network to try touch input, or "Add to Home Screen" for the installed PWA.

## Test it

```bash
npm test             # unit tests (node --test): rules, solver, generator, levels, progression, storage, PWA files
npm install --no-save playwright && npx playwright install chromium
npm run e2e          # browser tests: real clicks on phone / 320 px / desktop viewports
E2E_SHOTS=./shots npm run e2e    # also saves a screenshot of every screen
```

What is covered: levels 1–2000 and a spread of huge level numbers are solvable and deterministic; every mechanic's rules;
the Daily puzzle is identical for every player; sessions, runs, rewards, streaks, bulbs, shop, achievements, quests;
save migration, corrupt saves and blocked storage; the service-worker file list; and in a real browser every screen renders
without horizontal overflow at 390, 320 and 1280 px, every mode launches, levels are cleared with real mouse clicks,
a bump costs a drop, losing/continuing/resuming/persistence work, and the app runs offline.

## How the game works

| Piece | Where |
|---|---|
| Rules engine (`castRay`, `canLaunch`, `launch`, `tap`) shared by game, generator and solver | `src/js/core/engine.js` |
| Greedy solver, layer peeling (difficulty), hints | `src/js/core/solver.js` |
| Procedural generator (reverse construction, always solvable) | `src/js/core/generator.js` |
| Level numbers → specs: difficulty curve, bosses, relaxing levels, mechanics, modes, custom codes | `src/js/core/levels.js` |
| Session (one board) and Run (Endless / Time Attack) | `src/js/game/session.js` |
| Coins, stars, bulbs, quests, achievements, login streak, shop | `src/js/game/progression.js`, `catalog.js` |
| Versioned save with migration | `src/js/game/storage.js` |
| Canvas renderer, camera, input, themes | `src/js/view/` |
| Screens, dialogs, tutorials | `src/js/ui/` |
| Controller | `src/js/app.js` |

**Solvability.** Every rule is monotone — sliding an arrow out only ever frees cells, opens locks or advances the colour
order — so "launch anything launchable" solves a board if any solution exists. Boards are built in reverse (each new arrow
is placed so its exit path only crosses arrows placed before it), then re-verified by the greedy solver; mechanics are rolled
back if they would break it. Seeds are deterministic (`level#attempt`), and the generator uses only `+ − × ÷ √`, so the same
level number gives the same board on every device. Level 1,000,000 builds in tens of milliseconds.

**Mechanics** (each introduced once, with a tutorial): gems, stones, lock & key, twin arrows, portals, armoured arrows,
colour-order bands, bombs, fog; special rules: timed, zero-mistake, limited drops. Every 10th level is a boss; some levels
are deliberately relaxing.

**Modes:** Adventure, Daily (same board for everyone, streak), Endless (shared 3-drop pool), Time Attack (90 s, +8 s per board,
−4 s per bump), Zen (no drops, no clock), Custom (shareable `UNSP1-…` code).

**Controls:** tap/click an arrow; pinch, drag and wheel to zoom/pan; keyboard — arrow keys select the nearest arrow,
Enter slides it, `+`/`-`/`0` zoom, Shift+arrows pan, `H` hint, `P` pause. Taps use generous nearest-arrow tolerance.

**Accessibility & comfort:** dark mode, 7 themes incl. a colour-blind-safe one (patterns, not just colours), reduced motion,
separate music and effect volumes, haptics toggle, screen-reader announcements, focus-trapped dialogs.

## Economy (and what it deliberately is not)

Coins, stars, charms, achievements, daily quests and a login streak feed a cosmetic shop (themes, line styles, arrowheads,
trails, backgrounds) and hint bulbs. There are no forced ads, no pay-to-win and no purchases. `src/js/ads.js` is a
rewarded-ad *hook* that is **off by default**. Leaderboards are local to the device and labelled as such.

## Deviations and honest limitations

- **Drops are a per-level budget** (it scales with the number of arrows) rather than a global pool that refills over time.
  Hint bulbs refill instead: 1 per 20 minutes up to 3, plus the daily gift. Endless uses one shared pool of 3 drops.
- Levels **beyond your current one are practice only** (no progress, no coins), so jumping to level 1,000,000 can't skip the game.
- Custom boards and Zen pay little or nothing (Zen is capped per day) so they can't be farmed.
- There is no backend: no accounts, no cloud save (use Settings › Export/Import), no real global leaderboard.
- Sound is synthesised with Web Audio (no audio files), so it's simple; the ambient music is minimal.
- Verified in Chromium via Playwright only; Safari and Firefox were not tested. Haptics need `navigator.vibrate` (Android).
- Boards up to 36×48 play fine on a phone but need zooming to tap individual arrows at the smallest sizes.

## Deploy

It is a static folder: upload it to GitHub Pages, Netlify, Cloudflare Pages or any web host (HTTPS is needed for the service
worker). Bump `CACHE` in `sw.js` when you ship new files — `tests/pwa.test.mjs` fails if the file list drifts.

MIT licensed.
