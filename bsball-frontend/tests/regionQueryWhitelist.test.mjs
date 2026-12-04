// 防回归：门户大区/省份参数必须能穿过业务层白名单（Issue #751 P2）
// 背景：gameApi.list / statsQuery / standingsQuery / getStarTopList 都是「只挑已知字段」的白名单，
//       漏加 region/provinceAdcode 会静默吞参数（请求看似成功、数据不按区收窄）。
// 运行：node --test tests/regionQueryWhitelist.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const businessSrc = fs.readFileSync(new URL('../src/api/business.js', import.meta.url), 'utf8');

function slice(startMarker, endMarker) {
  const start = businessSrc.indexOf(startMarker);
  assert.ok(start >= 0, `未找到起点：${startMarker}`);
  const end = businessSrc.indexOf(endMarker, start + startMarker.length);
  assert.ok(end > start, `未找到终点：${endMarker}`);
  return businessSrc.slice(start, end);
}

test('regionApi.chinaGroups 指向 /api/region/china/groups', () => {
  const block = slice('export const regionApi = {', 'export const stadiumApi = {');
  assert.match(block, /chinaGroups:\s*\(\)\s*=>\s*getData\('\/api\/region\/china\/groups'\)/, '缺少 chinaGroups');
});

test('gameApi.list 白名单透传 region/provinceAdcode', () => {
  const block = slice('export const gameApi = {', 'get: (id) => getData(`/api/game/${id}`)');
  assert.match(block, /out\.region\s*=\s*query\.region/, 'gameApi.list 必须把 region 放入 out');
  assert.match(block, /out\.provinceAdcode\s*=\s*query\.provinceAdcode/, 'gameApi.list 必须把 provinceAdcode 放入 out');
});

test('statsQuery 透传 region/provinceAdcode', () => {
  const block = slice('function statsQuery(params) {', 'function standingsQuery(params) {');
  assert.ok(block.includes('region='), 'statsQuery 必须拼接 region');
  assert.ok(block.includes('provinceAdcode='), 'statsQuery 必须拼接 provinceAdcode');
});

test('standingsQuery 透传 region/provinceAdcode', () => {
  const block = slice('function standingsQuery(params) {', 'export const statsApi = {');
  assert.ok(block.includes('region='), 'standingsQuery 必须拼接 region');
  assert.ok(block.includes('provinceAdcode='), 'standingsQuery 必须拼接 provinceAdcode');
});

test('getStarTopList 透传 region/provinceAdcode', () => {
  const block = slice('getStarTopList: (params) => {', '/api/stats/star/toplist');
  assert.ok(block.includes('region='), 'getStarTopList 必须拼接 region');
  assert.ok(block.includes('provinceAdcode='), 'getStarTopList 必须拼接 provinceAdcode');
});

test('PortalStats：URL 白名单接管 region/provinceAdcode 且 ut() 从 store 重新发射', () => {
  const stats = fs.readFileSync(new URL('../src/views/portal/PortalStats.js', import.meta.url), 'utf8');
  const ha = stats.match(/var ha=\[([^\]]+)\]/);
  assert.ok(ha, '未找到 ha 白名单');
  assert.ok(ha[1].includes('"region"'), 'ha 必须包含 region（否则清除后 URL 残留）');
  assert.ok(ha[1].includes('"provinceAdcode"'), 'ha 必须包含 provinceAdcode');
  assert.match(stats, /Ra\.region&&\(e\.region=Ra\.region\)/, 'ut() 必须从 store 重新发射 region');
  assert.match(stats, /Ra\.provinceAdcode&&\(e\.provinceAdcode=Ra\.provinceAdcode\)/, 'ut() 必须发射 provinceAdcode');
  // 比赛样本（年份候选）按区拉取；赛事目录保持全区
  assert.match(stats, /fetchAllPages\('\/api\/event\/list'\)/, '赛事目录必须保持全区（不带 region）');
  const gameList = stats.match(/fetchAllPages\('\/api\/game\/list',[\s\S]{0,80}/);
  assert.ok(gameList && gameList[0].includes('Rq()'), '/api/game/list 必须带 regionQuery()');
});

test('useEventGames：仅比赛列表带大区，队伍/赛事选项保持全区', () => {
  const src = fs.readFileSync(new URL('../src/composables/useEventGames.js', import.meta.url), 'utf8');
  const gameList = src.match(/fetchAllPages\('\/api\/game\/list',[^)]*\)/);
  assert.ok(gameList && gameList[0].includes('regionQuery()'), '/api/game/list 必须带 regionQuery()');
  assert.ok(!/\/api\/event\/list'[^)]*regionQuery/.test(src), '/api/event/list 不得带 region');
  assert.ok(!/\/api\/team\/select-options'[^)]*regionQuery/.test(src), '/api/team/select-options 不得带 region');
  // 选区内过滤掉 0 场比赛的赛事（computeEventGroups 签名不变）
  assert.ok(src.includes('activeEventIds'), '选区内必须过滤 0 场比赛的赛事');
});

test('PortalRegionSelect：5 张入口卡统一携带 store.query；联盟落地只提示不筛请求', () => {
  const select = fs.readFileSync(new URL('../src/views/portal/PortalRegionSelect.vue', import.meta.url), 'utf8');
  // 不得再对 leagues 特判：特判会导致联盟入口落地无 region，跨区提示条（isFiltered 由 URL 推导）不显示
  assert.ok(!/def\.key\s*===\s*'leagues'/.test(select), '入口卡不应再对 leagues 特判');
  assert.match(
    select,
    /to:\s*\{\s*path:\s*portalPath\(def\.path\),\s*query:\s*\{\s*\.\.\.store\.query\s*\}\s*\}/,
    '5 张入口卡 href 必须统一为 { path, query: { ...store.query } }（ALL → 空对象，不带 region）'
  );
  // 入口带 region 只影响落地页提示态；联盟请求保持全区口径
  const leagues = fs.readFileSync(new URL('../src/views/portal/PortalLeagues.js', import.meta.url), 'utf8');
  const listCall = leagues.match(/leagueApi\.list\([\s\S]{0,120}?\)/);
  assert.ok(listCall, '未找到 /league/list 调用');
  assert.ok(!listCall[0].includes('region'), '/league/list 不得带 region');
});
