import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const root = fileURLToPath(new URL('../../', import.meta.url));
const html = path.join(root, 'apps/web/flow-smoke.html');
const entry = path.join(root, 'apps/web/src/flow-smoke.tsx');
const executablePath = [
  process.env.GAME_BROWSER_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  chromium.executablePath(),
].find((candidate) => candidate && existsSync(candidate));
if (!executablePath) throw new Error('Chrome/Edge not installed');

const fixture = `import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createFlowBoard, applyFlowMove, decodeLayout, dragFinger, letGo, pressAt } from '@game/game-rules';
import { FlowConnectStage } from './components/games/FlowConnectStage';
import './styles/global.css';
const query = new URLSearchParams(location.search);
const size = Number(query.get('size') ?? 4);
const mark = Number(query.get('mark') ?? 1);
const initial = createFlowBoard('fc:' + size + ':' + mark, 0);
const layout = decodeLayout(initial.layoutCode, size)!;
const start = layout.ends[0][0];
const target = Array.from({ length: size * size }, (_, cell) => cell).find((cell) => {
  const pressed = pressAt(layout, initial.lines, start);
  if (pressed.drawing === null) return false;
  const lines = letGo(dragFinger(layout, pressed.lines, pressed.drawing, cell).lines, layout);
  return lines[0].length > 1;
});
function App() {
  const [board, setBoard] = useState(initial);
  return <><output id="state">{board.moveCount}:{board.lines[0].length}</output>
    <output id="cells">{start}:{target}</output>
    <FlowConnectStage board={board} locked={false} onMove={(action) => setBoard((current) => applyFlowMove(current, action) ?? current)} /></>;
}
createRoot(document.getElementById('root')!).render(<App />);`;

let vite;
let browser;
try {
  await fs.writeFile(html, '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div id="root"></div><script type="module" src="/src/flow-smoke.tsx"></script></body></html>');
  await fs.writeFile(entry, fixture);
  vite = await createServer({ configFile: path.join(root, 'vite.config.ts'), server: { host: '127.0.0.1', port: 0, strictPort: false } });
  await vite.listen();
  browser = await chromium.launch({ executablePath, headless: true });
  const port = vite.httpServer.address().port;
  for (const [size, mark, width, touch] of [[4, 1, 360, true], [20, 5, 1280, false]]) {
    const page = await browser.newPage({ viewport: { width, height: 850 }, hasTouch: touch, isMobile: touch });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${port}/flow-smoke.html?size=${size}&mark=${mark}`);
    const surface = page.locator('[role="application"]');
    await surface.locator('svg.tsunagi').waitFor();
    assert.equal(await surface.locator('.tsu-marble').count() > 0, true);
    assert.equal(await page.locator('button').count(), 0);
    const [start, target] = (await page.locator('#cells').textContent()).split(':').map(Number);
    assert.ok(Number.isInteger(target), `no move for ${size}x${size}`);
    const bounds = await surface.boundingBox();
    const point = (cell) => ({ x: bounds.x + (cell % size + 0.5) * bounds.width / size,
      y: bounds.y + (Math.floor(cell / size) + 0.5) * bounds.height / size });
    const from = point(start), to = point(target);
    if (touch) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...from, id: 1 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...to, id: 1 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 3 });
      await page.mouse.up();
    }
    await page.waitForFunction(() => document.querySelector('#state')?.textContent?.startsWith('1:'));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(errors, []);
    console.log(`Flow Connect ${size}x${size}, mark ${mark}, ${width}px: native board and pointer move OK`);
    await page.close();
  }
} finally {
  await browser?.close();
  await vite?.close();
  await fs.rm(html, { force: true });
  await fs.rm(entry, { force: true });
}
