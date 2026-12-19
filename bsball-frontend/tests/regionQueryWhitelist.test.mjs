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
  assert.ok(ha[1].includes('"qual"'), 'ha 必须包含 qual（#763 上榜条件开关，否则 qual=0 深链被抹掉）');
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

test('leagueApi.syncTeamRegions 指向 POST /league/{id}/sync-team-regions（P3）', () => {
  const block = slice('export const leagueApi = {', 'export const teamManagerApi = {');
  assert.match(
    block,
    /syncTeamRegions:\s*\(id\)\s*=>\s*post\(`\/api\/league\/\$\{id\}\/sync-team-regions`/,
    '缺少 syncTeamRegions 封装'
  );
});

test('PortalRegionSelect：5 张入口卡统一携带 store.query；联盟页按大区请求（P3）', () => {
  const select = fs.readFileSync(new URL('../src/views/portal/PortalRegionSelect.vue', import.meta.url), 'utf8');
  // 不得对 leagues 特判：5 张入口卡统一 { path, query: { ...store.query } }
  assert.ok(!/def\.key\s*===\s*'leagues'/.test(select), '入口卡不应再对 leagues 特判');
  assert.match(
    select,
    /to:\s*\{\s*path:\s*portalPath\(def\.path\),\s*query:\s*\{\s*\.\.\.store\.query\s*\}\s*\}/,
    '5 张入口卡 href 必须统一为 { path, query: { ...store.query } }（ALL → 空对象，不带 region）'
  );
  // P3：联盟页与球队页同口径——/league/list 透传大区/省份（ALL 时 regionQuery() 为空对象）
  const leagues = fs.readFileSync(new URL('../src/views/portal/PortalLeagues.js', import.meta.url), 'utf8');
  const listCall = leagues.match(/leagueApi\.list\(\{[\s\S]{0,200}?\}\)/);
  assert.ok(listCall, '未找到 /league/list 调用');
  assert.ok(listCall[0].includes('regionQuery()'), '/league/list 必须展开 regionQuery()（大区/省份透传）');
  // P2 的「跨区组织」提示块已退役：指示条由 PortalRegionBar indicator 承担
  assert.ok(!leagues.includes('leagues-region-hint'), '旧 leagues-region-hint 提示块应已删除');
  assert.ok(!leagues.includes('regionHint'), '旧 portalLeagues.regionHint 引用应已删除');
  assert.ok(leagues.includes("mode: 'indicator'"), '已选大区时应显示 PortalRegionBar indicator 指示条');
});

test('Leagues 管理端：省市级联与参赛球队地区回填接线（P3）', () => {
  const leagues = fs.readFileSync(new URL('../src/views/admin/Leagues.js', import.meta.url), 'utf8');
  assert.ok(leagues.includes('ElCascader'), '缺少 ElCascader 省/市选择器');
  assert.ok(leagues.includes('regionApi'), '缺少 regionApi（chinaChildren 懒加载）');
  assert.match(leagues, /leaf:c\.level>=2/, '级联懒加载须以市级为叶子');
  // 提交 payload 显式带省/市 adcode（不得整体展开带出 regionPath）
  assert.match(
    leagues,
    /payload=\{name:o\.name,nameEn:o\.nameEn,description:o\.description,verified:o\.verified,sort:o\.sort,provinceAdcode:o\.provinceAdcode\|\|null,cityAdcode:o\.cityAdcode\|\|null\}/,
    'payload 必须显式带 provinceAdcode/cityAdcode'
  );
  assert.ok(!/payload=\{\.\.\.o\}/.test(leagues), 'payload 不得整体展开（避免带出 regionPath）');
  // 回填按钮：确认弹窗 + 结果摘要 + 无 adcode 禁用
  assert.ok(leagues.includes('syncTeamRegions'), '缺少 syncTeamRegions 调用');
  assert.ok(leagues.includes('回填参赛球队默认地区'), '缺少回填按钮文案');
  assert.ok(leagues.includes('canSyncRegions'), '缺少联盟无 adcode 时的禁用判定');
  assert.ok(leagues.includes('已回填'), '缺少回填结果摘要文案');
  // 评审 Minor 1/2 回归锁定：启用=编辑态取列表行库值（不读表单未保存态）且省、市均非空（对齐后端 400 守卫）
  assert.match(
    leagues,
    /const row=\(T\.value\|\|\[\]\)\.find\([^)]*\.id===_\.value\)/,
    'canSyncRegions 须取列表行库值，不得用表单未保存态判断'
  );
  assert.match(
    leagues,
    /row\?\.provinceAdcode&&row\?\.cityAdcode/,
    '省与市均非空才允许回填（对齐 region.league.no-adcode 400 守卫）'
  );
  assert.ok(
    leagues.includes('请先选择联盟所在省与市并保存后再回填'),
    '回填 hint 须与省+市守卫同口径（评审 Minor 1）'
  );
});
