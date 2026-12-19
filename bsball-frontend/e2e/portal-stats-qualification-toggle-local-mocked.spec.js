// #763 排行榜「上榜条件」开关本地无头冒烟（mock 后端）：
//   1) 默认勾选：投球榜请求不带 applyQualification，提示条显示标准上榜条件
//   2) 取消勾选：请求带 applyQualification=false，URL 写 qual=0，未达标行显示「未达上榜条件」徽标
//   3) 深链 ?tab=pitching&qual=0：进入即未勾选，请求带 applyQualification=false
//   4) 选中位置筛选：开关置灰禁用；清空后恢复
//   5) 切换页签保持开关状态：取消后切到进攻榜请求同样带 applyQualification=false
//   6) 位置守备榜：默认 minOuts=9；取消勾选传 minOuts=0 且 URL 写 qual=0（双向链路）
//   7) 位置守备榜取消 → 切投球 → 切回：跨页签状态双向保持
//   8) 深链 ?tab=fieldingPositions&qual=0：回填未勾选且 minOuts=0
//   9) 球队 scope：位置守备榜无开关且请求保持 minOuts=9
// 运行：npx playwright test e2e/portal-stats-qualification-toggle-local-mocked.spec.js
import { test, expect } from '@playwright/test';

const TENANT = 'bs-ball';
const YEAR = new Date().getFullYear();

const events = [
  { id: 11, name: '春季联赛', season: '2026春', leagueId: 1, startDate: `${YEAR}-03-01`, endDate: `${YEAR}-05-30`, status: 'ongoing', gameMode: 'BASEBALL' }
];
const teams = [
  { id: 1, name: '甲队' },
  { id: 2, name: '乙队' }
];
const pitchingRows = [
  { playerId: 101, playerName: '王投手', teamId: 1, teamName: '甲队', position: 'P', number: '11', gp: 5, gs: 4, w: 3, l: 1, era: '2.50', ip: 18, whip: '1.05', qualified: false },
  { playerId: 102, playerName: '李先发', teamId: 2, teamName: '乙队', position: 'P', number: '22', gp: 6, gs: 6, w: 4, l: 0, era: '1.80', ip: 30, whip: '0.98', qualified: true }
];
const battingRows = [
  { playerId: 201, playerName: '张打者', teamId: 1, teamName: '甲队', position: '1B', number: '3', gp: 2, pa: 3, ab: 3, h: 1, avg: '0.333', qualified: false }
];
const positionRows = [
  { playerId: 108, playerName: '王中外', teamId: 1, teamName: '甲队', position: 'CF', gp: 5, gs: 4, inn: 3.1, po: 6, a: 1, e: 0, dp: 1, pb: 0, catcherCs: 0, catcherSb: 0, tc: 7, tcPct: '100.0%', qualified: false }
];

async function mockApi(page, captured) {
  await page.addInitScript(() => localStorage.setItem('bs-ball-locale', 'zh-CN'));
  await page.route('**/bsball-server/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace('/bsball-server', '');
    captured.push(`${request.method()} ${path}${url.search}`);
    let data = [];
    if (path === '/event/list') data = { list: events, total: events.length };
    else if (path === '/game/list') data = { list: [], total: 0 };
    else if (path === '/team/list') data = { list: teams, total: teams.length };
    else if (path === '/team/select-options') data = teams.map(({ id, name }) => ({ id, name }));
    else if (path === '/portal/settings') data = {};
    else if (path === '/region/china/groups') data = [];
    else if (path === '/stats/leaders/pitching') {
      data = { list: pitchingRows, total: pitchingRows.length, meta: { qualification: { ipPerScheduledGame: 1, maxTeamScheduledGames: 10, exampleMinIp: 10 } } };
    } else if (path === '/stats/leaders/batting') {
      data = { list: battingRows, total: battingRows.length, meta: { qualification: { paCoeff: 1.3, maxTeamScheduledGames: 10, exampleMinPa: 13 } } };
    } else if (path === '/stats/leaders/fielding-positions') {
      data = { list: positionRows, total: positionRows.length, meta: { minOuts: url.searchParams.get('minOuts') || '9' } };
    } else if (path.startsWith('/stats/')) data = { list: [], total: 0, meta: {} };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 200, data })
    });
  });
}

test('默认勾选请求不变；取消勾选后带 applyQualification=false、URL qual=0 且显示未达标徽标', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/stats`);
  await expect(page.getByText('王投手')).toBeVisible();
  const toggle = page.locator('.leader-qualification-check').first();
  await expect(toggle.locator('input')).toBeChecked();
  // a11y：开关带稳定 id/name（投球/进攻同 id，同一时间只渲染其一）
  await expect(page.locator('#leader-qualification-toggle')).toHaveCount(1);
  // 默认请求与现行为一致：不带 applyQualification
  const defaultRequests = captured.filter((e) => e.startsWith('GET /stats/leaders/pitching'));
  expect(defaultRequests.some((e) => e.includes('applyQualification'))).toBe(false);

  await toggle.click();
  await expect(page).toHaveURL(/qual=0/);
  await expect
    .poll(() => captured.some((e) => e.startsWith('GET /stats/leaders/pitching') && e.includes('applyQualification=false')))
    .toBe(true);
  await expect(page.getByText('未达上榜条件').first()).toBeVisible();
  await expect(page.getByText('排名仅供比较')).toBeVisible();
});

test('深链 qual=0 进入即未勾选，请求带 applyQualification=false', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/stats?tab=pitching&qual=0`);
  await expect(page.getByText('王投手')).toBeVisible();
  const toggle = page.locator('.leader-qualification-check').first();
  await expect(toggle.locator('input')).not.toBeChecked();
  await expect
    .poll(() => captured.some((e) => e.startsWith('GET /stats/leaders/pitching') && e.includes('applyQualification=false')))
    .toBe(true);
});

test('选中位置筛选时开关置灰；切换页签保持开关状态', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/stats`);
  await page.locator('.el-select').filter({ hasText: '按位置筛选' }).click();
  await page.getByRole('option', { name: 'P (投手)', exact: true }).click();
  const toggle = page.locator('.leader-qualification-check').first();
  await expect(toggle.locator('input')).toBeDisabled();

  // 清空位置筛选后恢复，再取消勾选并切到进攻榜：状态保持
  await page.locator('.el-select').filter({ hasText: 'P (投手)' }).locator('.el-select__clear').click();
  await expect(toggle.locator('input')).toBeEnabled();
  await toggle.click();
  await page.getByRole('tab', { name: '进攻榜' }).click();
  await expect(page.getByText('张打者')).toBeVisible();
  await expect
    .poll(() => captured.some((e) => e.startsWith('GET /stats/leaders/batting') && e.includes('applyQualification=false')))
    .toBe(true);
});

test('位置守备榜：默认 minOuts=9；取消勾选传 minOuts=0 且 URL 写 qual=0', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/stats`);
  await page.getByRole('tab', { name: '位置守备榜' }).click();
  await expect(page.getByText('王中外')).toBeVisible();
  await expect(page.getByText('至少 9 个守备出局（3 局）方可上榜')).toBeVisible();
  // a11y：开关带稳定 id/name
  await expect(page.locator('#fp-qualification-toggle')).toHaveCount(1);
  await expect
    .poll(() => captured.some((e) => e.startsWith('GET /stats/leaders/fielding-positions') && e.includes('minOuts=9')))
    .toBe(true);

  await page.locator('.portal-fp__qualify').click();
  // 取消勾选 → 父级 zq 链路写 URL qual=0，请求 minOuts=0
  await expect(page).toHaveURL(/qual=0/);
  await expect
    .poll(() => captured.some((e) => e.startsWith('GET /stats/leaders/fielding-positions') && e.includes('minOuts=0')))
    .toBe(true);
  await expect(page.getByText('未达上榜条件').first()).toBeVisible();
});

test('位置守备榜取消后切投球再切回：跨页签状态双向保持', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/stats`);
  await page.getByRole('tab', { name: '位置守备榜' }).click();
  await expect(page.getByText('王中外')).toBeVisible();
  await page.locator('.portal-fp__qualify').click();
  await expect(page).toHaveURL(/qual=0/);

  // 切到投球榜：开关仍未勾选，请求带 applyQualification=false
  await page.getByRole('tab', { name: '投球榜' }).click();
  const pitchToggle = page.locator('.leader-qualification-check').first();
  await expect(pitchToggle.locator('input')).not.toBeChecked();
  await expect
    .poll(() => captured.some((e) => e.startsWith('GET /stats/leaders/pitching') && e.includes('applyQualification=false')))
    .toBe(true);

  // 切回位置守备榜：仍为未勾选，请求 minOuts=0
  await page.getByRole('tab', { name: '位置守备榜' }).click();
  await expect(page.locator('.portal-fp__qualify input')).not.toBeChecked();
  await expect
    .poll(() => captured.some((e) => e.startsWith('GET /stats/leaders/fielding-positions') && e.includes('minOuts=0')))
    .toBe(true);
});

test('深链 qual=0 进入位置守备榜：回填未勾选且请求 minOuts=0', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/stats?tab=fieldingPositions&qual=0`);
  await expect(page.getByText('王中外')).toBeVisible();
  await expect(page.locator('.portal-fp__qualify input')).not.toBeChecked();
  await expect
    .poll(() => captured.some((e) => e.startsWith('GET /stats/leaders/fielding-positions') && e.includes('minOuts=0')))
    .toBe(true);
});

test('球队 scope：位置守备榜无开关且请求保持 minOuts=9', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/stats`);
  // el-radio-button 原始 input 被样式层覆盖，点击可见文本标签
  await page.getByText('球队数据', { exact: true }).click();
  await page.getByRole('tab', { name: '位置守备榜' }).click();
  await expect(page.getByText('王中外')).toBeVisible();
  await expect(page.locator('.portal-fp__qualify')).toHaveCount(0);
  await expect(page.getByText('至少 9 个守备出局（3 局）方可上榜')).toBeVisible();
  await expect
    .poll(() => captured.some((e) => e.startsWith('GET /stats/leaders/fielding-positions') && e.includes('minOuts=9')))
    .toBe(true);
});
