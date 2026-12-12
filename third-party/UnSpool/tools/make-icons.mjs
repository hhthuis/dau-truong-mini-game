// Renders the SVG icons to the PNG sizes referenced by the web manifest (uses the Playwright that ships with the dev box).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jobs = [['icon.svg', 'icon-192.png', 192], ['icon.svg', 'icon-512.png', 512], ['maskable.svg', 'maskable-512.png', 512]];
const browser = await chromium.launch();
for (const [src, out, size] of jobs) {
  const svg = fs.readFileSync(path.join(root, 'icons', src), 'utf8');
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body>`);
  await page.screenshot({ path: path.join(root, 'icons', out), omitBackground: true });
  await page.close();
}
await browser.close();
console.log('icons written');
