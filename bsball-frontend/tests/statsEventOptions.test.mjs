// 数据排行赛事下拉全量加载与无名赛事过滤（Issue #746）
// 运行：node --test tests/statsEventOptions.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { toStatsEventOptions } from '../src/utils/statsEventOptions.js';

const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), 'utf8');

test('映射下拉字段：id/name/season/startDate/endDate', () => {
  const events = [
    { id: 14, name: '成都CBSL棒球公开组', season: '2026', startDate: '2026-09-11', endDate: '2026-11-29', status: 'ended', tenantId: 1 }
  ];
  assert.deepEqual(toStatsEventOptions(events), [
    { id: 14, name: '成都CBSL棒球公开组', season: '2026', startDate: '2026-09-11', endDate: '2026-11-29' }
  ]);
});

test('过滤无名称赛事（null/undefined/空串/纯空白）', () => {
  const events = [
    { id: 19, name: '' },
    { id: 20 },
    { id: 21, name: '   ' },
    { id: 22, name: null },
    { id: 14, name: '成都CBSL棒球公开组' }
  ];
  assert.deepEqual(toStatsEventOptions(events).map((e) => e.id), [14]);
});

test('过滤无名赛事，不改动原数组', () => {
  const events = [{ id: 19, name: '' }, { id: 14, name: '成都CBSL棒球公开组' }];
  const snapshot = JSON.stringify(events);
  toStatsEventOptions(events);
  assert.equal(JSON.stringify(events), snapshot);
});

test('边界：非数组/空数组返回空数组', () => {
  for (const bad of [null, undefined, 'x', 0, {}]) {
    assert.deepEqual(toStatsEventOptions(bad), []);
  }
  assert.deepEqual(toStatsEventOptions([]), []);
});

test('PortalStats 赛事与比赛列表均走全量拉取（防分页截断回归）', () => {
  const src = read('../src/views/portal/PortalStats.js');
  assert.ok(src.includes("import { fetchAllPages } from '../../api/request'"), '未引入 fetchAllPages');
  assert.ok(src.includes("fetchAllPages('/api/event/list')"), '赛事列表未全量拉取');
  // #751 P2 region：比赛列表全量拉取改为携带 region/provinceAdcode 参数，仅放宽为「带可选参数」
  // #751 P2 评审 n10：正则必须显式闭合（旧写法尾随单引号，匹配边界不确定）
  assert.match(
    src,
    /fetchAllPages\('\/api\/game\/list',\s*\{[\s\S]{0,200}?Rq\(\)/,
    '比赛列表未全量拉取（应内含 ...Rq() 大区参数）'
  );
  assert.ok(!src.includes('eventApi') && !src.includes('gameApi'), '仍存在只取第一页的 eventApi/gameApi 调用');
  assert.ok(src.includes('toStatsEventOptions(b)'), '下拉选项未走统一构建（含无名赛事过滤）');
});
