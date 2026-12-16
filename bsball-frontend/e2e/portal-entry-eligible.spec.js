import { test, expect } from '@playwright/test';
// 任务 #40 · 门户入口页三态 e2e（local mocked）——态二：已登入且具 MY TEAM 资格
// 资格口径（#38 hasMyTeamAccess）：（roleCodes 含 team_manager 或 teamIds 非空）且 features 含 quick_record。
// 会话权威为 GET /auth/me：旧会话 localStorage 缺三字段时经 me() 补齐后仍呈现选择页。
// MY TEAM 卡点击导航断言在 my-team-page.spec.js（页面本体属任务 #39）。
// 运行：npx playwright test e2e/portal-entry-eligible.spec.js

const ENTRY_URL = '/bs-ball/bs-ball/portal-entry';

// 门户最小 mock：/auth/me 回传权威会话；其余未命中一律 json([])
async function installEligibleMocks(page, meUser) {
  await page.route('**/bsball-server/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/bsball-server', '');
    let data = [];
    if (path === '/auth/me') data = meUser;
    else if (path === '/portal/settings') data = {};
    await route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ code: 200, data }),
    });
  });
}

test('有资格：显示选择页（欢迎回来 + MY TEAM / 我的主场 + 先逛逛门户）', async ({ page }) => {
  const { AUTH_FIXTURES, setAdminAuth } = await import('./quick-record-helpers.js');
  const user = AUTH_FIXTURES.teamManagerQuick;
  await installEligibleMocks(page, user);
  await setAdminAuth(page, user);
  await page.goto(ENTRY_URL);
  await expect(page.getByRole('heading', { name: '欢迎回来，球队管理员甲' })).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.portal-entry__lead')).toHaveText('选择你要去的地方');
  await expect(page.locator('.portal-entry__card--team')).toContainText('MY TEAM');
  await expect(page.locator('.portal-entry__card--clubhouse')).toContainText('我的主场');
  await expect(page.locator('.portal-entry__link')).toHaveText('先逛逛门户');
  // 不再是 guest 面板
  await expect(page.locator('.portal-entry__card--browse')).toHaveCount(0);
  await expect(page.locator('.portal-entry__card--login')).toHaveCount(0);
});

test('有资格：旧会话缺三字段 → /auth/me 补齐后仍呈现选择页', async ({ page }) => {
  const { AUTH_FIXTURES, setAdminAuth } = await import('./quick-record-helpers.js');
  const meUser = AUTH_FIXTURES.teamManagerQuick;
  // localStorage 旧会话：只有 id/username/nickname（无 roleCodes/teamIds/features）
  const legacySession = { id: 2, tenantCode: 'bs-ball', username: 'tm-quick', nickname: '球队管理员甲' };
  await installEligibleMocks(page, meUser);
  await setAdminAuth(page, legacySession);
  await page.goto(ENTRY_URL);
  await expect(page.getByRole('heading', { name: '欢迎回来，球队管理员甲' })).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.portal-entry__card--team')).toContainText('MY TEAM');
});

test('有资格：我的主场卡 → /me；先逛逛门户 → 门户首页', async ({ page }) => {
  const { AUTH_FIXTURES, setAdminAuth } = await import('./quick-record-helpers.js');
  const user = AUTH_FIXTURES.teamManagerQuick;
  await installEligibleMocks(page, user);
  await setAdminAuth(page, user);
  await page.goto(ENTRY_URL);
  await expect(page.getByRole('heading', { name: '欢迎回来，球队管理员甲' })).toBeVisible({ timeout: 20000 });

  await page.locator('.portal-entry__card--clubhouse').click();
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/me$/, { timeout: 15000 });

  // 回入口页改点「先逛逛门户」→ 门户首页（/:tenantCode/）
  await page.goto(ENTRY_URL);
  await expect(page.locator('.portal-entry__link')).toBeVisible({ timeout: 20000 });
  await page.locator('.portal-entry__link').click();
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/$/, { timeout: 15000 });
});