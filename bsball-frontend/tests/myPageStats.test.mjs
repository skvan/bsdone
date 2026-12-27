// MY PAGE 自录数据汇总 / 率值 / 表单同步纯函数单测
// 运行：cd bsball-frontend && node --test tests/myPageStats.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateMyPageRecords,
  aggregateMyPageStats,
  buildRecordRowSummary,
  calcBattingRates,
  calcFieldingRates,
  calcPitchingRates,
  formatInnings,
  formatRate
} from '../src/utils/myPageStats.js';
import {
  applyDecision,
  createEmptyMyPageStats,
  decisionValue,
  groupHasInput,
  syncPitchAb,
  syncPitchPaBf,
  toFormStats,
  toPayloadStats
} from '../src/utils/myPageFields.js';

test('打击率值：AVG/OBP/SLG/OPS 与官方口径一致（含 IPHR 计入垒打数且不重复计一垒打）', () => {
  const rates = calcBattingRates({
    ab: 4, h: 2, doubles: 1, triples: 0, hr: 0, insideParkHr: 1,
    bb: 1, hbp: 1, sf: 1
  });
  // singles = max(0, 2 - 1 - 0 - 0 - 1) = 0；tb = 1*2 + 1*4 = 6
  assert.equal(rates.singles, 0);
  assert.equal(rates.tb, 6);
  assert.ok(Math.abs(rates.avg - 0.5) < 1e-9);
  // OBP = (2 + 1 + 1) / (4 + 1 + 1 + 1) = 4/7
  assert.ok(Math.abs(rates.obp - 4 / 7) < 1e-9);
  assert.ok(Math.abs(rates.slg - 1.5) < 1e-9);
  assert.ok(Math.abs(rates.ops - (4 / 7 + 1.5)) < 1e-9);
});

test('打击率值：无打数/无分母返回 null，格式化显示 —', () => {
  const rates = calcBattingRates({ pa: 1, bb: 1 });
  assert.equal(rates.avg, null);
  assert.equal(rates.slg, null);
  assert.equal(rates.ops, null);
  assert.equal(rates.obp, 1); // (0+1+0)/(0+1+0+0)
  assert.equal(formatRate(null), '—');
  assert.equal(formatRate(0.5), '0.500');
});

test('投球率值：IP 棒球记法换算 outs，ERA=27*ER/outs，WHIP=(H+BB)/IPdec', () => {
  const rates = calcPitchingRates({ ip: 6, er: 3, pitchH: 5, pitchBb: 2 });
  assert.equal(rates.outs, 18);
  assert.equal(rates.ip, 6);
  assert.equal(rates.era, 4.5);
  assert.ok(Math.abs(rates.whip - 7 / 6) < 1e-9);
  assert.equal(formatRate(rates.era, 2), '4.50');
  assert.equal(formatRate(rates.whip, 2), '1.17');
  const noOuts = calcPitchingRates({ ip: 0, er: 2, pitchH: 1, pitchBb: 1 });
  assert.equal(noOuts.era, null);
  assert.equal(noOuts.whip, null);
  assert.equal(formatInnings(0), '0');
});

test('守备率值：TC = PO + A + E；无守备机会返回 null', () => {
  const rates = calcFieldingRates({ po: 3, a: 1, e: 1 });
  assert.equal(rates.tc, 5);
  assert.equal(rates.fpct, 0.8);
  assert.equal(formatRate(rates.fpct), '0.800');
  const empty = calcFieldingRates({});
  assert.equal(empty.tc, 0);
  assert.equal(empty.fpct, null);
});

test('多场合计：打击计数/投球出局/守备局数分别累加后再算率值', () => {
  const result = aggregateMyPageStats([
    { ab: 4, h: 2, bb: 1, rbi: 3, ip: 5.1, er: 2, pitchH: 4, pitchBb: 1, pitchSo: 6, po: 2, a: 1, e: 1, defInn: 6 },
    { ab: 4, h: 1, hr: 1, rbi: 1, ip: 1, er: 0, pitchH: 0, pitchBb: 0, pitchSo: 1, po: 1, a: 0, e: 0, defInn: 3 }
  ]);
  assert.equal(result.batting.ab, 8);
  assert.equal(result.batting.h, 3);
  assert.equal(result.batting.rbi, 4);
  assert.equal(result.batting.hr, 1);
  assert.equal(formatRate(result.batting.avg), '0.375');
  // 5.1 = 16 outs + 1.0 = 3 outs → 19 outs → 6.1
  assert.equal(result.pitching.outs, 19);
  assert.equal(result.pitching.ip, 6.1);
  assert.equal(result.pitching.pitchSo, 7);
  assert.equal(result.fielding.tc, 5);
  assert.equal(result.fielding.defInnOuts, 27);
  assert.equal(result.fielding.defInn, 9);
  assert.equal(result.batting.hasData, true);
  assert.equal(result.pitching.hasData, true);
  assert.equal(result.fielding.hasData, true);
});

test('空数据：hasData 全 false，率值全 null', () => {
  const result = aggregateMyPageRecords([{ stats: createEmptyMyPageStats() }]);
  assert.equal(result.games, 1);
  assert.equal(result.batting.hasData, false);
  assert.equal(result.pitching.hasData, false);
  assert.equal(result.fielding.hasData, false);
  assert.equal(result.batting.avg, null);
  assert.equal(result.pitching.era, null);
  assert.equal(result.fielding.fpct, null);
  const empty = aggregateMyPageRecords([]);
  assert.equal(empty.games, 0);
});

test('逐场行摘要：仅展示有录入的分组，未录分组显示 —', () => {
  const summary = buildRecordRowSummary({
    stats: { pa: 4, ab: 3, h: 2, hr: 1, rbi: 2, r: 1, bb: 1, so: 1, sb: 1, pitchSo: 0 }
  });
  assert.equal(summary.batting, '2-3 · 1HR · 2RBI · 1R · 1BB · 1SO · 1SB');
  assert.match(summary.battingRates, /^AVG 0\.667 · OPS /);
  assert.equal(summary.pitching, '—');
  assert.equal(summary.fielding, '—');
  assert.equal(summary.pitchingRates, '');
});

test('表单归一：toFormStats 补齐白名单字段并容错数字字符串', () => {
  const stats = toFormStats({ pa: '4', h: 2, ip: '5.1', unknown: 9 });
  assert.equal(stats.pa, 4);
  assert.equal(stats.h, 2);
  assert.equal(stats.ip, 5.1);
  assert.equal(stats.ab, 0);
  assert.equal('unknown' in stats, false);
  const payload = toPayloadStats({ pa: '3.9', ip: '6.2' });
  assert.equal(payload.pa, 3);
  assert.equal(payload.ip, 6.2);
  assert.equal(payload.h, 0);
});

test('W/L/SV 三选一：互斥回写与读取', () => {
  const stats = createEmptyMyPageStats();
  assert.equal(decisionValue(stats), '');
  applyDecision(stats, 'W');
  assert.deepEqual([stats.w, stats.l, stats.sv], [1, 0, 0]);
  assert.equal(decisionValue(stats), 'W');
  applyDecision(stats, 'SV');
  assert.deepEqual([stats.w, stats.l, stats.sv], [0, 0, 1]);
  assert.equal(decisionValue(stats), 'SV');
  applyDecision(stats, '');
  assert.deepEqual([stats.w, stats.l, stats.sv], [0, 0, 0]);
});

test('投手 PA↔BF 双向同步与 AB 自动计算（可手动覆写）', () => {
  const stats = createEmptyMyPageStats();
  stats.pitchBb = 2;
  stats.pitchHbp = 1;
  stats.pitchSh = 1;
  stats.pitchSf = 1;
  syncPitchPaBf(stats, 'pitchPa', 28);
  assert.equal(stats.pitchBf, 28);
  assert.equal(stats.pitchPa, 28);
  syncPitchAb(stats);
  assert.equal(stats.pitchAb, 23); // 28 - 2 - 1 - 1 - 1
  syncPitchPaBf(stats, 'pitchBf', 20);
  assert.equal(stats.pitchPa, 20);
  syncPitchAb(stats);
  assert.equal(stats.pitchAb, 15);
  // 手动修改后不再自动覆盖
  stats.pitchAb = 16;
  syncPitchAb(stats, true);
  assert.equal(stats.pitchAb, 16);
});

test('分组是否有录入：groupHasInput 判断列表/汇总空态', () => {
  const stats = createEmptyMyPageStats();
  assert.equal(groupHasInput(stats, 'batting'), false);
  assert.equal(groupHasInput(stats, 'pitching'), false);
  assert.equal(groupHasInput(stats, 'fielding'), false);
  stats.w = 1;
  assert.equal(groupHasInput(stats, 'pitching'), true);
  stats.e = 1;
  assert.equal(groupHasInput(stats, 'fielding'), true);
  stats.h = 1;
  assert.equal(groupHasInput(stats, 'batting'), true);
});
