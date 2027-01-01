// 打击落点安打标记：结果码映射 1/2/3/H 与两种模式的渲染连线（Issue #875）
// 运行：node --test tests/sprayHitLabels.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sprayHitLabel, isSprayHit } from '../src/utils/sprayZones.js';

const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
const clubhouse = read('../src/views/portal/PortalClubhouse.vue');
const hitReplay = read('../src/components/common/GameDetailHitReplay.vue');
const liveGame = read('../src/views/admin/LiveGame.js');
const readJson = (rel) => JSON.parse(read(rel));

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

test('比赛详情打击落点回放：安打圆形内同样标注 1/2/3/H，出局仍为 ×', () => {
  assert.ok(hitReplay.includes('sprayHitLabel'), 'GameDetailHitReplay 未接入 sprayHitLabel');
  assert.ok(hitReplay.includes('class="ghr-dot-label"'), '落点回放安打圆缺少标记字符');
  assert.ok(hitReplay.includes('ghr-dot--cross') && hitReplay.includes('crossD(r, r === selected ? 9.5 : 7)'), '出局 × 标记不应被移除或改尺寸');
  assert.ok(hitReplay.includes('HIT_LEGEND'), '缺少安打图例数据');
  for (const key of ['RESULT_LABELS.H1', 'RESULT_LABELS.H2', 'RESULT_LABELS.H3', 'RESULT_LABELS.HR']) {
    assert.ok(hitReplay.includes(key), `图例缺少 ${key}`);
  }
});

test('实时录入击球落点分布弹窗：安打圆内同样标注 1/2/3/H，图例同步', () => {
  assert.ok(liveGame.includes('LgSprayHitLabel'), 'LiveGame 未接入 sprayHitLabel');
  assert.equal((liveGame.match(/class:"hsh-hit-label"/g) || []).length, 1, '落点分布弹窗应输出安打标记字符');
  for (const [locale, expected] of [['zh-CN', '1 一垒打'], ['zh-TW', '1 一壘安打'], ['en', '1 single']]) {
    const heat = readJson(`../src/locales/${locale}.json`).liveGame.heatmap;
    assert.ok(heat.legendHit.includes(expected), `${locale} legendHit 未说明 1/2/3/H`);
  }
});
