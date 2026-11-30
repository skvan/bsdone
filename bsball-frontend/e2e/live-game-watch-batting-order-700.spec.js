import { test, expect } from '@playwright/test';

// #700：实时观赛复用比赛详情打者表时，快照重建必须保留「先发在上、替补缩进」，
// 不能把当前占位者当先发、把原先发当替补。

const POSITIONS = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'];

function makePlayer(id, teamId, name, number, position, ab = 1, h = 0) {
  return {
    id,
    teamId,
    name,
    number,
    position,
    stats: {
      batting: {
        ab, r: 0, h, rbi: 0, bb: 0, hbp: 0, so: 0, sf: 0, sh: 0, sb: 0, cs: 0,
        doubles: 0, triples: 0, hr: 0, insideParkHr: 0, gdp: 0, ibb: 0, io: 0
      },
      pitching: {},
      fielding: { po: 0, a: 0, e: 0 }
    }
  };
}

const awayPlayers = POSITIONS.map((position, index) =>
  makePlayer(31 + index, 2, `客队${index + 1}棒`, String(index + 1), position));
const homeStarters = POSITIONS.map((position, index) =>
  makePlayer(11 + index, 1, index === 0 ? '主队先发一棒' : `主队${index + 1}棒`, String(index + 1), position, 1, index === 0 ? 1 : 0));
const homeSub = makePlayer(21, 1, '主队替补一棒', '21', 'CF', 1, 0);
const homeCurrent = [homeSub, ...homeStarters.slice(1)];

const playerStatsById = {};
for (const player of [...homeStarters, homeSub, ...awayPlayers]) {
  playerStatsById[String(player.id)] = player.stats;
}

const snapshot = {
  v: 1,
  gameMode: 'BASEBALL',
  setupForm: { homeTeamId: 1, awayTeamId: 2, venue: '' },
  gameStarted: true,
  homeLineup: homeCurrent,
  awayLineup: awayPlayers,
  homeBench: [homeStarters[0]],
  awayBench: [],
  awayFieldingPitcherId: null,
  homeFieldingPitcherId: null,
  awayFieldingPitcherRow: null,
  homeFieldingPitcherRow: null,
  awayLastDhAddedFromPoolId: null,
  homeLastDhAddedFromPoolId: null,
  awayUnavailablePlayerIds: [],
  homeUnavailablePlayerIds: [],
  awayLineupStarterIds: awayPlayers.map((player) => player.id),
  homeLineupStarterIds: homeStarters.map((player) => player.id),
  awaySlotSubHistory: Array.from({ length: 12 }, () => []),
  homeSlotSubHistory: [[homeStarters[0].id], ...Array.from({ length: 11 }, () => [])],
  teamsData: {
    away: { score: 0, innings: [0] },
    home: { score: 0, innings: [0] }
  },
  eventLog: ['[10:00:00] [1下] 比赛开始'],
  atBatSummaries: [
    { half: 'bottom', batterOrder: 1, batterPlayerId: homeStarters[0].id, batterName: homeStarters[0].name },
    { half: 'bottom', batterOrder: 1, batterPlayerId: homeSub.id, batterName: homeSub.name }
  ],
  playerStatsById,
  gameState: {
    inning: 1,
    isTop: false,
    outs: 0,
    halfInningOuts: [],
    balls: 0,
    strikes: 0,
    batterIndex: { away: 0, home: 1 },
    runners: { 1: null, 2: null, 3: null },
    flow: null,
    isGameEnd: false,
    hasPitchThisAB: false,
    needNextBatter: false,
    mvp: null,
    svp: null,
    runnerDragCiRunnerId: null
  }
};

const game = {
  id: 101,
  eventId: 1,
  homeTeamId: 1,
  awayTeamId: 2,
  homeTeamName: 'Home',
  awayTeamName: 'Away',
  gameday: '2026-11-29',
  gameTime: '2026-11-29 10:00:00',
  gameNumber: 1,
  venue: 'E2E Park',
  status: 'live',
  gameMode: 'BASEBALL',
  totalInnings: 7,
  homeScore: 0,
  awayScore: 0,
  hasLiveSnapshot: true
};

test('#700 观赛页打者顺序：原先发在首行，替补缩进在后', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('admin_token::bs-ball', 'local-e2e-token');
    localStorage.setItem('admin_user::bs-ball', JSON.stringify({
      id: 1, tenantCode: 'bs-ball', superAdmin: true, username: 'local-e2e'
    }));
  });

  await page.route('**/bsball-server/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/bsball-server', '');
    let data = [];
    if (path === '/event/1') {
      data = { id: 1, name: 'Issue700 E2E', gameMode: 'BASEBALL', specialRules: {} };
    } else if (path === '/game/list') {
      data = { list: [game], total: 1 };
    } else if (path === '/game/101') {
      data = game;
    } else if (path === '/game/101/live-snapshot') {
      data = { snapshotJson: JSON.stringify(snapshot) };
    } else if (path === '/team/1' || path === '/team/2') {
      const id = Number(path.slice('/team/'.length));
      data = { id, name: id === 1 ? 'Home' : 'Away' };
    } else if (path === '/team/select-options') {
      data = [{ id: 1, name: 'Home' }, { id: 2, name: 'Away' }];
    } else if (path === '/stadium/list') {
      data = { list: [], total: 0 };
    } else if (path === '/player/list') {
      const teamId = Number(url.searchParams.get('teamId') ?? 1);
      const list = teamId === 1 ? [...homeStarters, homeSub] : awayPlayers;
      data = { list, total: list.length };
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 200, data })
    });
  });

  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('/bs-ball/bs-ball/admin/events/1/games/101/watch?source=server');
  await expect(page.locator('.live-game-watch-page')).toBeVisible();
  await expect(page.locator('.watch-game-detail')).toBeVisible({ timeout: 15000 });

  const homeTable = page.locator('.box-table-batters.box-table-home');
  await expect(homeTable).toBeVisible({ timeout: 15000 });
  await expect(homeTable.locator('.el-table__row', { hasText: '主队先发一棒' })).toHaveCount(1);
  await expect(homeTable.locator('.el-table__row', { hasText: '主队替补一棒' })).toHaveCount(1);

  const rows = homeTable.locator('.el-table__row');
  const texts = await rows.allInnerTexts();
  const starterIndex = texts.findIndex((text) => text.includes('主队先发一棒'));
  const subIndex = texts.findIndex((text) => text.includes('主队替补一棒'));
  expect(starterIndex).toBeGreaterThanOrEqual(0);
  expect(subIndex).toBeGreaterThan(starterIndex);

  const starterRow = rows.nth(starterIndex);
  const subRow = rows.nth(subIndex);
  await expect(starterRow.locator('.td1')).toHaveText('1');
  await expect(starterRow).not.toHaveClass(/row-sub/);
  await expect(subRow.locator('.td1-empty')).toHaveText('-');
  await expect(subRow).toHaveClass(/row-sub/);
});
