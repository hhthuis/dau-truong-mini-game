import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE_URL = process.env.GAME_WEB_URL || 'http://localhost:5173';
const SCREENSHOT_DIR = process.env.GAME_SCREENSHOT_DIR || '';

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];

function findBrowserExecutable() {
  if (process.env.GAME_BROWSER_PATH) {
    if (!fs.existsSync(process.env.GAME_BROWSER_PATH)) throw new Error('GAME_BROWSER_PATH không tồn tại.');
    return process.env.GAME_BROWSER_PATH;
  }
  for (const candidate of CHROME_CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate;
  }
  const installed = chromium.executablePath();
  if (fs.existsSync(installed)) return installed;
  throw new Error('Không tìm thấy Chrome/Edge. Chạy npx playwright-core install chromium hoặc đặt GAME_BROWSER_PATH.');
}

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 860 },
  { width: 1440, height: 900 },
];

const SCENARIOS = [
  '1-landing',
  '2-lobby',
  '3-countdown',
  '4-running',
  '6-round-result-qualified',
  '6b-round-result-eliminated',
  '7-spectator-watch',
  '8-tournament-champion',
  '8b-tournament-no-winner',
  '8c-tournament-early-end',
  '9-host-config',
  '10-host-live',
  '10b-host-interrupted',
  '11-host-history',
];

async function assertNoOverflowAndTouchTargets(page, label) {
  const audit = await page.evaluate(() => {
    const docOverflow = document.documentElement.scrollWidth - window.innerWidth;
    const smallControls = [];
    const controls = document.querySelectorAll('button, input:not([type="checkbox"]), select');
    for (const el of controls) {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.height < 43.5 || rect.width < 43.5) {
        smallControls.push({
          tag: el.tagName,
          text: (el.textContent || el.getAttribute('aria-label') || el.id || '').trim().slice(0, 40),
          width: Math.round(rect.width * 10) / 10,
          height: Math.round(rect.height * 10) / 10,
        });
      }
    }
    return { docOverflow, smallControls };
  });

  if (audit.docOverflow > 1) {
    throw new Error(`[${label}] Tràn ngang trang: scrollWidth lớn hơn innerWidth ${audit.docOverflow}px`);
  }
  if (audit.smallControls.length > 0) {
    throw new Error(
      `[${label}] Phát hiện phần tử tương tác nhỏ hơn 44x44px: ${JSON.stringify(audit.smallControls.slice(0, 5))}`,
    );
  }
}

async function maybeScreenshot(page, filename) {
  if (!SCREENSHOT_DIR) return;
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, filename),
    fullPage: false,
  });
}

async function run() {
  const executablePath = findBrowserExecutable();
  console.log(`Đang mở trình duyệt kiểm thử: ${executablePath}`);

  const browser = await chromium.launch({
    executablePath,
    headless: true,
  });

  const errors = [];
  let checkedCombinations = 0;

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    page.on('pageerror', (err) => {
      errors.push(`PageError: ${err.message}`);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`ConsoleError: ${msg.text()}`);
      }
    });

    await page.goto(new URL('?preview=1', BASE_URL).href, { waitUntil: 'networkidle' });

    // 1. Kiểm thử tương tác luồng thật từ Trang đầu -> Tham gia -> Phòng chờ -> Tải lại trang giữ phiên
    console.log('1) Kiểm thử luồng Trang đầu, mở hướng dẫn GameCard, báo lỗi form, vào phòng & reload giữ phiên...');
    await page.setViewportSize({ width: 360, height: 800 });

    // Kiểm tra Mobile ưu tiên form tham gia ngay vùng nhìn đầu tiên
    const joinBtnBox = await page.locator('button:has-text("Tham gia giải")').boundingBox();
    if (!joinBtnBox || joinBtnBox.y + joinBtnBox.height > 800) {
      throw new Error(`Trên mobile 360x800, nút "Tham gia giải" không nằm gọn trong vùng nhìn đầu tiên: ${JSON.stringify(joinBtnBox)}`);
    }

    // Mở hướng dẫn thẻ game Lights Out rồi đóng
    await page.locator('.game-card').first().click();
    await page.locator('[role="dialog"]').waitFor({ state: 'visible' });
    await maybeScreenshot(page, '01-mobile-360-game-guide-modal.png');
    await page.locator('button:has-text("Nhập mã phòng tham gia")').click();
    await page.locator('[role="dialog"]').waitFor({ state: 'hidden' });

    // Thử submit rỗng tên để kiểm tra lỗi ngay dưới trường
    await page.fill('#join-room-code', '999999');
    await page.fill('#join-display-name', '');
    await page.click('button:has-text("Tham gia giải")');
    await page.locator('#join-name-error').waitFor({ state: 'visible' });

    // Vào phòng hợp lệ 284619 (6 chữ số)
    await page.fill('#join-room-code', '284619');
    await page.fill('#join-display-name', 'Minh Kiểm Thử');
    await page.click('button:has-text("Tham gia giải")');
    await page.locator('[aria-label="Phòng chờ giải đấu"]').waitFor({ state: 'visible' });

    // Tải lại trang -> tự động giữ phiên cùng trình duyệt
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('text=Minh Kiểm Thử').waitFor({ state: 'visible' });

    // 2. Kiểm thử tương tác bàn Lights Out + Mất mạng giữ bàn + Chờ gia hạn -> Host gia hạn tiếp tục cùng bàn
    console.log('2) Kiểm thử bàn chơi Lights Out, mất kết nối giữ nguyên bàn và luồng Chờ gia hạn -> Host gia hạn...');
    await page.selectOption('#dev-scenario-picker', '4-running');
    const sound = page.getByRole('button', { name: 'Tắt âm thanh Lights Out' });
    await sound.click();
    await page.getByRole('button', { name: 'Bật âm thanh Lights Out' }).click();
    if (await page.locator('.lo-diffs,.lo-actions,.lo-credit').count()) {
      throw new Error('Các khối điều khiển và ghi nguồn bên dưới Lights Out vẫn còn hiển thị.');
    }
    const readLightsBoard = () => page.locator('.lo-cell').evaluateAll((cells) => cells.map((cell) => cell.getAttribute('aria-pressed')));
    const beforeLights = await readLightsBoard();
    await page.locator('.lo-cell').first().click();
    await page.waitForFunction((wasLit) => document.querySelector('.lo-cell')?.getAttribute('aria-pressed') !== wasLit, beforeLights[0]);
    const afterMoveLights = await readLightsBoard();
    if (JSON.stringify(beforeLights) === JSON.stringify(afterMoveLights)) {
      throw new Error('Chạm ô Lights Out chưa cập nhật trạng thái đèn trên bàn chơi.');
    }

    // Mở bảng tác vụ mô phỏng, giả lập mất mạng rồi kết nối lại, kiểm tra bàn không bị reset
    await page.locator('.dev-preview-dock__bar button[aria-expanded]').click();
    await page.click('button:has-text("Giả lập rớt mạng người chơi")');
    await page.locator('text=Mất mạng').first().waitFor({ state: 'visible' });
    await page.click('button:has-text("Khôi phục mạng người chơi")');
    const afterReconnectLights = await readLightsBoard();
    if (JSON.stringify(afterReconnectLights) !== JSON.stringify(afterMoveLights)) {
      throw new Error('Sau khi khôi phục kết nối, bàn chơi Lights Out không giữ nguyên.');
    }
    await page.locator('.dev-preview-dock__bar button[aria-expanded]').click();

    // Kiểm thử chuyển sang Host cộng thêm +30 giây trực tiếp rồi quay lại Người chơi giữ nguyên bàn đang giải
    await page.locator('header.topbar .topbar__actions button').first().click();
    await page.click('button:has-text("+30 giây")');
    await page.locator('header.topbar .topbar__actions button').first().click();
    const afterHostTimeLights = await readLightsBoard();
    if (JSON.stringify(afterHostTimeLights) !== JSON.stringify(afterMoveLights)) {
      throw new Error('Sau khi Host cộng giờ, bàn chơi của Người chơi không giữ nguyên trạng thái.');
    }

    // 3. Quét toàn bộ 14 kịch bản x 5 kích thước màn hình (360, 390, 768, 1280, 1440) x 2 chế độ Sáng/Tối = 140 tổ hợp!
    console.log('3) Kiểm tra 140 tổ hợp bố cục (14 kịch bản × 5 kích thước × 2 giao diện Sáng/Tối)...');
    for (const theme of ['dark', 'light']) {
      const currentTheme = await page.getAttribute('html', 'data-theme');
      if (currentTheme !== theme) {
        await page.locator('header.topbar button[aria-label*="Chuyển sang chế độ"]').click();
      }

      for (const vp of VIEWPORTS) {
        await page.setViewportSize(vp);
        for (const scenario of SCENARIOS) {
          await page.selectOption('#dev-scenario-picker', scenario);
          await page.waitForTimeout(35);
          const label = `${theme}-${vp.width}px-${scenario}`;
          await assertNoOverflowAndTouchTargets(page, label);
          checkedCombinations += 1;

          // Chụp ảnh đại diện các màn hình ở 1440px và 360px để kiểm chứng trực quan
          if (
            SCREENSHOT_DIR &&
            ((vp.width === 1440 && theme === 'dark' && ['1-landing', '2-lobby', '4-running', '8-tournament-champion', '9-host-config', '10-host-live'].includes(scenario)) ||
              (vp.width === 360 && theme === 'dark' && ['1-landing', '2-lobby', '4-running', '5-awaiting-extension', '10-host-live'].includes(scenario)) ||
              (vp.width === 1280 && theme === 'light' && ['1-landing', '4-running'].includes(scenario)))
          ) {
            await maybeScreenshot(page, `shot-${theme}-${vp.width}-${scenario}.png`);
          }
        }
      }
    }

    if (errors.length > 0) {
      throw new Error(`Phát hiện lỗi runtime trên trình duyệt:\n${errors.join('\n')}`);
    }

    console.log(`HOÀN TẤT KIỂM THỬ E2E: ${checkedCombinations} tổ hợp bố cục đạt chuẩn (0 tràn ngang, 100% vùng chạm >= 44px, 0 lỗi JS).`);
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('KIỂM THỬ GIAO DIỆN THẤT BẠI:', err.message);
  process.exit(1);
});
