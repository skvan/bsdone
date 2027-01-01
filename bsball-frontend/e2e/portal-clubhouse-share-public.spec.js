// 个人主页全面开放（Issue #794 PR B）：免登录可看任意球员主页（仅球星卡/个人详情/数据统计）；
// 旧个人详情页已移除（/players/:id 不再存在）；/me 分享面板不再有公开开关。
// 运行：npx playwright test e2e/portal-clubhouse-share-public.spec.js
import { test, expect } from '@playwright/test';

const TENANT = 'bs-ball';
const VIEWPORT = { width: 1440, height: 1000 };

const teams = [
  {
    id: 1,
    name: '广州猎豹',
    shortName: '猎豹',
    logo: '',
    events: [{ id: 11, name: '春季联赛', gameMode: 'BASEBALL', status: 'ongoing' }],
    primaryEventId: 11,
    primaryEventName: '春季联赛',
    standing: {}
  }
];

const moduleCatalog = [
  { key: 'evaluation', label: '总体评价', defaultWidth: 1216, defaultHeight: 700, minWidth: 720, minHeight: 360, maxWidth: 1216, maxHeight: 1600 },
  { key: 'performance', label: '数据表现', defaultWidth: 800, defaultHeight: 500, minWidth: 360, minHeight: 320, maxWidth: 1216, maxHeight: 1600 },
  { key: 'honors', label: '个人荣誉', defaultWidth: 1216, defaultHeight: 420, minWidth: 600, minHeight: 260, maxWidth: 1216, maxHeight: 1600 },
  { key: 'teams', label: '代表球队', defaultWidth: 400, defaultHeight: 300, minWidth: 280, minHeight: 220, maxWidth: 1216, maxHeight: 1600 },
  { key: 'quickLinks', label: '快捷入口', defaultWidth: 400, defaultHeight: 220, minWidth: 240, minHeight: 180, maxWidth: 1216, maxHeight: 1600 },
  { key: 'schedule', label: '接下来的比赛', defaultWidth: 800, defaultHeight: 560, minWidth: 420, minHeight: 300, maxWidth: 1216, maxHeight: 1600 }
];

function honorsPayload() {
  const base = {
    eventId: 18,
    eventName: '2026花城联盟冬季赛',
    eventEndDate: '2026-12-01',
    leagueId: 21,
    gameMode: 'BASEBALL',
    teamId: 1,
    teamName: '广州猎豹'
  };
  return {
    playerId: 10,
    total: 3,
    bestLineupCount: 1,
    awardCount: 2,
    items: [
      { ...base, category: 'best_lineup', awardType: null, position: 'SS' },
      { ...base, category: 'award', awardType: 'MVP', position: '' },
      { ...base, category: 'award', awardType: 'GOLD_GLOVE', position: 'C' }
    ]
  };
}

const stats = {
  batting: { gp: 20, pa: 88, ab: 70, h: 22, avg: '.314', obp: '.402', slg: '.457', ops: '.859', rbi: 18, sb: 6 },
  pitching: { ip: 0 },
  fielding: { gp: 20, inn: 42.3, tc: 55, po: 30, a: 22, e: 3 }
};

const playerProfile = {
  id: 10,
  name: '公开球员',
  shortName: '公开球员',
  nameEn: 'PUBLIC PLAYER',
  nickname: '小公开',
  number: '27',
  positions: ['CF', 'SS'],
  throwHand: '右投',
  batHand: '右打',
  intro: '个人主场分享冒烟',
  height: 178,
  weight: 75,
  birthDate: '1995-05-01',
  birthPlace: '广州',
  education: '大学',
  draft: '2020 第 1 轮',
  debut: '2021-03-01',
  claimed: true
};

function publicDashboard(options = {}) {
  const payload = {
    player: { ...playerProfile, claimed: options.unclaimed ? false : true },
    teams,
    scope: {
      teamId: 1,
      teamName: '广州猎豹',
      leagueId: 11,
      leagueName: '春季联赛',
      eventId: 11,
      eventName: '春季联赛',
      gameMode: 'BASEBALL',
      teamAll: false,
      leagueAll: false,
      career: false
    },
    events: [{ id: 11, name: '春季联赛', gameMode: 'BASEBALL', status: 'ongoing', leagueId: 11, leagueName: '春季联赛' }],
    gameModes: ['BASEBALL'],
    stats,
    evaluation: { overall: { score: 80, grade: 'B+' } }
  };
  if (options.publicModules) payload.publicModules = options.publicModules;
  if (options.publicPerformance) {
    payload.performance = {
      available: true,
      viz: 'kpi',
      metricKey: 'batting.avg',
      label: 'AVG',
      summaryValue: '0.314',
      items: []
    };
  }
  return payload;
}

function playerStatsPayload() {
  return {
    stats: {
      batting: stats.batting,
      pitching: {},
      fielding: stats.fielding
    },
    bySeason: [],
    gameLog: []
  };
}

function evaluationPayload() {
  return {
    available: true,
    comparison: '广州猎豹 · 生涯',
    overall: { score: 80, grade: 'B+', role: 'POSITION_PLAYER' },
    cards: [
      {
        domain: 'batting',
        title: '打击评价',
        subtitle: 'AVG · OBP · SLG · OPS · RBI · SB',
        available: true,
        score: 64,
        grade: 'D',
        sampleSize: 19,
        ownSample: 19,
        sampleUnit: 'PA',
        axes: [
          { key: 'avg', label: '打击率', abbr: 'AVG', value: '0.214', percentile: 22 },
          { key: 'obp', label: '上垒率', abbr: 'OBP', value: '0.313', percentile: 28 },
          { key: 'slg', label: '长打率', abbr: 'SLG', value: '0.286', percentile: 22 },
          { key: 'ops', label: '整体攻击', abbr: 'OPS', value: '0.599', percentile: 22 },
          { key: 'rbi', label: '打点', abbr: 'RBI', value: '3', percentile: 28 },
          { key: 'sb', label: '盗垒', abbr: 'SB', value: '3', percentile: 42 }
        ]
      }
    ]
  };
}

function ownerDashboard(options = {}) {
  const data = {
    player: { ...playerProfile, claimed: true },
    teams,
    scope: {
      teamId: null, teamName: '全部球队', leagueId: null, leagueName: null,
      eventId: null, eventName: '生涯', gameMode: 'BASEBALL', teamAll: true, leagueAll: true, career: true
    },
    events: [{ id: 11, name: '春季联赛', gameMode: 'BASEBALL', status: 'ongoing', leagueId: 11 }],
    gameModes: ['BASEBALL'],
    config: {
      version: 4,
      layout: 'v4-board',
      modules: [
        { key: 'evaluation', enabled: true, x: 0, y: 0, width: 1216, height: 700 },
        { key: 'performance', enabled: true, x: 0, y: 716, width: 800, height: 500 },
        { key: 'teams', enabled: true, x: 816, y: 716, width: 400, height: 300 },
        { key: 'quickLinks', enabled: false, x: 816, y: 316, width: 400, height: 220 }
      ],
      milestones: { metricKeys: [] },
      performance: { metricKey: 'batting.avg', viz: 'kpi' },
      ranks: []
    },
    stats,
    catalog: [],
    moduleCatalog,
    milestoneCatalog: [],
    performance: { available: true, viz: 'kpi', summaryValue: '0.314', label: 'AVG', items: [] },
    ranks: [],
    evaluation: evaluationPayload(),
    nextGame: null,
    schedule: [],
    recentGames: []
  };
  if (options.includePlayerStats) {
    data.config.modules.push({ key: 'playerStats', enabled: true, x: 0, y: 1232, width: 800, height: 500 });
    data.moduleCatalog = [...moduleCatalog, {
      key: 'playerStats', label: '数据统计', defaultWidth: 1216, defaultHeight: 720,
      minWidth: 720, minHeight: 360, maxWidth: 1216, maxHeight: 1600
    }];
  }
  if (options.lineChart) {
    data.performance = {
      available: true,
      viz: 'line',
      metricKey: 'batting.avg',
      label: 'AVG',
      summaryValue: '0.314',
      points: [
        { label: '5/01', value: '0.300', gameday: '2026-05-01' },
        { label: '5/08', value: '0.312', gameday: '2026-05-08' },
        { label: '5/15', value: '0.308', gameday: '2026-05-15' },
        { label: '5/22', value: '0.320', gameday: '2026-05-22' }
      ]
    };
  }
  return data;
}

async function mockShareApi(page, options = {}) {
  const state = { publicRequests: [], claimPayload: null, profileUpdatePayload: null };
  const profile = {
    id: 10,
    name: '公开球员',
    nameEn: 'PUBLIC PLAYER',
    nickname: '小公开',
    gender: 1,
    positions: ['CF', 'SS'],
    profilePositions: ['CF', 'SS'],
    throwHand: 'R',
    batHand: 'R',
    height: 178,
    weight: 75,
    birthDate: '1995-05-01',
    birthPlace: '广州',
    education: '大学',
    draft: '2020 第 1 轮',
    debut: '2021-03-01',
    intro: '个人主场分享冒烟'
  };
  await page.addInitScript(() => {
    localStorage.setItem('bs-ball-locale', 'zh-CN');
  });
  await page.route('**/bsball-server/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/bsball-server', '').replace(/^\/api/, '');
    const method = route.request().method();
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    state.publicRequests.push(`${method} ${path}${url.search}`);

    if (path === '/player/10/clubhouse') {
      if (options.publicUnavailable) {
        await json({ code: 404, msg: '该主页不存在或已失效' });
        return;
      }
      await json({ code: 200, data: publicDashboard(options) });
      return;
    }
    if (path === '/player/10/clubhouse/honors') {
      if (options.publicUnavailable) {
        await json({ code: 404, msg: '该主页不存在或已失效' });
        return;
      }
      await json({ code: 200, data: honorsPayload() });
      return;
    }
    if (path === '/player/10/clubhouse/player-stats') {
      await json({ code: 200, data: playerStatsPayload() });
      return;
    }
    if (path === '/player/10/clubhouse/player-stats/drill-down/batting') {
      await json({ code: 200, data: { list: [], total: 0 } });
      return;
    }
    if (path === '/account/clubhouse' && method === 'GET') {
      await json({ code: 200, data: ownerDashboard(options) });
      return;
    }
    if (path === '/account/clubhouse/honors') {
      await json({ code: 200, data: honorsPayload() });
      return;
    }
    if (path === '/account/clubhouse/player-stats') {
      await json({ code: 200, data: playerStatsPayload() });
      return;
    }
    if (path === '/account/player-claim' && method === 'POST') {
      state.claimPayload = route.request().postDataJSON();
      await json({ code: 200, data: {} });
      return;
    }
    if (path === '/account/player-profile' && method === 'GET') {
      await json({ code: 200, data: profile });
      return;
    }
    if (path === '/account/player-profile/10' && method === 'PUT') {
      state.profileUpdatePayload = route.request().postDataJSON();
      await json({ code: 200, data: { ...profile, ...state.profileUpdatePayload } });
      return;
    }
    if (path === '/portal/visit/record') {
      await json({ code: 200, data: {} });
      return;
    }
    await json({ code: 200, data: {} });
  });
  return state;
}

function loginAs(page, user) {
  return page.addInitScript((u) => {
    localStorage.setItem('admin_token::bs-ball', 'local-e2e-token');
    localStorage.setItem('admin_user::bs-ball', JSON.stringify(u));
  }, user);
}

const LOCAL_USER = { id: 1, tenantCode: 'bs-ball', superAdmin: false, username: 'local-e2e' };
const SUPER_ADMIN = { id: 1, tenantCode: 'bs-ball', superAdmin: true, username: 'super-e2e' };

test('/me 与公开主页均展示个人荣誉模块（生涯最佳阵容 + 个人奖项）', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  const state = await mockShareApi(page);

  await page.goto(`/bs-ball/${TENANT}/players/10/clubhouse`);
  const publicPanel = page.locator('.public-honors-panel');
  await expect(publicPanel).toBeVisible({ timeout: 20000 });
  await expect(publicPanel).toContainText('个人荣誉');
  await expect(publicPanel).toContainText('最佳阵容 1 · 个人奖项 2');
  await expect(publicPanel.locator('.trophy-case')).toBeVisible();
  await expect(publicPanel.locator('.trophy-case')).toContainText('荣誉奖杯');
  await expect(publicPanel.locator('.trophy')).toHaveCount(3);
  await expect(publicPanel.locator('.trophy-case')).not.toContainText('未获得');
  const mvpTrophy = publicPanel.locator('.trophy').filter({ hasText: 'MVP' });
  await expect(mvpTrophy).toContainText('×1');
  await expect(mvpTrophy).toContainText('2026花城联盟冬季赛');
  await expect(publicPanel.locator('.trophy').filter({ hasText: '金手套' })).toContainText('×1');
  await expect.poll(() => mvpTrophy.locator('img').evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(publicPanel).toContainText('2026花城联盟冬季赛');
  await expect(publicPanel).toContainText('最佳阵容');
  await expect(publicPanel).toContainText('游击手');
  await expect(publicPanel).toContainText('最有价值球员');
  await expect(publicPanel).toContainText('金手套');
  await expect(publicPanel).toContainText('捕手');
  expect(state.publicRequests.some((request) => request.startsWith('GET /player/10/clubhouse/honors'))).toBe(true);

  await loginAs(page, LOCAL_USER);
  await page.goto(`/bs-ball/${TENANT}/me`);
  const ownerPanel = page.locator('[data-module-key="honors"]');
  await expect(ownerPanel).toBeVisible({ timeout: 20000 });
  await expect(ownerPanel).toContainText('个人荣誉');
  await expect(ownerPanel).toContainText('2026花城联盟冬季赛');
  await expect(ownerPanel).toContainText('最佳阵容');
  expect(state.publicRequests.some((request) => request.startsWith('GET /account/clubhouse/honors'))).toBe(true);
});

test('公开主页全面开放：免登录可看，仅球星卡/个人详情/个人荣誉/数据统计，无编辑/设置/其他模块', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  const state = await mockShareApi(page);

  await page.goto(`/bs-ball/${TENANT}/players/10/clubhouse?from=share&teamId=1&leagueId=11&eventId=11&gameMode=BASEBALL`);

  await expect(page.locator('.clubhouse-page')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.page-actions')).toContainText('分享');
  await expect(page.locator('.page-actions')).toContainText('返回门户');
  await expect(page.locator('.page-actions')).not.toContainText('设置');
  await expect(page.locator('.page-actions')).not.toContainText('账户');
  await expect(page.locator('.page-actions')).not.toContainText('布局设置');
  await expect(page.locator('.page-actions')).not.toContainText('编辑资料');
  await expect(page.locator('.profile-edit-entry')).toHaveCount(0);
  await expect(page.locator('.scope-select')).toHaveCount(0);
  await expect(page.locator('.scope-static').first()).toBeVisible();
  await expect(page.locator('.public-badge')).toContainText('公开只读');
  // 公开视图固定四块：球星卡（hero）/ 个人详情 / 个人荣誉 / 数据统计；其他管理模块不渲染
  await expect(page.locator('.hero .pcard')).toHaveCount(3);
  await expect(page.locator('[data-module-key="playerInfo"]')).toBeVisible();
  await expect(page.locator('[data-module-key="playerInfo"]')).toContainText('小公开');
  await expect(page.locator('[data-module-key="playerInfo"]')).toContainText('广州猎豹');
  await expect(page.locator('[data-module-key="playerStats"]')).toBeVisible();
  await expect(page.locator('[data-module-key="playerStats"]')).toContainText('0.314');
  await expect(page.locator('[data-module-key="quickLinks"]')).toHaveCount(0);
  await expect(page.locator('[data-module-key="performance"]')).toHaveCount(0);
  await expect(page).toHaveURL(/\/players\/10\/clubhouse/);
  expect(state.publicRequests.some((request) => request.startsWith('GET /player/10/clubhouse'))).toBe(true);
  expect(state.publicRequests.some((request) => request.startsWith('GET /player/10/clubhouse/player-stats'))).toBe(true);
  // 公开页不再请求已下线的里程碑/落点模块
  expect(state.publicRequests.some((request) => request.includes('/clubhouse/milestones'))).toBe(false);
  expect(state.publicRequests.some((request) => request.includes('/clubhouse/sprays'))).toBe(false);
});

test('公开主页按 publicModules 渲染公开模块，私有/隐藏模块不请求也不渲染', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  const state = await mockShareApi(page, {
    publicModules: ['performance', 'playerStats'],
    publicPerformance: true
  });

  await page.goto(`/bs-ball/${TENANT}/players/10/clubhouse`);

  await expect(page.locator('[data-module-key="performance"]')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('[data-module-key="performance"]')).toContainText('0.314');
  await expect(page.locator('[data-module-key="playerStats"]')).toBeVisible();
  await expect(page.locator('[data-module-key="honors"]')).toHaveCount(0);
  await expect(page.locator('.public-honors-panel')).toHaveCount(0);
  await expect(page.locator('.profile-edit-entry')).toHaveCount(0);
  expect(state.publicRequests.some((request) => request.startsWith('GET /player/10/clubhouse/honors'))).toBe(false);
  expect(state.publicRequests.some((request) => request.startsWith('GET /player/10/clubhouse/player-stats'))).toBe(true);
});

test('旧个人详情页路径 /players/:id 已移除，不再渲染详情页', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await mockShareApi(page);

  await page.goto(`/bs-ball/${TENANT}/players/10?from=share&teamId=1`);

  await expect(page).toHaveURL(/\/404(\?|$)/, { timeout: 20000 });
  await expect(page.locator('.portal-player-detail')).toHaveCount(0);
  await expect(page.locator('[data-module-key="playerStats"]')).toHaveCount(0);
});

test('公开主页：球员不存在/跨租户时展示空态，不跳登录', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await mockShareApi(page, { publicUnavailable: true });

  await page.goto(`/bs-ball/${TENANT}/players/10/clubhouse?from=share`);

  await expect(page.getByText('该主页不存在或已失效')).toBeVisible();
  await expect(page).not.toHaveURL(/account\/login/);
});

test('公开主页未认领球员：已登录访客可见认领入口并提交申请', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  const state = await mockShareApi(page, { unclaimed: true });
  await loginAs(page, LOCAL_USER);

  await page.goto(`/bs-ball/${TENANT}/players/10/clubhouse`);

  const banner = page.locator('.public-claim-banner');
  await expect(banner).toBeVisible({ timeout: 20000 });
  await expect(banner).toContainText('认领该球员');
  await banner.getByRole('button').click();
  await expect.poll(() => state.claimPayload).toEqual({ playerId: 10 });
});

test('超管访问公开球员主页：进入完整可编辑我的主场，操作携带 playerId，公开预览只读', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  const state = await mockShareApi(page, { includePlayerStats: true });
  await loginAs(page, SUPER_ADMIN);
  // /auth/me 为会话权威：返回超管用户，避免通用 mock 的空 data 覆盖本地用户（PortalLayout 会 refresh）
  await page.route('**/bsball-server/auth/me', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ code: 200, data: { user: { ...SUPER_ADMIN, roleIds: [1] } } })
  }));

  await page.goto(`/bs-ball/${TENANT}/players/10/clubhouse`);
  await expect(page.locator('.super-edit-badge')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.super-edit-badge')).toHaveText('超管编辑');
  await expect(page.locator('.public-badge')).toHaveCount(0);
  await expect(page.locator('.layout-edit-entry')).toBeVisible();
  await expect(page.locator('.profile-edit-entry')).toBeVisible();
  await expect(page.locator('.my-page-entry')).toHaveCount(0);
  await expect(page.locator('.public-profile-panel')).toHaveCount(0);
  await expect(page.locator('[data-module-key="evaluation"]')).toBeVisible();
  await expect(page.locator('.public-stats-panel')).toHaveCount(0);
  expect(state.publicRequests.some((request) => request.startsWith('GET /account/clubhouse?')
    && request.includes('playerId=10'))).toBe(true);
  expect(state.publicRequests.some((request) => request.startsWith('GET /account/clubhouse/honors?')
    && request.includes('playerId=10'))).toBe(true);
  expect(state.publicRequests.some((request) => request.startsWith('GET /account/clubhouse/player-stats?')
    && request.includes('playerId=10'))).toBe(true);
  expect(state.publicRequests.some((request) => request.startsWith('GET /player/10/clubhouse'))).toBe(false);

  // 编辑资料：读取与保存均针对目标球员
  await page.locator('.profile-edit-entry').click();
  const dialog = page.locator('.profile-edit-dialog');
  await expect(dialog).toBeVisible();
  await expect.poll(() => state.publicRequests.some((request) =>
    request.startsWith('GET /account/player-profile?') && request.includes('playerId=10'))).toBe(true);
  const birthItem = dialog.locator('.el-form-item').filter({ hasText: '所在地' });
  await expect(birthItem.locator('input')).toHaveValue('广州');
  await birthItem.locator('input').fill('佛山');
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect.poll(() => state.profileUpdatePayload).toMatchObject({ birthPlace: '佛山', name: '公开球员' });
  await expect(dialog).toBeHidden();
  expect(state.publicRequests.some((request) => request.startsWith('PUT /account/player-profile/10'))).toBe(true);

  // 查看公开主页 -> 同 path 加 preview=1，切换为公开只读预览（触发重载）
  await page.locator('.hero-btn.primary').click();
  await expect(page).toHaveURL(/\/players\/10\/clubhouse\?preview=1$/);
  await expect(page.locator('.public-badge')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.super-edit-badge')).toHaveCount(0);
  await expect(page.locator('.public-profile-panel')).toBeVisible();
  await expect(page.locator('.hero-tags')).toContainText('CF/SS');
  await expect(page.locator('.hero-tags')).toContainText(/年龄：\d+岁/);
  await expect(page.locator('.hero-tags')).toContainText('广州');
  await expect(page.locator('.hero-tags')).not.toContainText('所在地');
  await expect(page.locator('.hero-tags')).not.toContainText('未填写');
  await expect(page.locator('.public-profile-list')).toContainText('CF/SS');
  await expect(page.locator('.public-profile-list')).not.toContainText('广州');
  await expect(page.locator('.public-profile-list')).not.toContainText('选秀');
  await expect(page.locator('.public-profile-list')).not.toContainText('首秀');
  await expect(page.locator('.public-stats-panel')).toBeVisible();
  await expect(page.locator('.layout-edit-entry')).toHaveCount(0);
  await expect(page.locator('.my-page-entry')).toHaveCount(0);
  expect(state.publicRequests.some((request) => request.startsWith('GET /player/10/clubhouse'))).toBe(true);
});

test('/me：编辑资料入口修改所在地并保存（SELF 通道）', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  const state = await mockShareApi(page);
  await loginAs(page, LOCAL_USER);

  await page.goto(`/bs-ball/${TENANT}/me`);
  await expect(page.locator('.hero-tags')).toContainText('CF/SS');
  await expect(page.locator('.hero-tags')).toContainText(/年龄：\d+岁/);
  await expect(page.locator('.hero-tags')).toContainText('广州');
  await expect(page.locator('.hero-tags')).not.toContainText('所在地');
  await expect(page.locator('.hero-tags')).not.toContainText('未填写');
  await expect(page.locator('.identity-band')).toHaveCount(0);
  await page.locator('.profile-edit-entry').click();
  const dialog = page.locator('.profile-edit-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.el-form-item').filter({ hasText: '选秀' })).toHaveCount(0);
  await expect(dialog.locator('.el-form-item').filter({ hasText: '首秀' })).toHaveCount(0);
  const birthItem = dialog.locator('.el-form-item').filter({ hasText: '所在地' });
  await expect(birthItem.locator('input')).toHaveValue('广州');
  await birthItem.locator('input').fill('深圳');
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect.poll(() => state.profileUpdatePayload).toMatchObject({ birthPlace: '深圳', name: '公开球员' });
  await expect(dialog).toBeHidden();
  expect(state.publicRequests.some((request) => request.startsWith('PUT /account/player-profile/10'))).toBe(true);
});

test('/me：保存长图生成预览弹窗', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await loginAs(page, LOCAL_USER);
  await mockShareApi(page, { lineChart: true });

  await page.goto(`/bs-ball/${TENANT}/me`);
  // 回归（Issue #835）：总评等级徽章用 color-mix 着色，html2canvas 需先归一 color(srgb ...) 才能截图
  await expect(page.locator('.clubhouse-page .eo-score em')).toHaveText('B+');
  await page.locator('.clubhouse-share-entry').click();
  await expect(page.locator('.sd-poster-btn')).toBeVisible();

  await page.locator('.sd-poster-btn').click();
  await expect(page.locator('.cip-dialog')).toBeVisible({ timeout: 30_000 });
  const image = page.locator('.cip-frame img');
  await expect(image).toHaveAttribute('src', /^(blob:|data:image\/)/);
  await expect.poll(() => image.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  await expect.poll(() => image.evaluate((img) => img.naturalHeight)).toBeGreaterThan(0);
  // 生成结束后 capture 状态已恢复，页面控件不再被隐藏
  await expect(page.locator('.clubhouse-page.is-capturing')).toHaveCount(0);
  await expect(page.locator('.page-actions')).toBeVisible();
});

test('/me：分享面板展示公开状态（无开关），不调用分享保存接口', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await loginAs(page, LOCAL_USER);
  const state = await mockShareApi(page);

  await page.goto(`/bs-ball/${TENANT}/me`);
  await expect(page.locator('.page-actions')).toContainText('分享');
  await expect(page.locator('.page-actions')).toContainText('设置');

  await page.locator('.clubhouse-share-entry').click();
  await expect(page.locator('.share-dialog')).toBeVisible();
  await expect(page.locator('.share-dialog')).toContainText('个人主页对所有访客公开');
  await expect(page.locator('.share-dialog .el-switch')).toHaveCount(0);
  expect(state.publicRequests.some((request) => request.includes('PUT /account/clubhouse/share'))).toBe(false);
});
