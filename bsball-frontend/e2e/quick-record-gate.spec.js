import { test, expect } from '@playwright/test';
// 任务 #40 · 快速记录入口闸门 e2e（local mocked）：
// 拍板口径：hasPerm('business:game:saveResult') || (features.includes('quick_record') && teamIds.length > 0)
// 覆盖 Games.js 列表按钮、LiveGame.js 顶栏切换按钮、AdminLiveGameQuickRecord 路由 meta.feature 闸门。
// fixture 见 quick-record-helpers.js AUTH_FIXTURES：
//   (a) teamManagerQuick：team_manager + quick_record + teamIds 非空 → 看得到按钮、进得了页
//   (b) teamManagerNoFeature：team_manager 无 feature → 看不到按钮
//   (c) quickOnlyNoTeam：纯 quick_record 但 teamIds 空 → 看不到按钮，直访路由被拦（可写不可读）
// 运行：npx playwright test e2e/quick-record-gate.spec.js

const GAMES_URL = '/bs-ball/bs-ball/admin/events/1/games';

function gameRow(overrides) {
  return {
    id: 901, eventId: 1, homeTeamId: 12, awayTeamId: 15,
    homeTeamName: '主队E2E', awayTeamName: '客队E2E',
    gameday: '2026-12-01', gameTime: '2026-12-01 12:00:00', gameNumber: 1,
    venue: 'E2E Park', status: 'live', gameMode: 'BASEBALL', totalInnings: 9,
    homeScore: 0, awayScore: 0, hasLiveSnapshot: false,
    createdAt: '2026-12-01T00:00:00', updatedAt: '2026-12-01T00:00:00',
    ...overrides,
  };
}

// 列表页最小 mock（沿 games-final-review-entry-local-mocked.spec.js 先例）＋ /auth/me 三新字段
// passthrough=true：未命中路径 route.fallback() 穿透到先注册的 installQuickMocks
// （Playwright 后注册优先，测试 (a) 点击进入 quick 页时 /game/10、live-snapshot 须由 quick mock 服务）
async function setupGamesList(page, user, rows, { passthrough = false } = {}) {
  const { setAdminAuth } = await import('./quick-record-helpers.js');
  await setAdminAuth(page, user);
  await page.route('**/bsball-server/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/bsball-server', '');
    let data = [];
    let matched = true;
    if (path === '/auth/me') data = user;
    else if (path === '/event/1') data = { id: 1, name: '闸门 E2E 赛事', gameMode: 'BASEBALL', specialRules: {} };
    else if (path === '/team/select-options') {
      data = [{ id: 12, name: '主队E2E', tenantId: 1 }, { id: 15, name: '客队E2E', tenantId: 1 }];
    } else if (path === '/game/list') data = { list: rows, total: rows.length };
    else if (path === '/event/1/game-team-options') data = [];
    else if (path === '/stadium/list') data = { list: [], total: 0 };
    else matched = false;
    if (!matched && passthrough) return route.fallback();
    await route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ code: 200, data }),
    });
  });
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(GAMES_URL);
  await expect(page.getByText('闸门 E2E 赛事').first()).toBeVisible({ timeout: 20000 });
}

const DEFAULT_ROWS = [
  gameRow({ id: 901, status: 'live', gameNumber: 1 }),
  gameRow({ id: 902, status: 'scheduled', gameNumber: 2 }),
  gameRow({ id: 903, status: 'final', gameNumber: 3 }),
];

test('超管：live/scheduled 行显示快速记录按钮，final 行不显示', async ({ page }) => {
  const { AUTH_FIXTURES } = await import('./quick-record-helpers.js');
  await setupGamesList(page, AUTH_FIXTURES.superAdmin, DEFAULT_ROWS);
  const liveRow = page.locator('.el-table__row').filter({ hasText: '901' });
  const scheduledRow = page.locator('.el-table__row').filter({ hasText: '902' });
  const finalRow = page.locator('.el-table__row').filter({ hasText: '903' });
  await expect(liveRow.getByRole('button', { name: '快速记录' })).toBeVisible();
  await expect(scheduledRow.getByRole('button', { name: '快速记录' })).toBeVisible();
  await expect(finalRow.getByRole('button', { name: '快速记录' })).toHaveCount(0);
});

test('(a) team_manager + quick_record + teamIds 非空：看得到按钮，点击进入快速记录页', async ({ page }) => {
  const {
    AUTH_FIXTURES, installQuickMocks, buildRecordSnapshot,
  } = await import('./quick-record-helpers.js');
  const user = AUTH_FIXTURES.teamManagerQuick;
  // installQuickMocks 提供 /game/10、live-snapshot 与 /auth/me；列表端点后注册优先
  await installQuickMocks(page, {
    snapshotJson: JSON.stringify(buildRecordSnapshot()),
    authUser: user,
  });
  await setupGamesList(page, user, [gameRow({ id: 10, status: 'live', gameNumber: 1 })], { passthrough: true });
  const liveRow = page.locator('.el-table__row').filter({ hasText: '10' }).first();
  const btn = liveRow.getByRole('button', { name: '快速记录' });
  await expect(btn).toBeVisible();
  await btn.click();
  await expect(page).toHaveURL(/\/admin\/events\/1\/games\/10\/quick$/, { timeout: 20000 });
  // 非超管经 feature 分支进入录制主界面（perms 不含 saveResult，证明 OR 分支生效）
  await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 20000 });
});

test('(a) 直访 quick 路由：meta.feature 闸门放行（首次导航不豁免也通过）', async ({ page }) => {
  const {
    AUTH_FIXTURES, installQuickMocks, setAdminAuth, buildRecordSnapshot, QUICK_URL,
  } = await import('./quick-record-helpers.js');
  const user = AUTH_FIXTURES.teamManagerQuick;
  await installQuickMocks(page, {
    snapshotJson: JSON.stringify(buildRecordSnapshot()),
    authUser: user,
  });
  await setAdminAuth(page, user);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(QUICK_URL);
  await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 20000 });
});

test('(b) team_manager 无 feature：列表看不到快速记录按钮', async ({ page }) => {
  const { AUTH_FIXTURES } = await import('./quick-record-helpers.js');
  await setupGamesList(page, AUTH_FIXTURES.teamManagerNoFeature, DEFAULT_ROWS);
  await expect(page.getByRole('button', { name: '快速记录' })).toHaveCount(0);
});

test('(c) 纯 quick_record 但 teamIds 空：列表无按钮，直访 quick 路由被拦', async ({ page }) => {
  const { AUTH_FIXTURES, QUICK_URL } = await import('./quick-record-helpers.js');
  const user = AUTH_FIXTURES.quickOnlyNoTeam;
  await setupGamesList(page, user, DEFAULT_ROWS);
  await expect(page.getByRole('button', { name: '快速记录' })).toHaveCount(0);
  // 直访 URL：guards meta.feature 闸门拒绝（读取路径仍 403，前端不得放行入口）
  await page.goto(QUICK_URL);
  await expect(page.getByText('无权访问该页面').first()).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.qr-page')).toHaveCount(0);
  await expect(page.locator('.qpp__key--ball')).toHaveCount(0);
});

test('LiveGame 顶栏：超管与 (a) 显示切换快速记录，(b) 不显示', async ({ page }) => {
  const {
    AUTH_FIXTURES, installQuickMocks, setAdminAuth, buildRecordSnapshot, LIVE_URL,
  } = await import('./quick-record-helpers.js');
  test.setTimeout(150_000);
  const snapshotJson = JSON.stringify(buildRecordSnapshot());
  for (const [key, shouldShow] of [
    ['superAdmin', true],
    ['teamManagerQuick', true],
    ['teamManagerNoFeature', false],
  ]) {
    const user = AUTH_FIXTURES[key];
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await installQuickMocks(page, { snapshotJson, authUser: user });
    await setAdminAuth(page, user);
    await page.goto(LIVE_URL);
    const switchBtn = page.getByRole('button', { name: '切换快速记录' });
    if (shouldShow) await expect(switchBtn).toBeVisible({ timeout: 25000 });
    else {
      // 页面本体渲染完成（换人模式入口为证）后断言切换按钮不存在
      await expect(page.getByRole('button', { name: '换人模式' })).toBeVisible({ timeout: 25000 });
      await expect(switchBtn).toHaveCount(0);
    }
  }
});