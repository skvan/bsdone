// Issue #751 P2 门户分区态本地无头冒烟（mock 后端 + mock 地图 GeoJSON）：
//   1) 分区页地图成功：全区 + 七大区按钮 + 选区停留 + localStorage 持久化 + 入口卡带 region
//   2) 分区页地图失败：降级文案 + 七区按钮仍可选
//   3) 列表/统计接线：/teams、/events、/stats、/star-players 请求带 region=SOUTH；清除后不带
//   4) 联盟（P3 起）：与球队页同口径按区请求——选华南回 coalesce(province,city) 前缀命中 44/45/46 的联盟
//      （评审 Nit 1：含仅市码 cityAdcode=450300 南宁无省码的 city 回退分支），点全区回退 6 联盟齐全；
//      自由球员：仍不随大区筛选，仅提示条
//   5) 详情页不受全局大区影响（event 详情 game/list 不带 region）
//   6) 评审 Major 1：赛事页/首页球队区块展示大区作用域指示，清除后回退全量且请求不再带 region
//   7) 评审 M4：统计页切换大区只发一轮请求（不再被路由 watcher 重复触发）
//   8) 评审 N1：分区页点击清除后仍停留在分区页（落点不跳走）
//   9) 评审 M1 回归：赛事页加载进行中清除大区不被丢弃，最终列表回退全量
//   10) 任务26：首页球队区块头部左侧「分区选择」入口可见，点击回到分区页（/:tenantCode/region）
// 运行：npx playwright test e2e/portal-region-select-local-mocked.spec.js
import { test, expect } from '@playwright/test';

const TENANT = 'bs-ball';
const YEAR = new Date().getFullYear();

const regionGroups = [
  { code: 'NORTH', name: '华北', provinceAdcodes: ['110000', '120000', '130000'] },
  { code: 'NORTHEAST', name: '东北', provinceAdcodes: ['210000', '220000', '230000'] },
  { code: 'EAST', name: '华东', provinceAdcodes: ['310000', '320000', '330000'] },
  { code: 'CENTRAL', name: '华中', provinceAdcodes: ['410000', '420000', '430000'] },
  { code: 'SOUTH', name: '华南', provinceAdcodes: ['440000', '450000', '460000'] },
  { code: 'SOUTHWEST', name: '西南', provinceAdcodes: ['500000', '510000'] },
  { code: 'NORTHWEST', name: '西北', provinceAdcodes: ['610000', '620000'] }
];
const provinces = [{ adcode: '440000', name: '广东省', level: 1 }];

const events = [
  { id: 11, name: '春季联赛', season: '2026春', startDate: `${YEAR}-03-01`, endDate: `${YEAR}-05-30`, status: 'ongoing', gameMode: 'BASEBALL' },
  { id: 12, name: '秋季联赛', season: '2026秋', startDate: `${YEAR}-09-01`, endDate: `${YEAR}-11-30`, status: 'draft', gameMode: 'BASEBALL' }
];
const games = [
  { id: 101, eventId: 11, homeTeamId: 1, awayTeamId: 2, homeScore: 3, awayScore: 2, status: 'final', gameday: `${YEAR}-03-10 10:00` }
];
const teams = [
  { id: 1, name: '甲队', city: '广州' },
  { id: 2, name: '乙队', city: '深圳' }
];
const freeAgents = [{ id: 21, name: '自由人甲', positions: ['P'], avatar: '' }];
// P3：联盟按区过滤 mock——华南命中 3 个：441/442 省码 44 前缀，450 仅市码 450300（无省码，走 city 回退，
//     评审 Nit 1）；其余 3 个属其他大区；全区返回全部 6 个
const leagues = [
  { id: 441, name: '广东棒球联盟', nameEn: 'GD League', description: '华南·广东', provinceAdcode: '440000' },
  { id: 442, name: '深圳棒球联盟', nameEn: 'SZ League', description: '华南·深圳', provinceAdcode: '440000', cityAdcode: '440300' },
  { id: 450, name: '南宁棒球联盟', nameEn: 'NN League', description: '华南·南宁（仅市码，无省码）', cityAdcode: '450300' },
  { id: 110, name: '北京棒球联盟', nameEn: 'BJ League', description: '华北·北京', provinceAdcode: '110000' },
  { id: 310, name: '上海棒球联盟', nameEn: 'SH League', description: '华东·上海', provinceAdcode: '310000' },
  { id: 510, name: '四川棒球联盟', nameEn: 'SC League', description: '西南·四川', provinceAdcode: '510000' }
];

// 最小可用 GeoJSON：广东省（adcode 440000）+ 香港（810000，可选、归华南）
const geoJson = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { adcode: 440000, name: '广东省' },
      geometry: { type: 'Polygon', coordinates: [[[113, 23], [114, 23], [114, 24], [113, 24], [113, 23]]] }
    },
    {
      type: 'Feature',
      properties: { adcode: 810000, name: '香港特别行政区' },
      geometry: { type: 'Polygon', coordinates: [[[114, 22], [115, 22], [115, 23], [114, 23], [114, 22]]] }
    }
  ]
};

async function mockApi(page, captured) {
  await page.addInitScript(() => localStorage.setItem('bs-ball-locale', 'zh-CN'));
  await page.route('**/bsball-server/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace('/bsball-server', '');
    captured.push(`${request.method()} ${path}${url.search}`);
    let data = [];
    if (path === '/portal/settings') data = {};
    else if (path === '/region/china/groups') data = regionGroups;
    else if (path === '/region/china/children') data = provinces;
    else if (path === '/event/list') data = { list: events, total: events.length };
    else if (path === '/event/11') data = events[0];
    else if (path === '/event/11/tournament') data = null;
    else if (path === '/game/list') data = { list: games, total: games.length };
    else if (path === '/team/list') data = { list: teams, total: teams.length };
    else if (path === '/team/select-options') data = teams.map(({ id, name }) => ({ id, name }));
    else if (path === '/team/1') data = teams[0];
    else if (path === '/player/list') {
      data = url.searchParams.get('teamId') === '0'
        ? { list: freeAgents, total: freeAgents.length }
        : { list: [], total: 0 };
    } else if (path === '/league/list') {
      // P3：按 region 参数区分返回——SOUTH 与后端同口径：substring(coalesce(province,city),1,2)
      // 落在大区两位前缀集合（44/45/46）；450 无省码 → coalesce 回退市码 45 命中（评审 Nit 1）
      const region = url.searchParams.get('region');
      const regionKeyOf = (l) => String(l.provinceAdcode || l.cityAdcode || '');
      const southPrefixes = (regionGroups.find((g) => g.code === 'SOUTH')?.provinceAdcodes ?? [])
        .map((adcode) => adcode.slice(0, 2));
      const list = region === 'SOUTH'
        ? leagues.filter((l) => southPrefixes.some((prefix) => regionKeyOf(l).startsWith(prefix)))
        : leagues;
      data = { list, total: list.length };
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 200, data })
    });
  });
}

function entries(captured, prefix) {
  return captured.filter((entry) => entry.startsWith(prefix));
}

async function pollEntry(captured, prefix, predicate) {
  await expect.poll(() => entries(captured, prefix).some(predicate), { timeout: 15000 }).toBe(true);
  return entries(captured, prefix);
}

test('分区页：地图成功不降级；选华南停留本页、持久化并给出带 region 的入口卡', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);
  await page.route('**/geo/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(geoJson) })
  );

  await page.goto(`/bs-ball/${TENANT}/region`);
  await expect(page.getByRole('heading', { name: '按大区浏览' })).toBeVisible();
  await expect(page).toHaveTitle(/数据分区/);
  // 全区 + 七区按钮始终存在（地图是增强）
  await expect(page.locator('.bs-region-btn')).toHaveCount(8);
  // 默认六角视图渲染成功（纯 SVG，不依赖 GeoJSON）
  await expect(page.locator('.bs-region-map--tile.is-ready')).toBeVisible({ timeout: 20000 });
  // 切到实景：ECharts 地图渲染成功（未降级）
  await page.locator('.bs-region-viewswitch__btn[data-view="real"]').click();
  await expect(page.locator('.bs-region-map.is-ready')).toBeVisible({ timeout: 20000 });
  await expect(page.getByText('地图资源暂不可用')).toHaveCount(0);

  await page.locator('.bs-region-btn[data-region="SOUTH"]').click();
  await expect(page).toHaveURL(/region=SOUTH/);
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('华南');
  await expect(page.locator('[data-testid="region-entries"]')).toBeVisible();

  // 省份下钻：华南 → 广东省
  await expect(page.locator('.bs-region-provinces')).toBeVisible();
  await page.locator('[data-province="440000"]').click();
  await expect(page).toHaveURL(/provinceAdcode=440000/);

  // 持久化（Welcome 入口默认值）
  const stored = await page.evaluate(() => localStorage.getItem('bs-ball-portal-region'));
  expect(JSON.parse(stored)).toMatchObject({ region: 'SOUTH', provinceAdcode: '440000' });

  // 入口卡：5 张卡统一携带当前大区/省份（联盟虽跨区，但落地页需要 URL 中的 region 才能显示提示条）
  for (const entryKey of ['events', 'teams', 'leagues', 'stats', 'star-players']) {
    const href = await page.locator(`[data-entry="${entryKey}"]`).getAttribute('href');
    expect(href, `${entryKey} 入口卡应带 region`).toContain('region=SOUTH');
    expect(href, `${entryKey} 入口卡应带 provinceAdcode`).toContain('provinceAdcode=440000');
  }

  // 回到分区页（无 URL 参数）→ 读取持久化默认值
  await page.goto(`/bs-ball/${TENANT}/region`);
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('华南');
});

test('分区页：点击清除后仍停留在分区页（落点不跳走）', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/region?region=SOUTH`);
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('华南');
  await expect(page.locator('[data-testid="region-entries"]')).toBeVisible();

  // 清除：只去掉 URL 上的 region/provinceAdcode，不改变落点
  await page.locator('[data-testid="region-clear"]').click();
  await expect(page).toHaveURL(new RegExp(`/${TENANT}/region$`));
  expect(new URL(page.url()).pathname).toBe(`/bs-ball/${TENANT}/region`);
  await expect(page.getByRole('heading', { name: '按大区浏览' })).toBeVisible();
  await expect(page.locator('.bs-region-btn')).toHaveCount(8);
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('全部大区');
  // 全部大区也展示 5 张入口卡（链接不带 region）；清除按钮与数据缺口提示只在下钻时出现
  await expect(page.locator('[data-testid="region-entries"]')).toBeVisible();
  await expect(page.locator('[data-entry]')).toHaveCount(5);
  await expect(page.locator('[data-testid="region-clear"]')).toHaveCount(0);

  // 任务22：清除 = 未选取态 —— 8 个分区按钮全部未按下
  await expect(page.locator('.bs-region-btn[aria-pressed="true"]')).toHaveCount(0);

  // 清除后仍可继续在本页选大区
  await page.locator('.bs-region-btn[data-region="EAST"]').click();
  await expect(page).toHaveURL(/region=EAST/);
  expect(new URL(page.url()).pathname).toBe(`/bs-ball/${TENANT}/region`);
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('华东');
  await expect(page.locator('[data-testid="region-entries"]')).toBeVisible();
});

test('全区按钮：从华南（含省份下钻）点全区后回到未筛选态，入口链接不带 region', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/region?region=SOUTH&provinceAdcode=440000`);
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('华南');
  const allBtn = page.locator('.bs-region-btn[data-region="ALL"]');
  await expect(allBtn).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.bs-region-btn[data-region="SOUTH"]')).toHaveAttribute('aria-pressed', 'true');

  await allBtn.click();
  await expect(page).toHaveURL(new RegExp(`/${TENANT}/region$`));
  expect(new URL(page.url()).pathname).toBe(`/bs-ball/${TENANT}/region`);
  expect(new URL(page.url()).search).toBe('');
  await expect(allBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.bs-region-btn[data-region="SOUTH"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('全部大区');
  await expect(page.locator('.bs-region-btn')).toHaveCount(8);
  await expect(page.locator('[data-entry]')).toHaveCount(5);
  for (const entryKey of ['events', 'teams', 'leagues', 'stats', 'star-players']) {
    const href = await page.locator(`[data-entry="${entryKey}"]`).getAttribute('href');
    expect(href, `${entryKey} 入口卡不应带 region`).not.toContain('region=');
    expect(href, `${entryKey} 入口卡不应带 provinceAdcode`).not.toContain('provinceAdcode');
  }
  await expect(page.locator('[data-testid="region-clear"]')).toHaveCount(0);
});

test('联盟页按大区请求：华南回 coalesce 前缀命中联盟（含仅市码回退），点全区回退 6 联盟齐全', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  // 分区页选华南 → 联盟入口卡携带 region=SOUTH → 落地按区请求
  await page.goto(`/bs-ball/${TENANT}/region`);
  await page.locator('.bs-region-btn[data-region="SOUTH"]').click();
  await expect(page).toHaveURL(/region=SOUTH/);
  await page.locator('[data-entry="leagues"]').click();
  await expect(page).toHaveURL(new RegExp(`/${TENANT}/leagues\\?region=SOUTH`));

  // 已选大区 → 只读指示条（indicator），请求带 region=SOUTH，只渲染前缀命中联盟
  const scope = page.getByTestId('region-scope');
  await expect(scope).toBeVisible();
  await expect(page.getByTestId('region-scope-value')).toHaveText('华南');
  await expect(scope).toContainText('联盟列表已按所选大区筛选');
  const southCalls = await pollEntry(captured, 'GET /league/list', (entry) => entry.includes('region=SOUTH'));
  expect(southCalls.length).toBeGreaterThan(0);
  await expect(page.locator('.league-card')).toHaveCount(3);
  await expect(page.getByText('广东棒球联盟')).toBeVisible();
  // 评审 Nit 1：仅市码联盟（无省码）经 coalesce 回退市码 45 前缀命中华南
  await expect(page.getByText('南宁棒球联盟')).toBeVisible();
  await expect(page.getByText('北京棒球联盟')).toHaveCount(0);

  // 点全区（指示条清除）→ URL 无 region、重取全量 6 联盟、指示条消失
  const beforeClear = entries(captured, 'GET /league/list').length;
  await page.getByTestId('region-scope-clear').click();
  await expect(page).not.toHaveURL(/region=/);
  await expect(page.getByTestId('region-scope')).toHaveCount(0);
  await expect.poll(() => entries(captured, 'GET /league/list').length, { timeout: 15000 }).toBeGreaterThan(beforeClear);
  expect(entries(captured, 'GET /league/list').at(-1)).not.toContain('region=');
  await expect(page.locator('.league-card')).toHaveCount(6);
});

test('全部大区：分区页展示 5 张全区入口卡（不带 region）；直访联盟页无指示条且请求不带 region', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/region`);
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('全部大区');
  // 全部大区也展示 5 张入口卡，链接不带 region/provinceAdcode
  await expect(page.locator('[data-testid="region-entries"]')).toBeVisible();
  await expect(page.locator('[data-entry]')).toHaveCount(5);
  for (const entryKey of ['events', 'teams', 'leagues', 'stats', 'star-players']) {
    const href = await page.locator(`[data-entry="${entryKey}"]`).getAttribute('href');
    expect(href, `${entryKey} 入口卡不应带 region`).not.toContain('region=');
    expect(href, `${entryKey} 入口卡不应带 provinceAdcode`).not.toContain('provinceAdcode');
  }
  await expect(page.locator('[data-testid="region-clear"]')).toHaveCount(0);
  await expect(page.locator('.bs-region-gap')).toHaveCount(0);

  // 直访联盟页（无 region）→ 无指示条，请求不带 region，6 联盟齐全
  await page.goto(`/bs-ball/${TENANT}/leagues`);
  await expect(page.getByTestId('region-scope')).toHaveCount(0);
  const leagueCalls = await pollEntry(captured, 'GET /league/list', () => true);
  expect(leagueCalls.every((entry) => !entry.includes('region='))).toBe(true);
  await expect(page.locator('.league-card')).toHaveCount(6);
});

test('分区页：实景地图失败时降级为提示文案，七区按钮仍可选择', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);
  await page.route('**/geo/**', (route) => route.fulfill({ status: 404, contentType: 'text/plain', body: 'not found' }));

  await page.goto(`/bs-ball/${TENANT}/region`);
  // 默认六角视图不依赖 GeoJSON，仍然可用
  await expect(page.locator('.bs-region-map--tile.is-ready')).toBeVisible({ timeout: 20000 });
  // 只有切到实景才会因 geo 404 降级
  await page.locator('.bs-region-viewswitch__btn[data-view="real"]').click();
  await expect(page.locator('.bs-region-map__fallback')).toContainText('地图资源暂不可用', { timeout: 20000 });
  await expect(page.locator('.bs-region-btn')).toHaveCount(8);

  await page.locator('.bs-region-btn[data-region="EAST"]').click();
  await expect(page).toHaveURL(/region=EAST/);
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('华东');
  await expect(page.locator('[data-testid="region-entries"]')).toBeVisible();
});

test('分区页：默认六角视图可点选大区，视图可切换并持久化', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);
  await page.route('**/geo/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(geoJson) })
  );

  await page.goto(`/bs-ball/${TENANT}/region`);
  // 默认六角：34 格（含港澳台），纯 SVG；每省一条 path，5 小省另有外置放大块
  await expect(page.locator('.bs-region-map--tile.is-ready')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.bs-region-tile')).toHaveCount(34);
  await expect(page.locator('.bs-region-tile__shape')).toHaveCount(34);
  await expect(page.locator('.bs-region-tile__enlarged')).toHaveCount(5);
  // 引线在独立 overlay 层：不属于任何省 g
  await expect(page.locator('.bs-region-tile__leader')).toHaveCount(5);
  await expect(page.locator('.bs-region-tile__leaders .bs-region-tile')).toHaveCount(0);
  await expect(page.locator('.bs-region-viewswitch__btn[data-view="tile"]')).toHaveAttribute('aria-pressed', 'true');

  // 任务22+32：初始态=未选取 —— 34 省各自省色全亮（0 dim）、无选中，8 个按钮全部未按下
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);
  await expect(page.locator('.bs-region-btn[aria-pressed="true"]')).toHaveCount(0);

  // 点上海（外置放大块可点）：华东 7 省（沪苏浙皖闽赣鲁）选中，其余 27 省保持原色全亮不压暗
  await page.locator('.bs-region-tile[data-tile="310000"] .bs-region-tile__enlarged').click();
  await expect(page).toHaveURL(/region=EAST/);
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('华东');
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(7);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);

  // 港澳台可选化（反馈 6）：香港→华南；台湾→全区（全区=清掉 URL 的 region 参数，同「全区按钮」）
  await expect(page.locator('.bs-region-tile[data-tile="810000"]')).toHaveAttribute('role', 'button');
  await page.locator('.bs-region-tile[data-tile="810000"] .bs-region-tile__enlarged').click();
  await expect(page).toHaveURL(/region=SOUTH/);
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('华南');
  // 七区选中语义（华南 = 粤桂琼港澳 5 省亮，其余保持原色全亮不压暗）
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(5);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);
  await page.locator('.bs-region-tile[data-tile="710000"] .bs-region-tile__shape').click();
  await expect(page).toHaveURL(new RegExp(`/${TENANT}/region$`));
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('全部大区');
  // 台湾点击=选中全区：34 省全部亮起、无暗化，全区键按下
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(34);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);
  await expect(page.locator('.bs-region-btn[data-region="ALL"]')).toHaveAttribute('aria-pressed', 'true');

  // 任务22：再点台湾（已选中 ALL）→ 取消回未选取全亮态、全区键熄灭
  await page.locator('.bs-region-tile[data-tile="710000"] .bs-region-tile__shape').click();
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);
  await expect(page.locator('.bs-region-btn[aria-pressed="true"]')).toHaveCount(0);

  // 切到实景：六角卸载、ECharts 就绪、偏好写入 localStorage
  await page.locator('.bs-region-viewswitch__btn[data-view="real"]').click();
  await expect(page.locator('.bs-region-map.is-ready')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.bs-region-map--tile')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('bs-ball-portal-region-view'))).toBe('real');

  // 重进仍保持实景
  await page.goto(`/bs-ball/${TENANT}/region`);
  await expect(page.locator('.bs-region-viewswitch__btn[data-view="real"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.bs-region-map.is-ready')).toBeVisible({ timeout: 20000 });
});

test('分区页：再点同一分区取消选取回未选取态；hex 省界 outline 层齐备；hover 加深黑字', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);
  await page.route('**/geo/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(geoJson) })
  );

  await page.goto(`/bs-ball/${TENANT}/region`);
  await expect(page.locator('.bs-region-map--tile.is-ready')).toBeVisible({ timeout: 20000 });
  // 反馈 1/5：hex 每省 outline 轮廓层齐备（省界描边不描内部六角线）
  await expect(page.locator('.bs-region-tile__outline')).toHaveCount(34);

  // hover 加深黑字（#751 任务 #31）：省块加深（--bs-map-hover-filter 亮色档 brightness(0.82)）
  // + 省名变黑（--bs-map-label-hover）
  const jsTile = page.locator('.bs-region-tile[data-tile="320000"]');
  await jsTile.hover();
  await expect(jsTile.locator('.bs-region-tile__shape')).toHaveCSS('filter', 'brightness(0.82)');
  await expect(jsTile.locator('.bs-region-tile__label')).toHaveCSS('fill', 'rgb(0, 0, 0)');

  // 反馈 3：点上海 → 华东选中（浮上 7 省 / 其余 27 省全亮不压暗）；再点上海 → 取消选取回未选取态
  await page.locator('.bs-region-tile[data-tile="310000"] .bs-region-tile__enlarged').click();
  await expect(page).toHaveURL(/region=EAST/);
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(7);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-lifted')).toHaveCount(7);
  await page.locator('.bs-region-tile[data-tile="310000"] .bs-region-tile__enlarged').click();
  await expect(page).toHaveURL(new RegExp(`/${TENANT}/region$`));
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('全部大区');
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-lifted')).toHaveCount(0);

  // 分区按钮同样支持再点取消：点华东 → 再点华东 → 回未选取态
  await page.locator('.bs-region-btn[data-region="EAST"]').click();
  await expect(page).toHaveURL(/region=EAST/);
  await expect(page.locator('.bs-region-tile.is-lifted')).toHaveCount(7);
  await page.locator('.bs-region-btn[data-region="EAST"]').click();
  await expect(page).toHaveURL(new RegExp(`/${TENANT}/region$`));
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('全部大区');
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-lifted')).toHaveCount(0);
});

test('分区页：任务22 选取语义 —— 未选取初始态、华东/全区/台湾/港澳往返、恢复路径', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);
  await page.route('**/geo/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(geoJson) })
  );

  await page.goto(`/bs-ball/${TENANT}/region`);
  await expect(page.locator('.bs-region-map--tile.is-ready')).toBeVisible({ timeout: 20000 });

  // 初始态=未选取：0 亮 / 34 全亮（0 dim）/ 0 浮上 / 8 键全未按下 / hero 文案按数据口径
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-lifted')).toHaveCount(0);
  await expect(page.locator('.bs-region-btn[aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('全部大区');

  // 点华东按钮 → 华东选中：7 亮 / 27 省全亮（0 dim）/ 7 浮上 / EAST 按下 / URL ?region=EAST
  await page.locator('.bs-region-btn[data-region="EAST"]').click();
  await expect(page).toHaveURL(/region=EAST/);
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(7);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-lifted')).toHaveCount(7);
  await expect(page.locator('.bs-region-btn[data-region="EAST"]')).toHaveAttribute('aria-pressed', 'true');

  // 再点华东 → 取消选取：0 亮 / 34 全亮 / 无按下 / URL 清参数
  await page.locator('.bs-region-btn[data-region="EAST"]').click();
  await expect(page).toHaveURL(new RegExp(`/${TENANT}/region$`));
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-lifted')).toHaveCount(0);
  await expect(page.locator('.bs-region-btn[aria-pressed="true"]')).toHaveCount(0);

  // 点全区按钮 → 选中 ALL：34 亮 / ALL 按下 / URL 无 region（数据口径=不过滤）
  await page.locator('.bs-region-btn[data-region="ALL"]').click();
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(34);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);
  await expect(page.locator('.bs-region-btn[data-region="ALL"]')).toHaveAttribute('aria-pressed', 'true');
  expect(new URL(page.url()).search).not.toContain('region=');

  // 再点全区按钮 → 取消：回全亮 / ALL 熄灭
  await page.locator('.bs-region-btn[data-region="ALL"]').click();
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);
  await expect(page.locator('.bs-region-btn[aria-pressed="true"]')).toHaveCount(0);

  // 港澳往返：点香港 → 华南 5 亮 / SOUTH 按下；再点香港 → 取消回全亮
  await page.locator('.bs-region-tile[data-tile="810000"] .bs-region-tile__enlarged').click();
  await expect(page).toHaveURL(/region=SOUTH/);
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(5);
  await expect(page.locator('.bs-region-btn[data-region="SOUTH"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.bs-region-tile[data-tile="810000"] .bs-region-tile__enlarged').click();
  await expect(page).toHaveURL(new RegExp(`/${TENANT}/region$`));
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);

  // 台湾往返：点台湾 → 选中 ALL（34 亮 / ALL 按下）；再点台湾 → 取消（回全亮）
  await page.locator('.bs-region-tile[data-tile="710000"] .bs-region-tile__shape').click();
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(34);
  await expect(page.locator('.bs-region-btn[data-region="ALL"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.bs-region-tile[data-tile="710000"] .bs-region-tile__shape').click();
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);

  // localStorage 恢复：选中 ALL 后重进（URL 无参数）→ 仍为全区亮起
  await page.locator('.bs-region-btn[data-region="ALL"]').click();
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(34);
  await page.goto(`/bs-ball/${TENANT}/region`);
  await expect(page.locator('.bs-region-map--tile.is-ready')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(34);
  await expect(page.locator('.bs-region-btn[data-region="ALL"]')).toHaveAttribute('aria-pressed', 'true');

  // 取消后重进 → 未选取态（取消态不写 selectedRegion 字段，按 region=ALL 反推未选取）
  await page.locator('.bs-region-btn[data-region="ALL"]').click();
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(0);
  await page.goto(`/bs-ball/${TENANT}/region`);
  await expect(page.locator('.bs-region-map--tile.is-ready')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);

  // 恢复路径：带 ?region=EAST 直进 → 华东选中态恢复（7 亮 / 27 省全亮 / EAST 按下）
  await page.goto(`/bs-ball/${TENANT}/region?region=EAST`);
  await expect(page.locator('.bs-region-map--tile.is-ready')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(7);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);
  await expect(page.locator('.bs-region-btn[data-region="EAST"]')).toHaveAttribute('aria-pressed', 'true');
});

test('分区页：tile 视图内子切换（蜂巢六角 ↔ 块状拼接）保持 34 省可点与选中态并持久化', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);
  await page.route('**/geo/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(geoJson) })
  );

  await page.goto(`/bs-ball/${TENANT}/region`);
  await expect(page.locator('.bs-region-map--tile.is-ready')).toBeVisible({ timeout: 20000 });
  // 默认形态 = 六角蜂巢
  await expect(page.locator('.bs-region-styleswitch__btn[data-style="hex"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.bs-region-styleswitch__btn[data-style="block"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.bs-region-tile')).toHaveCount(34);

  // 切到块状拼接：34 省仍齐、放大块与引线仍在、未选取态保留（任务22+32：0 亮 / 34 全亮 0 dim）
  await page.locator('.bs-region-styleswitch__btn[data-style="block"]').click();
  await expect(page.locator('.bs-region-styleswitch__btn[data-style="block"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.bs-region-tile')).toHaveCount(34);
  await expect(page.locator('.bs-region-tile__shape')).toHaveCount(34);
  await expect(page.locator('.bs-region-tile__enlarged')).toHaveCount(5);
  await expect(page.locator('.bs-region-tile__leader')).toHaveCount(5);
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('bs-ball-portal-region-style'))).toBe('block');

  // 块状形态可点：点香港放大块 → 华南（5 省亮 / 29 省全亮不压暗）
  await page.locator('.bs-region-tile[data-tile="810000"] .bs-region-tile__enlarged').click();
  await expect(page).toHaveURL(/region=SOUTH/);
  await expect(page.locator('[data-testid="region-current"]')).toHaveText('华南');
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(5);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);

  // 切回六角：选中态不丢（仍为华南 5 / 0 dim）
  await page.locator('.bs-region-styleswitch__btn[data-style="hex"]').click();
  await expect(page.locator('.bs-region-styleswitch__btn[data-style="hex"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.bs-region-tile')).toHaveCount(34);
  await expect(page.locator('.bs-region-tile.is-selected')).toHaveCount(5);
  await expect(page.locator('.bs-region-tile.is-dim')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('bs-ball-portal-region-style'))).toBe('hex');

  // 持久化：切到块状后重进页面仍为块状
  await page.locator('.bs-region-styleswitch__btn[data-style="block"]').click();
  await page.goto(`/bs-ball/${TENANT}/region`);
  await expect(page.locator('.bs-region-map--tile.is-ready')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.bs-region-styleswitch__btn[data-style="block"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.bs-region-tile')).toHaveCount(34);
});

test('分区页：块状标签顶层不被他省色块遮盖（任务 #43）', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);
  await page.route('**/geo/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(geoJson) })
  );

  await page.goto(`/bs-ball/${TENANT}/region`);
  await expect(page.locator('.bs-region-map--tile.is-ready')).toBeVisible({ timeout: 20000 });

  // hex 不动：标签仍在省 g 内，无顶层 labels 层
  await expect(page.locator('.bs-region-tile .bs-region-tile__label')).toHaveCount(34);
  await expect(page.locator('.bs-region-tile__labels')).toHaveCount(0);

  // 切块状：34 标签全部在顶层 labels 层（svg 最后一个子元素，在所有省形/引线之后绘），
  // 省 g 内不再有标签；pointer-events:none 不阻挡省形点击
  await page.locator('.bs-region-styleswitch__btn[data-style="block"]').click();
  await expect(page.locator('.bs-region-tile__labels .bs-region-tile__label')).toHaveCount(34);
  await expect(page.locator('.bs-region-tile .bs-region-tile__label')).toHaveCount(0);
  await expect(page.locator('.bs-region-tile__labels')).toHaveCSS('pointer-events', 'none');
  const isLast = await page.evaluate(() => {
    const svgEl = document.querySelector('.bs-region-tile__svg.is-block');
    return svgEl.lastElementChild.classList.contains('bs-region-tile__labels');
  });
  expect(isLast).toBe(true);

  // hit-test：每标签 bbox 3×3 内缩 9 点，临时开启 pointer-events 后 elementsFromPoint
  // 验证绘制序：自家标签在命中栈中必须先于任何他省 shape（不得被遮盖）；
  // 北京（外置标签落山东形上）/甘肃（左半压青海）须有点命中文本自身
  const audit = await page.evaluate(() => {
    const layer = document.querySelector('.bs-region-tile__labels');
    const texts = [...layer.querySelectorAll('text')];
    layer.style.pointerEvents = 'all';
    for (const tx of texts) tx.style.pointerEvents = 'all';
    const violations = [];
    const hits = {};
    for (const tx of texts) {
      const ad = tx.dataset.tile;
      const bb = tx.getBBox();
      const ctm = tx.getScreenCTM();
      let hit = 0;
      for (const fx of [0.2, 0.5, 0.8]) {
        for (const fy of [0.2, 0.5, 0.8]) {
          const p = new DOMPoint(bb.x + bb.width * fx, bb.y + bb.height * fy).matrixTransform(ctm);
          const stack = document.elementsFromPoint(p.x, p.y);
          const li = stack.indexOf(tx);
          if (li === 0) hit += 1;
          const fi = stack.findIndex(
            (el) =>
              (el.classList?.contains('bs-region-tile__shape') ||
                el.classList?.contains('bs-region-tile__enlarged')) &&
              el.closest('.bs-region-tile')?.dataset.tile !== ad
          );
          if (li >= 0 && fi >= 0 && li > fi) violations.push(`${ad}@${fx},${fy}`);
        }
      }
      hits[ad] = hit;
    }
    layer.style.pointerEvents = '';
    for (const tx of texts) tx.style.pointerEvents = '';
    return { violations, bj: hits['110000'], gs: hits['620000'] };
  });
  expect(audit.violations).toEqual([]);
  expect(audit.bj).toBeGreaterThan(0);
  expect(audit.gs).toBeGreaterThan(0);

  // 交互镜像：hover 江苏省形 → 顶层标签黑字；点上海放大块 → 华东 7 省标签白字，
  // 上海（放大省）选中光晕 paint-order 含 stroke；再点取消 → 0 白字
  await page.locator('.bs-region-tile[data-tile="320000"] .bs-region-tile__shape').hover();
  await expect(
    page.locator('.bs-region-tile__labels .bs-region-tile__label[data-tile="320000"]')
  ).toHaveCSS('fill', 'rgb(0, 0, 0)');
  await page.locator('.bs-region-tile[data-tile="310000"] .bs-region-tile__enlarged').click();
  await expect(page).toHaveURL(/region=EAST/);
  await expect(page.locator('.bs-region-tile__labels .bs-region-tile__label.is-selected')).toHaveCount(7);
  await expect(
    page.locator('.bs-region-tile__labels .bs-region-tile__label[data-tile="310000"]')
  ).toHaveCSS('fill', 'rgb(255, 255, 255)');
  const halo = await page
    .locator('.bs-region-tile__labels .bs-region-tile__label[data-tile="310000"]')
    .evaluate((el) => getComputedStyle(el).paintOrder);
  expect(halo).toContain('stroke');
  await page.locator('.bs-region-tile[data-tile="310000"] .bs-region-tile__enlarged').click();
  await expect(page.locator('.bs-region-tile__labels .bs-region-tile__label.is-selected')).toHaveCount(0);
});

test('列表/统计接线：region=SOUTH 透传 team/game/stats/star 请求；清除后不再带 region', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  // 球队页
  await page.goto(`/bs-ball/${TENANT}/teams?region=SOUTH`);
  await expect(page.locator('.bs-region-bar__select')).toHaveValue('SOUTH');
  const teamList = await pollEntry(captured, 'GET /team/list', (entry) => entry.includes('region=SOUTH'));
  expect(teamList.length).toBeGreaterThan(0);

  // 清除 → URL 与后续请求都不再带 region
  const beforeClear = entries(captured, 'GET /team/list').length;
  await page.locator('.bs-region-bar__clear').click();
  await expect(page).toHaveURL(new RegExp(`/${TENANT}/teams$`));
  await expect.poll(() => entries(captured, 'GET /team/list').length, { timeout: 15000 }).toBeGreaterThan(beforeClear);
  const lastTeamList = entries(captured, 'GET /team/list').at(-1);
  expect(lastTeamList).not.toContain('region=');

  // 赛事页：仅 game/list 带 region，赛事目录保持全区
  await page.goto(`/bs-ball/${TENANT}/events?region=SOUTH`);
  await pollEntry(captured, 'GET /game/list', (entry) => entry.includes('region=SOUTH'));
  const eventListEntries = entries(captured, 'GET /event/list');
  expect(eventListEntries.length).toBeGreaterThan(0);
  expect(eventListEntries.every((entry) => !entry.includes('region='))).toBe(true);

  // 统计页：积分榜 + 统计榜 + 比赛样本都带 region
  await page.goto(`/bs-ball/${TENANT}/stats?region=SOUTH`);
  await pollEntry(captured, 'GET /stats/standings', (entry) => entry.includes('region=SOUTH'));
  await pollEntry(captured, 'GET /stats/leaders/', (entry) => entry.includes('region=SOUTH'));
  await pollEntry(captured, 'GET /game/list', (entry) => entry.includes('region=SOUTH') && entry.includes('pageSize='));

  // 明星球员：toplist 带 region
  await page.goto(`/bs-ball/${TENANT}/star-players?region=SOUTH`);
  await pollEntry(captured, 'GET /stats/star/toplist', (entry) => entry.includes('region=SOUTH'));
});

test('赛事页：大区作用域指示可见，清除后回退全量且请求不再带 region', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/events?region=SOUTH`);
  const scope = page.getByTestId('region-scope');
  await expect(scope).toBeVisible();
  await expect(page.getByTestId('region-scope-value')).toHaveText('华南');
  await expect(scope).toContainText('赛事与赛程已按所选大区筛选');
  await pollEntry(captured, 'GET /game/list', (entry) => entry.includes('region=SOUTH'));

  // 清除大区：URL 不再带 region，赛事列表重取全量（不带 region），指示条随之消失
  const beforeClear = entries(captured, 'GET /game/list').length;
  await page.getByTestId('region-scope-clear').click();
  await expect(page).not.toHaveURL(/region=/);
  await expect.poll(() => entries(captured, 'GET /game/list').length, { timeout: 15000 }).toBeGreaterThan(beforeClear);
  expect(entries(captured, 'GET /game/list').at(-1)).not.toContain('region=');
  await expect(page.getByTestId('region-scope')).toHaveCount(0);
});

test('赛事页 M1 回归：加载中清除大区不被丢弃，最终回退全量且末次请求不带 region', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  // 按大区返回不同数据：华南 1 场、全区 2 场 —— 用于区分「回退全量」与「停留旧大区数据」
  const southGame = {
    id: 901, eventId: 11, homeTeamId: 1, awayTeamId: 2, homeScore: 3, awayScore: 2,
    status: 'final', gameday: `${YEAR}-03-10 10:00`
  };
  const northGame = {
    id: 902, eventId: 11, homeTeamId: 2, awayTeamId: 1, homeScore: 1, awayScore: 0,
    status: 'final', gameday: `${YEAR}-04-11 10:00`
  };
  const gameListSearches = [];
  let releaseFirst = () => {};
  const firstGate = new Promise((resolve) => { releaseFirst = resolve; });
  let hits = 0;

  // 后注册的具体路由优先于 mockApi 的通用路由：首个 game/list 挂起，模拟「加载进行中」
  // 注意：前端 rewriteUrl 会把 /api/game/list 改写成 /bsball-server/game/list
  await page.route(/\/bsball-server\/game\/list(\?|$)/, async (route) => {
    const url = new URL(route.request().url());
    gameListSearches.push(url.search);
    hits += 1;
    if (hits === 1) await firstGate;
    const list = url.searchParams.get('region') === 'SOUTH' ? [southGame] : [southGame, northGame];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 200, data: { list, total: list.length } })
    });
  });

  await page.goto(`/bs-ball/${TENANT}/events?region=SOUTH`);
  await expect(page.getByTestId('region-scope')).toBeVisible();
  await expect(page.locator('.events-wrap--skeleton')).toBeVisible();
  await expect.poll(() => hits, { timeout: 15000 }).toBe(1); // 首个（带 region）请求已挂起

  // 加载进行中清除大区（旧实现 watcher 因 loading 直接丢弃 → URL/指示条变了但列表停留旧大区数据）
  await page.getByTestId('region-scope-clear').click();
  await expect(page).not.toHaveURL(/region=/);
  await expect(page.getByTestId('region-scope')).toHaveCount(0);

  // 清除必须真正触发新一轮全量重取（最后一次选择胜出）
  await expect.poll(() => gameListSearches.length, { timeout: 15000 }).toBeGreaterThan(1);
  expect(gameListSearches.at(-1)).not.toContain('region=');
  await expect(page.locator('.game-card-wrap[data-game-id="902"]')).toBeVisible({ timeout: 15000 });

  // 释放挂起的旧大区响应：过期响应必须整包丢弃，不得回写覆盖全量列表
  releaseFirst();
  await page.waitForTimeout(500);
  await expect(page.locator('.game-card-wrap[data-game-id="902"]')).toBeVisible();
  expect(gameListSearches.at(-1)).not.toContain('region=');
  await expect(page.locator('.events-wrap--skeleton')).toHaveCount(0);
});

test('首页球队区块：大区作用域指示可见，清除后球队请求不再带 region', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/?region=SOUTH`);
  const scope = page.getByTestId('region-scope');
  await expect(scope).toBeVisible();
  await expect(page.getByTestId('region-scope-value')).toHaveText('华南');
  await expect(scope).toContainText('首页球队区块已按所选大区筛选');
  await pollEntry(captured, 'GET /team/list', (entry) => entry.includes('region=SOUTH'));

  const beforeClear = entries(captured, 'GET /team/list').length;
  await page.getByTestId('region-scope-clear').click();
  await expect(page).not.toHaveURL(/region=/);
  await expect.poll(() => entries(captured, 'GET /team/list').length, { timeout: 15000 }).toBeGreaterThan(beforeClear);
  expect(entries(captured, 'GET /team/list').at(-1)).not.toContain('region=');
  await expect(page.getByTestId('region-scope')).toHaveCount(0);
});

test('统计页：切换大区只发一轮请求（榜单与比赛样本均不重复）', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/stats?region=SOUTH`);
  await expect(page.locator('.bs-region-bar__select')).toHaveValue('SOUTH');
  await pollEntry(captured, 'GET /stats/leaders/', (entry) => entry.includes('region=SOUTH'));

  await page.locator('.bs-region-bar__select').selectOption('EAST');
  await expect.poll(
    () => entries(captured, 'GET /stats/leaders/').filter((entry) => entry.includes('region=EAST')).length,
    { timeout: 15000 }
  ).toBeGreaterThan(0);
  // 等一轮网络稳定后，同一榜单与比赛样本只允许各一次（避免双轮请求回归）
  await page.waitForTimeout(1500);
  const eastLeaders = entries(captured, 'GET /stats/leaders/').filter((entry) => entry.includes('region=EAST'));
  const eastSamples = entries(captured, 'GET /game/list').filter((entry) => entry.includes('region=EAST'));
  expect(eastLeaders.length, `榜单请求重复：${eastLeaders.join(' | ')}`).toBe(1);
  expect(eastSamples.length, `比赛样本请求重复：${eastSamples.join(' | ')}`).toBe(1);
});

test('自由球员：不随大区筛选，仅显示跨区提示条', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/teams/free-agents?region=SOUTH`);
  await expect(page.getByTestId('free-agents-region-hint')).toBeVisible();
  await expect(page.getByTestId('free-agents-region-hint')).toContainText('全区口径');
  const playerCalls = await pollEntry(captured, 'GET /player/list', (entry) => entry.includes('teamId=0'));
  expect(playerCalls.every((entry) => !entry.includes('region='))).toBe(true);
});

test('详情页不受全局大区影响：event 详情的 game/list 不带 region', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/events/11?region=SOUTH`);
  const detailCalls = await pollEntry(captured, 'GET /game/list', (entry) => entry.includes('eventId=11'));
  expect(detailCalls.length).toBeGreaterThan(0);
  expect(detailCalls.every((entry) => !entry.includes('region='))).toBe(true);
});

test('首页：左侧「分区选择」入口可见，点击回到分区页（/:tenantCode/region）', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/`);
  const entry = page.getByTestId('home-region-entry');
  await expect(entry).toBeVisible();
  await expect(entry).toContainText('分区选择');
  await entry.click();
  await expect(page).toHaveURL(new RegExp(`/bs-ball/${TENANT}/region$`));
  await expect(page.getByTestId('region-entries')).toBeVisible();
});

test('门户导航：首页链接左侧「分区选择」按钮回到分区页（任务 #44）', async ({ page }) => {
  const captured = [];
  await mockApi(page, captured);

  await page.goto(`/bs-ball/${TENANT}/`);
  const navEntry = page.getByTestId('nav-region-entry');
  await expect(navEntry).toBeVisible({ timeout: 20000 });
  await expect(navEntry).toContainText('分区选择');
  // nav 首项之前（首页链接左边）；home-region-entry 保留不动
  const order = await page.evaluate(() =>
    [...document.querySelector('.portal-header .nav').children].map(
      (el) => el.getAttribute('data-testid') || el.className
    )
  );
  expect(order[0]).toBe('nav-region-entry');
  expect(order[1]).toContain('nav-link-home');
  await expect(page.getByTestId('home-region-entry')).toBeVisible();
  await navEntry.click();
  await expect(page).toHaveURL(new RegExp(`/bs-ball/${TENANT}/region$`));
  await expect(page.locator('.bs-region-map--tile.is-ready')).toBeVisible({ timeout: 20000 });
});
