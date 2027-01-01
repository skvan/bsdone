// #770 快速记录 e2e 共享辅助（Task #6）：
// 认证 init script、录制阶段快照 fixture、统一 local-mocked 安装器与交互动作。
// 全部 API 走 **/bsball-server/** route mock（沿 live-game-sub-mobile-local-mocked.spec.js 先例），
// 不打真实网络。本文件非 *.spec.js，不会被 Playwright 当测试执行。
import { expect } from '@playwright/test';

export const QUICK_URL = '/bs-ball/bs-ball/admin/events/1/games/10/quick';
export const LIVE_URL = '/bs-ball/bs-ball/admin/events/1/games/10/live';

// ── 管理端认证 + 现场缓存清理（对齐先例）────────────────────────
// #40：非超管 fixture（闸门 e2e 用）。三字段 roleCodes/teamIds/features 唯一权威来源为 /auth/me；
// menuIds/menuPaths 给业务菜单（events=24、父级=4），保证 canAccess 不拦列表页，
// 闸门差异完全来自 perms/features/teamIds（perms 故意不含 business:game:saveResult）。
export const AUTH_FIXTURES = {
  // 既有超管（默认，保持旧 spec 行为不变）
  superAdmin: { id: 1, tenantCode: 'bs-ball', superAdmin: true, username: 'local-e2e' },
  // (a) team_manager + quick_record + teamIds 非空：应看得到按钮、进得了快速记录页
  teamManagerQuick: {
    id: 2, tenantCode: 'bs-ball', username: 'tm-quick', nickname: '球队管理员甲',
    roleCodes: ['team_manager'], teamIds: [12], features: ['quick_record'],
    perms: [], menuIds: [4, 20, 22, 24], menuPaths: ['/admin/teams', '/admin/players', '/admin/events'],
  },
  // (a-) M-1：team_manager + quick_record + teamIds 非空，但无 admin events 菜单（menuIds 不含 4/24）
  // → 门户快速记录主路径（继续记录 / 查看记录表 / 新建私人比赛）不得被菜单复核拦截
  teamManagerQuickNoMenu: {
    id: 5, tenantCode: 'bs-ball', username: 'tm-quick-nomenu', nickname: '球队管理员丙',
    roleCodes: ['team_manager'], teamIds: [12], features: ['quick_record'],
    perms: [], menuIds: [20, 22], menuPaths: ['/admin/teams', '/admin/players'],
  },
  // (b) team_manager 但无 feature：看不到快速记录按钮
  teamManagerNoFeature: {
    id: 3, tenantCode: 'bs-ball', username: 'tm-nofeature', nickname: '球队管理员乙',
    roleCodes: ['team_manager'], teamIds: [12], features: [],
    perms: [], menuIds: [4, 20, 22, 24], menuPaths: ['/admin/teams', '/admin/players', '/admin/events'],
  },
  // (c) 纯 quick_record 但 teamIds 空：可写不可读，按钮与路由均须拒绝
  quickOnlyNoTeam: {
    id: 4, tenantCode: 'bs-ball', username: 'quick-only', nickname: '纯功能账号',
    roleCodes: ['user'], teamIds: [], features: ['quick_record'],
    perms: [], menuIds: [4, 24], menuPaths: ['/admin/events'],
  },
};

export function setAdminAuth(page, user = AUTH_FIXTURES.superAdmin) {
  return page.addInitScript((u) => {
    Object.keys(localStorage)
      .filter((key) => key.startsWith('bs-ball-live-'))
      .forEach((key) => localStorage.removeItem(key));
    localStorage.removeItem('bs-ball-qr-offline-queue-v1');
    localStorage.setItem('admin_token::bs-ball', 'local-e2e-token');
    localStorage.setItem('admin_user::bs-ball', JSON.stringify(u));
  }, user);
}

// ── 快照 fixture：可直接进录制（playEventsComplete === true）───────
// M1（#814 评审）：夹具打序行落守位码（对齐引擎 E 归责匹配口径：九方位码，投手＝P，
// 首棒即先发投手，与 homeFieldingPitcherId/awayFieldingPitcherId 首个 id 一致）
const FIXTURE_POSITIONS = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];

function lineupRows(ids, namePrefix, numberBase, teamId) {
  return ids.map((id, i) => ({
    id,
    playerId: id,
    name: `${namePrefix}${i + 1}`,
    number: String(numberBase + i),
    position: FIXTURE_POSITIONS[i] ?? '',
    battingOrder: i + 1,
  }));
}

const HOME_IDS = [101, 102, 103, 104, 105, 106, 107, 108, 109];
const AWAY_IDS = [201, 202, 203, 204, 205, 206, 207, 208, 209];

/** 录制阶段快照（对齐 buildSnapshotPayload 产出形状；lineup 行 id+playerId 双键） */
export function buildRecordSnapshot() {
  return {
    v: 1,
    savedAt: 1,
    gameId: 10,
    gameMode: 'BASEBALL',
    gameStarted: true,
    setupForm: { homeTeamId: 12, awayTeamId: 15, venue: '' },
    homeLineup: lineupRows(HOME_IDS, '主', 1, 12),
    awayLineup: lineupRows(AWAY_IDS, '客', 11, 15),
    homeBench: [],
    awayBench: [],
    homeFieldingPitcherId: 101,
    awayFieldingPitcherId: 201,
    homeFieldingPitcherRow: null,
    awayFieldingPitcherRow: null,
    homeLineupStarterIds: [...HOME_IDS],
    awayLineupStarterIds: [...AWAY_IDS],
    homeSlotSubHistory: [],
    awaySlotSubHistory: [],
    homeUnavailablePlayerIds: [],
    awayUnavailablePlayerIds: [],
    homeLastDhAddedFromPoolId: null,
    awayLastDhAddedFromPoolId: null,
    fieldingPositionsBaseline: true,
    teamsData: {
      away: { score: 0, innings: [0] },
      home: { score: 0, innings: [0] },
    },
    eventLog: [],
    atBatSummaries: [],
    playEvents: [],
    playEventsComplete: true,
    quickRecordStats: {},
    quickRecordInnings: [],
    halfEvents: [],
    activeAbContext: null,
    sequence: 0,
    undoHistoryCapped: [],
    redoHistory: [],
    gameState: {
      inning: 1,
      isTop: true,
      outs: 0,
      halfInningOuts: [],
      balls: 0,
      strikes: 0,
      batterIndex: { away: 0, home: 0 },
      runners: { 1: null, 2: null, 3: null },
      flow: null,
      isGameEnd: false,
      hasPitchThisAB: false,
      needNextBatter: false,
    },
  };
}

/** 主队名册（设置流步骤 1 消费；loadPool 按 p.playerId ?? p.id 映射） */
const HOME_ROSTER = Array.from({ length: 12 }, (_, i) => ({
  id: 101 + i,
  playerId: 101 + i,
  name: `主册${i + 1}`,
  number: String(20 + i),
}));

/**
 * 统一 mock 安装器。
 * @param {import('@playwright/test').Page} page
 * @param {object} opts
 *   - snapshotJson: GET live-snapshot 初始返回（'' = 无快照 → 走设置流）
 *   - online: { value: boolean } Node 侧联网旗标（离线测试用；白名单写请求 abort 模拟断网）
 *   - conflictPlan: { 'save-live': n, 'live-snapshot': n } 各端点前 n 次 POST 返回 409
 *   - boxScore: T4 赛后记分表数据（null = 维持既有行为）
 *     { stats: [...], game: {...覆写 GET /game/10}, teamNames: {12:'主队E2E'},
 *       players: [...], fieldingPositions: [...], failStatsFirst: n }
 *     failStatsFirst：GET /game/10/stats 前 n 次回 HTTP 500（记分表失败/重试链路用）
 *   - authUser: /auth/me 回传的用户对象（null = 超管 fixture；#40 闸门/MY TEAM spec 传非超管）
 *   - managedTeams: GET /team/my-managed 回传数组（null = []）
 *   - myManagedNoData: true 时 my-managed 回 code=1000/msg=no_data（前端须视为空结果非错误）
 *   - playerStats: { [teamId]: {list,total,meta} } GET /team/{id}/player-stats 回传（缺省空表）
 *   - userFeatures: GET /sys/user-feature/list 回传 string[]（null = []）
 *   - rosters: { [teamId]: rows } GET /player/list?teamId={id} 回传（MY TEAM 名册；null = 沿既有行为）
 *     行形状：{ id, name, status:'active', teamEntries:[{ teamId, number, positions:[], current:true }] }
 *   - privateGames: { [teamId]: { eventId, privateEventName, games[], opponentOptions[] } }
 *     #770 GET /team/{id}/private-games 回传（缺省空清单）
 *   - privatePlayerGameLog: 数组 / { [playerId]: rows } / { [teamId]: { [playerId]: rows } } / fn(teamId, playerId)
 *     #770 GET /team/{id}/private-player-game-log 回传（行 DTO 同 buildPlayerGameLogEntry）
 *   - playerGameLog: 同 privatePlayerGameLog 形状（缺省复用 privatePlayerGameLog）
 *     GET /player/{id}/stats/game-log 回传
 *   - privateCreateResult: POST /game/private 回传对象（默认 { id: 9001, eventId: 9001 }）
 *   - officialGames: { [teamId]: { list, total } } GET /team/{id}/official-games 回传
 *   - standings: 数组或 fn(url) GET /stats/standings 回传行（官方数据区战绩卡 e2e）
 * @returns {{ state, savedLive, snapshots, reconstructs, playerCreates, privateCreates,
 *             lineupSnapshots, featureReplaces, requestLog }}
 */
export async function installQuickMocks(page, {
  snapshotJson = '',
  online = null,
  conflictPlan = {},
  boxScore = null,
  authUser = null,
  managedTeams = null,
  myManagedNoData = false,
  playerStats = null,
  userFeatures = null,
  rosters = null,
  privateGames = null,
  privatePlayerGameLog = null,
  playerGameLog = null,
  privateCreateResult = null,
  officialGames = null,
  standings = null,
  eventScope = null,
} = {}) {
  const state = { snapshotJson, online: online?.value ?? true, authUser: authUser ?? AUTH_FIXTURES.superAdmin };
  const savedLive = [];
  const snapshots = [];
  const reconstructs = [];
  const playerCreates = [];
  const playerCreatePaths = [];
  const privateCreates = [];
  const privateDeletes = [];
  const lineupSnapshots = [];
  const featureReplaces = [];
  const requestLog = [];
  const conflictRemaining = {
    'save-live': conflictPlan['save-live'] ?? 0,
    'live-snapshot': conflictPlan['live-snapshot'] ?? 0,
  };
  let statsFailsLeft = boxScore?.failStatsFirst ?? 0;
  let nextPlayerId = 300;

  // #770：逐场日志 fixture 解析（支持数组 / 按 playerId map / 按 teamId 嵌套 map / 函数）
  const resolveGameLog = (source, teamId, playerId) => {
    if (typeof source === 'function') return source(teamId, playerId) ?? [];
    if (Array.isArray(source)) return source;
    if (source && typeof source === 'object') {
      const nested = source[teamId] ?? source[String(teamId)];
      if (Array.isArray(nested)) return nested;
      if (nested && typeof nested === 'object') {
        const rows = nested[playerId] ?? nested[String(playerId)];
        if (Array.isArray(rows)) return rows;
      }
      const rows = source[playerId] ?? source[String(playerId)];
      if (Array.isArray(rows)) return rows;
    }
    return [];
  };

  await page.route('**/bsball-server/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace('/bsball-server', '');
    const method = req.method();
    requestLog.push({ path, method, search: url.search });

    const json = (data) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 200, data }),
    });
    // 业务 409：HTTP 200 + body.code=409 → request.js ApiBizError(apiCode=409)
    const bizConflict = () => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 409, message: '保存冲突：云端已有更新的记录' }),
    });

    // 离线旗标：三类白名单写请求直接 abort（fetch 'Failed to fetch' → request 层入队）
    const isWriteWhitelist =
      method === 'POST' && /\/(save-live|live-snapshot|earned-runs\/reconstruct)$/.test(path);
    if (isWriteWhitelist && !state.online) {
      return route.abort('internetdisconnected');
    }

    if (path === '/game/10' && method === 'GET') {
      const game = {
        id: 10, eventId: 1, homeTeamId: 12, awayTeamId: 15,
        status: 'live', gameMode: 'BASEBALL',
        inning: 1, topBottom: 'top', homeScore: 0, awayScore: 0,
      };
      // T4 记分表：boxScore.game 覆写（比分逐局/安打失误/局数等，供 line score 渲染）
      return json(boxScore?.game ? { ...game, ...boxScore.game } : game);
    }
    if (path === '/game/10/live-snapshot' && method === 'GET') {
      return json({ snapshotJson: state.snapshotJson });
    }
    if (path === '/game/10/live-snapshot' && method === 'POST') {
      if (conflictRemaining['live-snapshot'] > 0) {
        conflictRemaining['live-snapshot'] -= 1;
        return bizConflict();
      }
      const body = req.postDataJSON();
      snapshots.push(body);
      state.snapshotJson = body.snapshotJson;
      return json({ success: true });
    }
    if (path === '/game/10/save-live' && method === 'POST') {
      if (conflictRemaining['save-live'] > 0) {
        conflictRemaining['save-live'] -= 1;
        return bizConflict();
      }
      savedLive.push(req.postDataJSON());
      return json({ success: true });
    }
    if (path === '/game/10/lineup-snapshot' && method === 'POST') {
      const body = req.postDataJSON();
      lineupSnapshots.push(body);
      // 设置流保存后，GET live-snapshot 切换为 lineup 快照（真实后端行为：保存即可还原进录制）
      state.snapshotJson = body.snapshotJson;
      return json({ success: true });
    }
    if (path === '/game/10/earned-runs/reconstruct' && method === 'POST') {
      reconstructs.push(req.postDataJSON());
      return json({ success: true });
    }
    if (path === '/player/create' && method === 'POST') {
      playerCreates.push(req.postDataJSON());
      playerCreatePaths.push(path);
      return json({ id: nextPlayerId++ });
    }
    // Issue #873：私人快速记录虚拟球员建档（team_private 走此路径，不建正式名册/档案）
    if (path === '/game/10/quick-temp-player' && method === 'POST') {
      playerCreates.push(req.postDataJSON());
      playerCreatePaths.push(path);
      return json({ id: nextPlayerId++ });
    }
    // #770 C：eventScope 覆写（'team_private' → 换人浮层临时加人入口；不传 = 无键 = 受限语义入口隐藏）
    if (path === '/event/1') return json({ id: 1, name: 'Local E2E Event', ...(eventScope ? { eventScope } : {}) });
    // ── #40 新端点（MY TEAM / 功能授权 / 会话权威）──────────────────────
    if (path === '/auth/me' && method === 'GET') {
      return json(state.authUser);
    }
    if (path === '/team/my-managed' && method === 'GET') {
      if (myManagedNoData) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ code: 1000, msg: 'no_data', data: null }),
        });
      }
      return json(managedTeams ?? []);
    }
    if (/^\/team\/\d+\/player-stats$/.test(path) && method === 'GET') {
      const teamId = Number(path.split('/')[2]);
      const table = playerStats?.[teamId] ?? { list: [], total: 0, meta: {} };
      return json(table);
    }
    if (path === '/sys/user-feature/list' && method === 'GET') {
      return json(userFeatures ?? []);
    }
    if (path === '/sys/user-feature/replace' && method === 'PUT') {
      featureReplaces.push(req.postDataJSON());
      return json(true);
    }
    if (path === '/team/select-options') {
      return json([
        { id: 12, name: '主队E2E', tenantId: 1 },
        { id: 15, name: '客队E2E', tenantId: 1 },
      ]);
    }
    // Issue #873：记分表/比赛详情球队信息公开口径读取（teamApi.getPublic）
    if (path === '/team/12' && method === 'GET') return json({ id: 12, name: '主队E2E', tenantId: 1 });
    if (path === '/team/15' && method === 'GET') return json({ id: 15, name: '客队E2E', tenantId: 1 });
    if (/^\/event\/1\/teams\/12\/roster-players$/.test(path)) {
      return json({ restricted: false, players: HOME_ROSTER });
    }
    if (/^\/event\/1\/teams\/15\/roster-players$/.test(path)) {
      return json({ restricted: false, players: [] });
    }
    if (path === '/game/10/stats' && method === 'GET') {
      // T4 记分表：失败计划（前 n 次 500）→ boxScore.stats / 既有空列表
      if (statsFailsLeft > 0) {
        statsFailsLeft -= 1;
        return route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ code: 500, message: 'mock stats outage' }),
        });
      }
      const rows = boxScore?.stats ?? [];
      return json({ list: rows, total: rows.length });
    }
    if (path === '/game/10/fielding-positions' && method === 'GET') {
      return json({ list: boxScore?.fieldingPositions ?? [] });
    }
    if (path === '/game/10/substitutions') return json([]);
    if (path === '/player/list') {
      // T4 记分表：按 teamId 过滤返回球员行（playersMap 名字/背号渲染用）
      if (boxScore?.players) {
        const teamId = Number(url.searchParams.get('teamId'));
        const rows = Number.isFinite(teamId) && teamId > 0
          ? boxScore.players.filter((p) => Number(p?.teamId) === teamId)
          : boxScore.players;
        return json({ list: rows, total: rows.length });
      }
      // #40 MY TEAM 名册（manage 域）：playerApi.list({ teamId }) 按队返回
      if (rosters) {
        const teamId = Number(url.searchParams.get('teamId'));
        const rows = Number.isFinite(teamId) && rosters[teamId] ? rosters[teamId] : [];
        return json({ list: rows, total: rows.length });
      }
      return json({ list: [], total: 0 });
    }
    if (path === '/stadium/list') return json({ list: [], total: 0 });
    // ── #770 quick-record 页端点（我方球队私人口径，全部带 manage 头）────────────────
    if (/^\/team\/\d+\/private-games$/.test(path) && method === 'GET') {
      const teamId = Number(path.split('/')[2]);
      const data = privateGames?.[teamId] ?? privateGames?.[String(teamId)] ?? null;
      return json(data ?? { eventId: null, privateEventName: null, games: [], opponentOptions: [] });
    }
    if (path === '/game/private' && method === 'POST') {
      privateCreates.push(req.postDataJSON());
      return json(privateCreateResult ?? { id: 9001, eventId: 9001 });
    }
    if (/^\/game\/private\/\d+$/.test(path) && method === 'DELETE') {
      privateDeletes.push(Number(path.split('/').at(-1)));
      return json({});
    }
    if (/^\/team\/\d+\/private-player-game-log$/.test(path) && method === 'GET') {
      const teamId = Number(path.split('/')[2]);
      const playerId = Number(url.searchParams.get('playerId'));
      const rows = resolveGameLog(privatePlayerGameLog, teamId, playerId);
      const limit = Number(url.searchParams.get('limit')) || 30;
      return json(rows.slice(0, Math.min(Math.max(limit, 1), 100)));
    }
    if (/^\/player\/\d+\/stats\/game-log$/.test(path) && method === 'GET') {
      const playerId = Number(path.split('/')[2]);
      const rows = resolveGameLog(playerGameLog ?? privatePlayerGameLog, 0, playerId);
      return json(rows);
    }
    if (/^\/team\/\d+\/event-registrations$/.test(path) && method === 'GET') {
      return json([]);
    }
    if (path === '/stats/standings' && method === 'GET') {
      const rows = typeof standings === 'function' ? standings(url) : (standings ?? []);
      return json({ list: rows, total: rows.length });
    }
    if (/^\/team\/\d+\/official-games$/.test(path) && method === 'GET') {
      const teamId = Number(path.split('/')[2]);
      const table = officialGames?.[teamId] ?? officialGames?.[String(teamId)] ?? { list: [], total: 0 };
      return json(table);
    }
    if (/^\/team\/\d+$/.test(path)) {
      const id = Number(path.split('/').at(-1));
      // T4 记分表：boxScore.teamNames 提供真实队名（line score / 表头渲染用）
      return json({ id, name: boxScore?.teamNames?.[id] ?? '队' });
    }
    return json({});
  });

  return { state, savedLive, snapshots, reconstructs, playerCreates, playerCreatePaths, privateCreates, privateDeletes, lineupSnapshots, featureReplaces, requestLog };
}

// ── #40 MY TEAM fixture 构造器（后端 API 契约形状）────────────────────
/** GET /team/my-managed 行：{id,name,shortName,logo,leagueId} */
export function buildManagedTeam({ id, name, shortName = '', logo = '', leagueId = 1 }) {
  return { id, name, shortName, logo, leagueId };
}

/** GET /team/{teamId}/player-stats 行：名册字段＋batting/pitching（率值为字符串） */
export function buildPlayerStatsRow({
  playerId, playerName, uniformNo = '', position = '', isCurrent = true, teamId, teamName = '',
  batting = {}, pitching = {},
}) {
  return {
    playerId, playerName, uniformNo, position, isCurrent, teamId, teamName,
    battingGp: 0, pa: 0, ab: 0, r: 0, rbi: 0, h: 0, singles: 0, doubles: 0, triples: 0, hr: 0,
    avg: '0.000', obp: '0.000', slg: '0.000', ops: '0.000', sbPct: '0.000',
    ...batting,
    pitchingGp: 0, gs: 0, w: 0, l: 0, sv: 0, ip: '0.0', whip: '0.00', era: '0.00',
    er: 0, go: 0, fo: 0, goFo: '0.00',
    ...pitching,
  };
}

/** #770 GET /team/{teamId}/private-player-game-log 行（DTO 与 /player/{id}/stats/game-log 完全同形） */
export function buildPlayerGameLogEntry({
  gameId, eventId = 1, gameday = '2026-01-01', eventName = 'Local E2E Event',
  homeTeamId = 12, awayTeamId = 15, homeScore = 0, awayScore = 0,
  teamId = 12, teamName = '主队E2E', isHome = true,
  batting = {}, pitching = {}, fielding = {},
}) {
  return {
    gameId, eventId, gameday, eventName,
    homeTeamId, awayTeamId, homeScore, awayScore,
    teamId, teamName, isHome, batting, pitching, fielding,
  };
}

/**
 * 有快照直接进录制页（离线/兼容性/视觉 spec 共用）。
 * @param {object} opts - 除 viewport/online/conflictPlan 外，boxScore 透传给 installQuickMocks
 *                        （T4 记分表：完赛后记分表数据/失败计划，null = 维持既有行为）。
 * @returns mock 句柄集合
 */
export async function openRecordedPage(page, { online = null, conflictPlan = {}, viewport, boxScore = null, eventScope = null } = {}) {
  const m = await installQuickMocks(page, {
    snapshotJson: JSON.stringify(buildRecordSnapshot()),
    online,
    conflictPlan,
    boxScore,
    eventScope,
  });
  await setAdminAuth(page);
  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00'));
  await page.setViewportSize(viewport ?? { width: 390, height: 844 });
  await page.goto(QUICK_URL);
  await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 15000 });
  return m;
}

// ── 设置流交互（主流程 spec 用）────────────────────────────────
/** 三步设置流：主队选 3 人＋投手 → 客队预填 1-9 建档 → 确认开赛 → 进录制 */
export async function finishSetupFlow(page, { homeCount = 3 } = {}) {
  await expect(page.locator('.qse__pool-item').first()).toBeVisible({ timeout: 15000 });
  for (let i = 0; i < homeCount; i += 1) {
    await page.locator('.qse__pool-item').nth(i).click();
  }
  await page.locator('#qr-pitcher-select').selectOption('101');
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: '预填 1-9' }).click();
  await page.locator('.qsn__submit').click();
  // 9 次 player/create 完成 → 自动进入步骤 3
  await expect(page.getByRole('button', { name: '开始录制' })).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: '开始录制' }).click();
  // lineup-snapshot 保存 → 页面重新 bootstrap → 进录制
  await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 15000 });
}

// ── 录制动作──────────────────────────────────────────────────
/** 连点投球键（kind: strike|ball|foul） */
export async function clickPad(page, kind, times = 1) {
  const key = page.locator(`.qpp__key--${kind}`);
  for (let i = 0; i < times; i += 1) {
    await key.click();
  }
}

/** 三振（好球×3 → 浮层 → 挥空三振 K） */
export async function recordStrikeoutSwing(page) {
  await clickPad(page, 'strike', 3);
  const pick = page.locator('.qsk__pick--swing');
  await expect(pick).toBeVisible({ timeout: 5000 });
  await pick.click();
  await expect(pick).toBeHidden();
}

/** 擊出 → 方向九宮 → 结果 → 确认落定（direction/result/code 文本均为 zh-CN 文案） */
export async function recordHitFlow(page, { directionText, resultText } = {}) {
  await page.locator('.qpp__key--hit').click();
  await page.locator('.qdp__cell', { hasText: directionText }).click();
  await page.locator('.qrp__opt', { hasText: resultText }).click();
  await expect(page.locator('.qbc__confirm')).toBeVisible();
  await page.locator('.qbc__confirm').click();
}

/** 垒包状态断言：base 1-3（null = 空） */
export async function expectBases(page, { 1: b1 = null, 2: b2 = null, 3: b3 = null } = {}) {
  const map = { 1: 'first', 2: 'second', 3: 'third' };
  for (const [num, suffix] of Object.entries(map)) {
    const expectOn = { 1: b1, 2: b2, 3: b3 }[num];
    const loc = page.locator(`.qsb__base--${suffix}`);
    if (expectOn) await expect(loc).toHaveClass(/is-on/);
    else await expect(loc).not.toHaveClass(/is-on/);
  }
}

/** 球数圆点断言（balls 0-4 / strikes 0-3 / outs 0-3） */
export async function expectCounts(page, { balls = 0, strikes = 0, outs = 0 } = {}) {
  await expect(page.locator('.qsb__count--balls .qsb__dot.is-on')).toHaveCount(balls);
  await expect(page.locator('.qsb__count--strikes .qsb__dot.is-on')).toHaveCount(strikes);
  await expect(page.locator('.qsb__count--outs .qsb__dot.is-on')).toHaveCount(outs);
}

// ── 截图取证 ───────────────────────────────────────────────
// 录制页/完赛页内容位于内部滚动容器内，documentElement.scrollHeight 锁在视口高度
// → Playwright fullPage 只展开 document 层级，超出视口的内容一律拍不到（「假绿陷阱」）。
// 滚动容器随断点不同：390 是 .admin-body；1440 是 .el-main.admin-main--mix——
// 沿 quick-record-preview.mjs 的 findScrollContainer 先例：从录制卡向上找第一个可滚动祖先，不写死类名。
// 截图前：①把视口高度放大到容器内容完整入镜（实测 1440 下 footer bottom≈990>900，否则被裁）
// ②等待进场动画（qr-rise，最长 220ms+140ms 延迟）收敛（排除 .qr-live-dot 无限脉冲）
// ③animations:'disabled' 双保险（有限动画快转完成、无限动画回到初始态）。
export async function captureRecordPage(page, path, viewport) {
  let target = viewport.height;
  for (let round = 0; round < 3; round += 1) {
    const needed = await page.evaluate(() => {
      const scrollable = (el) => {
        if (!el || el.nodeType !== 1) return false;
        const cs = getComputedStyle(el);
        return /(auto|scroll|overlay)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1;
      };
      let el = document.querySelector('.qr-card--record') || document.querySelector('.qr-page');
      while (el && el !== document.body && !scrollable(el)) el = el.parentElement;
      const container = el && el !== document.body ? el : document.scrollingElement;
      return Math.ceil(container.getBoundingClientRect().top + window.scrollY + container.scrollHeight);
    });
    if (needed <= target) break;
    target = needed;
    await page.setViewportSize({ width: viewport.width, height: target });
  }
  await expect
    .poll(() => page.evaluate(() => document.getAnimations()
      .filter((a) => (a.effect?.getComputedTiming?.()?.iterations ?? 1) !== Infinity)
      .every((a) => a.playState === 'finished')))
    .toBe(true);
  await page.screenshot({ path, fullPage: true, animations: 'disabled' });
}

/** 深色主题 init 脚本（存证截图用；与 settings store 的 localStorage 键对齐） */
export function setDarkTheme(page) {
  return page.addInitScript(() => {
    localStorage.setItem('bs-ball-admin-settings', JSON.stringify({ theme: 'dark' }));
  });
}

// ── M1 完赛重载出口：记分表 fixture（自 quick-record-boxscore.spec.js 提升至共享）─────
// 数值键全给：完整版合计行 reduce 用 ?? 串接，缺键会 NaN 传染。
const BATTER_VALUE_KEYS = [
  'pa', 'ab', 'r', 'h', 'singles', 'doubles', 'triples', 'hr', 'insideParkHr',
  'gdp', 'sh', 'sf', 'rbi', 'bb', 'ibb', 'hbp', 'io', 'so', 'sb', 'cs', 'e',
];
const PITCHER_VALUE_KEYS = [
  'pitchR', 'er', 'pitchH', 'pitchBbHp', 'pitchDoubles', 'pitchTriples',
  'pitchSh', 'pitchSf', 'pitchIo', 'pickoffAttempts', 'pitchSo', 'pitchHr',
  'pitchInsideParkHr', 'np', 'pitchPa', 'pitchBf', 'pitchBb', 'pitchIbb',
  'pitchHbp', 'wp', 'bk', 'go', 'fo', 'gs', 'svo', 'cg', 'pg', 'w', 'l',
  'sv', 'hld', 'pitAb', 'pitE',
];

function batterRow({ id, teamId, playerId, battingOrder, patch = {} }) {
  return {
    id, teamId, playerId, battingOrder, isPitcher: 0, position: '',
    ...Object.fromEntries(BATTER_VALUE_KEYS.map((k) => [k, 0])),
    ...patch,
  };
}

function pitcherRow({ id, teamId, playerId, ip, listOrder = 1, patch = {} }) {
  return {
    id, teamId, playerId, isPitcher: 1, position: 'P', battingOrder: null,
    ip, listOrder, pitcherOrder: 1,
    ...Object.fromEntries(PITCHER_VALUE_KEYS.map((k) => [k, 0])),
    ...patch,
  };
}

function playerRow({ playerId, teamId, name, number }) {
  return {
    id: playerId, playerId, teamId, name,
    // H32：背号按队注册段（fetchPlayersByTeam 用 current+teamId 匹配覆写 number）
    teamEntries: [{ teamId, number, current: true }],
  };
}

export function buildBoxScoreData() {
  const stats = [];
  // 客队（15）打者 1-9 棒：一棒 安打/得分/打点
  for (let i = 0; i < 9; i += 1) {
    stats.push(batterRow({
      id: 2100 + i, teamId: 15, playerId: 201 + i, battingOrder: i + 1,
      patch: i === 0 ? { pa: 4, ab: 4, r: 1, h: 1, singles: 1, rbi: 1 } : {},
    }));
  }
  // 主队（12）打者 1-9 棒：一棒 安打
  for (let i = 0; i < 9; i += 1) {
    stats.push(batterRow({
      id: 1100 + i, teamId: 12, playerId: 101 + i, battingOrder: i + 1,
      patch: i === 0 ? { pa: 4, ab: 4, h: 1, singles: 1 } : {},
    }));
  }
  // 投手：客 201 完投 7 局；主 101 3 出局（ip=3 → 1 局）
  stats.push(pitcherRow({ id: 3201, teamId: 15, playerId: 201, ip: 7, patch: { pitchPa: 36, pitchBf: 36, np: 95 } }));
  stats.push(pitcherRow({ id: 3101, teamId: 12, playerId: 101, ip: 3, patch: { pitchPa: 4, pitchBf: 4, np: 12 } }));
  const players = [];
  for (let i = 0; i < 9; i += 1) {
    players.push(playerRow({ playerId: 201 + i, teamId: 15, name: `客${i + 1}`, number: String(11 + i) }));
  }
  for (let i = 0; i < 9; i += 1) {
    players.push(playerRow({ playerId: 101 + i, teamId: 12, name: `主${i + 1}`, number: String(1 + i) }));
  }
  return {
    stats,
    players,
    teamNames: { 12: '主队E2E', 15: '客队E2E' },
    game: {
      status: 'final',
      homeScore: 5, awayScore: 3,
      // 逐局：客 [1,0,2,0,0,0,0]=3、主 [1,0,2,0,2,0,0]=5（与 homeScore/awayScore 自洽）
      homeScoreByInning: [1, 0, 2, 0, 2, 0, 0],
      awayScoreByInning: [1, 0, 2, 0, 0, 0, 0],
      homeH: 9, homeE: 1, awayH: 6, awayE: 0,
      totalInnings: 7,
    },
  };
}

/** 完赛：两次点击结束比赛 → 双写成对且 status=final（main-flow/boxscore 共用口径） */
export async function finishGameAndAwaitFinal(page, m) {
  await page.locator('.qr-end-btn').click();
  await expect(page.locator('.qr-end-btn')).toHaveText('再点一次确认结束');
  await page.locator('.qr-end-btn').click();
  await expect(page.locator('.qr-ended__text')).toHaveText('比赛已结束');
  await expect.poll(() =>
    (m.savedLive.length === m.snapshots.length ? m.savedLive.at(-1)?.game?.status : null)
  ).toBe('final');
}
