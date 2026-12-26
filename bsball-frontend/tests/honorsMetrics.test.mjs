// 前端单测：赛事荣誉高权重指标分组与术语键映射（Issue #307 补充）
// 运行：在 bsball-frontend 目录执行 node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mvpFallbackKind, playerStatsKind, statGlossaryKey, weightedMetricGroups } from '../src/utils/honorsMetrics.js';

const fullStats = {
  avg: '0.342', obp: '0.430', slg: '0.630', ops: '1.060',
  woba: '0.452', rbiPa: '0.180', sbPa: '0.04',
  era: '2.10', whip: '1.05', fip: '2.85', k9: '9.5', bb9: '2.1',
  tcPct: '97.5%', fpct: '0.975', tcPerGame: '5.2', poPerGame: '3.1', aPerGame: '0.8', rangeFactor: '4.5'
};

function keysOf(groups) {
  return Object.fromEntries(groups.map((group) => [group.domain, group.metrics.map((metric) => metric.key)]));
}

test('金手套（防守）：只输出守备权重指标，且不重复展示已有守备率 FPCT', () => {
  const groups = weightedMetricGroups('goldGlove', 'fielding', fullStats);
  assert.deepEqual(keysOf(groups), {
    fielding: ['tcPerGame', 'poPerGame', 'aPerGame', 'rangeFactor']
  });
});

test('银棒奖（打击）：只输出打击权重指标，且不重复展示 OBP/SLG', () => {
  const groups = weightedMetricGroups('silverSlugger', 'batting', fullStats);
  assert.deepEqual(keysOf(groups), {
    batting: ['woba', 'rbiPa', 'sbPa']
  });
});

test('最佳投手（投球）：只输出投球权重指标，且不重复展示 WHIP', () => {
  const groups = weightedMetricGroups('bestPitcher', 'pitching', fullStats);
  assert.deepEqual(keysOf(groups), {
    pitching: ['fip', 'k9', 'bb9']
  });
});

test('最佳阵容/MVP 综合：野手展示打击+守备全部可用权重域，投手优先投球并含守备/打击', () => {
  const batter = weightedMetricGroups('lineup', 'batting', fullStats);
  assert.deepEqual(keysOf(batter), {
    batting: ['woba', 'rbiPa', 'sbPa'],
    fielding: ['fpct', 'tcPerGame', 'poPerGame', 'aPerGame', 'rangeFactor'],
    pitching: ['fip', 'k9', 'bb9', 'whip']
  });
  const pitcher = weightedMetricGroups('mvp', 'pitching', fullStats);
  assert.deepEqual(pitcher.map((group) => group.domain), ['pitching', 'fielding', 'batting']);
  assert.deepEqual(keysOf(pitcher), {
    pitching: ['fip', 'k9', 'bb9'],
    fielding: ['fpct', 'tcPerGame', 'poPerGame', 'aPerGame', 'rangeFactor'],
    batting: ['woba', 'obp', 'slg', 'rbiPa', 'sbPa']
  });
});

test('出场池分组 stats：可合并 batting/pitching/fielding 分组后展示权重指标', () => {
  const grouped = {
    batting: { woba: '0.452', obp: '0.430', slg: '0.630', rbiPa: '0.180', sbPa: '0.04' },
    pitching: null,
    fielding: { fpct: '0.975', tcPerGame: '5.2', poPerGame: '3.1', aPerGame: '0.8', rangeFactor: '4.5' }
  };
  const groups = weightedMetricGroups('mvp', 'batting', grouped);
  assert.deepEqual(keysOf(groups), {
    batting: ['woba', 'rbiPa', 'sbPa'],
    fielding: ['fpct', 'tcPerGame', 'poPerGame', 'aPerGame', 'rangeFactor']
  });
});

test('缺失指标/空 stats 不产生空分组；术语键映射覆盖新增与复用键', () => {
  assert.deepEqual(weightedMetricGroups('goldGlove', 'fielding', {}), []);
  assert.deepEqual(weightedMetricGroups('lineup', 'batting', null), []);
  assert.equal(statGlossaryKey('woba'), 'woba');
  assert.equal(statGlossaryKey('k9'), 'so9');
  assert.equal(statGlossaryKey('fpct'), 'tcPct');
  assert.equal(statGlossaryKey('tcPerGame'), 'tcPerGame');
  assert.equal(statGlossaryKey('rangeFactor'), 'rangeFactor');
  assert.equal(statGlossaryKey('unknown'), '');
});

test('跨角色统计口径：击球员即使带投球权重指标（whip/fip/k9）仍判定为打击，不误判为投手', () => {
  const twoWayBatterStats = {
    avg: '0.320', ops: '0.980', pa: 24,
    woba: '0.410', rbiPa: '0.125', sbPa: '0.02',
    fip: '2.85', k9: '9.5', bb9: '2.1', whip: '1.05'
  };
  assert.equal(playerStatsKind({ stats: twoWayBatterStats }), 'batting');
  assert.equal(mvpFallbackKind(twoWayBatterStats), 'batting');
  assert.equal(playerStatsKind({ stats: { era: '2.10', ip: '25.2', so: 30, fip: '2.85', k9: '9.5' } }), 'pitching');
  assert.equal(mvpFallbackKind({ era: '2.10', ip: '25.2', so: 30, fip: '2.85' }), 'pitching');
  assert.equal(playerStatsKind({ stats: { tcPct: '97.5%', inn: 40, po: 60, fpct: '0.975' } }), 'fielding');
});
