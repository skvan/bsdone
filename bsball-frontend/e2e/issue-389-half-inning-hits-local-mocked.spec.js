import { test, expect } from '@playwright/test';

// #389 换局弹窗摘要：安打按本半局统计（不再显示全场累计）
const positions = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
const players = [1, 2].flatMap((teamId) => positions.map((position, index) => ({
  id: teamId * 100 + index + 1,
  name: `T${teamId}P${index + 1}`,
  number: String(index + 1),
  teamId,
  position,
  positions: [position]
})));

const zeroStats = () => ({
  batting: { ab: 0, r: 0, h: 0, rbi: 0, bb: 0, hbp: 0, so: 0, sf: 0, sh: 0, sb: 0, cs: 0 },
  pitching: { ip: 0, np: 0, pitchH: 0, er: 0, pitchBbHp: 0, pitchSo: 0, pitchHr: 0, wp: 0, pitchPa: 0, pitchBf: 0 },
  fielding: { po: 0, a: 0, e: 0 }
});

const stats = players.map((player, index) => ({
  teamId: player.teamId,
  playerId: player.id,
  position: player.position,
  number: player.number,
  battingOrder: index % positions.length + 1,
  listOrder: index,
  ...zeroStats()
}));

async function setupLiveGame(page) {
  await page.addInitScript(() => {
    Object.keys(localStorage)
      .filter((key) => key.startsWith('bs-ball-live-'))
      .forEach((key) => localStorage.removeItem(key));
    localStorage.setItem('admin_token::bs-ball', 'local-e2e-token');
    localStorage.setItem('admin_user::bs-ball', JSON.stringify({
      id: 1, tenantCode: 'bs-ball', superAdmin: true, username: 'local-e2e'
    }));
  });

  await page.route('**/bsball-server/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace('/bsball-server', '');
    let data = [];
    if (path === '/event/1') data = { id: 1, name: 'Local E2E Event' };
    else if (path === '/team/select-options') data = [
      { id: 1, name: 'Home', tenantId: 1 }, { id: 2, name: 'Away', tenantId: 1 }
    ];
    else if (path === '/game/10') data = {
      id: 10, eventId: 1, homeTeamId: 1, awayTeamId: 2, status: 'live',
      gameMode: 'BASEBALL', inning: 1, topBottom: 'top', homeScore: 0, awayScore: 0
    };
    else if (path === '/game/10/stats') data = { list: stats, total: stats.length };
    else if (path === '/game/10/live-snapshot' && request.method() === 'GET') {
      data = { snapshotJson: '' };
    } else if (path === '/game/10/live-snapshot' && request.method() === 'POST') {
      data = { snapshotJson: '' };
    } else if (path === '/game/10/save-live') data = { success: true };
    else if (/^\/event\/1\/teams\/[12]\/roster-players$/.test(path)) data = { restricted: false, players: [] };
    else if (path === '/player/list') {
      const teamId = Number(url.searchParams.get('teamId') ?? 1);
      const list = players.filter((player) => player.teamId === teamId);
      data = { list, total: list.length };
    } else if (path === '/stadium/list') data = { list: [], total: 0 };
    else if (/^\/team\/[12]$/.test(path)) {
      const id = Number(path.split('/').at(-1));
      data = { id, name: id === 1 ? 'Home' : 'Away' };
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 200, data })
    });
  });

  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00'));
  await page.goto('/bs-ball/bs-ball/admin/events/1/games/10/live');
  await expect(page.getByRole('button', { name: '击出' })).toBeVisible();
}

async function strikeout(page) {
  const strike = page.locator('button[title="挥空（计好球）Swing & Miss"]');
  await strike.click();
  await strike.click();
  await strike.click();
  const flowBar = page.locator('.les-flow-card');
  await expect(flowBar).toBeVisible();
  // 浮层打开后 240ms 内会拦截点击（blockClickMsAfterOpen）
  await page.waitForTimeout(350);
  await flowBar.getByRole('button', { name: '挥空三振' }).click();
  await expect(flowBar).toBeHidden();
}

async function recordSingle(page) {
  await page.getByRole('button', { name: '击出' }).click();
  await page.waitForTimeout(500);
  await page.locator('.lgpm__col--bip .lgpm__cn, .lgpm__col--bip .lgpm__result', { hasText: /^滚地球$/ }).click();
  await page.waitForTimeout(500);
  await page.locator('.lgpm__col--bip .lgpm__cn, .lgpm__col--bip .lgpm__result', { hasText: /^一垒安打$/ }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: '跳过' }).first().click();
  await page.waitForTimeout(500);
}

async function acceptHalf(page) {
  const dialog = page.locator('.inning-change-dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: '接受并交换攻守' }).click();
  await expect(dialog).toBeHidden();
}

test('#389 换局摘要：安打按本半局统计（非全场累计）', async ({ page }) => {
  await setupLiveGame(page);
  const dialog = page.locator('.inning-change-dialog');

  // 第 1 局上：1 安打 + 3 三振
  await recordSingle(page);
  await strikeout(page);
  await strikeout(page);
  await strikeout(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('本半局 0 分，1 安打，对方失误 0');
  await acceptHalf(page);

  // 第 1 局下：0 安打 + 3 三振
  await strikeout(page);
  await strikeout(page);
  await strikeout(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('本半局 0 分，0 安打');
  await acceptHalf(page);

  // 第 2 局上：再 1 安打 + 3 三振 → 仍显示 1 安打（若为全场累计会是 2）
  await recordSingle(page);
  await strikeout(page);
  await strikeout(page);
  await strikeout(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('本半局 0 分，1 安打，对方失误 0');
});
