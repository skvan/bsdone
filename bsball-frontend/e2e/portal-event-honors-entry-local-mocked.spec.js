import { test, expect } from '@playwright/test';

// 门户赛事一览「赛事荣誉」入口（Issue #832 补充，本地 mock，不连后端）：
// 仅 honorsPublic=true 的赛事在奖杯图标旁显示奖牌图标；点击进入公开荣誉页；移动端仅显示图标。
const TENANT = 'bs-ball';
const YEAR = new Date().getFullYear();

const events = [
  {
    id: 11, name: '花城联盟冬季赛', season: `${YEAR}`, startDate: `${YEAR}-11-01`, endDate: `${YEAR}-12-13`,
    status: 'ended', gameMode: 'BASEBALL', honorsPublic: true
  },
  {
    id: 12, name: '未公开荣誉赛事', season: `${YEAR}`, startDate: `${YEAR}-10-01`, endDate: `${YEAR}-11-01`,
    status: 'ended', gameMode: 'BASEBALL'
  },
  {
    id: 13, name: '进行中赛事', season: `${YEAR}`, startDate: `${YEAR}-12-01`, endDate: `${YEAR}-12-30`,
    status: 'ongoing', gameMode: 'BASEBALL'
  }
];
const games = [
  {
    id: 101, eventId: 11, homeTeamId: 1, awayTeamId: 2, homeScore: 17, awayScore: 9,
    status: 'final', gameday: `${YEAR}-12-06 15:01`
  },
  {
    id: 102, eventId: 12, homeTeamId: 1, awayTeamId: 2, homeScore: 4, awayScore: 3,
    status: 'final', gameday: `${YEAR}-10-20 15:01`
  },
  {
    id: 103, eventId: 13, homeTeamId: 1, awayTeamId: 2, homeScore: 0, awayScore: 0,
    status: 'scheduled', gameday: `${YEAR}-12-20 15:01`
  }
];
const teams = [
  { id: 1, name: '广州不死鸟' },
  { id: 2, name: '野钻' }
];
const honors = {
  eventId: 11,
  eventName: '花城联盟冬季赛',
  gameMode: 'BASEBALL',
  slots: [
    {
      position: 'C',
      player: {
        playerId: 1, playerName: '陈昊', number: '12', teamId: 1, teamName: '广州不死鸟',
        score: 0.95, qualified: true, stats: { avg: '.320', ops: '.950', hr: 3, rbi: 12 }
      }
    }
  ],
  awards: [
    {
      awardType: 'MVP', position: '',
      player: {
        playerId: 2, playerName: '陈伟', number: '7', teamId: 1, teamName: '广州不死鸟',
        score: 1.06, qualified: true, stats: { avg: '.342', ops: '1.060', hr: 8, rbi: 22 }
      }
    }
  ]
};

async function mockPortal(page) {
  await page.addInitScript(() => {
    localStorage.setItem('bs-ball-locale', 'zh-CN');
  });
  await page.route('**/bsball-server/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/bsball-server', '');
    let data = [];
    if (path === '/portal/settings') data = {};
    else if (path === '/event/list') data = { list: events, total: events.length };
    else if (path === '/game/list') data = { list: games, total: games.length };
    else if (path === '/team/select-options') data = teams;
    else if (path === '/team/list') data = { list: teams, total: teams.length };
    else if (path === '/event/11/honors/public') data = honors;
    else if (path === '/event/11') data = events[0];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 200, data })
    });
  });
}

test('赛事一览：仅已公开荣誉的赛事在奖杯图标旁显示荣誉入口，点击进入公开荣誉页', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await mockPortal(page);
  await page.goto(`/bs-ball/${TENANT}/events`);

  const entry = page.getByTestId('event-honors-link');
  await expect(entry).toHaveCount(1);
  const group = page.locator('.event-group--schedule').filter({ hasText: '花城联盟冬季赛' });
  await expect(group.getByTestId('event-honors-link')).toBeVisible();
  await expect(group.locator('.event-tournament-link')).toBeVisible();

  // 紧邻小奖杯图标（奖杯之后）
  const order = await group.locator('.event-header-pdf-wrap > *').evaluateAll((nodes) =>
    nodes.map((node) => {
      if (node.classList.contains('event-tournament-link')) return 'trophy';
      if (node.getAttribute('data-testid') === 'event-honors-link') return 'honors';
      return 'other';
    })
  );
  const trophyIndex = order.indexOf('trophy');
  expect(trophyIndex).toBeGreaterThanOrEqual(0);
  expect(order.slice(trophyIndex, trophyIndex + 2)).toEqual(['trophy', 'honors']);

  // 未公开/进行中赛事不显示入口
  const unsharedGroup = page.locator('.event-group--schedule').filter({ hasText: '未公开荣誉赛事' });
  await expect(unsharedGroup.locator('.event-tournament-link')).toBeVisible();
  await expect(unsharedGroup.getByTestId('event-honors-link')).toHaveCount(0);
  const ongoingGroup = page.locator('.event-group--schedule').filter({ hasText: '进行中赛事' });
  await expect(ongoingGroup.getByTestId('event-honors-link')).toHaveCount(0);

  await expect(entry).toHaveAttribute('aria-label', '赛事荣誉');
  await expect(entry).toContainText('赛事荣誉');
  await entry.click();
  await expect(page).toHaveURL(new RegExp(`/bs-ball/${TENANT}/events/11/honors$`));
  await expect(page.locator('.honors-hero')).toContainText('花城联盟冬季赛');
  await expect(page.locator('.honors-hero')).toContainText('赛事荣誉');
  await expect(page.locator('.honors-headline-card').filter({ hasText: '最有价值球员' })).toContainText('陈伟');
});

test('赛事一览（移动端）：荣誉入口只显示图标并可跳转', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockPortal(page);
  await page.goto(`/bs-ball/${TENANT}/events`);

  const group = page.locator('.event-group--schedule').filter({ hasText: '花城联盟冬季赛' });
  const entry = group.getByTestId('event-honors-link');
  await expect(entry).toBeVisible();
  await expect(entry).not.toContainText('赛事荣誉');
  await expect(entry).toHaveAttribute('title', '赛事荣誉');
  await expect(entry).toHaveAttribute('aria-label', '赛事荣誉');
  await entry.click();
  await expect(page).toHaveURL(new RegExp(`/bs-ball/${TENANT}/events/11/honors$`));
});
