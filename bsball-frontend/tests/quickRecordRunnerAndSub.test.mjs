// #803/#804：快速录入跑者操控（moveRunner／G 强迫链）与防守方换人（打席中换投／再上场／门禁拆分）。
// 运行：cd bsball-frontend && node --test tests/quickRecordRunnerAndSub.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQuickRecordEngine } from '../src/utils/quickRecord/engine.js';

const lineup = (base) => Array.from({ length: 9 }, (_, i) => ({
  playerId: base + i, name: `P${base + i}`, number: i + 1, position: '', battingOrder: i + 1
}));

const makeEngine = (overrides = {}) => createQuickRecordEngine({
  lineups: { away: lineup(100), home: lineup(200) },
  teamIds: { away: 1, home: 2 },
  ...overrides
});

const benchRow = (playerId, name, position = '') => ({
  playerId, name, number: playerId % 100, position, battingOrder: null
});

/** 打者一垒安打：完整打席 startHit → 方向 → 结果 → 确认 */
function hitSingle(engine, direction = 'CF') {
  assert.equal(engine.startHit().ok, true);
  assert.equal(engine.setDirection(direction).ok, true);
  assert.equal(engine.setResult('H1').ok, true);
  assert.equal(engine.confirmPlay().ok, true);
}

/** 制造满垒（三支一垒安打的强迫链：1→2→3 依次挤进） */
function loadBases(engine) {
  hitSingle(engine); // 1 垒 P100
  hitSingle(engine); // 2 垒 P100、1 垒 P101
  hitSingle(engine); // 3 垒 P100、2 垒 P101、1 垒 P102
}

/** G 打席进入 confirm 相位并返回 preview（方向只影响 resultText） */
function groundOutPreview(engine, direction = 'SS') {
  assert.equal(engine.startHit().ok, true);
  assert.equal(engine.setDirection(direction).ok, true);
  assert.equal(engine.setResult('G').ok, true);
  const view = engine.getView();
  assert.equal(view.phase, 'confirm');
  return view.preview;
}

// ── #803 moveRunner ──────────────────────────────────────────

test('moveRunner 移位：1→2 换位成功、日志与 undo 一致', () => {
  const engine = makeEngine();
  hitSingle(engine); // 1 垒 P100
  const res = engine.moveRunner({ from: 1, to: 2, cause: 'WILD_PITCH' });
  assert.deepEqual(res, { ok: true, moved: true, fromBase: 1, to: 2 });
  let st = engine.getState();
  assert.equal(st.bases[1], null);
  assert.equal(st.bases[2].playerId, 100);
  assert.ok(st.eventLog.at(-1).includes('自一垒推进到二垒（暴投）'), '日志应含起点/目标/原因');
  assert.equal(engine.undo().ok, true);
  st = engine.getState();
  assert.equal(st.bases[1].playerId, 100);
  assert.equal(st.bases[2], null);
});

test('moveRunner 回本垒得分：台账/得分/flush MANUAL_RUN/undo 全链一致', () => {
  const engine = makeEngine();
  hitSingle(engine); // 1 垒 P100
  assert.equal(engine.moveRunner({ from: 1, to: 2, cause: 'OTHER' }).ok, true);
  assert.equal(engine.moveRunner({ from: 2, to: 3, cause: 'WILD_PITCH' }).ok, true);
  const res = engine.moveRunner({ from: 3, to: 'home', cause: 'ERROR' });
  assert.deepEqual(res, { ok: true, moved: true, fromBase: 3, to: 'home' });
  let st = engine.getState();
  assert.equal(st.scores.away, 1);
  assert.equal(st.halfRunCount, 1);
  assert.equal(st.bases[3], null);
  assert.equal(st.pendingStealRuns.length, 1);
  const entry = st.pendingStealRuns[0];
  assert.equal(entry.runnerId, 100);
  assert.equal(entry.origin, 'NORMAL');
  assert.equal(entry.runCause, 'ERROR');
  assert.equal(entry.responsiblePitcherId, null); // 无现行投手（fieldingPitcherIds 未设）
  assert.equal(entry.inning, 1);
  assert.equal(entry.half, 'top');
  // 保存前 flush：独立 MANUAL_RUN playEvent（盗本垒变体文案 → 失误原因文案）
  assert.equal(engine.flushPendingStealRuns(), 1);
  const ev = engine.getState().playEvents.at(-1);
  assert.equal(ev.resultCode, 'MANUAL_RUN');
  assert.ok(ev.resultText.includes('失误回本垒得分（保存前补记）'), `意外文案：${ev.resultText}`);
  assert.equal(ev.actualOutsAdded, 0);
  assert.equal(ev.manual, true);
  assert.equal(ev.scoreDelta.away, 1);
  assert.equal(ev.scoringRunners[0].runCause, 'ERROR');
  // undo 回滚得分动作（flush 不入 undo 栈，回滚后台账清空、3 垒跑者复原）
  assert.equal(engine.undo().ok, true);
  st = engine.getState();
  assert.equal(st.bases[3].playerId, 100);
  assert.equal(st.scores.away, 0);
  assert.equal(st.pendingStealRuns.length, 0);
});

test('moveRunner 門禁/校验：打席中拒绝、起点空、目标占用、同垒、非法原因', () => {
  const engine = makeEngine();
  // 打席中（activeAbContext 非空）与盗垒同窗口拒绝
  engine.recordBall('ball');
  assert.equal(engine.moveRunner({ from: 1, to: 2, cause: 'OTHER' }).ok, false);
  // 四坏完成打席：P100 保送上 1 垒
  engine.recordBall('ball');
  engine.recordBall('ball');
  engine.recordBall('ball');
  // 起点无跑者（此时 1 垒有跑者，改测非法 cause/同垒）
  assert.equal(engine.moveRunner({ from: 1, to: 1, cause: 'OTHER' }).ok, false);
  assert.equal(engine.moveRunner({ from: 1, to: 2, cause: 'NOT_A_CAUSE' }).ok, false);
  // 制造目标占用：H1 后 1 垒 P101、2 垒 P100（强迫链）
  hitSingle(engine);
  assert.equal(engine.moveRunner({ from: 1, to: 2, cause: 'OTHER' }).ok, false);
  assert.equal(engine.moveRunner({ from: 1, to: 3, cause: 'OTHER' }).ok, true);
});

test('moveRunner 不产生新 playEvent、不记 sb/cs（盗垒统计专属）', () => {
  const engine = makeEngine();
  hitSingle(engine);
  const before = engine.getState().playEvents.length; // hitSingle 本身落定 1 条
  assert.equal(engine.moveRunner({ from: 1, to: 2, cause: 'WILD_PITCH' }).ok, true);
  const st = engine.getState();
  assert.equal(st.playEvents.length, before, '跑者移动不得产生新 playEvent');
  const row = st.stats['1_100_0'];
  assert.ok(!row || (row.sb === 0 && row.cs === 0), '移动不计盗垒统计');
});

// ── #803 G 强迫链（resolveGroundOutForceAdvance）──────────────

test('G 封杀局面：一垒跑者被强迫推进二垒、打者出局、rbi=0', () => {
  const engine = makeEngine();
  hitSingle(engine); // 1 垒 P100
  const preview = groundOutPreview(engine);
  assert.equal(preview.fates['100'].fate, 'base2');
  assert.equal(preview.fates['100'].initialFate, 'base2');
  assert.equal(preview.fates['101'].fate, 'out'); // 打者 P103
  assert.equal(preview.rbi, 0);
  assert.equal(engine.confirmPlay().ok, true);
  const st = engine.getState();
  assert.equal(st.outs, 1);
  assert.equal(st.bases[1], null);
  assert.equal(st.bases[2].playerId, 100);
  assert.equal(st.scores.away, 0);
});

test('G 满垒强迫链：三垒跑者回本垒得分、1→2→3 依次挤进、rbi=0', () => {
  const engine = makeEngine();
  loadBases(engine); // 3 垒 P100、2 垒 P101、1 垒 P102
  const preview = groundOutPreview(engine);
  assert.equal(preview.fates['100'].fate, 'score');
  assert.equal(preview.fates['101'].fate, 'base3');
  assert.equal(preview.fates['102'].fate, 'base2');
  assert.equal(preview.fates['103'].fate, 'out');
  assert.equal(preview.rbi, 0, 'G 不在 RBI_AUTO_CODES，恒 0');
  assert.equal(engine.confirmPlay().ok, true);
  const st = engine.getState();
  assert.equal(st.outs, 1);
  assert.equal(st.scores.away, 1);
  assert.equal(st.bases[1], null);
  assert.equal(st.bases[2].playerId, 102, '一垒跑者被挤进二垒');
  assert.equal(st.bases[3].playerId, 101, '二垒跑者被挤进三垒');
});

test('G 非强迫局面：二垒独占跑者不推进', () => {
  const engine = makeEngine();
  hitSingle(engine); // 1 垒 P100
  assert.equal(engine.moveRunner({ from: 1, to: 2, cause: 'WILD_PITCH' }).ok, true);
  const preview = groundOutPreview(engine);
  assert.equal(preview.fates['100'].fate, 'base2', '非强迫跑者应原地不动');
  assert.equal(engine.confirmPlay().ok, true);
  const st = engine.getState();
  assert.equal(st.outs, 1);
  assert.equal(st.bases[2].playerId, 100);
  assert.equal(st.bases[1], null);
});

test('G 预推否决：baseCycle 把强迫跑者循环为得分，出局数与得分联动', () => {
  const engine = makeEngine();
  loadBases(engine);
  groundOutPreview(engine);
  // 3 垒关联跑者＝预推后现占者 P101（fate base3）；循环 base3→score（否决为得分）
  assert.equal(engine.applyPreviewEdit({ type: 'baseCycle', base: 3 }).ok, true);
  let preview = engine.getView().preview;
  assert.equal(preview.fates['101'].fate, 'score');
  // 2 垒关联跑者＝P102（fate base2）；同样否决为得分
  assert.equal(engine.applyPreviewEdit({ type: 'baseCycle', base: 2 }).ok, true);
  preview = engine.getView().preview;
  assert.equal(preview.fates['102'].fate, 'score');
  assert.equal(engine.confirmPlay().ok, true);
  const st = engine.getState();
  assert.equal(st.outs, 1, '仅打者出局');
  assert.equal(st.scores.away, 3, 'P100/P101/P102 三跑者均得分');
  assert.equal(st.bases[1], null);
  assert.equal(st.bases[2], null);
  assert.equal(st.bases[3], null);
});

// ── #804 防守方换人 ──────────────────────────────────────────

test('防守队打席中换投：门禁放行、fieldingPitcherIds 与 activeAbContext 同步、落定归属新投手', () => {
  const engine = makeEngine({ fieldingPitcherIds: { home: 205 } });
  engine.syncBenchPool('home', [benchRow(300, 'RP1', 'P')]);
  engine.recordBall('ball'); // 打席打开（投手 205）
  // 视图：打席中防守队可换、进攻队列灰
  const view = engine.getSubstitutionView();
  assert.equal(view.teams.find((t) => t.side === 'home').canSub, true);
  assert.equal(view.teams.find((t) => t.side === 'away').canSub, false);
  const res = engine.substitute({ team: 'home', slot: 6, outPlayerId: 205, inPlayerId: 300 });
  assert.equal(res.ok, true);
  assert.equal(res.pitchingChange, true);
  let st = engine.getState();
  assert.equal(st.fieldingPitcherIds.home, 300);
  assert.equal(st.activeAbContext.pitcherPlayerId, 300, '打席上下文投手应同步为替补');
  // 打席继续：三坏凑四坏 → BB 落定，playEvent 归属新投手
  engine.recordBall('ball');
  engine.recordBall('ball');
  engine.recordBall('ball');
  st = engine.getState();
  assert.equal(st.activeAbContext, null, '打席应已落定');
  const ev = st.playEvents.at(-1);
  assert.equal(ev.resultCode, 'BB');
  assert.equal(ev.pitcherPlayerId, 300);
  assert.equal(ev.pitcherName, 'RP1');
  // 打席结束后进攻队恢复可换
  assert.equal(engine.getSubstitutionView().teams.find((t) => t.side === 'away').canSub, true);
});

test('防守队打席中换野手：不触发换投、投手归属不变', () => {
  const engine = makeEngine({ fieldingPitcherIds: { home: 205 } });
  engine.syncBenchPool('home', [benchRow(301, 'DEF1')]);
  engine.recordBall('ball');
  const res = engine.substitute({ team: 'home', slot: 1, outPlayerId: 200, inPlayerId: 301 });
  assert.equal(res.ok, true);
  assert.equal(res.pitchingChange, false);
  const st = engine.getState();
  assert.equal(st.fieldingPitcherIds.home, 205);
  assert.equal(st.activeAbContext.pitcherPlayerId, 205);
  assert.equal(st.lineup.home[0].playerId, 301);
});

test('进攻队打席中换人拒绝：substitute fail 且视图 canSub=false', () => {
  const engine = makeEngine({ fieldingPitcherIds: { home: 205 } });
  engine.syncBenchPool('away', [benchRow(110, 'SUB1')]);
  engine.recordBall('ball');
  const res = engine.substitute({ team: 'away', slot: 1, outPlayerId: 100, inPlayerId: 110 });
  assert.equal(res.ok, false);
  assert.equal(res.reason, '打席进行中，进攻方需等打席结束');
  assert.equal(engine.getSubstitutionView().teams.find((t) => t.side === 'away').canSub, false);
});

test('#804 再上场放開：被换下者可再次上场，unavailable 仅记录语义', () => {
  const engine = makeEngine();
  engine.syncBenchPool('away', [benchRow(110, 'SUB1'), benchRow(111, 'SUB2')]);
  assert.equal(engine.substitute({ team: 'away', slot: 1, outPlayerId: 100, inPlayerId: 110 }).ok, true);
  let st = engine.getState();
  assert.ok(st.bench.away.some((r) => r.playerId === 100 && r.unavailable === true), '换下者回板凳标 unavailable');
  // 旧硬挡「该球员已被换下，不可再次上场」已移除：换回原球员成功
  const res = engine.substitute({ team: 'away', slot: 1, outPlayerId: 110, inPlayerId: 100 });
  assert.equal(res.ok, true);
  st = engine.getState();
  assert.equal(st.lineup.away[0].playerId, 100);
  // 换人视图不再过滤 unavailable：换下者（110）可见于板凳池
  const pool = engine.getSubstitutionView().teams.find((t) => t.side === 'away').pool;
  assert.ok(pool.some((p) => p.playerId === 110));
});

test('换人 undo：lineup/bench/substitutions 台账全部回滚', () => {
  const engine = makeEngine();
  engine.syncBenchPool('away', [benchRow(110, 'SUB1')]);
  assert.equal(engine.substitute({ team: 'away', slot: 1, outPlayerId: 100, inPlayerId: 110 }).ok, true);
  assert.equal(engine.undo().ok, true);
  const st = engine.getState();
  assert.equal(st.lineup.away[0].playerId, 100);
  assert.ok(st.bench.away.some((r) => r.playerId === 110), '替补回板凳');
  assert.ok(!st.bench.away.some((r) => r.playerId === 100), '原占用者不在板凳');
  assert.equal(st.substitutions.length, 0);
});
