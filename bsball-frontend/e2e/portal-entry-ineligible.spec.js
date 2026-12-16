import { test, expect } from '@playwright/test';
// 任务 #40 · 门户入口页三态 e2e（local mocked）——态三：已登入但无 MY TEAM 资格
// PortalEntry.resolveSession：/auth/me 权威会话经 hasMyTeamAccess 判定无资格 → router.replace(/:tenantCode/me)。
// 覆盖三种无资格形态：
//   普通用户（无角色/无球队/无 feature）
//   team_manager 但无 quick_record feature（fixture b）
//   纯 quick_record 但 teamIds 空且非 team_manager（fixture c，与快速记录闸门同口径拒绝）
// 运行：npx playwright test e2e/portal-entry-ineligible.spec.js

const ENTRY_URL = '/bs-ball/bs-ball/portal-entry';

const PLAIN_USER = {
  id: 5, tenantCode: 'bs-ball', username: 'plain-user', nickname: '普通用户',
  roleCodes: ['user'], teamIds: [], features: [],
  perms: [], menuIds: [], menuPaths: [],
};

async function installIneligibleMocks(page, meUser) {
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

async function expectRedirectToMe(page, user) {
  const { setAdminAuth } = await import('./quick-record-helpers.js');
  await installIneligibleMocks(page, user);
  await setAdminAuth(page, user);
  await page.goto(ENTRY_URL);
  // 无资格：直接导我的主场（replace，入口页不残留选择卡）
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/me$/, { timeout: 20000 });
  await expect(page.locator('.portal-entry__card--team')).toHaveCount(0);
  await expect(page.locator('.portal-entry__card--clubhouse')).toHaveCount(0);
  await expect(page.locator('.portal-entry__card--browse')).toHaveCount(0);
}

test('无资格：普通用户 → 直接导 /me', async ({ page }) => {
  await expectRedirectToMe(page, PLAIN_USER);
});

test('无资格：team_manager 但无 quick_record feature → 直接导 /me', async ({ page }) => {
  const { AUTH_FIXTURES } = await import('./quick-record-helpers.js');
  await expectRedirectToMe(page, AUTH_FIXTURES.teamManagerNoFeature);
});

test('无资格：纯 quick_record 但 teamIds 空（非 team_manager）→ 直接导 /me', async ({ page }) => {
  const { AUTH_FIXTURES } = await import('./quick-record-helpers.js');
  await expectRedirectToMe(page, AUTH_FIXTURES.quickOnlyNoTeam);
});