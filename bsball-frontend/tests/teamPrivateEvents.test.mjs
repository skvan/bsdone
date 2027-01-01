// 静态门禁：球队私人赛事与私人比赛通道（任务 #70 数据边界二期）前端契约。
// 覆盖：MyTeamStatsPanel 私人纪录分区（列表/新建对话框/跳转预判）、business.js 端点封装、
// 五语 i18n key（portal.myTeam.privateGames + stats.officialSection）。
// 运行：node --test tests/teamPrivateEvents.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('MY TEAM 私人纪录分区：区块结构（标题/描述/新建按钮/比赛列表）', () => {
  const src = read('../src/components/portal/myteam/MyTeamStatsPanel.vue');
  for (const need of [
    'class="pg-section"',
    'data-testid="my-team-private-games"',
    "t('portal.myTeam.privateGames.title')",
    "t('portal.myTeam.privateGames.desc')",
    "t('portal.myTeam.privateGames.create')",
    'data-testid="pg-create-btn"',
    'data-testid="pg-item"',
    "t('portal.myTeam.privateGames.empty')"
  ]) {
    assert.ok(src.includes(need), `缺少私人纪录分区接线：${need}`);
  }
});

test('MY TEAM 私人纪录列表项：状态/比分/按钮分流（live|scheduled 继续记录，final 查看记录表；写入仅归属队）', () => {
  const src = read('../src/components/portal/myteam/MyTeamStatsPanel.vue');
  for (const need of [
    "t('portal.myTeam.privateGames.continueRecord')",
    "t('portal.myTeam.privateGames.viewRecordSheet')",
    "g?.status === 'live' || g?.status === 'scheduled'",
    'canContinueRecord(g)',
    "g.status === 'final'",
    'pgStatusLabel(g.status)',
    'pgScore(g)',
    'opponentName(g)',
    // 任务 #73（M3 聚合）：本队可为客队，对手名按主/客判断取
    'g?.homeTeamId === props.team.id ? g?.awayTeamId : g?.homeTeamId',
    // 归属判定：写入仅归属队（创建方）——归属队可为先攻客队或后攻主队，对方场次只读
    // （后端写守卫按 owner_team_id 判定，渲染层按本队 owner 赛事 eventId 前置拦截防死路）
    'g?.eventId != null && pgEventId.value != null && g.eventId === pgEventId.value',
    "isOwnedPrivateGame(g) && (g?.status === 'live' || g?.status === 'scheduled')",
    'if (!isOwnedPrivateGame(g)) return;'
  ]) {
    assert.ok(src.includes(need), `缺少列表项接线：${need}`);
  }
});

test('跳转契约（M3 聚合）：每场自带 eventId——快录/记录表按项取 eventId+gameId 双参管理域路径，且带防死路预判', () => {
  const src = read('../src/components/portal/myteam/MyTeamStatsPanel.vue');
  // 快录路由 events/:eventId/games/:gameId/quick（meta.feature=quick_record 走 hasQuickRecordGate）
  // M3：games 含客队参赛场次，每场 eventId 可能不同——按项取，不用全局 pgEventId
  assert.ok(
    src.includes('if (g?.eventId == null || g?.id == null) return;'),
    '缺少按项 eventId 空值预判（防死路）'
  );
  assert.ok(
    src.includes("adminPath(`events/${g.eventId}/games/${g.id}/quick`)"),
    '缺少继续记录跳转（双参 quick 路由，按项取 eventId）'
  );
  assert.ok(src.includes('canQuickRecord.value'), '缺少快录防死路预判（hasQuickRecordGate）');
  // 记录表 AdminGameDetail：无 meta.feature → 走菜单 canAccess（与 PortalMyTeam.goQuickRecord 同款预判）
  assert.ok(
    src.includes("adminPath(`events/${g.eventId}/games/${g.id}`)"),
    '缺少查看记录表跳转（按项取 eventId）'
  );
  assert.ok(src.includes("auth.canAccess(adminPath('events'))"), '缺少记录表菜单权限预判');
  // 建赛成功直跳快录（带 gameId）
  assert.ok(
    src.includes("adminPath(`events/${created.eventId}/games/${created.id}/quick`)"),
    '缺少建赛成功直跳快录'
  );
});

test('新建对话框契约：对手必选（同租户下拉滤本队）＋先后攻可选（默认我方后攻）＋时间/场地可选', () => {
  const src = read('../src/components/portal/myteam/MyTeamStatsPanel.vue');
  for (const need of [
    'data-testid="pg-opponent-select"',
    'pgOpponentChoices',
    'mergeOpponentChoices(pgOpponents.value, pgQuickTeams.value, props.team.id)',
    'value-format="YYYY-MM-DD HH:mm:ss"',
    "t('portal.myTeam.privateGames.chooseOpponent')",
    // 先后攻选择（默认我方后攻＝主队；我方先攻时主客互换、ownerTeamId 仍为本队）
    'data-testid="pg-batting-order"',
    "t('portal.myTeam.privateGames.battingOrderLabel')",
    "t('portal.myTeam.privateGames.battingSecond')",
    "t('portal.myTeam.privateGames.battingFirst')",
    'pgForm.battingFirst = false;',
    'ownerTeamId: myTeamId',
    'homeTeamId: myBatFirst ? opponentTeamId : myTeamId',
    'awayTeamId: myBatFirst ? myTeamId : opponentTeamId'
  ]) {
    assert.ok(src.includes(need), `缺少对话框契约：${need}`);
  }
  // venue 可选：不传字段（payload 只在有值时带 venue）
  assert.ok(src.includes('if (pgForm.venue) payload.venue = pgForm.venue;'), '缺少可选 venue 条件封装');
});

test('私人纪录删除：归属场次可删（确认后 DELETE /game/private/:id 并刷新列表与数据区）', () => {
  const src = read('../src/components/portal/myteam/MyTeamStatsPanel.vue');
  for (const need of [
    'data-testid="pg-delete"',
    'canQuickRecord && isOwnedPrivateGame(g)',
    'deletePrivateGame(g)',
    'ElMessageBox.confirm(',
    "t('portal.myTeam.privateGames.deleteConfirm')",
    "t('portal.myTeam.privateGames.deleteConfirmTitle')",
    'gameApi.deletePrivate(g.id)',
    "t('portal.myTeam.privateGames.deleted')",
    'await loadPrivateGames();',
    'await load();'
  ]) {
    assert.ok(src.includes(need), `缺少删除接线：${need}`);
  }
  const api = read('../src/api/business.js');
  assert.ok(api.includes('deletePrivate: (id) => del(`/api/game/private/${id}`)'), '缺少 deletePrivate 端点封装');
});

test('business.js 端点契约：POST /game/private ＋ DELETE /game/private/{id} ＋ GET /team/{id}/private-games（manage 头）', () => {
  const src = read('../src/api/business.js');
  assert.ok(src.includes("post('/api/game/private', data)"), '缺少 createPrivate 端点');
  assert.ok(
    src.includes('myTeamPrivateGames: (teamId)'),
    '缺少 myTeamPrivateGames 封装'
  );
  assert.ok(
    src.includes('/api/team/${teamId}/private-games'),
    '缺少 private-games 路径'
  );
  assert.ok(
    src.includes('headers: MY_TEAM_MANAGE_HEADERS'),
    '缺少 manage 头'
  );
  // post 成功返回整个 Result body（{code,message,data}）：myTeamPrivateGames 解包 r?.data ?? null
  assert.ok(src.includes('r?.data ?? null'), '缺少 Result.data 解包兜底');
});

test('私人纪录数据加载与球队切换刷新：loadPrivateGames 随 watch(team.id) 触发', () => {
  const src = read('../src/components/portal/myteam/MyTeamStatsPanel.vue');
  assert.ok(src.includes('async function loadPrivateGames()'), '缺少 loadPrivateGames');
  assert.ok(src.includes('loadPrivateGames();'), 'watch(team.id) 未接入私人纪录刷新');
  assert.ok(src.includes('gameApi.myTeamPrivateGames(props.team.id)'), '未用 business.js 封装');
  // 未建过私人赛事时 eventId=null：pgEventId 空值兜底
  assert.ok(src.includes('data?.eventId ?? null'), '缺少 eventId 空值兜底');
});

test('权限闸门口径：quick_record 通道用 hasQuickRecordGate（与 Games/LiveGame/路由守卫同源）', () => {
  const src = read('../src/components/portal/myteam/MyTeamStatsPanel.vue');
  assert.ok(src.includes("import { hasQuickRecordGate } from '../../../utils/quickRecordGate';"), '缺少闸门导入');
  assert.ok(src.includes('hasQuickRecordGate(auth.user'), '未用 hasQuickRecordGate 判定');
});

test('数据区标题按口径分流（officialSection/privateSection）接入', () => {
  const src = read('../src/components/portal/myteam/MyTeamStatsPanel.vue');
  // 评审 M2（#806）：标题随视图口径分流（联盟=officialSection / 私人=privateSection）
  assert.ok(
    src.includes("t(viewMode === 'official' ? 'portal.myTeam.stats.officialSection' : 'portal.myTeam.stats.privateSection')"),
    '缺少按口径分流的标题'
  );
  assert.ok(src.includes('pg-official-title'), '缺少标题样式类');
});

test('i18n 五语同步：privateGames 命名空间（简体基准文案「私人」命名）', () => {
  const zhCn = read('../src/locales/zh-CN.json');
  for (const need of ['"privateGames"', '私人纪录', '新建私人比赛', '继续记录', '查看记录表', '删除确认', '"officialSection"', '正式数据']) {
    assert.ok(zhCn.includes(need), `zh-CN 缺少：${need}`);
  }
  assert.ok(!zhCn.includes('私有比赛'), '命名统一「私人」，不得用「私有」');
  // 任务 #73（m4）：vs 渲染为「A vs B」，统一用中性分隔符，不得译为「对手」
  assert.ok(zhCn.includes('"vs": "vs"'), 'zh-CN privateGames.vs 应为中性 "vs"');
  assert.ok(!zhCn.includes('"vs": "对手"'), 'zh-CN 不得将 vs 译为「对手」');
  const keys = ['title', 'desc', 'create', 'empty', 'loadFailed', 'vs', 'statusScheduled', 'statusLive',
    'statusFinal', 'statusCancelled', 'continueRecord', 'viewRecordSheet', 'dialogTitle',
    'opponentLabel', 'opponentPlaceholder', 'battingOrderLabel', 'battingFirst', 'battingSecond',
    'timeLabel', 'venueLabel', 'submit', 'cancel',
    'chooseOpponent', 'created', 'noQuickAccess', 'noMenuAccess',
    'delete', 'deleteConfirmTitle', 'deleteConfirm', 'deleted', 'deleteFailed'];
  for (const lang of ['zh-TW', 'en', 'ja', 'ko']) {
    const src = read(`../src/locales/${lang}.json`);
    for (const key of keys) {
      assert.ok(src.includes(`"${key}":`), `${lang} 缺少 privateGames.${key}`);
    }
    assert.ok(src.includes('"officialSection"'), `${lang} 缺少 officialSection`);
    assert.ok(src.includes('"vs": "vs"'), `${lang} privateGames.vs 应为中性 "vs"`);
  }
});
