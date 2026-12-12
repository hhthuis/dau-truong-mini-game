import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const url = process.env.GAME_WEB_URL;
const secret = process.env.GAME_E2E_HOST_SECRET;
if (!url || !secret)
  throw new Error('Live E2E cần môi trường riêng từ tools/run-e2e.mjs.');
const candidates = [
  process.env.GAME_BROWSER_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  chromium.executablePath(),
];
const executablePath = candidates.find(
  (candidate) => candidate && fs.existsSync(candidate),
);
if (!executablePath)
  throw new Error('Cài Chromium bằng npx playwright-core install chromium.');

function solve(cells) {
  for (let mask = 0; mask < 512; mask++) {
    const next = [...cells];
    for (let i = 0; i < 9; i++)
      if (mask & (1 << i)) {
        for (let j = 0; j < 9; j++)
          if (
            Math.abs(Math.floor(i / 3) - Math.floor(j / 3)) +
              Math.abs((i % 3) - (j % 3)) <=
            1
          )
            next[j] ^= 1;
      }
    if (next.every((x) => !x))
      return Array.from({ length: 9 }, (_, i) => i).filter(
        (i) => mask & (1 << i),
      );
  }
  throw new Error('Bàn 3x3 không giải được.');
}
async function board(page) {
  return page
    .locator('.lo-cell')
    .evaluateAll((items) =>
      items.map((item) =>
        item.getAttribute('aria-pressed') === 'true' ? 1 : 0,
      ),
    );
}
async function layout(page) {
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    'Live UI tràn ngang',
  );
}
async function finish(page) {
  await page.locator('.lo-cell:not(:disabled)').first().waitFor();
  for (const index of solve(await board(page))) {
    await page.locator('.lo-cell').nth(index).click();
    await page.waitForFunction(
      () =>
        document.querySelectorAll('.lo-cell:disabled').length === 0 ||
        document.querySelector('.status-banner--emerald'),
    );
  }
  await page
    .getByText('Tuyệt vời! Bạn đã hoàn thành bàn chơi', { exact: false })
    .waitFor();
}

const browser = await chromium.launch({ executablePath, headless: true });
const errors = [];
async function pageFor(context, path = '/') {
  // HTTP LAN pages do not expose randomUUID; cover that browser environment.
  await context.addInitScript(() => Object.defineProperty(crypto,'randomUUID',{value:undefined,configurable:true}));
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  page.setDefaultTimeout(20_000);
  await page.goto(url + path);
  return page;
}
try {
  const hostContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const host = await pageFor(hostContext, '/host');
  await host.locator('#host-secret').fill(secret);
  await host.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await host.locator('#cfg-tournament-name').waitFor();
  await host.locator('#cfg-tournament-name').fill('Giải hai vòng thật');
  await host.locator('#cfg-capacity').fill('3');
  await host
    .getByRole('radiogroup', { name: 'Độ khó vòng 2' })
    .getByRole('radio', { name: 'Dễ', exact: true })
    .click();
  await host.locator('#round-0-duration').fill('10');
  await host.locator('#round-1-duration').fill('10');
  await host
    .getByRole('button', { name: 'Mở phòng & Khóa cấu hình', exact: true })
    .click();
  await host
    .getByRole('button', { name: 'Xác nhận Mở phòng', exact: true })
    .click();
  await host
    .getByRole('button', { name: 'Bắt đầu Vòng 1 & Khóa đăng ký', exact: true })
    .waitFor();
  const code = (
    await host.locator('.room-code-box__digits').first().textContent()
  ).trim();
  assert.match(code, /^[A-Z0-9]{6}$/);
  const contexts = await Promise.all(
    [360, 390, 768].map((width) =>
      browser.newContext({ viewport: { width, height: 900 } }),
    ),
  );
  const players = [];
  for (let i = 0; i < 3; i++) {
    const page = await pageFor(contexts[i]);
    await page.locator('#join-room-code').fill(code);
    await page.locator('#join-display-name').fill(['Minh', 'Lan', 'An'][i]);
    await page
      .getByRole('button', { name: /Tham gia giải/ })
      .first()
      .click();
    await page
      .getByRole('region', { name: 'Phòng chờ giải đấu', exact: true })
      .waitFor();
    await layout(page);
    players.push(page);
  }
  assert.equal(await host.locator('.dev-preview-dock').count(), 0);
  await host
    .getByRole('button', { name: 'Bắt đầu Vòng 1 & Khóa đăng ký', exact: true })
    .click();
  const lateContext = await browser.newContext();
  const late = await pageFor(lateContext);
  await late.locator('#join-room-code').fill(code);
  await late.locator('#join-display-name').fill('Vào muộn');
  await late
    .getByRole('button', { name: /Tham gia giải/ })
    .first()
    .click();
  await late.getByText('Giải đã bắt đầu.', { exact: false }).first().waitFor();
  await players[0].locator('.lo-cell:not(:disabled)').first().waitFor();
  for (const page of players) await layout(page);
  assert.deepEqual(await board(players[0]), await board(players[1]));
  const initial = await board(players[1]);
  await players[1].locator('.lo-cell').first().click();
  await players[1].waitForFunction((wasLit) => document.querySelector('.lo-cell')?.getAttribute('aria-pressed') !== String(wasLit), initial[0] === 1);
  const before = await board(players[1]);
  await players[1].reload();
  await players[1].locator('.lo-cell').first().waitFor();
  assert.deepEqual(await board(players[1]), before);
  await finish(players[0]);
  await host
    .getByRole('button', { name: 'Gia hạn 60 giây', exact: true })
    .waitFor({ timeout: 20_000 });
  assert.equal(
    await players[1].locator('.lo-cell:not(:disabled)').count(),
    0,
  );
  await host
    .getByRole('button', { name: 'Gia hạn 60 giây', exact: true })
    .click();
  await finish(players[1]);
  await host
    .getByRole('button', { name: 'Chốt vòng ngay', exact: true })
    .waitFor();
  await host
    .getByRole('button', { name: 'Chốt vòng ngay', exact: true })
    .click();
  await host.getByRole('button', { name: /Mở Vòng 2/ }).waitFor();
  await players[2].getByText('Dừng', { exact: false }).first().waitFor();
  await host.getByRole('button', { name: /Mở Vòng 2/ }).click();
  await players[0].locator('.lo-cell:not(:disabled)').first().waitFor();
  assert.equal(
    await players[2].locator('.lo-cell:not(:disabled)').count(),
    0,
  );
  await finish(players[0]);
  await host
    .getByRole('button', { name: 'Chốt vòng ngay', exact: true })
    .click();
  await players[0]
    .locator('.champion-stage')
    .getByText('Minh', { exact: true })
    .waitFor();
  await layout(players[0]);
  await host.reload();
  await host
    .getByRole('button', { name: '3. Xem lại kết quả & lịch sử', exact: true })
    .click();
  await host
    .getByRole('heading', {
      name: 'Đối chiếu kết quả & lịch sử điều hành',
      exact: true,
    })
    .waitFor();
  assert.equal(await host.locator('#host-secret').count(), 0);
  // Check the real hard board at 360px, including touch target sizes.
  await host
    .getByRole('button', { name: '1. Cấu hình giải', exact: true })
    .click();
  await host
    .getByRole('button', { name: 'Tạo bản nháp giải mới', exact: true })
    .click();
  await host.locator('#cfg-round-count:enabled').waitFor();
  assert.equal(await host.locator('#cfg-round-count').inputValue(), '5');
  assert.equal(await host.locator('#cfg-capacity').inputValue(), '3000');
  await host.locator('#cfg-capacity').fill('2');
  for (let round = 0; round < 4; round++)
    assert.equal(await host.locator(`#round-${round}-slots`).inputValue(), '2');
  assert.equal(await host.locator('#round-4-slots').inputValue(), '1');
  await host.getByRole('button', { name: 'Lưu bản nháp', exact: true }).click();
  await host.getByText('Đã lưu bản nháp cấu hình giải đấu.', { exact: true }).waitFor();
  await host.locator('#cfg-round-count').selectOption('1');
  await host
    .getByRole('radiogroup', { name: 'Độ khó vòng 1' })
    .getByRole('radio', { name: 'Khó', exact: true })
    .click();
  await host
    .getByRole('button', { name: 'Mở phòng & Khóa cấu hình', exact: true })
    .click();
  await host
    .getByRole('button', { name: 'Xác nhận Mở phòng', exact: true })
    .click();
  await host
    .getByRole('button', { name: 'Bắt đầu Vòng 1 & Khóa đăng ký', exact: true })
    .waitFor();
  const newCode = (
    await host.locator('.room-code-box__digits').first().textContent()
  ).trim();
  for (const [index, page] of [late, players[2]].entries()) {
    await page.locator('#join-room-code').fill(newCode);
    await page.locator('#join-display-name').fill('Hard ' + index);
    await page
      .getByRole('button', { name: 'Tham gia giải', exact: true })
      .click();
    await page
      .getByRole('region', { name: 'Phòng chờ giải đấu', exact: true })
      .waitFor();
  }
  await late.setViewportSize({ width: 360, height: 900 });
  await host
    .getByRole('button', { name: 'Bắt đầu Vòng 1 & Khóa đăng ký', exact: true })
    .click();
  await late.locator('.lo-cell:not(:disabled)').first().waitFor();
  assert.equal(await late.locator('.lo-cell').count(), 49);
  await layout(late);
  assert.ok(
    await late.locator('.lo-cell').evaluateAll((items) =>
      items.every((item) => {
        const r = item.getBoundingClientRect();
        return r.width >= 44 && r.height >= 44;
      }),
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    'LIVE M2 ĐẠT: host xác thực, ba người chơi riêng, chặn vào muộn, reload giữ bàn, chờ/gia hạn, hai suất chung kết và kết quả sau host reload.',
  );
} finally {
  await browser.close();
}
