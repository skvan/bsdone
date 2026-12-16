import { test, expect } from '@playwright/test';
// 任务 #40 · 门户入口页三态 e2e（local mocked）——态一：未登入
// PortalEntry（任务 #38）：无 token → guest 面板（免登录进入 / 登录 两卡）。
//   免登录进入 → /:tenantCode/region（软导航 router.push）
//   登录 → PortalAccountLogin，query.redirect = route.fullPath（'/bs-ball/portal-entry'，不含 vite base）
// 运行：npx playwright test e2e/portal-entry-guest.spec.js

const ENTRY_URL = '/bs-ball/bs-ball/portal-entry';

// 门户最小 mock：未命中一律 json([])（不打真实网络）；region 页需要大区组数据
async function installGuestMocks(page) {
  await page.addInitScript(() => {
    localStorage.setItem('bs-ball-locale', 'zh-CN');
    // 清空认证键（含旧版全局键），确保 guest 态
    for (const key of ['admin_token', 'admin_user', 'admin_token::bs-ball', 'admin_user::bs-ball']) {
      localStorage.removeItem(key);
    }
  });
  await page.route('**/bsball-server/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/bsball-server', '');
    let data = [];
    if (path === '/portal/settings') data = {};
    else if (path === '/region/china/groups') {
      data = [{ code: 'SOUTH', name: '华南', provinceAdcodes: ['440000', '450000', '460000'] }];
    } else if (path === '/region/china/children') data = [{ adcode: '440000', name: '广东省', level: 1 }];
    await route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ code: 200, data }),
    });
  });
  // 地图 GeoJSON 不可用 → 分区页降级文案，七区按钮仍可选（本 spec 只验证落点）
  await page.route('**/geo/**', (route) => route.fulfill({ status: 404, contentType: 'text/plain', body: 'not found' }));
}

test('未登入：显示 guest 面板（免登录进入 / 登录），不显示选择页', async ({ page }) => {
  await installGuestMocks(page);
  await page.goto(ENTRY_URL);
  await expect(page.getByRole('heading', { name: '门户入口' })).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.portal-entry__card--browse')).toContainText('免登录进入');
  await expect(page.locator('.portal-entry__card--login')).toContainText('登录');
  // 非选择页：无 MY TEAM / 我的主场 卡与「先逛逛门户」
  await expect(page.locator('.portal-entry__card--team')).toHaveCount(0);
  await expect(page.locator('.portal-entry__card--clubhouse')).toHaveCount(0);
  await expect(page.locator('.portal-entry__link')).toHaveCount(0);
});

test('未登入：免登录进入 → 分区页（软导航）', async ({ page }) => {
  await installGuestMocks(page);
  await page.goto(ENTRY_URL);
  await expect(page.getByRole('heading', { name: '门户入口' })).toBeVisible({ timeout: 20000 });
  await page.locator('.portal-entry__card--browse').click();
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/region$/, { timeout: 15000 });
  await expect(page.getByRole('heading', { name: '按大区浏览' })).toBeVisible({ timeout: 20000 });
});

test('未登入：登录 → AccountLogin 且 redirect 指回入口页 fullPath', async ({ page }) => {
  await installGuestMocks(page);
  await page.goto(ENTRY_URL);
  await expect(page.getByRole('heading', { name: '门户入口' })).toBeVisible({ timeout: 20000 });
  await page.locator('.portal-entry__card--login').click();
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/account\/login\?/, { timeout: 15000 });
  const redirect = new URL(page.url()).searchParams.get('redirect');
  // route.fullPath 不含 vite base：'/bs-ball/portal-entry'（tenantCode 段 + 路由路径）
  expect(redirect).toBe('/bs-ball/portal-entry');
});