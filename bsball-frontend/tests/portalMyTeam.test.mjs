// 契约测试：MY TEAM 页（任务 #39，/:tenantCode/my-team）
// 口径（拍板，不得放宽）：
//   1) 路由 my-team 在 PortalLayout children，meta.requiresPortalAuth=true；页面闸门与 PortalEntry 同口径
//      （useMyTeamAccess().refresh 后 !eligible → 导 /me）。
//   2) 球队切换器唯一权威来源 GET /team/my-managed；名册 playerApi.list({teamId},{scope:'manage'})
//      伺服器分页/排序/搜索（禁 fetchPlayersByTeam 全量拉）；数据 GET /team/{teamId}/player-stats。
//   3) 管理域读取显式带 X-Scope-Context: manage（门户壳不自动附加）。
//   4) code=1000(no_data) 走空态不报错（isSuccessCode 1000-1999 成功 + myManagedTeams 非数组回 []）。
//   5) e2e testid 契约（任务 #40 定案）：my-team-switcher / my-team-option-{teamId} / my-team-roster /
//      my-team-stats / my-team-actions（含快速记录→门户 my-team/quick-record）/ my-team-empty；默认选第一队；
//      率值字串原样呈现（不走 formatStatsRate）。
//   6) 五语 portal.myTeam.* 键齐全；myteam 组件相对 import 必须可解析（防目录深度批量错位）。
// 运行：cd bsball-frontend && node --test tests/portalMyTeam.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
function read(rel) {
  return fs.readFileSync(path.join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
}
function readLocale(lang) {
  return JSON.parse(fs.readFileSync(path.join(SRC, `locales/${lang}.json`), 'utf8'));
}

test('路由：my-team 在门户外壳 children，import 接线与 meta 完整', () => {
  const router = read('router/index.js');
  assert.ok(
    router.includes("import PortalMyTeam from '../views/portal/PortalMyTeam.vue'"),
    'PortalMyTeam 未接线'
  );
  assert.ok(
    router.includes(
      "{ path: 'my-team', name: 'PortalMyTeam', component: PortalMyTeam, meta: { titleKey: 'portal.myTeam.title', requiresPortalAuth: true } }"
    ),
    'my-team 路由定义不符（titleKey/requiresPortalAuth）'
  );
  // 位于 me 路由之后、同一 children 区块（门户外壳内）
  const meIdx = router.indexOf("path: 'me'");
  const myTeamIdx = router.indexOf("path: 'my-team'");
  assert.ok(meIdx >= 0 && myTeamIdx > meIdx, 'my-team 路由未置于门户外壳 me 路由之后');
});

test('API：manage 封装显式带 X-Scope-Context: manage，端点与失败口径正确', () => {
  const api = read('api/business.js');
  assert.ok(
    api.includes("const MY_TEAM_MANAGE_HEADERS = { 'X-Scope-Context': 'manage' };"),
    '缺少 manage 头常量'
  );
  assert.ok(
    api.includes("request('/api/team/my-managed', { method: 'GET', headers: MY_TEAM_MANAGE_HEADERS })"),
    'my-managed 未显式带 manage 头'
  );
  assert.ok(api.includes('`/api/team/${teamId}/player-stats`'), '缺少 player-stats 端点');
  assert.ok(
    api.includes('`/api/team/${teamId}/event-registrations`'),
    '缺少 event-registrations 端点'
  );
  // myManagedTeams：非数组回 []（与失败 null 区分，空态不误报）
  const start = api.indexOf('export async function myManagedTeams()');
  const end = api.indexOf('\n}', start);
  const body = api.slice(start, end);
  assert.ok(body.includes('Array.isArray(data) ? data : []'), 'myManagedTeams 非数组未回空数组');
  assert.ok(body.includes('return null'), 'myManagedTeams 失败未回 null（无法与空态区分）');
  // teamPlayerStats：eventIds/years 数组转逗号字串
  const statsStart = api.indexOf('export function teamPlayerStats(');
  const statsBody = api.slice(statsStart, api.indexOf('\n}', statsStart));
  assert.ok(statsBody.includes("query.eventIds.join(',')"), 'eventIds 未按逗号串联');
  assert.ok(statsBody.includes("query.years.join(',')"), 'years 未按逗号串联');
});

test('API：playerApi.list 可选 scope=manage 分支，默认行为不变', () => {
  const api = read('api/business.js');
  const start = api.indexOf('export const playerApi = {');
  const end = api.indexOf('\n};', start);
  const body = api.slice(start, end);
  assert.ok(body.includes('list: (params, options) =>'), 'list 未提供 options 第二参');
  assert.ok(body.includes("if (options?.scope === 'manage')"), '缺少 manage 分支');
  assert.ok(
    body.includes("fetchManageListResult('/api/player/list', query)"),
    'manage 分支未走带 manage 头的封装'
  );
  assert.ok(body.includes("return fetchList('/api/player/list', query);"), '默认路径行为被改动');
});

test('code=1000(no_data) 契约：isSuccessCode 1000-1999 成功，页面走空态不报错', () => {
  const req = read('api/request.js');
  assert.ok(
    req.includes('return code === 200 || (code >= 1000 && code < 2000);'),
    'isSuccessCode 未把 1000-1999 视为成功（no_data 会被误判为错误）'
  );
  const page = read('views/portal/PortalMyTeam.vue');
  assert.ok(page.includes("teamsState.value = 'empty'"), '空清单未进入 empty 态');
  assert.ok(page.includes('data-testid="my-team-empty"'), '缺少空态 testid');
});

test('名册：伺服器分页/排序/搜索，禁全量拉取，复用管理端骨架与分页', () => {
  const src = read('components/portal/myteam/MyTeamRosterPanel.vue');
  assert.ok(!src.includes('fetchPlayersByTeam('), '禁用 fetchPlayersByTeam 全量拉取');
  assert.ok(src.includes("{ scope: 'manage' }"), '名册请求未走 manage 域');
  assert.ok(src.includes('page: page.value') && src.includes('pageSize: pageSize.value'), '缺少伺服器分页参数');
  assert.ok(src.includes("sortProp.value = 'name'"), '姓名排序未映射 Player 实体属性 name');
  assert.ok(
    src.includes("import AdminListScaffold from '../../admin/AdminListScaffold.js'"),
    '未复用 AdminListScaffold'
  );
  assert.ok(src.includes('fill-mode'), 'AdminListScaffold 未启用 fill-mode');
  assert.ok(src.includes('admin-main'), '缺少 .admin-main 骨架高度适配宿主');
  assert.ok(
    src.includes("import AdminPagination from '../../admin/AdminPagination.js'"),
    '未复用 AdminPagination'
  );
  // 管理动作齐备：邀请/导入/编辑（经历段）/移出/认领徽章
  for (const name of ['InvitePlayerDialog', 'MyTeamImportDialog', 'PlayerTeamEntriesEditor', 'PlayerClaimedBadge']) {
    assert.ok(src.includes(name), `缺少管理动作组件 ${name}`);
  }
  assert.ok(src.includes('removeFromTeam'), '缺少移出球队动作');
});

test('数据：player-stats 唯一来源，率值字串原样呈现（e2e 契约）', () => {
  const src = read('components/portal/myteam/MyTeamStatsPanel.vue');
  assert.ok(src.includes('teamPlayerStats(props.team.id'), '数据未走 player-stats 封装');
  assert.ok(!src.includes('fetchPlayersByTeam('), '禁用全量拉取');
  // 率值原样：不做率值列判定、不重格式化（avg 0.333 / ip 12.1 / era 2.45 原样）
  assert.ok(src.includes('function rawRateCol() {\n  return false;\n}'), '缺少率值列直通判定');
  assert.ok(src.includes('function rawRateValue(value) {\n  return value;\n}'), '率值被重新格式化');
  assert.ok(!src.includes('formatStatsRate('), '不得调用 formatStatsRate（默认 2 位小数会截断 0.333）');
  assert.ok(src.includes(':is-stats-rate-col="rawRateCol"'), 'PortalLeadersTable 未接率值直通');
  assert.ok(src.includes(':format-stats-rate="rawRateValue"'), 'PortalLeadersTable 未接原样透传');
  // uniformNo → number（PortalLeadersTable 行契约）；名册变更后主页可刷新
  assert.ok(src.includes('number: r.uniformNo'), '背号未映射 number');
  assert.ok(src.includes('defineExpose({ reload: load })'), '未暴露 reload 供名册变更刷新');
  assert.ok(src.includes('GameDetailFieldSettingsDrawer'), '未复用数据项调整抽屉');
});

test('e2e testid 契约：七个 testid 齐备，快速记录落门户 quick-record，默认第一队', () => {
  const page = read('views/portal/PortalMyTeam.vue');
  for (const id of ['my-team-switcher', 'my-team-roster', 'my-team-stats', 'my-team-actions', 'my-team-empty', 'my-team-quick-record', 'my-team-scope-toggle']) {
    assert.ok(page.includes(`data-testid="${id}"`), `缺少 testid ${id}`);
  }
  assert.ok(page.includes(':data-testid="`my-team-option-${team.id}`"'), '缺少逐队选项 testid');
  // #770：快速记录改为进门户独立页 my-team/quick-record（不再跳管理端赛事域）
  assert.ok(page.includes("path: portalPath('my-team/quick-record')"), '快速记录未落门户 quick-record 页');
  assert.ok(!page.includes("router.push(adminPath('events'))"), '快速记录仍跳管理端 /admin/events');
  assert.ok(page.includes('selectedTeamId.value = hit ? hit.id : list[0].id'), '未默认选第一队');
});

test('资格闸门：与 PortalEntry 同口径，无资格直访导 /me', () => {
  const page = read('views/portal/PortalMyTeam.vue');
  assert.ok(
    page.includes("import { useMyTeamAccess } from '../../composables/useMyTeamAccess'"),
    '未接入 useMyTeamAccess'
  );
  assert.ok(page.includes('await refresh()'), '未经 /auth/me 刷新补齐旧会话资格字段');
  assert.ok(page.includes('if (!eligible.value)'), '缺少资格判定');
  assert.ok(page.includes("router.replace(portalPath('me'))"), '无资格未导我的主场');
});

test('myteam 组件与主页的相对 import 全部可解析（防目录深度错位回归）', () => {
  const files = [
    'views/portal/PortalMyTeam.vue',
    'components/portal/myteam/MyTeamRosterPanel.vue',
    'components/portal/myteam/MyTeamStatsPanel.vue',
    'components/portal/myteam/MyTeamImportDialog.vue'
  ];
  const importRe = /(?:from|import)\s+'(\.[^']+)'/g;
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

test('样式：my-team.css 作用域令牌映射 + 骨架高度适配 + 守备 tab 可见（#806 移除隐藏）', () => {
  const css = read('styles/my-team.css');
  assert.ok(css.includes('.my-team-page'), '缺少页面作用域');
  assert.ok(css.includes('--bs-'), '未消费 --bs-* 设计令牌');
  assert.ok(css.includes('.my-team-main.admin-main'), '缺少 AdminListScaffold 高度适配');
  // 任务 #806 起端点含守备输出：隐藏规则必须移除（恢复抽屉守备 tab）
  assert.ok(!css.includes('#tab-fielding'), '守备 tab 隐藏规则未移除');
  assert.ok(!css.includes('#pane-fielding'), '守备 pane 隐藏规则未移除');
  const page = read('views/portal/PortalMyTeam.vue');
  assert.ok(page.includes("import '../../styles/my-team.css'"), '样式未接线');
});

test('i18n：五语 portal.myTeam.* 键齐全同构，en 无汉字，既有 nav 键保留', () => {
  const langs = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'];
  const flat = (obj, prefix = '') =>
    Object.entries(obj).flatMap(([k, v]) =>
      v && typeof v === 'object' ? flat(v, prefix + k + '.') : [prefix + k]
    );
  const base = flat(readLocale('zh-TW').portal.myTeam).sort();
  // 关键键必须在册（页面/面板实际消费）
  for (const key of [
    'nav.myTeam', 'nav.myClubhouse', 'title', 'lead', 'checking', 'switchTeam',
    'loadTeamsFailed', 'emptyTeams', 'emptyTeamsDesc', 'actions.quickRecord',
    'actions.leagueData', 'actions.privateData',
    'tabs.roster', 'tabs.stats', 'detail.title', 'detail.openPortal',
    'roster.searchPlaceholder', 'roster.invite', 'roster.import', 'roster.removeConfirm',
    'edit.title', 'edit.currentRequired', 'stats.batting', 'stats.pitching',
    'stats.hint', 'stats.fieldSettings', 'stats.scopeNotePrivate', 'stats.privateSection',
    'standing.title', 'standing.empty',
    'officialGames.title', 'officialGames.empty', 'officialGames.isHome', 'officialGames.isAway',
    'import.title', 'import.done'
  ]) {
    assert.ok(base.includes(key), `zh-TW 缺少关键键 ${key}`);
  }
  for (const lang of langs) {
    const keys = flat(readLocale(lang).portal.myTeam).sort();
    assert.deepEqual(keys, base, `${lang} portal.myTeam 键与 zh-TW 不同构`);
  }
  const en = readLocale('en').portal.myTeam;
  const enFlat = flat(en);
  for (const key of enFlat) {
    const value = key.split('.').reduce((o, k) => o[k], en);
    assert.ok(!/[\u4e00-\u9fff]/.test(String(value)), `en portal.myTeam.${key} 含汉字`);
  }
});

// ===== 任务 #806：MY TEAM 主页优化（口径切换＋守备＋hero 标题） =====

test('#806 hero：标题=MY TEAM · 球队全称（缺省回落语言包 title）＋口径切换按钮接线', () => {
  const page = read('views/portal/PortalMyTeam.vue');
  assert.ok(page.includes('{{ heroTitle }}'), 'hero 标题未接 heroTitle');
  assert.ok(page.includes('`MY TEAM · ${name}`'), '标题不是「MY TEAM · 球队全称」格式');
  assert.ok(page.includes(": t('portal.myTeam.title')"), '球队名缺省未回落语言包 title');
  assert.ok(page.includes("statsViewMode = ref('private')"), 'viewMode 未默认 private');
  assert.ok(page.includes('data-testid="my-team-scope-toggle"'), '缺少口径切换按钮 testid');
  assert.ok(page.includes(':view-mode="statsViewMode"'), 'viewMode 未传给 MyTeamStatsPanel');
  assert.ok(page.includes("t('portal.myTeam.actions.leagueData')"), '切换按钮文案缺 leagueData');
  assert.ok(page.includes("t('portal.myTeam.actions.privateData')"), '切换按钮文案缺 privateData');
});

test('#806 viewMode 两态：load 带 statsScope 重查＋切换重置过滤器/分页/排序（口径对应约束）', () => {
  const src = read('components/portal/myteam/MyTeamStatsPanel.vue');
  assert.ok(src.includes("viewMode: { type: String, default: 'private' }"), '缺少 viewMode prop');
  assert.ok(
    src.includes("statsScope: props.viewMode === 'official' ? 'official' : 'private'"),
    'load 未带 statsScope（两态重查口径不符）'
  );
  // 赛事过滤器与口径对应（拍板约束）：private=私人赛事单项 / official=正式报名清单
  assert.ok(
    src.includes("pgPrivateEventName.value ?? t('portal.myTeam.privateGames.title')"),
    'private 模式赛事选项未用私人赛事单项'
  );
  assert.ok(src.includes('return registrations.value ?? []'), 'official 模式赛事选项未用报名清单');
  // 切换重置：selectedEvents/selectedYears/gameMode/分页清空，避免残留他口径选项
  const watchIdx = src.indexOf('() => props.viewMode');
  assert.ok(watchIdx >= 0, '缺少 viewMode watch');
  const watchBody = src.slice(watchIdx, src.indexOf('});', watchIdx));
  for (const token of ["selectedEvents.value = []", "selectedYears.value = []", "gameMode.value = ''", 'page.value = 1', 'ogPage.value = 1']) {
    assert.ok(watchBody.includes(token), `切换视图未重置 ${token}`);
  }
});

test('#806 联盟视图：战绩卡（standings 本队行）＋逐场列表（official-games）', () => {
  const src = read('components/portal/myteam/MyTeamStatsPanel.vue');
  // 战绩卡：零后端改动复用 /stats/standings
  assert.ok(src.includes('statsApi.getStandings('), '战绩卡未复用 standings');
  assert.ok(
    src.includes('list.find((r) => Number(r.teamId) === Number(props.team.id))'),
    '未按 teamId 取本队行'
  );
  assert.ok(src.includes('data-testid="my-team-standing"'), '缺少战绩卡 testid');
  for (const key of ['stats.col.win', 'stats.col.draw', 'stats.col.loss', 'stats.col.winRate', 'stats.col.recentRecord']) {
    assert.ok(src.includes(`t('${key}')`), `战绩卡缺标签 ${key}`);
  }
  assert.ok(
    src.includes('`${r.recentW ?? 0}-${r.recentD ?? 0}-${r.recentL ?? 0}`'),
    '近期战绩格式不符（recentW-D-L）'
  );
  // 逐场列表：official-games 封装＋本队视角结果标＋final 可进记录表（防死路）
  assert.ok(src.includes('myTeamOfficialGames(props.team.id'), '逐场列表未走 official-games 封装');
  assert.ok(src.includes('data-testid="my-team-official-games"'), '缺少逐场列表 testid');
  assert.ok(src.includes('function ogResultKind(g)'), '缺少本队视角结果判定');
  assert.ok(src.includes('@click="goRecordSheet(g)"'), 'final 行未接记录表跳转');
});

test('#806 守备 tab：三态可见＋抽屉守备组接线＋gp 资格行口径列名', () => {
  const src = read('components/portal/myteam/MyTeamStatsPanel.vue');
  assert.ok(src.includes("t('stats.fielding')"), '缺少守备 tab 标签');
  assert.ok(src.includes('name="fielding"'), '守备 pane name 不符');
  assert.ok(src.includes('meta.STATS_FIELDING_COLS'), '守备列宇宙未接');
  assert.ok(src.includes('fielding: { order: saved?.fielding?.order'), 'localSettings 未存守备');
  assert.ok(src.includes("'fieldingGp'"), '守备默认排序字段不符（gp 资格行口径）');
});

test('#806 scopeNote 三态文案（all/official/private）＋API 封装', () => {
  const src = read('components/portal/myteam/MyTeamStatsPanel.vue');
  for (const key of ['portal.myTeam.stats.scopeNoteAll', 'portal.myTeam.stats.scopeNoteOfficial', 'portal.myTeam.stats.scopeNotePrivate']) {
    assert.ok(src.includes(`t('${key}')`), `scopeNote 缺 ${key}`);
  }
  const api = read('api/business.js');
  assert.ok(
    api.includes('myTeamOfficialGames: (teamId, params = {}) =>')
      && api.includes('fetchManageListResult(`/api/team/${teamId}/official-games`, params)'),
    '缺少 official-games 封装'
  );
});

test('#806 评审修复：胜率 formatPct 口径＋标题分流＋postponed 状态＋换队重置', () => {
  const src = read('components/portal/myteam/MyTeamStatsPanel.vue');
  // M1：winPct 走 formatPct（0-1 double → '.667'，照门户积分榜），缺失显 —
  assert.ok(
    src.includes("standingRow.winPct == null ? '—' : formatPct(standingRow.winPct)"),
    '胜率未走 formatPct 格式化'
  );
  assert.ok(
    src.includes("return number >= 1 ? '1.000' : number.toFixed(3).replace(/^0/, '');"),
    'formatPct 口径与门户积分榜不一致'
  );
  // M2：数据区标题随视图口径分流（联盟/私人），不再无条件显示「正式数据」
  assert.ok(
    src.includes("t(viewMode === 'official' ? 'portal.myTeam.stats.officialSection' : 'portal.myTeam.stats.privateSection')"),
    '数据区标题未按视图口径分流'
  );
  // m1：postponed 状态映射（此前误回退「未开始」）
  assert.ok(src.includes("postponed: 'statusPostponed'"), 'PG_STATUS_KEYS 缺 postponed');
  // m2：换队重置战绩卡与逐场列表（对齐 viewMode watch）
  const teamWatchIdx = src.indexOf('() => props.team.id');
  assert.ok(teamWatchIdx >= 0, '缺少 team.id watch');
  const teamWatchBody = src.slice(teamWatchIdx, src.indexOf('immediate: true', teamWatchIdx));
  for (const token of ['standingRow.value = null', 'standingError.value = null', 'ogGames.value = []', 'ogTotal.value = 0', 'ogError.value = null']) {
    assert.ok(teamWatchBody.includes(token), `换队 watch 未重置 ${token}`);
  }
});

test('#815 评审 Major 1：战绩卡 standings 传 teamId 行级过滤（>200 租户截断不丢本队行）', () => {
  const src = read('components/portal/myteam/MyTeamStatsPanel.vue');
  assert.ok(src.includes('teamId: props.team.id,'), '战绩卡未传 teamId 行级过滤参数');
  const api = read('api/business.js');
  assert.ok(
    api.includes('if (params?.teamId != null) parts.push(`teamId=${params.teamId}`);'),
    'standingsQuery 未支持 teamId 参数'
  );
});

test('#815 评审 Minor 3：逐场列表 eventIds 全量下推＋gameMode 透传（过滤器与视图口径对应）', () => {
  const src = read('components/portal/myteam/MyTeamStatsPanel.vue');
  assert.ok(
    src.includes('eventIds: selectedEvents.value.length ? selectedEvents.value : undefined,'),
    '逐场列表未下推 eventIds 多选'
  );
  const ogIdx = src.indexOf('async function loadOfficialGames()');
  const ogBody = src.slice(ogIdx, src.indexOf('async function', ogIdx + 10));
  assert.ok(ogBody.includes('gameMode: gameMode.value || undefined,'), '逐场列表未透传 gameMode');
});

test('#815 评审 Minor 5：loadStanding/loadOfficialGames 独立乱序守卫', () => {
  const src = read('components/portal/myteam/MyTeamStatsPanel.vue');
  assert.ok(src.includes('let standingSeq = 0;') && src.includes('let ogSeq = 0;'), '缺少独立守卫序号');
  const stIdx = src.indexOf('async function loadStanding()');
  const stBody = src.slice(stIdx, src.indexOf('const recentRecord', stIdx));
  assert.ok(
    stBody.includes('const seq = ++standingSeq;')
      && stBody.includes('if (seq !== standingSeq) return;'),
    'loadStanding 缺乱序守卫'
  );
  const ogIdx = src.indexOf('async function loadOfficialGames()');
  const ogBody2 = src.slice(ogIdx, src.indexOf('function ogResultKind', ogIdx));
  assert.ok(
    ogBody2.includes('const seq = ++ogSeq;') && ogBody2.includes('if (seq !== ogSeq) return;'),
    'loadOfficialGames 缺乱序守卫'
  );
});