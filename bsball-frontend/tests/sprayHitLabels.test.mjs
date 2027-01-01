// 打击落点安打标记：结果码映射 1/2/3/H 与两种模式的渲染连线（Issue #875）
// 运行：node --test tests/sprayHitLabels.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sprayHitLabel, isSprayHit } from '../src/utils/sprayZones.js';

const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
const clubhouse = read('../src/views/portal/PortalClubhouse.vue');

test('一垒/二垒/三垒/本垒打分别映射为 1/2/3/H', () => {
  assert.equal(sprayHitLabel('H1'), '1');
  assert.equal(sprayHitLabel('H2'), '2');
  assert.equal(sprayHitLabel('H3'), '3');
  assert.equal(sprayHitLabel('HR'), 'H');
  assert.equal(sprayHitLabel('IPHR'), 'H');
});

test('结果码大小写与前后空白归一后映射', () => {
  assert.equal(sprayHitLabel(' h2 '), '2');
  assert.equal(sprayHitLabel('iphr'), 'H');
});

test('非安打与空值返回空串，且与 isSprayHit 口径一致', () => {
  for (const code of [null, undefined, '', 'OUT_G', 'OUT_F', 'E', 'BB', 'H', 'GR_D']) {
    assert.equal(sprayHitLabel(code), '');
    assert.equal(isSprayHit(code), false);
  }
});

test('热力图与落点动画的安打圆形内都输出标记，图例给出 1/2/3/H 与出局说明', () => {
  assert.ok(clubhouse.includes('sprayHitLabel'), 'PortalClubhouse 未接入 sprayHitLabel');
  assert.equal((clubhouse.match(/class="spray-dot-label"/g) || []).length, 2, '热力图与落点动画都应渲染安打标记字符');
  assert.ok(clubhouse.includes('sprayHitLegend'), '缺少安打图例数据');
  for (const key of ['stats.col.oneB', 'stats.col.twoB', 'stats.col.threeB', 'clubhouse.spray.homeRuns', 'clubhouse.spray.outs']) {
    assert.ok(clubhouse.includes(key), `图例缺少词条 ${key}`);
  }
  assert.ok(!clubhouse.includes('clubhouse.spray.hits\''), '已移除的 clubhouse.spray.hits 词条仍被引用');
});
