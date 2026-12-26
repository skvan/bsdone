// #803/#804：快速录入跑者操控（moveRunner／G 强迫链）与防守方换人（打席中换投／再上场／门禁拆分）。
// 评审修复：得分 origin 映射（PB/ERROR/WP→cause）、无现任投手门禁、STOLEN_BASE 移出移动原因、
// 死字段 pitcherPlayerId 移除；补测试（回退移动/非三垒回本垒/G 满垒 2 出局/K 落定归属）。
// 运行：cd bsball-frontend && node --test tests/quickRecordRunnerAndSub.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { createQuickRecordEngine } from '../src/utils/quickRecord/engine.js';

// persistence.js 依赖链 stub（api/business、api/request）＋无扩展名补全；随后的动态 import 走钩子。
// engine.js 零 API 依赖走静态 import；仅快照出口 buildSnapshotPayload 需要 persistence。
register('./quickRecordResolveHooks.mjs', import.meta.url);
const { buildSnapshotPayload } = await import('../src/utils/quickRecord/persistence.js');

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
  const engine = makeEngine({ fieldingPitcherIds: { home: 205 } });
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
  assert.equal(entry.origin, 'ERROR', 'ERROR 原因应映射 origin=ERROR（评审 Major 1）');
  assert.equal(entry.runCause, 'ERROR');
  assert.equal(entry.responsiblePitcherId, 205, '现任投手即责任投手');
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
  assert.equal(ev.pitcherPlayerId, 205);
  assert.equal(ev.scoringRunners[0].origin, 'ERROR', 'flush 后 ER 通道消费 origin=ERROR（评审 Major 1）');
  assert.equal(ev.scoringRunners[0].responsiblePitcherId, 205);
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
  assert.equal(engine.moveRunner({ from: 1, to: 2, cause: 'STOLEN_BASE' }).ok, false, '盗垒原因走盗垒 sheet（评审 Minor 4）');
  // 制造目标占用：H1 后 1 垒 P101、2 垒 P100（强迫链）
  hitSingle(engine);
  // 无现任投手时回本垒得分拒绝（评审 Minor 5：台账 responsiblePitcherId 为 null 会被 ER 通道丢跑者）
  const noPitcher = engine.moveRunner({ from: 1, to: 'home', cause: 'OTHER' });
  assert.equal(noPitcher.ok, false);
  assert.equal(noPitcher.reason, '请先设置防守投手');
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

test('防守队打席中换投：门禁放行、fieldingPitcherIds 更新、落定归属新投手', () => {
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
  assert.ok(!('pitcherPlayerId' in st.activeAbContext), '死字段已移除（评审 Minor 2：归属由 fieldingPitcherIds 于落定时读取）');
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

// ── #804 评审修复补测 ──────────────────────────────────────

test('moveRunner 得分 origin 映射：PB→PASSED_BALL、WP→WILD_PITCH、OTHER→NORMAL（评审 Major 1）', () => {
  const engine = makeEngine({ fieldingPitcherIds: { home: 205 } });
  const origins = [];
  for (const cause of ['PASSED_BALL', 'WILD_PITCH', 'OTHER']) {
    hitSingle(engine); // 每次新打者上一垒（上一名跑者已得分离场）
    assert.equal(engine.moveRunner({ from: 1, to: 'home', cause }).ok, true);
    origins.push(engine.getState().pendingStealRuns.at(-1).origin);
  }
  assert.deepEqual(origins, ['PASSED_BALL', 'WILD_PITCH', 'NORMAL']);
  // flush 后 ER 通道消费 origin：PB 落 PENDING 人审、ERROR 判非自责、其余（含 WP）按完整版 ER 引擎口径入账
  assert.equal(engine.flushPendingStealRuns(), 3);
  const evs = engine.getState().playEvents.filter((e) => e.resultCode === 'MANUAL_RUN');
  assert.equal(evs.length, 3);
  assert.deepEqual(evs.map((e) => e.scoringRunners[0].origin), ['PASSED_BALL', 'WILD_PITCH', 'NORMAL']);
  assert.ok(evs.every((e) => e.scoringRunners[0].responsiblePitcherId === 205));
});

test('moveRunner 回退移动：3→2 成功、日志与 undo 完整回滚（评审 Minor 7 案例 1）', () => {
  const engine = makeEngine();
  hitSingle(engine); // 1 垒 P100
  assert.equal(engine.moveRunner({ from: 1, to: 3, cause: 'OTHER' }).ok, true);
  const res = engine.moveRunner({ from: 3, to: 2, cause: 'WILD_PITCH' });
  assert.deepEqual(res, { ok: true, moved: true, fromBase: 3, to: 2 });
  let st = engine.getState();
  assert.equal(st.bases[3], null);
  assert.equal(st.bases[2].playerId, 100);
  assert.equal(st.scores.away, 0, '回退移动不得得分');
  assert.ok(st.eventLog.at(-1).includes('自三垒推进到二垒（暴投）'), '日志应含起点/目标/原因');
  assert.equal(engine.undo().ok, true);
  st = engine.getState();
  assert.equal(st.bases[3].playerId, 100, 'undo 应回滚到 3 垒');
  assert.equal(st.bases[2], null);
});

test('非三垒回本垒：引擎层不挡、正常得分（评审 Minor 7 案例 2，UI 层另有二次确认）', () => {
  const engine = makeEngine({ fieldingPitcherIds: { home: 205 } });
  hitSingle(engine); // 1 垒 P100
  const res = engine.moveRunner({ from: 1, to: 'home', cause: 'OTHER' });
  assert.deepEqual(res, { ok: true, moved: true, fromBase: 1, to: 'home' });
  const st = engine.getState();
  assert.equal(st.scores.away, 1);
  assert.equal(st.bases[1], null);
  assert.equal(st.pendingStealRuns[0].fromBase, 1);
  assert.equal(st.pendingStealRuns[0].origin, 'NORMAL', 'OTHER 保持 NORMAL');
});

test('G 满垒 2 出局：第三出局封杀，跑者原地不得分（与 LiveGame 同源口径）', () => {
  const engine = makeEngine();
  const strikeout = () => {
    assert.equal(engine.recordBall('strike').ok, true);
    assert.equal(engine.recordBall('strike').ok, true);
    assert.equal(engine.recordBall('strike').ok, true); // 三好球 → 三振确认
    assert.equal(engine.resolveStrikeout('swing').ok, true);
  };
  strikeout();
  strikeout(); // 2 出局
  loadBases(engine); // 满垒：3 垒 P102、2 垒 P103、1 垒 P104
  const preview = groundOutPreview(engine); // 打者 P105
  assert.equal(preview.fates['102'].fate, 'base3', '封杀第三出局不得分：三垒跑者原地');
  assert.equal(preview.fates['103'].fate, 'base2');
  assert.equal(preview.fates['104'].fate, 'base1');
  assert.equal(preview.fates['105'].fate, 'out');
  assert.equal(engine.confirmPlay().ok, true); // 打者出局 = 第 3 出局
  const st = engine.getState();
  assert.equal(st.scores.away, 0, '第三出局为打者出局：跑者不得分（LiveGame l.outs++ 后 outs<3 才推进）');
  assert.equal(st.outs, 0, '半局已换边');
  assert.equal(st.isTop, false);
  assert.equal(st.halfEvents.at(-1).type, 'halfEnd');
  assert.equal(st.halfEvents.at(-1).runs, 0);
  assert.equal(st.innings.at(-1).runs, 0);
});

test('打席中换投后以 K 落定：投手归属替补（评审 Minor 7 案例 4，BB 路径见上）', () => {
  const engine = makeEngine({ fieldingPitcherIds: { home: 205 } });
  engine.syncBenchPool('home', [benchRow(300, 'RP1', 'P')]);
  engine.recordBall('ball'); // 打席打开（投手 205）
  const res = engine.substitute({ team: 'home', slot: 6, outPlayerId: 205, inPlayerId: 300 });
  assert.equal(res.ok, true);
  assert.equal(res.pitchingChange, true);
  engine.recordBall('strike');
  engine.recordBall('strike');
  assert.equal(engine.recordBall('strike').ok, true); // 三好球 → 三振确认
  assert.equal(engine.resolveStrikeout('swing').ok, true);
  const st = engine.getState();
  const ev = st.playEvents.at(-1);
  assert.equal(ev.resultCode, 'K_SWING');
  assert.equal(ev.pitcherPlayerId, 300, '落定归属应为替补投手');
  assert.equal(ev.pitcherName, 'RP1');
  assert.equal(st.stats['2_300_1'].pitchSo, 1, '替补投手记三振');
  assert.equal(st.stats['1_100_0'].so, 1, '打者记三振');
});

// ── #770 C 录制中临时加人（注入板凳池 → 既有换人流 → 快照持久化）──────────

/** 临时加人未换人的最小快照：无 starter/subHist 换人元数据键（subAware=false），
 *  仅板凳含临时球员——此前 benchRows 重建挂在 subAware 门槛下会把板凳清空（丢临时球员）。 */
function minimalSnapWithTempBench() {
  return {
    gameMode: 'BASEBALL',
    awayLineup: lineup(100),
    homeLineup: lineup(200),
    quickRecordBench: { away: [{ playerId: 900, name: '临时', number: 88, position: '' }], home: [] },
    gameState: { inning: 1, isTop: true, outs: 0, balls: 0, strikes: 0, batterIndex: { away: 0, home: 0 }, runners: {} },
    playEvents: []
  };
}

test('#770 C 临时加人注入板凳池：不依赖名册、换人视图可见、重复注入去重', () => {
  const engine = makeEngine();
  const res = engine.syncBenchPool('away', [{ playerId: 900, name: '临时', number: 88, position: '' }]);
  assert.deepEqual(res, { ok: true, added: 1, poolSize: 1 });
  // 模拟重复建档（双击/网络重试）：已存在不覆盖
  const res2 = engine.syncBenchPool('away', [{ playerId: 900, name: '临时', number: 88, position: '' }]);
  assert.equal(res2.added, 0);
  const pool = engine.getSubstitutionView().teams.find((t) => t.side === 'away').pool;
  assert.ok(pool.some((p) => p.playerId === 900 && p.name === '临时'), '换人视图板凳池可见临时球员');
});

test('#770 C 临时球员走既有换人流：substitute → undo 回池不丢（unavailable 未标）', () => {
  const engine = makeEngine();
  engine.syncBenchPool('away', [{ playerId: 900, name: '临时', number: 88, position: '' }]);
  assert.equal(engine.substitute({ team: 'away', slot: 1, outPlayerId: 100, inPlayerId: 900 }).ok, true);
  let st = engine.getState();
  assert.equal(st.lineup.away[0].playerId, 900);
  assert.equal(st.substitutions.length, 1, '换人台账与名册替补同通道');
  assert.equal(engine.undo().ok, true);
  st = engine.getState();
  assert.equal(st.lineup.away[0].playerId, 100);
  assert.ok(st.bench.away.some((r) => r.playerId === 900 && r.unavailable !== true), 'undo 后临时球员回池且未标 unavailable');
});

test('#770 C 快照还原（benchAware）：临时加人未换人（subAware=false）→ 板凳恒还原不丢人', () => {
  const engine2 = makeEngine();
  const snap = minimalSnapWithTempBench();
  // 前提自证：快照无换人元数据键（starter/subHist 缺席 → subAware=false 路径）
  assert.ok(!snap.awayLineupStarterIds && !snap.quickRecordLineupStarters && !snap.quickRecordSlotSubHistory);
  assert.equal(engine2.restoreFromSnapshot(snap).ok, true);
  const st2 = engine2.getState();
  assert.equal(st2.lineup.away.length, 9, '阵容还原不受影响');
  assert.ok(st2.bench.away.some((r) => r.playerId === 900 && r.name === '临时'), 'benchAware 恒还原：修复前 subAware=false 会清空板凳');
  const pool = engine2.getSubstitutionView().teams.find((t) => t.side === 'away').pool;
  assert.ok(pool.some((p) => p.playerId === 900), '续录后换人池含临时球员');
});

test('#770 C 续录后名册灌池：临时球员不被覆盖/不挤掉（syncBenchPool 环境动作）', () => {
  const engine2 = makeEngine();
  assert.equal(engine2.restoreFromSnapshot(minimalSnapWithTempBench()).ok, true);
  // 页面 syncBenchFromRoster：名册灌池（阵容内球员被互斥滤掉；名册行可能含已注入的临时 playerId）
  const res = engine2.syncBenchPool('away', [benchRow(110, 'SUB1'), { playerId: 900, name: '临时', number: 88, position: '' }]);
  assert.equal(res.ok, true);
  assert.equal(res.added, 1, '仅新名册球员入库（900 已存在不覆盖）');
  const st2 = engine2.getState();
  assert.ok(st2.bench.away.some((r) => r.playerId === 900 && r.name === '临时'), '临时球员保留不被覆盖');
  assert.ok(st2.bench.away.some((r) => r.playerId === 110), '名册替补补灌');
});

test('#770 C 建档未换人 bench 恒写：quickRecordBench 与 Vl 兼容键双形状恒含临时行、unavailable 恒空', () => {
  const engine = makeEngine();
  // 建档合法完成（注入板凳池），不做任何换人：无 starter/subHist 换人元数据 → subAware=false
  engine.syncBenchPool('away', [{ playerId: 900, name: '临时', number: 88, position: '' }]);
  const payload = buildSnapshotPayload(engine);
  // 引擎私有全量形状：quickRecordBench 对应侧恒含临时行（空数组仅表示无板凳行）
  assert.ok(payload.quickRecordBench.away.some((r) => r.playerId === 900 && r.name === '临时'),
    'quickRecordBench.away 恒写临时行（建档未换人也落库）');
  assert.deepEqual(payload.quickRecordBench.home, []);
  // Vl 兼容形状：awayBench 恒含临时行；homeBench 空数组恒在
  assert.ok(payload.awayBench.some((r) => r.playerId === 900 && r.name === '临时'),
    'awayBench（Vl 形状）恒写临时行');
  assert.deepEqual(payload.homeBench, []);
  // 换下不可再上场名单恒在且为空（未做换人）
  assert.deepEqual(payload.awayUnavailablePlayerIds, []);
  assert.deepEqual(payload.homeUnavailablePlayerIds, []);
});

test('#770 C 换人后快照 restore：临时球员在打序不在板凳、被换下者 unavailable 回池、已上场不被灌池', () => {
  const engine1 = makeEngine();
  engine1.syncBenchPool('away', [{ playerId: 900, name: '临时', number: 88, position: '' }]);
  assert.equal(engine1.substitute({ team: 'away', slot: 1, outPlayerId: 100, inPlayerId: 900 }).ok, true);
  const payload = buildSnapshotPayload(engine1);
  const engine2 = makeEngine();
  assert.equal(engine2.restoreFromSnapshot(payload).ok, true);
  const st2 = engine2.getState();
  assert.equal(st2.lineup.away[0].playerId, 900, '临时球员随快照在打序');
  assert.ok(!st2.bench.away.some((r) => r.playerId === 900), '与阵容互斥：不在板凳');
  assert.ok(st2.bench.away.some((r) => r.playerId === 100 && r.unavailable === true), '被换下者 unavailable 回池');
  assert.equal(st2.substitutions.length, 1, '换人台账随快照还原');
  // 换上后名册灌池：临时球员已在阵容 → 互斥不回板凳
  const res = engine2.syncBenchPool('away', [{ playerId: 900, name: '临时', number: 88, position: '' }]);
  assert.equal(res.added, 0, '已上场的临时球员不被名册灌池回板凳');
});

test('#770 C 评审 Minor 1：先做动作 A → 临时加人 → 撤销 A，环境注入的板凳行不随历史快照回退丢失', () => {
  const engine = makeEngine();
  hitSingle(engine); // 动作 A：发生在临时加人之前，历史快照里尚无临时球员
  engine.syncBenchPool('away', [{ playerId: 900, name: '临时', number: 88, position: '' }]);
  assert.ok(engine.getState().bench.away.some((r) => r.playerId === 900), '注入后当前板凳池含临时球员');
  // 逐步撤销到底（跨过临时加人注入点）
  let undone = 0;
  while (engine.undo().ok) undone += 1;
  assert.ok(undone >= 1, '至少撤销一步');
  assert.ok(
    engine.getState().bench.away.some((r) => r.playerId === 900 && r.name === '临时'),
    '撤销注入前的动作后，历史快照板凳池仍保留环境注入的临时球员'
  );
  // 撤销到底后临时球员仍可走既有换人流（换下者回池标 unavailable）
  const sub = engine.substitute({ team: 'away', slot: 1, outPlayerId: 100, inPlayerId: 900 });
  assert.equal(sub.ok, true, '撤销后临时球员仍可被换上');
  const st = engine.getState();
  assert.equal(st.lineup.away[0].playerId, 900, '临时球员进入第 1 棒槽位');
  assert.ok(st.bench.away.some((r) => r.playerId === 100 && r.unavailable === true), '被换下者回池标 unavailable');
});

test('#770 C 评审 Minor 1（续录）：restore 带回注入前的历史步，灌池后撤销该历史步仍保留临时球员', () => {
  const e1 = makeEngine();
  hitSingle(e1); // 历史里留下注入前的撤销步
  const payload = buildSnapshotPayload(e1); // undoHistoryCapped 随快照落库
  assert.ok(Array.isArray(payload.undoHistoryCapped) && payload.undoHistoryCapped.length >= 1, '快照带历史步');
  const e2 = makeEngine();
  assert.equal(e2.restoreFromSnapshot(payload).ok, true);
  e2.syncBenchPool('away', [{ playerId: 900, name: '临时', number: 88, position: '' }]);
  assert.equal(e2.undo().ok, true, '续录后可撤销历史步');
  assert.ok(
    e2.getState().bench.away.some((r) => r.playerId === 900 && r.name === '临时'),
    '续录后撤销注入前的历史步，板凳池仍保留临时球员'
  );
});
