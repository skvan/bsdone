// 契约测试：MY TEAM 快速记录独立页（Issue #770 重做，/:tenantCode/my-team/quick-record）
// 口径（拍板，不得放宽）：
//   1) 路由 my-team/quick-record 在 PortalLayout children（紧跟 my-team 之后），
//      meta.titleKey='portal.myTeam.quickRecord.title'、meta.requiresPortalAuth=true，无 meta.feature。
//   2) MY TEAM 主页「快速记录」按钮改进门户 quick-record（带 teamId query 透传），不再跳 adminPath('events')，
//      不再依赖 admin events 菜单权限。
//   3) 新页只展示「我方球队」侧三块：快速记录场次（private-games）/ 我方球员数据（statsScope=private）/
//      球员生涯·近 N 场·成长曲线（private-player-game-log + echarts 懒加载）。
//   4) 官方数据区标「正式（official）」徽标；MY TEAM 侧数据统一带球队名称标签；
//      MyTeamStatsPanel 仅做最小可选 prop 增量（默认值保持 MY TEAM 主页行为不变）。
//   5) 新 API myTeamPrivatePlayerGameLog 显式带 X-Scope-Context: manage，返回纯数组。
//   6) 五语 portal.myTeam.quickRecord.* 键齐全同构；en 无汉字；zh-CN 用「私人」不得用「私有」。
//   7) 新模块仅消费 --bs-* 令牌，无硬编码 hex；echarts 颜色经 getComputedStyle 读 CSS 变量。
// 运行：cd bsball-frontend && node --test tests/portalMyTeamQuickRecord.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  toNumber,
  formatAverage,
  sortEntriesAsc,
  sortEntriesDesc,
  aggregateEntries,
  aggregateRecent,
  buildGrowthSeries,
  buildCareerSummary
} from '../src/utils/privatePlayerGrowth.js';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
function read(rel) {
  return fs.readFileSync(path.join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
}
function readLocale(lang) {
  return JSON.parse(fs.readFileSync(path.join(SRC, `locales/${lang}.json`), 'utf8'));
}
function getPath(obj, keyPath) {
  return keyPath.split('.').reduce((cur, key) => (cur == null ? undefined : cur[key]), obj);
}
function styleBlocks(src) {
  return [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
}

function logEntry(gameId, gameday, hits, extra = {}) {
  return {
    gameId,
    eventId: 1,
    gameday,
    eventName: 'Local E2E Event',
    homeTeamId: 12,
    awayTeamId: 15,
    homeScore: 0,
    awayScore: 0,
    teamId: 12,
    teamName: '主队E2E',
    isHome: true,
    batting: { pa: 4, ab: 3, h: hits, hr: 0, rbi: 0, ...extra },
    pitching: {},
    fielding: {}
  };
}

// ===== 路由与入口 =====

test('路由：my-team/quick-record 兄弟路由（requiresPortalAuth + titleKey，无 meta.feature）', () => {
  const router = read('router/index.js');
  assert.ok(
    router.includes("import PortalMyTeamQuickRecord from '../views/portal/PortalMyTeamQuickRecord.vue';"),
    '缺少 PortalMyTeamQuickRecord 组件 import'
  );
  const line = router.split('\n').find((l) => l.includes("path: 'my-team/quick-record'"));
  assert.ok(line, '缺少 my-team/quick-record 路由');
  assert.ok(line.includes("name: 'PortalMyTeamQuickRecord'"), '路由 name 不符');
  assert.ok(line.includes('component: PortalMyTeamQuickRecord'), '路由 component 未接线');
  assert.ok(line.includes("titleKey: 'portal.myTeam.quickRecord.title'"), '路由 titleKey 不符');
  assert.ok(line.includes('requiresPortalAuth: true'), '路由缺 requiresPortalAuth');
  assert.ok(!line.includes('feature'), '门户路由不得加 meta.feature');
  assert.ok(
    router.indexOf("path: 'my-team'") < router.indexOf("path: 'my-team/quick-record'"),
    'quick-record 路由须在 my-team 之后'
  );
});

test('入口改造：快速记录按钮进门户 quick-record（teamId 透传），不再跳管理端赛事域', () => {
  const page = read('views/portal/PortalMyTeam.vue');
  const start = page.indexOf('function goQuickRecord()');
  assert.ok(start >= 0, '缺少 goQuickRecord');
  const body = page.slice(start, page.indexOf('function ', start + 10));
  assert.ok(body.includes("path: portalPath('my-team/quick-record')"), '未跳门户 quick-record 页');
  assert.ok(
    body.includes('query: route.query.teamId ? { teamId: route.query.teamId } : {}'),
    '未透传 teamId query'
  );
  assert.ok(!body.includes("adminPath('events')"), '仍跳管理端 events');
  assert.ok(!body.includes('canAccess'), '快速记录入口仍受 admin events 菜单权限阻塞');
  assert.ok(!page.includes("router.push(adminPath('events'))"), '页面仍残留跳管理端赛事列表');
});

test('新页相对 import 全部可解析（防目录深度错位回归）', () => {
  const files = [
    'views/portal/PortalMyTeamQuickRecord.vue',
    'components/portal/myteam/MyTeamPlayerGrowthPanel.vue',
    'components/portal/myteam/MyTeamStatsPanel.vue'
  ];
  const importRe = /(?:from|import\()\s*['"](\.[^'"]+)['"]/g;
  for (const rel of files) {
    const src = read(rel);
    const dir = path.dirname(path.join(SRC, rel));
    for (const m of src.matchAll(importRe)) {
      const target = path.resolve(dir, m[1]);
      const hit = ['', '.js', '.vue', '.css', '.json'].some((ext) => fs.existsSync(target + ext));
      assert.ok(hit, `${rel} 的 import '${m[1]}' 无法解析`);
    }
  }
});

// ===== 页面与面板 =====

test('PortalMyTeamQuickRecord：三态 + 资格闸门 + 球队切换 + 三分区 + 详情抽屉', () => {
  const page = read('views/portal/PortalMyTeamQuickRecord.vue');
  // 样式接线与资格闸门
  assert.ok(page.includes("import '../../styles/my-team.css'"), '未 import my-team.css');
  assert.ok(page.includes("import { useMyTeamAccess } from '../../composables/useMyTeamAccess'"), '未接 useMyTeamAccess');
  assert.ok(page.includes('await refresh()'), '未经 /auth/me 刷新资格');
  assert.ok(page.includes('if (!eligible.value)'), '缺少资格判定');
  assert.ok(page.includes("router.replace(portalPath('me'))"), '无资格未导我的主场');
  // 球队清单与选队
  assert.ok(page.includes('myManagedTeams()'), '未走 my-managed 加载球队');
  assert.ok(page.includes('selectedTeamId.value = hit ? hit.id : list[0].id'), '未默认选第一队/query 命中');
  assert.ok(
    page.includes('router.replace({ query: { ...route.query, teamId: String(id) } })'),
    '球队切换未写回 query'
  );
  // 页头：返回 / 标题 / lead / 球队 chip
  for (const key of ['title', 'lead', 'back', 'teamTag']) {
    assert.ok(page.includes(`t('portal.myTeam.quickRecord.${key}')`), `页头缺文案键 ${key}`);
  }
  // 三态与 testid
  for (const id of [
    'qr-teams-error', 'qr-empty', 'qr-back-link', 'qr-team-tag', 'qr-team-switcher',
    'qr-section-games', 'qr-section-stats', 'qr-section-growth',
    'qr-section-games-team', 'qr-section-stats-team', 'qr-section-growth-team'
  ]) {
    assert.ok(page.includes(`data-testid="${id}"`), `缺少 testid ${id}`);
  }
  assert.ok(page.includes(':data-testid="`qr-team-option-${team.id}`"'), '缺少逐队选项 testid');
  // m-1 方案 A：场次+数据合并为单个 MyTeamStatsPanel（showGames+showStats 同时开启，
  // private-games 只请求一次，赛事/年份筛选选项完整）；数据区标题经 #stats-head 插槽呈现
  assert.equal((page.match(/<MyTeamStatsPanel/g) ?? []).length, 1, '应内嵌单个 MyTeamStatsPanel（场次与数据合并）');
  assert.ok(page.includes('view-mode="private"'), '未固定 private 视图');
  assert.ok(page.includes(':private-only="true"'), '未传 private-only 隐藏官方区');
  assert.ok(page.includes(':show-games="true"'), '未显式开启 show-games');
  assert.ok(page.includes(':show-stats="true"'), '未显式开启 show-stats');
  assert.ok(!page.includes(':show-games="false"'), '不应关闭 show-games（m-1：stats 筛选需 private-games 选项数据）');
  assert.ok(!page.includes(':show-stats="false"'), '不应关闭 show-stats');
  assert.ok(page.includes('<template #stats-head>'), '缺少数据区标题插槽 #stats-head（m-1 单实例布局）');
  assert.ok(page.includes(':show-team-tag="true"'), '未开启球队标签');
  assert.ok(page.includes('@open-detail="openDetail"'), '未接 open-detail');
  assert.ok(page.includes('<MyTeamPlayerGrowthPanel :team="selectedTeam" />'), '未内嵌成长面板');
  // 详情抽屉复刻 PortalMyTeam
  assert.ok(page.includes("import PlayerDetailContent from '../../components/admin/PlayerDetailContent.js'"), '未复用 PlayerDetailContent');
  assert.ok(page.includes('<el-drawer'), '缺少详情抽屉');
  assert.ok(page.includes(':size="detailDrawerSize"'), '抽屉尺寸未按视口切换');
  assert.ok(page.includes("window.innerWidth < 768 ? '100%' : '860px'"), '抽屉尺寸口径不符');
  assert.ok(page.includes('playerApi.get(playerId)'), '详情未取球员');
  assert.ok(page.includes('teamApi.get(player.teamId)'), '详情未取球队');
  assert.ok(page.includes('leagueApi.get(detailTeam.value.leagueId)'), '详情未取联盟');
});

test('MyTeamStatsPanel 最小增量：可选 props 默认保主页行为 + 官方徽标 + 球队标签', () => {
  const src = read('components/portal/myteam/MyTeamStatsPanel.vue');
  for (const prop of [
    'privateOnly: { type: Boolean, default: false }',
    'showGames: { type: Boolean, default: true }',
    'showStats: { type: Boolean, default: true }',
    'showTeamTag: { type: Boolean, default: false }'
  ]) {
    assert.ok(src.includes(prop), `缺少可选 prop：${prop}`);
  }
  assert.ok(src.includes('v-if="viewMode === \'private\' && showGames"'), '私人场次区未接 showGames');
  assert.ok(src.includes('v-if="showTeamTag"'), '场次行未接 showTeamTag');
  assert.ok(src.includes('data-testid="pg-team-tag"'), '缺少场次球队标签 testid');
  assert.ok(src.includes('{{ team.name }}'), '球队标签未渲染当前球队名');
  assert.ok(src.includes('v-if="viewMode === \'official\' && !privateOnly"'), '官方区未接 privateOnly');
  for (const id of ['pg-official-badge', 'pg-official-games-badge', 'pg-stats-official-badge']) {
    assert.ok(src.includes(`data-testid="${id}"`), `缺少官方徽标 testid ${id}`);
  }
  assert.ok(src.includes("t('portal.myTeam.quickRecord.officialBadge')"), '官方区未用新徽标键');
  // 既有锁定字符串保持完整
  assert.ok(src.includes("viewMode: { type: String, default: 'private' }"), '既有 viewMode prop 被改');
  assert.ok(src.includes("statsScope: props.viewMode === 'official' ? 'official' : 'private'"), '既有一口径传参被改');
  assert.ok(
    src.includes("t(viewMode === 'official' ? 'portal.myTeam.stats.officialSection' : 'portal.myTeam.stats.privateSection')"),
    '既有标题分流表达式被改'
  );
  assert.ok(src.includes('function rawRateCol() {\n  return false;\n}'), '既有率值直通判定被改');
  assert.ok(src.includes('if (!props.showStats) return;'), '数据加载未按 showStats 守卫');
  // m-1/M-1：数据区标题插槽、loadPrivateGames 的 showGames 守卫、记录表跳转 OR 放行
  assert.ok(src.includes('<slot name="stats-head" />'), '缺少数据区标题插槽 #stats-head');
  assert.ok(src.includes('if (props.showGames) loadPrivateGames();'), 'loadPrivateGames 未按 showGames 守卫');
  assert.ok(
    src.includes("!auth.canAccess(adminPath('events')) && !canQuickRecord.value"),
    '记录表跳转预判未兼容 quick_record 闸门'
  );
});

// ===== API 封装与成长计算 =====

test('business.js：myTeamPrivatePlayerGameLog 封装（manage 头 / query 参数 / 数组解包）', () => {
  const api = read('api/business.js');
  assert.ok(
    api.includes('myTeamPrivatePlayerGameLog: (teamId, { playerId, limit = 30, gameMode } = {}) =>'),
    '缺少 myTeamPrivatePlayerGameLog 签名'
  );
  assert.ok(api.includes('/api/team/${teamId}/private-player-game-log'), '端点路径不符');
  const start = api.indexOf('myTeamPrivatePlayerGameLog:');
  const body = api.slice(start, api.indexOf('myTeamOfficialGames:', start));
  assert.ok(body.includes('myTeamQueryUrl('), '未复用 query 序列化');
  assert.ok(body.includes('MY_TEAM_MANAGE_HEADERS'), '未带 manage 头');
  assert.ok(body.includes("method: 'GET'"), '方法不为 GET');
  assert.ok(body.includes('if (gameMode) params.gameMode = gameMode;'), 'gameMode 未透传');
  assert.ok(body.includes('Array.isArray(r?.data) ? r.data : []'), '未解包为纯数组');
  assert.ok(api.includes('myTeamPrivateGames: (teamId) =>'), '既有 myTeamPrivateGames 被删');
});

test('privatePlayerGrowth 纯计算：聚合 / 近 N 场 / 成长序列 / 生涯回退', () => {
  assert.equal(toNumber('12'), 12);
  assert.equal(toNumber(null), 0);
  assert.equal(formatAverage(2, 6), '0.333');
  assert.equal(formatAverage(0, 0), '0.000');

  const entries = [
    logEntry(103, '2026-01-03', 2, { ab: 4, pa: 5, hr: 1, rbi: 2 }),
    logEntry(101, '2026-01-01', 1, { ab: 3, pa: 4 }),
    logEntry(102, '2026-01-02', 0, { ab: 4, pa: 4 }),
    logEntry(104, '2026-01-04', 3, { ab: 4, pa: 5 })
  ];

  // 升序/降序
  assert.deepEqual(sortEntriesAsc(entries).map((e) => e.gameId), [101, 102, 103, 104]);
  assert.deepEqual(sortEntriesDesc(entries).map((e) => e.gameId), [104, 103, 102, 101]);

  // 聚合
  const all = aggregateEntries(entries);
  assert.equal(all.games, 4);
  assert.equal(all.h, 6);
  assert.equal(all.ab, 15);
  assert.equal(all.hr, 1);
  assert.equal(all.rbi, 2);
  assert.equal(all.avg, '0.400');

  // 近 N 场：按 gameday 降序取最近 n 场
  const recent2 = aggregateRecent(entries, 2);
  assert.equal(recent2.limit, 2);
  assert.equal(recent2.games, 2);
  assert.equal(recent2.h, 5); // 104(3) + 103(2)
  assert.equal(recent2.avg, '0.625'); // 5/8
  const recent5 = aggregateRecent(entries, 5);
  assert.equal(recent5.games, 4);

  // 成长序列：升序、累计安打、5 场滚动均值（场均安打）
  const series = buildGrowthSeries(entries, { windowSize: 5, maxPoints: 30 });
  assert.equal(series.windowSize, 5);
  assert.equal(series.totalGames, 4);
  assert.deepEqual(series.points.map((p) => p.gameId), [101, 102, 103, 104]);
  assert.deepEqual(series.points.map((p) => p.hits), [1, 0, 2, 3]);
  assert.deepEqual(series.points.map((p) => p.cumulativeHits), [1, 1, 3, 6]);
  assert.equal(series.points[0].rollingAvg, 1);
  assert.equal(series.points[1].rollingAvg, 0.5);
  assert.equal(series.points[3].rollingAvg, 1.5); // (1+0+2+3)/4
  assert.equal(series.summary.games, 4);
  assert.equal(series.summary.totalHits, 6);
  assert.equal(series.summary.rollingAvg, 1.5);

  // 每系列 ≤30 点：40 场只取最近 30 场
  const many = Array.from({ length: 40 }, (_, i) => logEntry(200 + i, `2026-02-${String((i % 28) + 1).padStart(2, '0')}`, 1));
  const capped = buildGrowthSeries(many, { windowSize: 5, maxPoints: 30 });
  assert.equal(capped.points.length, 30, '成长序列点数必须 ≤30');
  assert.equal(capped.summary.totalGames, 40);
  assert.equal(capped.points[29].cumulativeHits, 30);
  assert.equal(capped.points[29].rollingAvg, 1);

  // 生涯合计：优先 player-stats 行
  const row = { battingGp: 10, pa: 40, ab: 35, h: 12, hr: 2, rbi: 8, avg: '0.343' };
  const careerRow = buildCareerSummary(row, entries);
  assert.equal(careerRow.source, 'row');
  assert.equal(careerRow.games, 10);
  assert.equal(careerRow.h, 12);
  assert.equal(careerRow.avg, '0.343');
  // 行字段不足（空行）→ 回退 gameLog 聚合
  const careerLog = buildCareerSummary({ battingGp: null, pa: null, ab: null, h: null, hr: null, rbi: null }, entries);
  assert.equal(careerLog.source, 'log');
  assert.equal(careerLog.games, 4);
  assert.equal(careerLog.h, 6);
  assert.equal(careerLog.avg, '0.400');
  assert.equal(buildCareerSummary(null, []).h, 0);

  // m-3：滚动均值 warm-up 在完整升序场次上计算（>30 场时尾部窗口首点基于完整 5 场）
  const warmup = Array.from({ length: 35 }, (_, i) => {
    const day = new Date(Date.UTC(2026, 2, 1 + i)).toISOString().slice(0, 10);
    return logEntry(300 + i, day, i < 3 ? 4 : 1);
  });
  const warmSeries = buildGrowthSeries(warmup, { windowSize: 5, maxPoints: 30 });
  assert.equal(warmSeries.points.length, 30, 'm-3 截取尾部 30 点');
  // 展示窗口首点 = 升序第 6 场（index 5）；窗口为第 2..6 场 = [4,4,1,1,1] → 11/5 = 2.2
  assert.equal(warmSeries.points[0].gameId, 305);
  assert.equal(warmSeries.points[0].index, 1);
  assert.equal(warmSeries.points[0].cumulativeHits, 1);
  assert.equal(warmSeries.points[0].windowGames, 5);
  assert.equal(warmSeries.points[0].rollingAvg, 2.2);
  assert.equal(warmSeries.points[29].cumulativeHits, 30);
  assert.equal(warmSeries.points[29].rollingAvg, 1);

  // m-2：纯投手（row battingGp=0、pitchingGp>0 + N 条日志）→ 回退日志聚合且场次取较大值
  const pitcherRow = {
    battingGp: 0, pitchingGp: 6, fieldingGp: 0,
    pa: 0, ab: 0, h: 0, hr: 0, rbi: 0, avg: '0.000'
  };
  const pitcherEntries = [
    logEntry(401, '2026-04-01', 1, { ab: 3 }),
    logEntry(402, '2026-04-02', 0, { ab: 3 }),
    logEntry(403, '2026-04-03', 2, { ab: 4 })
  ];
  const pitcherCareer = buildCareerSummary(pitcherRow, pitcherEntries);
  assert.equal(pitcherCareer.source, 'log', '纯投手生涯应回退日志聚合');
  assert.equal(pitcherCareer.games, 6, '场次取 row 总出场(pitchingGp=6) 与日志 3 场的较大值');
  assert.equal(pitcherCareer.h, 3);
  assert.equal(pitcherCareer.avg, '0.300');
  // 纯投手 row battingGp=0/pitchingGp=6 且无日志：场次不得显示 0
  const pitcherNoLog = buildCareerSummary(pitcherRow, []);
  assert.equal(pitcherNoLog.games, 6, '纯投手无日志时场次按总出场呈现');
  // row 总出场为 0（全零行）+ 日志 N 场 → 场次取日志 N
  const zeroRow = { battingGp: 0, pitchingGp: 0, fieldingGp: 0, pa: 0, ab: 0, h: 0, hr: 0, rbi: 0, avg: '0.000' };
  const zeroCareer = buildCareerSummary(zeroRow, pitcherEntries);
  assert.equal(zeroCareer.source, 'log');
  assert.equal(zeroCareer.games, 3, '行总出场为 0 时生涯场次回退日志聚合');
  // 普通打者：row 优先，场次仍取 row 总出场与日志场次的较大值（不出现生涯 < 近期）
  const batterCareer = buildCareerSummary({ battingGp: 2, pa: 8, ab: 6, h: 2, hr: 0, rbi: 1, avg: '0.333' }, pitcherEntries);
  assert.equal(batterCareer.source, 'row');
  assert.equal(batterCareer.games, 3, '普通打者生涯场次不小于日志/近期场次');
  assert.equal(batterCareer.h, 2);
  assert.equal(batterCareer.avg, '0.333');
});

test('MyTeamPlayerGrowthPanel：private 数据源 / 近 5·10·20 / echarts 懒加载与生命周期', () => {
  const src = read('components/portal/myteam/MyTeamPlayerGrowthPanel.vue');
  assert.ok(
    src.includes("import { teamPlayerStats, gameApi } from '../../../api/business'"),
    '数据源未走 business 封装'
  );
  assert.ok(
    src.includes("teamPlayerStats(props.team.id, { statsScope: 'private', page: 1, pageSize: 100 })"),
    '球员/生涯数据未固定 statsScope=private'
  );
  assert.ok(src.includes('gameApi.myTeamPrivatePlayerGameLog(props.team.id'), '逐场日志未走新 API');
  assert.ok(src.includes('const GAME_LOG_LIMIT = 100;'), '逐场日志 limit 非 100');
  assert.ok(src.includes('const RECENT_OPTIONS = [5, 10, 20];'), '近 N 场选项不全');
  assert.ok(src.includes('const GROWTH_WINDOW = 5;'), '滚动均值窗口非 5');
  assert.ok(src.includes('const GROWTH_MAX_POINTS = 30;'), '曲线点数上限非 30');
  assert.ok(src.includes("from '../../../utils/privatePlayerGrowth.js'"), '未复用纯计算工具');
  for (const fn of ['aggregateRecent', 'buildCareerSummary', 'buildGrowthSeries']) {
    assert.ok(src.includes(fn), `未使用 ${fn}`);
  }
  // echarts 懒加载（禁静态 import）
  assert.ok(src.includes("import('../../../utils/echartsVendor.js')"), 'echarts 未动态懒加载');
  assert.ok(!/from\s+['"]echarts/.test(src), '不得静态 import echarts');
  // 主题变量 + 监听 + resize + dispose + reduced-motion
  assert.ok(src.includes('getComputedStyle'), '未用 getComputedStyle 读 CSS 变量');
  for (const token of ['--bs-chart-1', '--bs-chart-2', '--bs-chart-fill', '--bs-chart-grid']) {
    assert.ok(src.includes(token), `未消费图表令牌 ${token}`);
  }
  assert.ok(src.includes('new MutationObserver'), '未监听主题变化');
  assert.ok(src.includes("attributeFilter: ['class', 'data-portal-theme']"), '主题监听属性不全');
  assert.ok(src.includes('new ResizeObserver'), '未监听尺寸变化');
  assert.ok(src.includes('onBeforeUnmount'), '缺少卸载清理');
  assert.ok(src.includes('dispose'), '未 dispose 图表');
  assert.ok(src.includes('prefers-reduced-motion'), '未尊重减少动效偏好');
  // 可访问性与浮层
  assert.ok(src.includes('role="img"'), '图表缺 role=img');
  assert.ok(src.includes(':aria-label="chartAria"'), '图表缺 aria-label');
  // m-3/m-4：文案参数化 + 双 y 轴（左累计安打 / 右滚动场均安打）
  assert.ok(
    src.includes("t('portal.myTeam.quickRecord.growth.chartWindowNote', { points: GROWTH_MAX_POINTS, window: GROWTH_WINDOW })"),
    'chartWindowNote 未参数化传 points/window'
  );
  assert.ok(src.includes('yAxisIndex: 0') && src.includes('yAxisIndex: 1'), '双 y 轴未接线（累计安打/滚动场均安打）');
  assert.ok(src.includes("position: 'right'"), '第二 y 轴未置右侧');
  assert.ok(src.includes('splitLine: { show: false }'), '右轴网格线未关闭（防双轴网格压叠）');
  assert.ok(src.includes('rolling: growth.value.summary.rollingAvg'), 'chartSummary 未传滚动均值');
  assert.ok(src.includes(':teleported="false"'), '下拉浮层未关 teleport');
  // 空错态 testid 齐备
  for (const id of [
    'qr-growth-panel', 'qr-player-select', 'qr-growth-team-tag', 'qr-growth-players-error',
    'qr-growth-players-empty', 'qr-growth-loading', 'qr-growth-error', 'qr-career-card',
    'qr-career-games', 'qr-career-h', 'qr-career-avg', 'qr-career-log-note', 'qr-growth-no-games',
    'qr-recent-card', 'qr-recent-games', 'qr-recent-h', 'qr-recent-avg', 'qr-growth-chart-card',
    'qr-growth-summary', 'qr-growth-chart', 'qr-growth-chart-empty'
  ]) {
    assert.ok(src.includes(`data-testid="${id}"`), `成长面板缺少 testid ${id}`);
  }
  assert.ok(src.includes(':data-testid="`qr-range-${n}`"'), '缺少近 N 场切换 testid');
});

test('设计约束：新模块仅 --bs-* 令牌、无硬编码 hex/rgb、断点与 reduced-motion 齐备', () => {
  const files = [
    'views/portal/PortalMyTeamQuickRecord.vue',
    'components/portal/myteam/MyTeamPlayerGrowthPanel.vue'
  ];
  for (const rel of files) {
    const src = read(rel);
    const styles = styleBlocks(src);
    assert.ok(styles.length > 0, `${rel} 缺少样式块`);
    const css = styles.join('\n');
    assert.ok(css.includes('var(--bs-'), `${rel} 未消费 --bs-* 令牌`);
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(css), `${rel} 样式存在硬编码 hex`);
    assert.ok(!/\brgba?\(/.test(css), `${rel} 样式存在硬编码 rgb/rgba`);
    assert.ok(css.includes('@media (max-width: 768px)'), `${rel} 缺 768 断点`);
    assert.ok(css.includes('@media (max-width: 640px)'), `${rel} 缺 640 断点`);
    assert.ok(css.includes('prefers-reduced-motion'), `${rel} 缺 reduced-motion 适配`);
  }
  // MyTeamStatsPanel 新增徽标/球队标签规则同样不得引入 hex（历史规则自带令牌 fallback，不在此断言）
  const panel = read('components/portal/myteam/MyTeamStatsPanel.vue');
  const panelCss = styleBlocks(panel).join('\n');
  assert.ok(panelCss.includes('.pg-official-badge'), '缺少官方徽标样式');
  assert.ok(panelCss.includes('.pg-list__team'), '缺少球队标签样式');
  for (const selector of ['.pg-official-badge', '.pg-list__team']) {
    const at = panelCss.indexOf(selector);
    const rule = panelCss.slice(at, panelCss.indexOf('}', at) + 1);
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(rule), `${selector} 硬编码 hex`);
    assert.ok(!/\brgba?\(/.test(rule), `${selector} 硬编码 rgb/rgba`);
    assert.ok(rule.includes('var(--bs-'), `${selector} 未消费 --bs-* 令牌`);
  }
  // 纯计算工具无 DOM/依赖副作用
  const util = read('utils/privatePlayerGrowth.js');
  assert.ok(!/\bwindow\b|\bdocument\b/.test(util.replace(/\/\/.*$/gm, '')), '纯计算工具不得依赖 DOM');
});

test('i18n：五语 portal.myTeam.quickRecord 同构、键齐备、en 无汉字、zh-CN 用「私人」', () => {
  const langs = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'];
  const flat = (obj, prefix = '') =>
    Object.entries(obj).flatMap(([k, v]) =>
      v && typeof v === 'object' ? flat(v, prefix + k + '.') : [prefix + k]
    );
  const base = flat(readLocale('zh-TW').portal.myTeam.quickRecord).sort();
  const required = [
    'title', 'lead', 'back', 'teamTag', 'officialBadge', 'checking', 'switchTeam',
    'loadTeamsFailed', 'emptyTeams', 'emptyTeamsDesc',
    'sections.games', 'sections.gamesDesc', 'sections.stats', 'sections.statsDesc',
    'sections.growth', 'sections.growthDesc',
    'growth.selectPlayer', 'growth.playersEmpty', 'growth.playersLoadFailed',
    'growth.loadFailed', 'growth.loadDenied', 'growth.noGames', 'growth.careerTitle',
    'growth.careerFromLogNote', 'growth.recentTitle', 'growth.recentRangeLabel',
    'growth.recentOption', 'growth.chartTitle', 'growth.chartWindowNote',
    'growth.chartCumulativeHits', 'growth.chartRollingAvg', 'growth.chartSummary',
    'growth.chartAria', 'growth.tooltipDate',
    'growth.metrics.games', 'growth.metrics.pa', 'growth.metrics.ab', 'growth.metrics.h',
    'growth.metrics.hr', 'growth.metrics.rbi', 'growth.metrics.avg'
  ];
  for (const key of required) {
    assert.ok(base.includes(key), `zh-TW 缺少 quickRecord 键 ${key}`);
  }
  for (const lang of langs) {
    const keys = flat(readLocale(lang).portal.myTeam.quickRecord).sort();
    assert.deepEqual(keys, base, `${lang} quickRecord 键与 zh-TW 不同构`);
    for (const key of required) {
      const value = getPath(readLocale(lang), `portal.myTeam.quickRecord.${key}`);
      assert.ok(typeof value === 'string' && value.trim().length > 0, `${lang} quickRecord.${key} 为空`);
    }
  }
  // m-3/m-4：chartWindowNote 参数化占位符五语同构；chartSummary 含滚动均值参数
  for (const lang of langs) {
    const note = getPath(readLocale(lang), 'portal.myTeam.quickRecord.growth.chartWindowNote');
    assert.ok(
      note.includes('{points}') && note.includes('{window}'),
      `${lang} chartWindowNote 未参数化（需含 {points}/{window}）`
    );
    const rolling = getPath(readLocale(lang), 'portal.myTeam.quickRecord.growth.chartRollingAvg');
    assert.ok(rolling.includes('{n}'), `${lang} chartRollingAvg 缺 {n}`);
    const summary = getPath(readLocale(lang), 'portal.myTeam.quickRecord.growth.chartSummary');
    for (const ph of ['{games}', '{hits}', '{rolling}', '{window}', '{avg}']) {
      assert.ok(summary.includes(ph), `${lang} chartSummary 缺占位符 ${ph}`);
    }
  }
  // zh-CN 用「私人」不得用「私有」；官方徽标含 official 标注
  const zh = readLocale('zh-CN').portal.myTeam.quickRecord;
  for (const key of flat(zh)) {
    const value = String(getPath(zh, key));
    assert.ok(!value.includes('私有'), `zh-CN quickRecord.${key} 不得使用「私有」`);
  }
  assert.ok(zh.officialBadge.includes('official'), 'zh-CN officialBadge 未标 official');
  // en quickRecord 无汉字
  const en = readLocale('en').portal.myTeam.quickRecord;
  for (const key of flat(en)) {
    const value = String(getPath(en, key));
    assert.ok(!/[\u4e00-\u9fff]/.test(value), `en quickRecord.${key} 含汉字`);
  }
  // 源码引用的全部 quickRecord 键在五语均存在（防漏键）
  const sources = [
    read('views/portal/PortalMyTeamQuickRecord.vue'),
    read('components/portal/myteam/MyTeamPlayerGrowthPanel.vue'),
    read('components/portal/myteam/MyTeamStatsPanel.vue')
  ].join('\n');
  const used = new Set();
  for (const m of sources.matchAll(/t\('(portal\.myTeam\.quickRecord\.[A-Za-z0-9_.]+)'/g)) {
    used.add(m[1].slice('portal.myTeam.'.length));
  }
  assert.ok(used.size >= 20, '源码引用的 quickRecord 键过少（疑似接线缺失）');
  for (const lang of langs) {
    const locale = readLocale(lang);
    for (const key of used) {
      const value = getPath(locale, `portal.myTeam.${key}`);
      assert.ok(typeof value === 'string' && value.length > 0, `${lang} 缺键 portal.myTeam.${key}`);
    }
  }
});
