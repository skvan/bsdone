import { test, expect } from '@playwright/test';
// 任务 #40 · MY TEAM 页 e2e（local mocked）——球队切换器 / 名册与数据 / 管理动作入口 / 空结果 / 资格闸门
//
// 架构事实（对齐任务 #39 实现，勿凭猜断）：
//   - 名册唯一来源：GET /player/list?teamId={id}（playerApi.list scope:manage），名册 tab 默认激活
//   - 数据唯一来源：GET /team/{teamId}/player-stats，「球员数据」tab 为 lazy —— 激活后才请求
//   - 球队切换器：GET /team/my-managed 清单，默认第一队；管理动作「快速记录」→ 门户 quick-record 页（#770）
//
// ── testid 契约（与 #39 页面实现对齐）──────────────────────────
//   [data-testid="my-team-switcher"]        球队切换器容器
//   [data-testid="my-team-option-{teamId}"] 切换器内各球队选项（可点击；默认选中第一队）
//   [data-testid="my-team-roster"]          名册区（name/背号/守位 可见）
//   [data-testid="my-team-stats"]           数据区（率值字符串原样呈现，如 avg '0.333'、era '2.45'）
//   [data-testid="my-team-actions"]         管理动作入口区（含「快速记录」，点击进入门户 quick-record 页）
//   [data-testid="my-team-empty"]           无管理球队空态（my-managed 回 code=1000/no_data 或 []）
//
// API 契约：GET /team/my-managed → [{id,name,shortName,logo,leagueId}]；
//   GET /team/{teamId}/player-stats → {list,total,meta}（率值为字符串）；
//   code=1000 msg=no_data 须视为空结果而非错误。
// 运行：npx playwright test e2e/my-team-page.spec.js

const MY_TEAM_URL = '/bs-ball/bs-ball/my-team';

const TEAM_12 = { id: 12, name: '主队E2E', shortName: '主E2E', logo: '', leagueId: 1 };
const TEAM_15 = { id: 15, name: '客队E2E', shortName: '客E2E', logo: '', leagueId: 1 };

/** 名册行（GET /player/list 行形状：name + teamEntries 本队 current 经历段，H32 口径） */
function rosterRow({ id, name, teamId, number, positions }) {
  return {
    id, name, status: 'active',
    teamEntries: [{ teamId, number, positions, current: true }],
  };
}

const ROSTER_12 = [
  rosterRow({ id: 101, name: '主册1', teamId: 12, number: '20', positions: ['P'] }),
  rosterRow({ id: 102, name: '主册2', teamId: 12, number: '21', positions: ['C'] }),
];
const ROSTER_15 = [
  rosterRow({ id: 201, name: '客册1', teamId: 15, number: '11', positions: ['SS'] }),
];

function statsTable12() {
  return {
    list: [
      {
        playerId: 101, playerName: '主册1', uniformNo: '20', position: 'P', isCurrent: true,
        teamId: 12, teamName: '主队E2E',
        battingGp: 5, pa: 20, ab: 18, r: 3, rbi: 4, h: 6, singles: 4, doubles: 1, triples: 0, hr: 1,
        avg: '0.333', obp: '0.400', slg: '0.556', ops: '0.956', sbPct: '0.500',
        pitchingGp: 3, gs: 2, w: 1, l: 0, sv: 0, ip: '12.1', whip: '1.05', era: '2.45',
        er: 4, go: 10, fo: 8, goFo: '1.25',
      },
      {
        playerId: 102, playerName: '主册2', uniformNo: '21', position: 'C', isCurrent: true,
        teamId: 12, teamName: '主队E2E',
        battingGp: 5, pa: 18, ab: 16, r: 2, rbi: 3, h: 5, singles: 3, doubles: 2, triples: 0, hr: 0,
        avg: '0.313', obp: '0.389', slg: '0.438', ops: '0.827', sbPct: '0.000',
        pitchingGp: 0, gs: 0, w: 0, l: 0, sv: 0, ip: '0.0', whip: '0.00', era: '0.00',
        er: 0, go: 0, fo: 0, goFo: '0.00',
      },
    ],
    total: 2,
    meta: {},
  };
}

function statsTable15() {
  return {
    list: [
      {
        playerId: 201, playerName: '客册1', uniformNo: '11', position: 'SS', isCurrent: true,
        teamId: 15, teamName: '客队E2E',
        battingGp: 4, pa: 16, ab: 14, r: 1, rbi: 2, h: 4, singles: 3, doubles: 1, triples: 0, hr: 0,
        avg: '0.286', obp: '0.375', slg: '0.357', ops: '0.732', sbPct: '1.000',
        pitchingGp: 0, gs: 0, w: 0, l: 0, sv: 0, ip: '0.0', whip: '0.00', era: '0.00',
        er: 0, go: 0, fo: 0, goFo: '0.00',
      },
    ],
    total: 1,
    meta: {},
  };
}

async function openMyTeam(page, opts = {}) {
  const {
    AUTH_FIXTURES, installQuickMocks, setAdminAuth,
  } = await import('./quick-record-helpers.js');
  const user = opts.user ?? AUTH_FIXTURES.teamManagerQuick;
  const m = await installQuickMocks(page, {
    authUser: user,
    managedTeams: opts.managedTeams ?? [TEAM_12, TEAM_15],
    myManagedNoData: opts.myManagedNoData ?? false,
    playerStats: opts.playerStats ?? { 12: statsTable12(), 15: statsTable15() },
    rosters: opts.rosters ?? { 12: ROSTER_12, 15: ROSTER_15 },
  });
  await setAdminAuth(page, user);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(MY_TEAM_URL);
  return m;
}

test('球队切换器：列出全部管理球队，默认第一队；切换后名册按新队刷新', async ({ page }) => {
  await openMyTeam(page);
  const switcher = page.getByTestId('my-team-switcher');
  await expect(switcher).toBeVisible({ timeout: 20000 });
  await expect(page.getByTestId('my-team-option-12')).toBeVisible();
  await expect(page.getByTestId('my-team-option-15')).toBeVisible();
  // 默认第一队：名册呈现主队球员
  await expect(page.getByTestId('my-team-roster')).toContainText('主册1');

  // 切换到客队 → 名册刷新为客队球员（/player/list?teamId=15，伺服器分页）
  await page.getByTestId('my-team-option-15').click();
  await expect(page.getByTestId('my-team-roster')).toContainText('客册1');
  await expect(page.getByTestId('my-team-roster')).not.toContainText('主册1');
});

test('球员数据 tab：激活后按当前队请求 player-stats，率值字符串原样呈现', async ({ page }) => {
  const m = await openMyTeam(page);
  // 「球员数据」tab 是 lazy：激活前不应请求 player-stats
  expect(m.requestLog.some((r) => r.method === 'GET' && r.path === '/team/12/player-stats')).toBe(false);
  await page.getByRole('tab', { name: '球员数据' }).click();
  await expect.poll(() => m.requestLog.some((r) => r.method === 'GET' && r.path === '/team/12/player-stats')).toBe(true);

  // 数据区：打击页籤断言打击率值字符串原样呈现（不得被数值化丢前导/尾零）
  const stats = page.getByTestId('my-team-stats');
  await expect(stats).toBeVisible({ timeout: 15000 });
  await expect(stats).toContainText('0.333'); // avg
  await expect(stats).toContainText('0.400'); // obp
  await expect(stats).toContainText('0.556'); // slg
  await expect(stats).toContainText('0.956'); // ops

  // 投球页籤：投球率值（ip 三分制记法原样 '12.1'、whip、era）
  await page.getByRole('tab', { name: '投球' }).click();
  await expect(stats).toContainText('12.1');  // ip（三分制记法原样）
  await expect(stats).toContainText('1.05');  // whip
  await expect(stats).toContainText('2.45');  // era

  // 切队后数据随新队刷新（子页籤状态保持投球；切回打击断言打击率值）
  await page.getByTestId('my-team-option-15').click();
  await expect.poll(() => m.requestLog.some((r) => r.method === 'GET' && r.path === '/team/15/player-stats')).toBe(true);
  await page.getByRole('tab', { name: '打击' }).click();
  await expect(stats).toContainText('客册1');
  await expect(stats).toContainText('0.286');
});

test('名册：字段齐全（姓名/背号/守位），默认第一队两行', async ({ page }) => {
  await openMyTeam(page);
  const roster = page.getByTestId('my-team-roster');
  await expect(roster).toBeVisible({ timeout: 20000 });
  // 名册字段：姓名 / 背号 / 守位（H32 口径取本队 current 经历段）
  await expect(roster).toContainText('主册1');
  await expect(roster).toContainText('20');
  await expect(roster).toContainText('P');
  await expect(roster).toContainText('主册2');
  await expect(roster).toContainText('21');
  await expect(roster).toContainText('C');
});

test('管理动作入口：含快速记录入口，点击进入门户 quick-record 页', async ({ page }) => {
  await openMyTeam(page);
  const actions = page.getByTestId('my-team-actions');
  await expect(actions).toBeVisible({ timeout: 20000 });
  const quickEntry = actions.getByRole('link', { name: /快速记录/ }).or(actions.getByRole('button', { name: /快速记录/ }));
  await expect(quickEntry.first()).toBeVisible();
  await quickEntry.first().click();
  // #770：管理动作落地门户独立页（portalPath('my-team/quick-record')），不再跳管理端赛事域
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/my-team\/quick-record/, { timeout: 15000 });
  await expect(page).not.toHaveURL(/\/admin\/events/);
  await expect(page.getByTestId('qr-team-tag')).toBeVisible({ timeout: 15000 });
});

test('空结果：my-managed 回 code=1000/no_data → 空态呈现，不报错', async ({ page }) => {
  await openMyTeam(page, { myManagedNoData: true, managedTeams: [] });
  await expect(page.getByTestId('my-team-empty')).toBeVisible({ timeout: 20000 });
  // no_data 是空结果而非错误：不得出现错误提示/错误态
  await expect(page.getByText('加载失败')).toHaveCount(0);
  await expect(page.getByText('请求失败')).toHaveCount(0);
  await expect(page.getByTestId('my-team-roster')).toHaveCount(0);
});

test('资格闸门：无资格账号直访 /my-team → 导 /me（页内 useMyTeamAccess 判定）', async ({ page }) => {
  const { AUTH_FIXTURES } = await import('./quick-record-helpers.js');
  await openMyTeam(page, { user: AUTH_FIXTURES.teamManagerNoFeature });
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/me$/, { timeout: 20000 });
  await expect(page.getByTestId('my-team-switcher')).toHaveCount(0);
});