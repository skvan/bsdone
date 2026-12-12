// Issue #698：打者统计不得比 atBatSummaries 多（幽灵 AB/SO）
// 运行：node --test tests/liveGameStatAudit.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditLiveBatterStats } from '../src/utils/liveGameStatAudit.js';

function batter(id, name, batting) {
  return { id, name, stats: { batting } };
}

test('282 场 9 棒：统计 PA/AB/SO 比事件多 1，审计必须发现', () => {
  const snapshot = {
    homeLineup: [batter(14, '梁大鹏', { ab: 2, so: 2, bb: 1, hbp: 0, sf: 0, sh: 0, io: 0 })],
    atBatSummaries: [
      { inning: 1, half: 'top', batterPlayerId: 14, resultCode: 'BB' },
      { inning: 1, half: 'top', batterPlayerId: 14, resultCode: 'DK3_OUT_1ST' },
    ],
  };
  const issues = auditLiveBatterStats(snapshot);
  assert.equal(issues.length, 1);
  assert.deepEqual(issues[0], {
    playerId: 14,
    name: '梁大鹏',
    statsPA: 3,
    eventPA: 2,
    statsAB: 2,
    eventAB: 1,
    statsSO: 2,
    eventSO: 1,
  });
});

test('人工修正后（PA2/AB1/SO1）不再报', () => {
  const snapshot = {
    homeLineup: [batter(14, '梁大鹏', { ab: 1, so: 1, bb: 1, hbp: 0, sf: 0, sh: 0, io: 0 })],
    atBatSummaries: [
      { inning: 1, half: 'top', batterPlayerId: 14, resultCode: 'BB' },
      { inning: 1, half: 'top', batterPlayerId: 14, resultCode: 'DK3_OUT_1ST' },
    ],
  };
  assert.deepEqual(auditLiveBatterStats(snapshot), []);
});

test('证据未覆盖开场（Do 重建后只累积当前局）时不误报', () => {
  const snapshot = {
    homeLineup: [batter(14, '梁大鹏', { ab: 2, so: 2, bb: 1, hbp: 0, sf: 0, sh: 0, io: 0 })],
    atBatSummaries: [
      { inning: 4, half: 'bottom', batterPlayerId: 14, resultCode: 'BB' },
    ],
  };
  assert.deepEqual(auditLiveBatterStats(snapshot), []);
});

test('没有打席事件证据（旧快照）时不误报', () => {
  const snapshot = {
    homeLineup: [batter(14, '梁大鹏', { ab: 2, so: 2, bb: 1, hbp: 0, sf: 0, sh: 0, io: 0 })],
    atBatSummaries: [],
  };
  assert.deepEqual(auditLiveBatterStats(snapshot), []);
});

test('未上场球员/零统计不误报；正常安打一致', () => {
  const snapshot = {
    homeLineup: [
      batter(8, '黄一翀', { ab: 1, so: 0, bb: 1, hbp: 0, sf: 0, sh: 0, io: 0 }),
      batter(99, '未上场', { ab: 0, so: 0, bb: 0, hbp: 0, sf: 0, sh: 0, io: 0 }),
    ],
    homeBench: [batter(100, '替补', { ab: 0, so: 0, bb: 0, hbp: 0, sf: 0, sh: 0, io: 0 })],
    atBatSummaries: [
      { inning: 1, half: 'top', batterPlayerId: 8, resultCode: 'BB' },
      { inning: 1, half: 'top', batterPlayerId: 8, resultCode: 'H1' },
    ],
  };
  assert.deepEqual(auditLiveBatterStats(snapshot), []);
});
