import { test, expect } from '@playwright/test';
// Issue #770 · MY TEAM 快速记录独立页 e2e（local mocked，/:tenantCode/my-team/quick-record）
//
// 覆盖：
//   1) teamManagerQuick 经 MY TEAM「快速记录」入口进入新页；三分区（场次 / 数据 / 成长）渲染
//   2) 资格闸门：无资格账号直访 quick-record → 导 /me（useMyTeamAccess 判定，未过闸门不拉球队）
//   3) 球员选择切换 + 近 5/10/20 场汇总切换 + 成长曲线 canvas 出现
//   4) 场次动作：继续记录跳 admin quick 路由；查看记录表跳 AdminGameDetail；新建私人比赛 POST /game/private 后跳 quick
//   5) 官方数据区「正式（official）」徽标（MY TEAM 官方视图）；quick-record private-only 不渲染官方区/徽标
//   6) 移动端 390 浅/深色与桌面 1440 截图存证 → e2e/__screenshots__/my-team-quick-record-*.png（新文件名，不覆写既有基线）
//
// 运行：npx playwright test e2e/my-team-quick-record.spec.js

import {
  AUTH_FIXTURES,
  installQuickMocks,
  setAdminAuth,
  buildPlayerStatsRow,
  buildPlayerGameLogEntry,
} from './quick-record-helpers.js';

const MY_TEAM_URL = '/bs-ball/bs-ball/my-team';
const QUICK_RECORD_URL = '/bs-ball/bs-ball/my-team/quick-record';
const SHOT_DIR = 'e2e/__screenshots__';

const TEAM_12 = { id: 12, name: '主队E2E', shortName: '主E2E', logo: '', leagueId: 1 };
const TEAM_15 = { id: 15, name: '客队E2E', shortName: '客E2E', logo: '', leagueId: 1 };

function statsTable12() {
  return {
    list: [
      buildPlayerStatsRow({
        playerId: 101, playerName: '主册1', uniformNo: '20', position: 'P',
        teamId: 12, teamName: '主队E2E',
        batting: {
          battingGp: 4, pa: 15, ab: 12, r: 2, rbi: 3, h: 5,
          singles: 3, doubles: 1, triples: 0, hr: 1,
          avg: '0.417', obp: '0.500', slg: '0.750', ops: '1.250', sbPct: '0.000',
        },
        pitching: { pitchingGp: 2, gs: 1, w: 1, l: 0, sv: 0, ip: '6.0', whip: '1.00', era: '1.50' },
      }),
      buildPlayerStatsRow({
        playerId: 102, playerName: '主册2', uniformNo: '21', position: 'C',
        teamId: 12, teamName: '主队E2E',
        batting: {
          battingGp: 3, pa: 10, ab: 9, r: 1, rbi: 2, h: 2,
          singles: 2, doubles: 0, triples: 0, hr: 0,
          avg: '0.222', obp: '0.300', slg: '0.222', ops: '0.522', sbPct: '0.000',
        },
      }),
    ],
    total: 2,
    meta: { statsScope: 'private' },
  };
}

function statsTable15() {
  return {
    list: [
      buildPlayerStatsRow({
        playerId: 201, playerName: '客册1', uniformNo: '11', position: 'SS',
        teamId: 15, teamName: '客队E2E',
        batting: { battingGp: 2, pa: 8, ab: 7, r: 1, rbi: 1, h: 2, avg: '0.286' },
      }),
    ],
    total: 1,
    meta: { statsScope: 'private' },
  };
}

function privateGames12() {
  return {
    eventId: 9001,
    privateEventName: '主队E2E 私人赛事',
    games: [
      {
        id: 10, eventId: 9001, homeTeamId: 12, awayTeamId: 15,
        homeScore: 1, awayScore: 0, status: 'live', gameTime: '2026-01-05T12:00:00',
      },
      {
        id: 11, eventId: 9001, homeTeamId: 12, awayTeamId: 15,
        homeScore: 5, awayScore: 3, status: 'final', gameTime: '2026-01-06T12:00:00',
      },
    ],
    opponentOptions: [
      { id: 12, name: '主队E2E' },
      { id: 15, name: '客队E2E' },
    ],
  };
}

// 球员 101：6 场安打 [1,1,1,1,1,5] → 近 5 场 9 安打；近 10/20 场 10 安打
const LOG_101 = [
  buildPlayerGameLogEntry({ gameId: 501, gameday: '2026-01-01', batting: { pa: 4, ab: 3, h: 1, rbi: 1 } }),
  buildPlayerGameLogEntry({ gameId: 502, gameday: '2026-01-02', batting: { pa: 4, ab: 3, h: 1 } }),
  buildPlayerGameLogEntry({ gameId: 503, gameday: '2026-01-03', batting: { pa: 4, ab: 3, h: 1 } }),
  buildPlayerGameLogEntry({ gameId: 504, gameday: '2026-01-04', batting: { pa: 4, ab: 3, h: 1 } }),
  buildPlayerGameLogEntry({ gameId: 505, gameday: '2026-01-05', batting: { pa: 4, ab: 3, h: 1 } }),
  buildPlayerGameLogEntry({ gameId: 506, gameday: '2026-01-06', batting: { pa: 4, ab: 3, h: 5 } }),
];

// 球员 102：2 场安打 [2,3] → 近 5/10/20 场均 5 安打（2 场）
const LOG_102 = [
  buildPlayerGameLogEntry({ gameId: 511, gameday: '2026-01-07', batting: { pa: 4, ab: 3, h: 2 } }),
  buildPlayerGameLogEntry({ gameId: 512, gameday: '2026-01-08', batting: { pa: 4, ab: 3, h: 3 } }),
];

function baseMocks(overrides = {}) {
  return {
    authUser: AUTH_FIXTURES.teamManagerQuick,
    managedTeams: [TEAM_12, TEAM_15],
    playerStats: { 12: statsTable12(), 15: statsTable15() },
    rosters: { 12: [], 15: [] },
    privateGames: { 12: privateGames12() },
    privatePlayerGameLog: { 101: LOG_101, 102: LOG_102 },
    ...overrides,
  };
}

async function openQuickRecord(page, opts = {}) {
  const user = opts.user ?? AUTH_FIXTURES.teamManagerQuick;
  const m = await installQuickMocks(page, baseMocks(opts.mocks ?? { authUser: user }));
  await setAdminAuth(page, user);
  await page.setViewportSize(opts.viewport ?? { width: 1440, height: 1000 });
  await page.goto(opts.url ?? QUICK_RECORD_URL);
  return m;
}

test('teamManagerQuick：经 MY TEAM 入口进入独立页，三分区/球队标签/私人口径渲染', async ({ page }) => {
  const user = AUTH_FIXTURES.teamManagerQuick;
  const m = await installQuickMocks(page, baseMocks());
  await setAdminAuth(page, user);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(MY_TEAM_URL);

  const quickEntry = page.getByTestId('my-team-quick-record');
  await expect(quickEntry).toBeVisible({ timeout: 20000 });
  await quickEntry.click();
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/my-team\/quick-record/, { timeout: 15000 });

  // 页头：返回 MY TEAM + 标题 + 当前球队名称 chip
  await expect(page.getByTestId('qr-team-tag')).toHaveText('主队E2E', { timeout: 15000 });
  await expect(page.getByTestId('qr-back-link')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: '快速记录' })).toBeVisible();
  await expect(page.getByTestId('qr-team-switcher')).toBeVisible();

  // 三大区块
  for (const id of ['qr-section-games', 'qr-section-stats', 'qr-section-growth']) {
    await expect(page.getByTestId(id)).toBeVisible({ timeout: 15000 });
  }
  // MY TEAM 侧数据统一带球队名称标签
  await expect(page.getByTestId('qr-section-games-team')).toHaveText('主队E2E');
  await expect(page.getByTestId('qr-section-stats-team')).toHaveText('主队E2E');
  await expect(page.getByTestId('qr-section-growth-team')).toHaveText('主队E2E');

  // ① 快速记录场次：private-games 两场 + 当前球队标签 + 继续/查看记录表
  await expect(page.getByTestId('my-team-private-games')).toBeVisible({ timeout: 15000 });
  await expect(page.getByTestId('pg-item')).toHaveCount(2, { timeout: 15000 });
  await expect(page.getByTestId('pg-team-tag')).toHaveCount(2);
  await expect(page.getByTestId('pg-team-tag').first()).toHaveText('主队E2E');
  await expect(page.getByTestId('pg-continue')).toBeVisible();
  await expect(page.getByTestId('pg-view-sheet')).toBeVisible();

  // ② 我方球员数据：口径固定 statsScope=private，三 tab（打击/投球/防守）
  await expect
    .poll(() =>
      m.requestLog.some(
        (r) =>
          r.method === 'GET' &&
          r.path === '/team/12/player-stats' &&
          r.search.includes('statsScope=private')
      )
    )
    .toBe(true);
  expect(
    m.requestLog.some(
      (r) =>
        r.method === 'GET' &&
        r.path === '/team/12/player-stats' &&
        r.search.includes('statsScope=official')
    )
  ).toBe(false);
  // m-1 方案 A：数据区与场次区共用单个 MyTeamStatsPanel，统一在 qr-section-games 内断言
  const gamesSection = page.getByTestId('qr-section-games');
  await expect(page.getByTestId('qr-section-stats')).toBeVisible({ timeout: 15000 });
  await expect(page.getByTestId('qr-section-stats-team')).toHaveText('主队E2E');
  await expect(gamesSection.getByRole('tab', { name: '打击' })).toBeVisible({ timeout: 15000 });
  await expect(gamesSection.getByRole('tab', { name: '投球' })).toBeVisible();
  await expect(gamesSection.getByRole('tab', { name: '防守' })).toBeVisible();
  await expect(gamesSection).toContainText('主册1');
  await expect(gamesSection).toContainText('0.417');

  // m-1：stats 筛选下拉有可选项（赛事/年份由 private-games 填充，且单实例只请求一次）
  await page.locator('.stats-filter--events').click();
  await expect(
    page.locator('.el-select-dropdown__item:visible', { hasText: '主队E2E 私人赛事' }).first()
  ).toBeVisible({ timeout: 10000 });
  await page.locator('.qr-section__title').first().click();
  await page.locator('.stats-filter--years').click();
  await expect(
    page.locator('.el-select-dropdown__item:visible', { hasText: '2026' }).first()
  ).toBeVisible({ timeout: 10000 });
  await page.locator('.qr-section__title').first().click();
  await expect
    .poll(() =>
      m.requestLog.filter((r) => r.method === 'GET' && r.path === '/team/12/private-games').length
    )
    .toBe(1);
  expect(
    m.requestLog.filter((r) => r.method === 'GET' && r.path === '/team/12/private-games').length
  ).toBe(1);

  // ③ 球员生涯/近期/成长曲线：球队标签 + 生涯卡 + canvas 图表
  await expect(page.getByTestId('qr-growth-team-tag')).toHaveText('主队E2E', { timeout: 15000 });
  await expect(page.getByTestId('qr-career-card')).toBeVisible();
  await expect(page.getByTestId('qr-growth-chart')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('[data-testid="qr-growth-chart"] canvas').first()).toBeVisible({
    timeout: 15000,
  });

  // quick-record 为 private-only：不渲染官方数据区/官方徽标
  await expect(page.getByTestId('pg-official-badge')).toHaveCount(0);
  await expect(page.getByTestId('my-team-standing')).toHaveCount(0);
});

test('资格闸门：无资格账号直访 quick-record → 导 /me，不拉球队清单', async ({ page }) => {
  const m = await openQuickRecord(page, { user: AUTH_FIXTURES.teamManagerNoFeature });
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/me$/, { timeout: 20000 });
  await expect(page.getByTestId('qr-team-switcher')).toHaveCount(0);
  expect(m.requestLog.some((r) => r.path === '/team/my-managed')).toBe(false);
});

test('球员选择切换与近 N 场（5/10/20）汇总切换', async ({ page }) => {
  const m = await openQuickRecord(page);
  await expect(page.getByTestId('qr-recent-card')).toBeVisible({ timeout: 20000 });

  // 默认第一位球员 101：生涯行 h=5；近 5 场 9 安打（6 场中近 10/20 为 10 安打）
  await expect(page.getByTestId('qr-career-h')).toHaveText('5');
  await expect(page.getByTestId('qr-recent-games')).toHaveText('5');
  await expect(page.getByTestId('qr-recent-h')).toHaveText('9');

  await page.getByTestId('qr-range-10').click();
  await expect(page.getByTestId('qr-recent-games')).toHaveText('6');
  await expect(page.getByTestId('qr-recent-h')).toHaveText('10');

  await page.getByTestId('qr-range-20').click();
  await expect(page.getByTestId('qr-recent-games')).toHaveText('6');
  await expect(page.getByTestId('qr-recent-h')).toHaveText('10');

  // 切换球员 102（2 场共 5 安打；生涯行 h=2）
  await page.getByTestId('qr-player-select').click();
  await page.locator('.el-select-dropdown__item:visible', { hasText: '主册2' }).click();
  await expect
    .poll(() =>
      m.requestLog.some(
        (r) =>
          r.path === '/team/12/private-player-game-log' && r.search.includes('playerId=102')
      )
    )
    .toBe(true);
  await expect(page.getByTestId('qr-recent-games')).toHaveText('2');
  await expect(page.getByTestId('qr-recent-h')).toHaveText('5');
  await expect(page.getByTestId('qr-career-h')).toHaveText('2');
  await expect(page.locator('[data-testid="qr-growth-chart"] canvas').first()).toBeVisible({
    timeout: 15000,
  });
});

test('快速记录场次：继续记录跳 quick 路由；查看记录表跳 AdminGameDetail', async ({ page }) => {
  await openQuickRecord(page);
  const continueBtn = page.getByTestId('pg-continue');
  await expect(continueBtn).toBeVisible({ timeout: 20000 });
  await continueBtn.click();
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/admin\/events\/9001\/games\/10\/quick/, {
    timeout: 15000,
  });

  // 返回新页验证「查看记录表」→ AdminGameDetail
  await page.goto(QUICK_RECORD_URL);
  const viewBtn = page.getByTestId('pg-view-sheet');
  await expect(viewBtn).toBeVisible({ timeout: 20000 });
  await viewBtn.click();
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/admin\/events\/9001\/games\/11$/, {
    timeout: 15000,
  });
});

test('M-1 teamManagerQuickNoMenu：无 admin events 菜单仍可继续记录/查看记录表/新建私人比赛', async ({ page }) => {
  const m = await openQuickRecord(page, { user: AUTH_FIXTURES.teamManagerQuickNoMenu });

  // ① 继续记录 → admin quick 路由（meta.feature=quick_record 放行后跳过 canAccess 菜单复核）
  const continueBtn = page.getByTestId('pg-continue');
  await expect(continueBtn).toBeVisible({ timeout: 20000 });
  await continueBtn.click();
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/admin\/events\/9001\/games\/10\/quick$/, {
    timeout: 15000,
  });
  await expect(page.getByText('无权访问该页面')).toHaveCount(0);

  // ② 查看记录表 → AdminGameDetail（meta.quickRecordAccess + hasQuickRecordGate 免菜单放行）
  await page.goto(QUICK_RECORD_URL);
  const viewBtn = page.getByTestId('pg-view-sheet');
  await expect(viewBtn).toBeVisible({ timeout: 20000 });
  await viewBtn.click();
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/admin\/events\/9001\/games\/11$/, {
    timeout: 15000,
  });
  await expect(page.getByText('无权访问该页面')).toHaveCount(0);

  // ③ 新建私人比赛成功后直跳 quick 路由（同样不被菜单复核拦截）
  await page.goto(QUICK_RECORD_URL);
  const createBtn = page.getByTestId('pg-create-btn');
  await expect(createBtn).toBeVisible({ timeout: 20000 });
  await createBtn.click();
  await page.getByTestId('pg-opponent-select').click();
  await page.locator('.el-select-dropdown__item:visible', { hasText: '客队E2E' }).click();
  await page.getByTestId('pg-submit').click();
  await expect.poll(() => m.privateCreates.length).toBe(1);
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/admin\/events\/9001\/games\/9001\/quick$/, {
    timeout: 15000,
  });
  await expect(page.getByText('无权访问该页面')).toHaveCount(0);
});

test('新建私人比赛：选择对手提交 POST /game/private 后跳 quick 路由', async ({ page }) => {
  const m = await openQuickRecord(page);
  const createBtn = page.getByTestId('pg-create-btn');
  await expect(createBtn).toBeVisible({ timeout: 20000 });
  await createBtn.click();

  const opponentSelect = page.getByTestId('pg-opponent-select');
  await expect(opponentSelect).toBeVisible({ timeout: 10000 });
  await opponentSelect.click();
  await page.locator('.el-select-dropdown__item:visible', { hasText: '客队E2E' }).click();
  await page.getByTestId('pg-submit').click();

  await expect.poll(() => m.privateCreates.length).toBe(1);
  expect(m.privateCreates[0]).toMatchObject({ ownerTeamId: 12, homeTeamId: 12, awayTeamId: 15 });
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/admin\/events\/9001\/games\/9001\/quick/, {
    timeout: 15000,
  });
});

test('新建私人比赛（我方先攻）：选「我方先攻（客队）」提交 → ownerTeamId=本队、主客互换', async ({ page }) => {
  const m = await openQuickRecord(page);
  await page.getByTestId('pg-create-btn').click();
  await page.getByTestId('pg-opponent-select').click();
  await page.locator('.el-select-dropdown__item:visible', { hasText: '客队E2E' }).click();
  await page.getByTestId('pg-batting-first').click();
  await page.getByTestId('pg-submit').click();

  await expect.poll(() => m.privateCreates.length).toBe(1);
  expect(m.privateCreates[0]).toMatchObject({ ownerTeamId: 12, homeTeamId: 15, awayTeamId: 12 });
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/admin\/events\/9001\/games\/9001\/quick/, {
    timeout: 15000,
  });
});

test('私人纪录删除：本队归属场次可删除（确认后 DELETE /game/private/:id 并刷新列表）', async ({ page }) => {
  const m = await openQuickRecord(page);
  const delBtn = page.getByTestId('pg-delete').first();
  await expect(delBtn).toBeVisible({ timeout: 20000 });
  await delBtn.click();
  const box = page.locator('.el-message-box:visible');
  await expect(box).toContainText('确定删除该场比赛吗');
  await box.getByRole('button', { name: '删除' }).click();
  await expect.poll(() => m.privateDeletes.length).toBe(1);
  expect(m.privateDeletes[0]).toBe(10);
  await expect(page.getByText('已删除').first()).toBeVisible({ timeout: 10000 });
});

test('官方数据区标「正式（official）」徽标（MY TEAM 官方视图）', async ({ page }) => {
  await installQuickMocks(
    page,
    baseMocks({
      standings: [
        { teamId: 12, win: 2, draw: 1, loss: 0, winPct: 0.667, recentW: 1, recentD: 1, recentL: 0 },
      ],
      officialGames: {
        12: {
          list: [
            {
              id: 21, eventId: 1, eventName: '正式联赛', gameTime: '2026-01-05T10:00:00',
              status: 'final', homeTeamId: 12, awayTeamId: 15, homeScore: 5, awayScore: 3,
              isHome: true, opponentName: '客队E2E',
            },
          ],
          total: 1,
        },
      },
    })
  );
  await setAdminAuth(page, AUTH_FIXTURES.teamManagerQuick);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(MY_TEAM_URL);
  await expect(page.getByTestId('my-team-switcher')).toBeVisible({ timeout: 20000 });

  // 切到官方数据视图（自动激活数据 tab）
  await page.getByTestId('my-team-scope-toggle').click();
  await expect(page.getByTestId('my-team-standing')).toBeVisible({ timeout: 15000 });
  await expect(page.getByTestId('pg-official-badge')).toBeVisible();
  await expect(page.getByTestId('pg-official-badge')).toHaveText('正式（official）');
  await expect(page.getByTestId('pg-official-games-badge')).toHaveText('正式（official）');
  await expect(page.getByTestId('pg-stats-official-badge')).toHaveText('正式（official）');
  await expect(page.getByTestId('my-team-official-games')).toContainText('正式联赛');
});

test('移动端 390 浅/深色与桌面 1440 截图存证', async ({ page }) => {
  test.setTimeout(150_000);
  // 390 浅色
  await openQuickRecord(page, { viewport: { width: 390, height: 844 } });
  await expect(page.getByTestId('qr-team-tag')).toHaveText('主队E2E', { timeout: 20000 });
  await expect(page.locator('[data-testid="qr-growth-chart"] canvas').first()).toBeVisible({
    timeout: 15000,
  });
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(390);
  await page.screenshot({
    path: `${SHOT_DIR}/my-team-quick-record-390-light.png`,
    fullPage: true,
    animations: 'disabled',
  });

  // 390 深色（门户主题 store：bs-ball-portal-theme=dark → html.dark + data-portal-theme=dark）
  await page.evaluate(() => {
    localStorage.setItem('bs-ball-portal-theme', 'dark');
  });
  await page.reload();
  await expect(page.getByTestId('qr-team-tag')).toHaveText('主队E2E', { timeout: 20000 });
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.classList.contains('dark') ||
          document.documentElement.getAttribute('data-portal-theme') === 'dark'
      )
    )
    .toBe(true);
  await expect(page.locator('[data-testid="qr-growth-chart"] canvas').first()).toBeVisible({
    timeout: 15000,
  });
  await page.screenshot({
    path: `${SHOT_DIR}/my-team-quick-record-390-dark.png`,
    fullPage: true,
    animations: 'disabled',
  });

  // 1440 浅色
  await page.evaluate(() => {
    localStorage.removeItem('bs-ball-portal-theme');
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.reload();
  await expect(page.getByTestId('qr-team-tag')).toHaveText('主队E2E', { timeout: 20000 });
  await expect(page.locator('[data-testid="qr-growth-chart"] canvas').first()).toBeVisible({
    timeout: 15000,
  });
  await page.screenshot({
    path: `${SHOT_DIR}/my-team-quick-record-1440-light.png`,
    fullPage: true,
    animations: 'disabled',
  });
});
