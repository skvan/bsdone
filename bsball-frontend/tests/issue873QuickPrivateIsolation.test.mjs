import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Issue #873：MY TEAM 私人快速记录虚拟球队/球员与公开数据读取契约（源码门禁）。
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '../src');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');

test('Issue #873 门禁：公开数据读取不带 manage 头（正式球队/名册公开口径）', () => {
  const req = read('api/request.js');
  assert.ok(req.includes('publicRead === true'), 'request 支持 publicRead');
  assert.ok(req.includes('&& !publicRead ?'), 'publicRead 不附加 X-Scope-Context: manage');
  const api = read('api/business.js');
  assert.ok(api.includes("const PUBLIC_READ_OPTIONS = { method: 'GET', publicRead: true };"));
  assert.ok(api.includes('getPublic: (id) => fetchPublicData(`/api/team/${id}`)'), '球队信息 getPublic');
  assert.ok(api.includes('selectOptionsPublic:'), '球队选项公开口径');
  assert.ok(api.includes("fetchPublicListResult('/api/player/list'"), '球员名单公开口径');
  assert.ok(api.includes('createQuickTemp: (gameId, data) => post(`/api/game/${gameId}/quick-temp-player`, data)'), '虚拟球员接口');
  assert.ok(api.includes('export const quickTeamApi'), '快速球队 API');
});

test('Issue #873 门禁：快速记录球队名/记分表/比赛详情按公开口径读正式+快速球队', () => {
  const flow = read('components/admin/quick/QrSetupFlow.vue');
  assert.ok(flow.includes('teamApi.selectOptionsPublic()'), '设置流球队名公开口径');
  assert.ok(flow.includes("props.eventScope === 'team_private'"), '设置流按赛事作用域分流');
  assert.ok(flow.includes('playerApi.createQuickTemp(props.gameId, data)'), '私人比赛输入建档走虚拟球员');
  assert.ok(flow.includes('playerApi.create(data)'), '正式赛事输入建档沿用正式球员');
  const page = read('views/admin/LiveGameQuickRecord.vue');
  assert.ok(page.includes('teamApi.selectOptionsPublic()'), '快录页球队名公开口径');
  assert.ok(page.includes('playerApi.createQuickTemp(gameId.value, data)'), '临时加人走虚拟球员');
  assert.ok(page.includes(':event-scope="eventScope"'), 'eventScope 传给赛前设置流');
  const box = read('components/admin/quick/QrBoxScore.vue');
  assert.ok(box.includes('teamApi.getPublic('), '记分表球队信息公开口径');
  const detail = read('views/admin/GameDetail.js');
  assert.ok(detail.includes('ae.getPublic(Z)') && detail.includes('ae.getPublic(s)'), '比赛详情球队信息公开口径');
});

test('Issue #873 门禁：MY TEAM 新建私人比赛支持选择/创建本队快速球队', () => {
  const panel = read('components/portal/myteam/MyTeamStatsPanel.vue');
  assert.ok(panel.includes('quickTeamApi'), '接入快速球队 API');
  assert.ok(panel.includes('pgQuickTeams'), '保存快速球队清单');
  assert.ok(panel.includes('newQuickTeam'), '新建快速球队入口');
  assert.ok(panel.includes('quickTeamApi.create(props.team.id, name)'), '创建快速球队调用');
  assert.ok(panel.includes('pgOpponentChoices'), '对手候选合并正式球队 + 快速球队');
});

test('Issue #873 门禁：虚拟球员无注册段时 playersMap 回退档案背号/团队', () => {
  const map = read('utils/teamPlayersMap.js');
  assert.ok(map.includes('if (!matched && player.teamId != null)'), '无 teamEntries 回退 player.teamId/number');
});

test('Issue #873 行为：mergeOpponentChoices 合并正式球队 + 本队快速球队（排除本队、去重）', async () => {
  const { mergeOpponentChoices } = await import('../src/utils/myTeamPrivateGames.js');
  const out = mergeOpponentChoices(
    [{ id: 1, name: '系统A' }, { id: 12, name: '本队' }],
    [{ id: 12, name: '重复' }, { id: 300, name: '快速队' }, { id: 1, name: '重复系统' }],
    12
  );
  assert.deepEqual(out, [{ id: 1, name: '系统A' }, { id: 300, name: '快速队' }]);
  assert.deepEqual(mergeOpponentChoices(null, null, 12), []);
});

test('Issue #873 行为：addTeamEntryPlayers 对无注册段虚拟球员按 player.teamId/number 建复合键', async () => {
  const { addTeamEntryPlayers } = await import('../src/utils/teamPlayersMap.js');
  const map = {};
  addTeamEntryPlayers(map, [
    { id: 901, teamId: 200, number: '66', name: '临时兵', teamEntries: [] },
    { id: 902, teamId: 300, number: '7', name: '正式球员', teamEntries: [{ teamId: 200, number: '9', current: true }] }
  ]);
  assert.equal(map['200:901'].name, '临时兵');
  assert.equal(map['200:901'].number, '66');
  assert.equal(map['200:902'].number, '9');
});
