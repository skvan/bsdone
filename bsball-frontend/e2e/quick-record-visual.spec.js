import { test, expect } from '@playwright/test';

// #770 Task #6 · 快速记录视觉检查 e2e（local-mocked）：
// ① 390 宽无横向滚动（documentElement.scrollWidth <= 390）：设置流与录制界面
// ② 触控目标尺寸抽查：主投球键 / 溢出 / 撤销 等交互按钮 boundingBox ≥44px
// ③ 截图证据：390/1440 × 浅色/深色（html.dark）→ e2e/__screenshots__/（正式基线，随功能交付）
//    截图经 captureRecordPage（quick-record-helpers.js）：内部滚动容器展开＋动效收敛后入镜。
// 深色模式经 settings store（localStorage bs-ball-admin-settings {theme:'dark'}）应用。

const SHOT_DIR = 'e2e/__screenshots__';

async function toggleDarkAndReload(page) {
  await page.evaluate(() => {
    localStorage.setItem('bs-ball-admin-settings', JSON.stringify({ theme: 'dark' }));
  });
  await page.reload();
  await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 15000 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(true);
}

test.describe('快速记录视觉检查（local mocked）', () => {
  test.setTimeout(150_000);

  test('390 宽无横向滚动：设置流与录制界面', async ({ page }) => {
    const {
      installQuickMocks, setAdminAuth, finishSetupFlow, QUICK_URL,
    } = await import('./quick-record-helpers.js');
    const m = await installQuickMocks(page, { snapshotJson: '' });
    await setAdminAuth(page);
    await page.clock.setFixedTime(new Date('2026-01-01T12:00:00'));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(QUICK_URL);

    // 设置流（三步面板）无横向滚动
    await expect(page.locator('.qsf__steps')).toBeVisible({ timeout: 15000 });
    const setupScrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(setupScrollWidth).toBeLessThanOrEqual(390);

    // 走完设置流进录制 → 录制界面无横向滚动
    await finishSetupFlow(page);
    await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 15000 });
    const recordScrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(recordScrollWidth).toBeLessThanOrEqual(390);
    expect(m.lineupSnapshots.length).toBe(1);
  });

  test('触控目标抽查：主投球键/溢出/撤销 ≥44px', async ({ page }) => {
    const { openRecordedPage } = await import('./quick-record-helpers.js');
    await openRecordedPage(page);

    const targets = [
      '.qpp__key--strike',
      '.qpp__key--ball',
      '.qpp__key--foul',
      '.qpp__key--hit',
      '.qpp__more',
      '.qpp__aux-btn >> nth=0', // ↩ 撤销
      '.qpp__aux-btn >> nth=2', // 下一棒
    ];
    for (const selector of targets) {
      const box = await page.locator(selector).first().boundingBox();
      expect(box, `${selector} boundingBox`).toBeTruthy();
      expect(box.height, `${selector} 高度 ≥44px`).toBeGreaterThanOrEqual(44);
      expect(box.width, `${selector} 宽度 ≥44px`).toBeGreaterThanOrEqual(44);
    }
  });

  test('390 浅色/深色截图存证', async ({ page }) => {
    const { openRecordedPage, captureRecordPage } = await import('./quick-record-helpers.js');
    await openRecordedPage(page);

    await captureRecordPage(page, `${SHOT_DIR}/quick-record-390-light.png`, { width: 390, height: 844 });
    await toggleDarkAndReload(page);
    await captureRecordPage(page, `${SHOT_DIR}/quick-record-390-dark.png`, { width: 390, height: 844 });
  });

  test('1440 桌面浅色/深色截图存证', async ({ page }) => {
    const { openRecordedPage, captureRecordPage } = await import('./quick-record-helpers.js');
    await openRecordedPage(page, { viewport: { width: 1440, height: 900 } });

    await captureRecordPage(page, `${SHOT_DIR}/quick-record-1440-light.png`, { width: 1440, height: 900 });
    await toggleDarkAndReload(page);
    await captureRecordPage(page, `${SHOT_DIR}/quick-record-1440-dark.png`, { width: 1440, height: 900 });
  });
});
