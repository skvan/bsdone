import { test, expect } from '@playwright/test';
// Issue #794（PR A）：个人主场「数据统计」模块——生涯 / 按赛季 / 比赛日志 + 指标按场钻取 + 跟随顶部范围。
// 运行：npx playwright test e2e/portal-clubhouse-player-stats.spec.js

const TENANT = 'bs-ball';

const TEAMS = [
  {
    id: 1, name: '广州猎豹', shortName: '猎豹', logo: '',
    events: [{ id: 11, name: '春季联赛', gameMode: 'BASEBALL', status: 'ongoing' }],
    primaryEventId: 11, primaryEventName: '春季联赛', standing: {}
  },
  {
    id: 2, name: '海珠蓝鸟', shortName: '蓝鸟', logo: '',
    events: [{ id: 12, name: '城市杯', gameMode: 'BASEBALL', status: 'ongoing' }],
    primaryEventId: 12, primaryEventName: '城市杯', standing: {}
  }
];

function playerStats(teamScoped) {
  return {
    stats: {
      batting: {
        gp: 20, pa: 88, ab: 70, r: 15, h: teamScoped ? 25 : 22, rbi: 18, hr: 3, insideParkHr: 0,
        sb: 6, bbHp: 12, so: 14, doubles: 5, triples: 1, e: 1, gdp: 1, sh: 0, sf: 1, bb: 10, ibb: 0,
        hbp: 2, io: 0, cs: 1,
        avg: teamScoped ? '0.357' : '0.314', obp: '.402', slg: '.457', ops: '.859', tb: 36, singles: 13
      },
      pitching: {},
      fielding: {
        gp: 20, inn: 42.3, tc: 55, po: 30, a: 22, e: 3, dp: 2, pb: 0, catcherCs: 0, catcherSb: 0, tcPct: '94.5%'
      }
    },
    bySeason: [
      {
        eventId: 11, eventName: '春季联赛', season: '2026', teamNames: teamScoped ? '广州猎豹' : '广州猎豹, 海珠蓝鸟',
        batting: {
          gp: 10, pa: 40, ab: 32, r: 8, h: 11, rbi: 9, hr: 2, insideParkHr: 0, sb: 3, bbHp: 6, so: 7,
          doubles: 2, triples: 0, e: 0, gdp: 1, sh: 0, sf: 1, bb: 5, ibb: 0, hbp: 1, io: 0, cs: 1,
          avg: '0.344', obp: '.425', slg: '.531', ops: '.956', tb: 17, singles: 7
        },
        pitching: {},
        fielding: { gp: 10, inn: 22.3, tc: 28, po: 15, a: 11, e: 2, dp: 1, pb: 0, catcherCs: 0, catcherSb: 0, tcPct: '92.9%' }
      }
    ],
    gameLog: [
      {
        gameId: 501, eventId: 11, gameday: '2026-10-01', eventName: '春季联赛',
        homeTeamId: 1, awayTeamId: 2, homeScore: 5, awayScore: 3,
        teamId: 1, teamName: '广州猎豹', isHome: true,
        batting: { pa: 4, ab: 4, h: 2, rbi: 2, hr: 1 },
        pitching: { ip: 0 },
        fielding: { inn: 7, tc: 3, po: 2, a: 1, e: 0 }
      }
    ]
  };
}

function dashboard(teamId) {
  const team = TEAMS.find((item) => item.id === teamId) || null;
  return {
    player: {
      id: 10, name: '陈一', nameEn: 'CHEN YI', number: '27', positions: ['CF'],
      throwHand: '右投', batHand: '右打', intro: '本地冒烟球员', height: 178, weight: 75
    },
    teams: TEAMS,
    scope: {
      teamId: team ? team.id : null, teamName: team ? team.name : '全部球队',
      leagueId: null, leagueName: null, eventId: null, eventName: '生涯',
      eventCount: 0, gameMode: 'BASEBALL', teamAll: !team, leagueAll: true, career: true
    },
    events: [],
    gameModes: ['BASEBALL'],
    config: {
      version: 4,
      layout: 'v4-board',
      modules: [{ key: 'playerStats', enabled: true, x: 0, y: 0, width: 1216, height: 720 }],
      milestones: { metricKeys: ['h'] },
      performance: { metricKey: 'batting.avg', viz: 'line' },
      ranks: [],
      share: { enabled: false }
    },
    stats: playerStats(Boolean(team)).stats,
    catalog: [],
    moduleCatalog: [
      { key: 'playerStats', label: '数据统计', defaultWidth: 1216, defaultHeight: 720, minWidth: 720, minHeight: 360, maxWidth: 1216, maxHeight: 1600 }
    ],
    milestoneCatalog: [],
    performance: { available: false, viz: 'line', points: [], summaryValue: '', label: '', items: [] },
    ranks: [],
    evaluation: { available: false, cards: [], overall: {} },
    nextGame: null,
    schedule: [],
    recentGames: []
  };
}

async function mockClubhouse(page) {
  const state = { statsRequests: [], drillRequests: [] };
  await page.addInitScript(() => {
    localStorage.setItem('bs-ball-locale', 'zh-CN');
    localStorage.setItem('admin_token::bs-ball', 'local-e2e-token');
    localStorage.setItem('admin_user::bs-ball', JSON.stringify({
      id: 1, tenantCode: 'bs-ball', superAdmin: false, username: 'local-e2e'
    }));
  });
  await page.route('**/bsball-server/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/bsball-server', '');
    let body = { code: 200, data: [] };
    if (path === '/portal/settings') {
      body = { code: 200, data: {} };
    } else if (path === '/account/clubhouse') {
      const rawTeam = url.searchParams.get('teamId');
      body = { code: 200, data: dashboard(rawTeam ? Number(rawTeam) : null) };
    } else if (path === '/account/clubhouse/player-stats') {
      state.statsRequests.push(url.search);
      const rawTeam = url.searchParams.get('teamId');
      body = { code: 200, data: playerStats(Boolean(rawTeam && Number(rawTeam) > 0)) };
    } else if (path === '/account/clubhouse/player-stats/drill-down/batting') {
      state.drillRequests.push(url.search);
      body = {
        code: 200,
        data: {
          list: [{
            gameId: 501, eventId: 11, gameday: '2026-10-01', eventName: '春季联赛',
            homeTeamId: 1, awayTeamId: 2, homeScore: 5, awayScore: 3,
            teamId: 1, teamName: '广州猎豹', isHome: true, metricValue: 2
          }],
          total: 1
        }
      };
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body)
    });
  });
  return state;
}

test('数据统计模块：生涯/按赛季/比赛日志三页签与按场钻取', async ({ page }) => {
  const state = await mockClubhouse(page);
  await page.goto(`/bs-ball/${TENANT}/me`);

  const module = page.locator('[data-module-key="playerStats"]');
  await expect(module).toBeVisible({ timeout: 20000 });
  await expect(module.locator('.ps-tab')).toHaveCount(3);

  // 生涯：三张数据卡中的进攻/防守（投球无数据不显示）
  const battingCard = module.locator('.ps-card.batting');
  const fieldingCard = module.locator('.ps-card.fielding');
  await expect(battingCard).toContainText('0.314');
  await expect(fieldingCard).toContainText('94.5%');
  await expect(module.locator('.ps-card.pitching')).toHaveCount(0);
  expect(state.statsRequests.length).toBeGreaterThan(0);
  expect(state.statsRequests[0]).toContain('gameMode=BASEBALL');
  expect(state.statsRequests[0]).not.toContain('teamId=');

  // 点击 AVG 指标打开按场钻取
  await battingCard.locator('.ps-item').filter({ hasText: 'AVG' }).click();
  const dialog = page.locator('.el-dialog');
  await expect(dialog).toBeVisible({ timeout: 10000 });
  await expect(dialog).toContainText('数据钻取（按场）');
  await expect(dialog).toContainText('2026-10-01');
  await expect(dialog).toContainText('广州猎豹');
  expect(state.drillRequests.length).toBeGreaterThan(0);
  expect(state.drillRequests[0]).toContain('metric=avg');
  await dialog.locator('.el-dialog__headerbtn').click();
  await expect(dialog).toBeHidden();

  // 按赛季页签
  await module.locator('.ps-tab').filter({ hasText: '按赛季' }).click();
  await expect(module.locator('.ps-season')).toContainText('2026 · 春季联赛');
  await expect(module.locator('.ps-season')).toContainText('0.344');

  // 比赛日志页签
  await module.locator('.ps-tab').filter({ hasText: '比赛日志' }).click();
  await expect(module.locator('.ps-gamelog')).toContainText('2026-10-01');
  await expect(module.locator('.ps-gamelog')).toContainText('2-4, 2 RBI, 1 HR');
  await expect(module.locator('.ps-gamelog')).toContainText('5 - 3');
});

async function mockPublicClubhouse(page) {
  const state = { statsRequests: [], drillRequests: [] };
  await page.addInitScript(() => {
    localStorage.setItem('bs-ball-locale', 'zh-CN');
  });
  await page.route('**/bsball-server/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/bsball-server', '');
    let body = { code: 200, data: [] };
    if (path === '/portal/settings') {
      body = { code: 200, data: {} };
    } else if (path === '/player/10/clubhouse') {
      body = { code: 200, data: dashboard(null) };
    } else if (path === '/player/10/clubhouse/player-stats') {
      state.statsRequests.push(url.search);
      body = { code: 200, data: playerStats(false) };
    } else if (path === '/player/10/clubhouse/player-stats/drill-down/batting') {
      state.drillRequests.push(url.search);
      body = { code: 200, data: { list: [], total: 0 } };
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  return state;
}

test('公开只读个人主页：数据统计走公开接口展示，可切换页签与钻取', async ({ page }) => {
  const state = await mockPublicClubhouse(page);
  await page.goto(`/bs-ball/${TENANT}/players/10/clubhouse`);

  const module = page.locator('[data-module-key="playerStats"]');
  await expect(module).toBeVisible({ timeout: 20000 });
  await expect(module).toContainText('0.314');
  expect(state.statsRequests.length).toBeGreaterThan(0);
  // 公开只读不带登录 token，调用公开路径；范围参数随聚合接口（默认生涯棒球）
  expect(state.statsRequests[0]).toContain('gameMode=BASEBALL');

  await module.locator('.ps-tab').filter({ hasText: '按赛季' }).click();
  await expect(module.locator('.ps-season')).toContainText('2026 · 春季联赛');
  await expect(module.locator('.ps-season')).toContainText('0.344');
});

test('数据统计模块：切换顶部球队范围后重新加载并更新数据', async ({ page }) => {
  const state = await mockClubhouse(page);
  await page.goto(`/bs-ball/${TENANT}/me`);

  await expect(page.locator('[data-module-key="playerStats"]')).toContainText('0.314', { timeout: 20000 });
  const before = state.statsRequests.length;

  await page.locator('.scope-team').click();
  await page.getByRole('option', { name: '广州猎豹' }).click();

  await expect(page.locator('[data-module-key="playerStats"]')).toContainText('0.357', { timeout: 20000 });
  expect(state.statsRequests.length).toBeGreaterThan(before);
  expect(state.statsRequests[state.statsRequests.length - 1]).toContain('teamId=1');
});
