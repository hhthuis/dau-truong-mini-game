import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const baseUrl = process.env.GAME_WEB_URL;
const screenshotDir = process.env.GAME_SCREENSHOT_DIR || '';
const browserPath = process.env.GAME_BROWSER_PATH || [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].find((item) => fs.existsSync(item)) || chromium.executablePath();
const cases = [
  ['memory-match', 1, ['mem-easy-01', 'mem-med-01', 'mem-hard-01'], '.memoria-board'],
  ['water-sort', 2, ['ws-easy-01', 'ws-med-01', 'ws-hard-01'], '.decanta-canvas'],
  ['jigsaw', 3, ['jig-easy-01', 'jig-med-01', 'jig-hard-01'], '.jigsaw-stage__viewport'],
  ['sliding-block', 4, ['rush-easy-01', 'rush-medium-01', 'rush-hard-01'], '.rush-hour-board'],
].filter(([game]) => !process.env.GAME_E2E_GAME || game === process.env.GAME_E2E_GAME);
const difficulties = ['easy', 'medium', 'hard'];
let draggedNegative = false;
let draggedPositive = false;
const browser = await chromium.launch({ executablePath: browserPath, headless: true });
try {
  for (const width of [360, 390, 768, 1280, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: width === 768 ? 1024 : 850 }, hasTouch: width < 1024, isMobile: width < 1024 });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(new URL('?preview=1', baseUrl).href, { waitUntil: 'networkidle' });
    for (const theme of ['dark', 'light']) {
      if (theme === 'light') await page.getByRole('button', { name: 'Chuyển sang chế độ sáng' }).click();
    for (const [game, roundIndex, levels, selector] of cases) {
      for (let i = 0; i < 3; i++) {
        await page.evaluate(({ roundIndex, difficulty, levelRef }) => import('/src/services/tournamentService.ts').then(({ previewService }) => {
          const service = previewService;
          service.applyDevScenario('4-running');
          service.rounds[roundIndex] = { ...service.rounds[roundIndex], difficulty, levelRef };
          for (let round = 1; round <= roundIndex; round++) {
            const human = service.findPlayerByActiveSession();
            human.finishElapsedMs = 12000 + round;
            human.finishOrder = ++service.finishOrderCounter;
            human.eligibility = 'FINISHED';
            const closed = service.closeCurrentRound(`m4-e2e-close-${round}-${Date.now()}`, service.currentAttempt.attemptId);
            if (!closed.ok) throw new Error(JSON.stringify(closed));
            const next = service.openNextRound(`m4-e2e-next-${round}-${Date.now()}`, 0);
            if (!next.ok) throw new Error(JSON.stringify(next));
            if (round < roundIndex) service.simulateBotFinishes(2);
          }
        }), { roundIndex, difficulty: difficulties[i], levelRef: levels[i] });
        await page.locator(selector).waitFor({ state: 'visible' });
        if (game === 'water-sort') await page.waitForFunction(() => document.querySelector('.decanta-canvas')?.height >= 500);
        if (game === 'jigsaw') {
          try {
            await page.waitForFunction((expected) =>
              document.querySelectorAll('.jigsaw-stage__viewport .polypiece').length === expected,
              [20, 30, 60][i], { timeout: 10000 });
          } catch (error) {
            const details = await page.evaluate(() => ({
              count: document.querySelectorAll('.jigsaw-stage__viewport .polypiece').length,
              status: document.querySelector('.jigsaw-stage')?.textContent,
              image: document.querySelector('.jigsaw-stage__viewport img')?.getAttribute('src'),
              html: document.querySelector('.jigsaw-stage__viewport')?.innerHTML.slice(0, 300),
              fetchStatus: performance.getEntriesByType('resource').filter((entry) => entry.name.includes('/jigsaw/')).map((entry) => entry.name),
            }));
            throw new Error(`Jigsaw did not load: ${JSON.stringify({ details, errors })}`, { cause: error });
          }
        }
        if (screenshotDir && i === 1) {
          fs.mkdirSync(screenshotDir, { recursive: true });
          if (game === 'memory-match') {
            await page.locator('.memoria-card').last().locator('.memoria-card-appear').evaluate((element) =>
              Promise.all(element.getAnimations().map((animation) => animation.finished)));
            await page.locator('.memoria-stage').evaluate((element) =>
              window.scrollTo(0, element.getBoundingClientRect().top + scrollY - 12));
          }
          await page.screenshot({ path: path.join(screenshotDir, `m4-${game}-${width}.png`), fullPage: false });
        }
        const audit = await page.evaluate(() => {
          const docOverflow = document.documentElement.scrollWidth - innerWidth;
          const small = [...document.querySelectorAll('.memoria-stage button,.m4-water button,.m4-jigsaw button,.m4-sliding button')]
            .map((el) => ({ label: el.getAttribute('aria-label') || el.textContent, rect: el.getBoundingClientRect() }))
            .filter(({ rect }) => rect.width < 43.5 || rect.height < 43.5)
            .map(({ label, rect }) => ({ label, width: rect.width, height: rect.height }));
          return { docOverflow, small };
        });
        if (audit.docOverflow > 1 || audit.small.length) throw new Error(`${game} ${difficulties[i]} ${width}px ${theme}: ${JSON.stringify(audit)}`);
        if (game === 'memory-match') {
          const count = [12, 20, 30][i];
          if (await page.locator('.memoria-card').count() !== count) throw new Error(`Unexpected Memoria card count: ${difficulties[i]}`);
          if (await page.locator('.memoria-stage #timer,.memoria-stage #score,.memoria-stage .diff-btn,.memoria-stage #restart-btn').count())
            throw new Error('Memoria source controls leaked into the tournament');
          await page.locator('.memoria-card').first().click();
          await page.locator('.memoria-card.flipped').first().waitFor();
          const pair = await page.evaluate(() => import('/src/services/tournamentService.ts').then(({ previewService }) => {
            const cards = previewService.findPlayerByActiveSession().board.cards;
            return cards.findIndex((card, id) => id > 0 && card.symbol === cards[0].symbol);
          }));
          await page.locator('.memoria-card').nth(pair).click();
          await page.locator('.memoria-card.matched').first().waitFor();
        } else if (game === 'water-sort') {
          const move = await page.evaluate(async (difficulty) => {
            const { previewService } = await import('/src/services/tournamentService.ts');
            const { canPour } = await import('/src/vendor/decanta/core/engine.ts');
            const { computeLayout } = await import('/src/vendor/decanta/render/scene.ts');
            const board = previewService.findPlayerByActiveSession().board;
            const colors = difficulty === 'easy' ? 4 : difficulty === 'medium' ? 6 : 8;
            if (board.capacity !== 4 || board.tubes.length !== colors + 2 ||
                board.tubes.filter((tube) => tube.length === 0).length !== 2)
              throw new Error(`Unexpected four-layer Water Sort layout: ${difficulty}`);
            const rect = document.querySelector('.decanta-canvas').getBoundingClientRect();
            const layout = computeLayout(board.tubes.length, rect.width, rect.height, 20, 20);
            const centers = layout.centers;
            for (let from = 0; from < board.tubes.length; from++) {
              for (let to = 0; to < board.tubes.length; to++) {
                if (canPour(board, from, to)) return { from, to, centers, tubeW: layout.tubeW, x: rect.x, y: rect.y, before: board.moveCount };
              }
            }
            throw new Error('Water Sort board has no legal pour');
          }, difficulties[i]);
          if (move.tubeW < 44) throw new Error(`Water Sort bottles too small at ${width}px: ${move.tubeW}`);
          const tap = width < 1024 ? (x, y) => page.touchscreen.tap(x, y) : (x, y) => page.mouse.click(x, y);
          await tap(move.x + move.centers[move.from].x, move.y + move.centers[move.from].y);
          await tap(move.x + move.centers[move.to].x, move.y + move.centers[move.to].y);
          await page.waitForFunction(async (before) => {
            const { previewService } = await import('/src/services/tournamentService.ts');
            return previewService.findPlayerByActiveSession().board.moveCount > before;
          }, move.before, { timeout: 5000 });
        } else if (game === 'jigsaw') {
          const photo = await page.evaluate(async () => {
            const { previewService } = await import('/src/services/tournamentService.ts');
            const board = previewService.findPlayerByActiveSession().board;
            const canvases = [...document.querySelectorAll('.jigsaw-stage__viewport .polypiece')];
            return { imageKey: board.imageKey, count: canvases.length,
              rotated: canvases.some((canvas) => canvas.style.transform !== 'rotate(0deg)'),
              slots: document.querySelectorAll('.m4-jigsaw-slot').length };
          });
          if (!/^photo-0[1-7]$/.test(photo.imageKey) || photo.count !== [20, 30, 60][i] || photo.rotated || photo.slots)
            throw new Error(`Unexpected source Jigsaw scene: ${JSON.stringify(photo)}`);
          if (theme === 'dark' && ((width === 1280 && i === 1) || (width === 390 && i === 0))) {
            await page.locator('.jigsaw-stage__viewport').scrollIntoViewIfNeeded();
            await page.waitForFunction(() => document.querySelectorAll('.jigsaw-stage__viewport .polypiece.moving').length === 0);
            const drag = await page.evaluate(() => {
              const viewport = document.querySelector('.jigsaw-stage__viewport').getBoundingClientRect();
              const canvases = [...document.querySelectorAll('.jigsaw-stage__viewport .polypiece')];
              const singles = canvases.map((canvas) => {
                const [col, row] = canvas.dataset.sourcePieces.split(',').map(Number);
                return { canvas, col, row, rect: canvas.getBoundingClientRect() };
              });
              for (const source of singles) for (const target of singles) {
                if (Math.abs(source.col - target.col) + Math.abs(source.row - target.row) !== 1) continue;
                const x = source.rect.x + source.rect.width / 2;
                const y = source.rect.y + source.rect.height / 2;
                const dx = target.rect.x - source.rect.x + source.rect.width / 2 * (source.col - target.col);
                const dy = target.rect.y - source.rect.y + source.rect.height / 2 * (source.row - target.row);
                if (document.elementFromPoint(x, y) !== source.canvas ||
                    x + dx < viewport.left + 20 || x + dx > viewport.right - 20 ||
                    y + dy < viewport.top + 20 || y + dy > viewport.bottom - 20 ||
                    x + dx < 20 || x + dx > innerWidth - 20 || y + dy < 20 || y + dy > innerHeight - 20) continue;
                return { x, y, dx, dy, before: canvases.length, source: source.canvas.dataset.sourcePieces,
                  target: target.canvas.dataset.sourcePieces, left: source.canvas.style.left, top: source.canvas.style.top };
              }
              return null;
            });
            if (!drag) throw new Error('No visible Jigsaw pair available for drag test');
            if (width < 1024) {
              const cdp = await context.newCDPSession(page);
              await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: drag.x, y: drag.y, id: 1 }] });
              for (let step = 1; step <= 10; step++) {
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{
                  x: drag.x + drag.dx * step / 10, y: drag.y + drag.dy * step / 10, id: 1,
                }] });
              }
              await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
              await cdp.detach();
            } else {
              await page.mouse.move(drag.x, drag.y);
              await page.mouse.down();
              await page.mouse.move(drag.x + drag.dx, drag.y + drag.dy, { steps: 10 });
              await page.mouse.up();
            }
            try {
              await page.waitForFunction((before) => document.querySelectorAll('.jigsaw-stage__viewport .polypiece').length < before, drag.before, { timeout: 5000 });
            } catch (error) {
              const after = await page.evaluate((source) => {
                const canvas = [...document.querySelectorAll('.jigsaw-stage__viewport .polypiece')].find((item) => item.dataset.sourcePieces === source);
                return { count: document.querySelectorAll('.jigsaw-stage__viewport .polypiece').length,
                  left: canvas?.style.left, top: canvas?.style.top };
              }, drag.source);
              throw new Error(`Jigsaw drag did not merge: ${JSON.stringify({ drag, after, errors })}`, { cause: error });
            }
            await page.waitForFunction(async () => {
              const { previewService } = await import('/src/services/tournamentService.ts');
              return previewService.findPlayerByActiveSession().board.moveCount > 0;
            }, undefined, { timeout: 5000 });
            if (width === 390) {
              await page.reload({ waitUntil: 'networkidle' });
              try {
                await page.waitForFunction((count) =>
                  document.querySelectorAll('.jigsaw-stage__viewport .polypiece').length === count,
                  drag.before - 1, { timeout: 10000 });
              } catch (error) {
                const detail = await page.evaluate(async () => {
                  const { previewService } = await import('/src/services/tournamentService.ts');
                  const board = previewService.findPlayerByActiveSession()?.board;
                  return { count: document.querySelectorAll('.jigsaw-stage__viewport .polypiece').length,
                    html: document.querySelector('.jigsaw-stage__viewport')?.innerHTML.slice(0, 200),
                    kind: board?.kind, groups: board?.groups?.length, saved: Boolean(board?.sourceState) };
                });
                throw new Error(`Jigsaw reload failed: ${JSON.stringify(detail)}`, { cause: error });
              }
            }
          }
        } else {
          const canvas = page.locator('.rush-hour-board canvas');
          await canvas.waitFor({ state: 'visible' });
          await canvas.scrollIntoViewIfNeeded();
          const size = await canvas.evaluate((element) => ({ width: element.width, height: element.height }));
          if (size.width < 300 || size.height < 300) throw new Error(`Rush Hour canvas is undersized at ${width}px`);
          if (await page.locator('.rush-hour-board #numMoves,.rush-hour-board #movesRequired,.rush-hour-board button').count())
            throw new Error('Rush Hour source controls leaked into the tournament');
          const drag = await page.evaluate(async (preferred) => {
            const { previewService } = await import('/src/services/tournamentService.ts');
            const board = previewService.findPlayerByActiveSession().board;
            const rect = document.querySelector('.rush-hour-board canvas').getBoundingClientRect();
            const scale = Math.min(rect.width / 6 * .9, rect.height / 6 * .99);
            const left = (rect.width - scale * 6) / 2;
            const top = (rect.height - scale * 6) / 2;
            for (const sign of [preferred, -preferred]) for (const [id, block] of board.blocks.entries()) {
              const x = block.x + (block.axis === 'x' ? sign : 0);
              const y = block.y + (block.axis === 'y' ? sign : 0);
              if (x < 0 || y < 0 || x + block.w > 6 || y + block.h > 6) continue;
              if (board.blocks.some((other, otherId) => otherId !== id && x < other.x + other.w && x + block.w > other.x && y < other.y + other.h && y + block.h > other.y)) continue;
              if ((board.walls ?? []).some((cell) => x <= cell % 6 && cell % 6 < x + block.w && y <= Math.floor(cell / 6) && Math.floor(cell / 6) < y + block.h)) continue;
              const fromX = rect.x + left + (block.x + block.w / 2) * scale;
              const fromY = rect.y + top + (block.y + block.h / 2) * scale;
              return { fromX, fromY, toX: fromX + (block.axis === 'x' ? sign * scale : 0),
                toY: fromY + (block.axis === 'y' ? sign * scale : 0), sign, before: board.moveCount };
            }
            throw new Error('Rush Hour board has no legal slide');
          }, width < 1024 ? -1 : 1);
          if (width < 1024) {
            const cdp = await context.newCDPSession(page);
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: drag.fromX, y: drag.fromY, id: 1 }] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: drag.toX, y: drag.toY, id: 1 }] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await cdp.detach();
          } else {
            await page.mouse.move(drag.fromX, drag.fromY);
            await page.mouse.down();
            await page.mouse.move(drag.toX, drag.toY, { steps: 3 });
            await page.mouse.up();
          }
          await page.waitForFunction(async (before) => {
            const { previewService } = await import('/src/services/tournamentService.ts');
            return previewService.findPlayerByActiveSession().board.moveCount > before;
          }, drag.before, { timeout: 5000 });
          draggedNegative ||= drag.sign < 0;
          draggedPositive ||= drag.sign > 0;
        }
      }
    }
    }
    if (errors.length) throw new Error(`Runtime ${width}px: ${errors.join('; ')}`);
    await context.close();
  }
  if (cases.some(([game]) => game === 'sliding-block') && (!draggedNegative || !draggedPositive))
    throw new Error('Rush Hour drag did not cover both slide directions');
  console.log(`M4 UI ĐẠT: ${cases.length * 3 * 5 * 2} tổ hợp (${cases.length} game × 3 độ khó × 5 kích thước × sáng/tối), không tràn ngang, nút chơi ≥44 px và không lỗi runtime.`);
} finally {
  await browser.close();
}
