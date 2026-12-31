import { test, expect } from '@playwright/test';
// Issue #856：个人主场 MY PAGE 入口 + 自录比赛记录（新增/编辑/删除 + 页首汇总）+ 私人隔离说明。
// 运行：npx playwright test e2e/portal-my-page-local-mocked.spec.js

const TENANT = 'bs-ball';
const RECORD_ITEM_RE = /^\/account\/clubhouse\/my-page\/records\/\d+$/;

function dashboard() {
  return {
    player: {
      id: 10, name: '陈一', nameEn: 'CHEN YI', number: '27', positions: ['CF'],
      throwHand: '右投', batHand: '右打', intro: '本地冒烟球员', height: 178, weight: 75, claimed: true
    },
    teams: [
      {
        id: 1, name: '广州猎豹', shortName: '猎豹', logo: '', events: [],
        primaryEventId: null, primaryEventName: '', standing: {}
      }
    ],
    scope: {
      teamId: null, teamName: '全部球队', leagueId: null, leagueName: null, eventId: null, eventName: '生涯',
      eventCount: 0, gameMode: 'BASEBALL', teamAll: true, leagueAll: true, career: true
    },
    events: [],
    gameModes: ['BASEBALL'],
    config: {
      version: 4,
      layout: 'v4-board',
      modules: [
        { key: 'quickLinks', enabled: true, x: 0, y: 0, width: 400, height: 220 }
      ],
      milestones: { metricKeys: [] },
      performance: { metricKey: 'batting.avg', viz: 'line' },
      ranks: [],
      share: { enabled: false }
    },
    stats: { batting: {}, pitching: {}, fielding: {} },
    catalog: [],
    moduleCatalog: [
      { key: 'quickLinks', label: '快捷入口', defaultWidth: 400, defaultHeight: 220, minWidth: 300, minHeight: 160, maxWidth: 1216, maxHeight: 1600 }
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

async function mockMyPage(page) {
  const state = { records: [], posts: [], puts: [], deletes: [], nextId: 1 };
  await page.addInitScript(() => {
    localStorage.setItem('bs-ball-locale', 'zh-CN');
    localStorage.setItem('admin_token::bs-ball', 'local-e2e-token');
    localStorage.setItem('admin_user::bs-ball', JSON.stringify({
      id: 1, tenantCode: 'bs-ball', superAdmin: false, username: 'local-e2e'
    }));
  });
  await page.route('**/bsball-server/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace('/bsball-server', '');
    const method = request.method();
    let body = { code: 200, data: [] };
    if (path === '/portal/settings') {
      body = { code: 200, data: {} };
    } else if (path === '/account/clubhouse') {
      body = { code: 200, data: dashboard() };
    } else if (path === '/account/clubhouse/my-page/records' && method === 'GET') {
      body = {
        code: 200,
        data: { player: { id: 10, name: '陈一', number: '27' }, records: state.records }
      };
    } else if (path === '/account/clubhouse/my-page/records' && method === 'POST') {
      const payload = request.postDataJSON();
      state.posts.push(payload);
      const record = { id: state.nextId++, ...payload, createdAt: '2026-12-27T10:00:00', updatedAt: '2026-12-27T10:00:00' };
      state.records = [record, ...state.records];
      body = { code: 200, data: record };
    } else if (RECORD_ITEM_RE.test(path) && method === 'PUT') {
      const id = Number(path.split('/').pop());
      const payload = request.postDataJSON();
      state.puts.push({ id, payload });
      state.records = state.records.map((item) => (item.id === id ? { ...item, ...payload } : item));
      body = { code: 200, data: state.records.find((item) => item.id === id) };
    } else if (RECORD_ITEM_RE.test(path) && method === 'DELETE') {
      const id = Number(path.split('/').pop());
      state.deletes.push(id);
      state.records = state.records.filter((item) => item.id !== id);
      body = { code: 200, data: {} };
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  return state;
}

function numberField(dialog, key) {
  return dialog.locator(`[data-testid="mp-field-${key}"] input, input[data-testid="mp-field-${key}"]`).first();
}

async function setNumber(dialog, key, value) {
  const input = numberField(dialog, key);
  await input.fill(String(value));
  await input.press('Tab');
}

test('我的主场入口进入 MY PAGE，可新增/编辑/删除自录比赛并实时汇总', async ({ page }) => {
  const state = await mockMyPage(page);
  await page.goto(`/bs-ball/${TENANT}/me`);

  // 入口：顶部操作栏 + 快捷链接模块
  const headerEntry = page.locator('.page-actions .my-page-entry');
  await expect(headerEntry).toBeVisible({ timeout: 20000 });
  await expect(headerEntry).toContainText('My Page');
  const shortcut = page.locator('[data-module-key="quickLinks"] .shortcut').filter({ hasText: 'My Page' });
  await expect(shortcut).toBeVisible();

  // 点击快捷链接进入 MY PAGE
  await shortcut.click();
  await expect(page).toHaveURL(new RegExp(`/bs-ball/${TENANT}/my-page$`));
  await expect(page.locator('.my-team-hero__title')).toHaveText('MY PAGE');
  await expect(page.locator('[data-testid="mp-player-chip"]')).toContainText('#27');
  await expect(page.locator('[data-testid="mp-player-chip"]')).toContainText('陈一');
  await expect(page.locator('[data-testid="mp-private-note"]')).toContainText('官方比赛数据完全隔离');
  await expect(page.locator('[data-testid="mp-empty"]')).toBeVisible();

  // 新增记录
  await page.locator('[data-testid="mp-add"]').click();
  const dialog = page.locator('.el-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.el-dialog__title')).toContainText('新增比赛记录');
  const gameday = dialog.getByRole('combobox', { name: /比赛日期/ });
  await expect(gameday).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
  await dialog.getByRole('textbox', { name: '对手', exact: true }).fill('广州猎豹');
  await dialog.getByRole('textbox', { name: '比分/结果', exact: true }).fill('8:5 胜');
  await dialog.getByRole('textbox', { name: /^备注/ }).fill('发挥不错');

  await setNumber(dialog, 'pa', 4);
  await setNumber(dialog, 'ab', 3);
  await setNumber(dialog, 'h', 2);
  await expect(dialog.locator('[data-testid="mp-rates-batting"]')).toContainText('AVG 0.667');

  await dialog.locator('.el-tabs__item').filter({ hasText: '投手数据' }).click();
  await expect(dialog.locator('.el-tabs__item').filter({ hasText: '投手数据' })).toHaveClass(/is-active/);
  await setNumber(dialog, 'ip', '6.0');
  await setNumber(dialog, 'er', 2);
  await setNumber(dialog, 'pitchH', 5);
  await setNumber(dialog, 'pitchBb', 1);
  await setNumber(dialog, 'pitchBf', 24);
  await expect(dialog.locator('[data-testid="mp-rates-pitching"]')).toContainText('ERA 3.00');
  // PA 与 BF 双向同步
  await expect(numberField(dialog, 'pitchPa')).toHaveValue('24');

  await dialog.locator('.el-tabs__item').filter({ hasText: '守备数据' }).click();
  await setNumber(dialog, 'po', 3);
  await setNumber(dialog, 'a', 1);
  await setNumber(dialog, 'e', 1);
  await expect(dialog.locator('[data-testid="mp-rates-fielding"]')).toContainText('FPCT 0.800');

  await dialog.locator('[data-testid="mp-save"]').click();
  await expect(dialog).toBeHidden();
  expect(state.posts.length).toBe(1);
  expect(state.posts[0].opponent).toBe('广州猎豹');
  expect(state.posts[0].score).toBe('8:5 胜');
  expect(state.posts[0].remark).toBe('发挥不错');
  expect(state.posts[0].stats).toMatchObject({
    pa: 4, ab: 3, h: 2, ip: 6, er: 2, pitchH: 5, pitchBb: 1, pitchBf: 24, pitchPa: 24,
    pitchAb: 23, po: 3, a: 1, e: 1
  });
  expect(state.posts[0].stats.w).toBe(0);

  const table = page.locator('[data-testid="mp-table"]');
  await expect(table).toContainText('广州猎豹');
  await expect(table).toContainText('8:5 胜');
  await expect(table).toContainText('2-3');
  await expect(table).toContainText('AVG 0.667');
  await expect(page.locator('[data-testid="mp-games-count"]')).toHaveText('1');
  await expect(page.locator('[data-testid="mp-summary-batting"]')).toContainText('AVG');
  await expect(page.locator('[data-testid="mp-summary-pitching"]')).toContainText('ERA');
  await expect(page.locator('[data-testid="mp-summary-fielding"]')).toContainText('FPCT');

  // 编辑记录
  await table.locator('[data-testid="mp-edit"]').first().click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.el-dialog__title')).toContainText('编辑比赛记录');
  await expect(numberField(dialog, 'pa')).toHaveValue('4');
  await dialog.getByRole('textbox', { name: '比分/结果', exact: true }).fill('9:5 胜');
  await dialog.locator('[data-testid="mp-save"]').click();
  await expect(dialog).toBeHidden();
  expect(state.puts.length).toBe(1);
  expect(state.puts[0].payload.score).toBe('9:5 胜');
  await expect(table).toContainText('9:5 胜');

  // 删除记录
  await table.locator('[data-testid="mp-delete"]').first().click();
  const messageBox = page.locator('.el-message-box');
  await expect(messageBox).toBeVisible();
  await messageBox.getByRole('button', { name: '删除' }).click();
  await expect(messageBox).toBeHidden();
  expect(state.deletes).toEqual([1]);
  await expect(page.locator('[data-testid="mp-empty"]')).toBeVisible();
  await expect(page.locator('[data-testid="mp-games-count"]')).toHaveText('0');
});

test('页头 My Page 入口跳转 MY PAGE', async ({ page }) => {
  await mockMyPage(page);
  await page.goto(`/bs-ball/${TENANT}/me`);
  const headerEntry = page.locator('.page-actions .my-page-entry');
  await expect(headerEntry).toBeVisible({ timeout: 20000 });
  await headerEntry.click();
  await expect(page).toHaveURL(new RegExp(`/bs-ball/${TENANT}/my-page$`));
  await expect(page.locator('[data-testid="mp-add"]')).toBeVisible({ timeout: 10000 });
});
