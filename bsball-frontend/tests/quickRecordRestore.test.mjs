// 契约测试：快速记录续录还原回归（PR #782 审查修复）
// 1) LiveGame 快照不含 quickRecordInnings：restore 由 teamsData.{side}.innings 反推已完成半局，
//    当前半局已得分 halfRunCount 不得误记全队总分（否则续录换局写出错误逐局比分）。
// 2) 刷新/隔日重开后续录：bootstrap 须以云端快照 playEvents 条数播种上送基线，
//    否则撤销时 allowEvidenceShrink 误判为 false → save-live 已落库而 live-snapshot 409 拒收。
// 运行：cd bsball-frontend && node --test tests/quickRecordRestore.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createQuickRecordEngine } from '../src/utils/quickRecord/engine.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '../src');
function read(rel) {
  return fs.readFileSync(path.join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
}

const lineup = (base) => Array.from({ length: 9 }, (_, i) => ({
  playerId: base + i, name: `P${base + i}`, number: i + 1, position: '', battingOrder: i + 1
}));
const makeEngine = () => createQuickRecordEngine({
  lineups: { away: lineup(100), home: lineup(200) },
  teamIds: { away: 1, home: 2 }
});
const baseSnapshot = (overrides = {}) => ({
  gameMode: 'BASEBALL',
  awayLineup: lineup(100),
  homeLineup: lineup(200),
  setupForm: { awayTeamId: 1, homeTeamId: 2 },
  gameState: { inning: 2, isTop: true, outs: 1, balls: 0, strikes: 0, batterIndex: { away: 0, home: 0 } },
  teamsData: { away: { score: 3, innings: [1, 2] }, home: { score: 1, innings: [1] } },
  playEvents: [{ id: 'e1', sequence: 1 }],
  eventLog: [],
  ...overrides
});

test('LiveGame 快照续录：2 局上还原 1 局上下半局，halfRunCount=本半局 2 分', () => {
  const engine = makeEngine();
  const res = engine.restoreFromSnapshot(baseSnapshot());
  assert.equal(res.ok, true);
  const st = engine.getState();
  assert.deepEqual(st.innings, [
    { inning: 1, half: 'top', runs: 1, away: 1, home: 0 },
    { inning: 1, half: 'bottom', runs: 1, away: 1, home: 1 }
  ]);
  assert.equal(st.halfRunCount, 2, '当前半局得分应为 3−1=2，而非全队总分 3');
  assert.equal(st.scores.away, 3);
  assert.equal(st.scores.home, 1);
});

test('LiveGame 快照续录：3 局下已包含第 3 局上半，halfRunCount=主队本半局 3 分', () => {
  const engine = makeEngine();
  const res = engine.restoreFromSnapshot(baseSnapshot({
    gameState: { inning: 3, isTop: false, outs: 0, balls: 0, strikes: 0, batterIndex: { away: 0, home: 0 } },
    teamsData: { away: { score: 3, innings: [1, 2, 0] }, home: { score: 4, innings: [1, 0, 3] } }
  }));
  assert.equal(res.ok, true);
  const st = engine.getState();
  assert.deepEqual(st.innings, [
    { inning: 1, half: 'top', runs: 1, away: 1, home: 0 },
    { inning: 1, half: 'bottom', runs: 1, away: 1, home: 1 },
    { inning: 2, half: 'top', runs: 2, away: 3, home: 1 },
    { inning: 2, half: 'bottom', runs: 0, away: 3, home: 1 },
    { inning: 3, half: 'top', runs: 0, away: 3, home: 1 }
  ]);
  assert.equal(st.halfRunCount, 3);
});

test('引擎自带 quickRecordInnings 优先，不被 teamsData 推导覆盖', () => {
  const engine = makeEngine();
  const own = [{ inning: 1, half: 'top', runs: 2, away: 2, home: 0 }];
  const res = engine.restoreFromSnapshot(baseSnapshot({
    quickRecordInnings: own,
    teamsData: { away: { score: 2, innings: [2] }, home: { score: 0, innings: [] } },
    gameState: { inning: 1, isTop: false, outs: 0, balls: 0, strikes: 0, batterIndex: { away: 0, home: 0 } }
  }));
  assert.equal(res.ok, true);
  const st = engine.getState();
  assert.deepEqual(st.innings, own);
  assert.equal(st.halfRunCount, 0);
});

test('持久化基线播种：persistence 导出 seedPushedPlayEventCount 且 bootstrap 恢复成功后调用', () => {
  const persistence = read('utils/quickRecord/persistence.js');
  assert.ok(
    persistence.includes('export function seedPushedPlayEventCount(gameId, count)'),
    'persistence 缺少 seedPushedPlayEventCount'
  );
  assert.ok(
    persistence.includes('lastPushedPlayEventCounts.set(gid, Math.trunc(n))'),
    'seed 必须写入上送基线 Map'
  );
  const view = read('views/admin/LiveGameQuickRecord.vue');
  assert.ok(
    view.includes("import { saveGame, reconstructHalfInning, seedPushedPlayEventCount } from '../../utils/quickRecord/persistence.js'"),
    'bootstrap 页未引入 seedPushedPlayEventCount'
  );
  const restoreAt = view.indexOf('const restored = engine.value.restoreFromSnapshot(snapshot);');
  const seedAt = view.indexOf('seedPushedPlayEventCount(gid, Array.isArray(snapshot.playEvents) ? snapshot.playEvents.length : 0);');
  assert.ok(restoreAt >= 0 && seedAt > restoreAt, 'seed 调用须位于 restore 之后');
  assert.ok(
    view.slice(restoreAt, seedAt).includes("if (restored?.ok === true)"),
    '仅恢复成功时播种基线'
  );
});
