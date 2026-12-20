// #770 T2 · 盗垒 SB/CS ＋ SF/SH/DP 局面闸 e2e（local-mocked）：
// 引擎级：node 直接 import 快速记录引擎（零 Vue/API 依赖）覆盖契约细节——
//   SB/CS 记账（sb/cs/catcherSb/catcherCs）、球数不变、eventLog LgSteal/LgCs 权威格式、
//   盗本垒 flush 独立 playEvent 逐栏形状（#449 flushPendingRunsToPlayEvent 同款）、
//   setResult 局面闸（防绕过 UI 直接调用）、DP 空垒不误记 gdp、
//   CS 第三出局走既有半局结束流程、flush 后 undo 回滚一致。
// UI 级：盗垒入口禁用态/浮层两阶段交互、盗本垒得分保存 payload（快照+save-live 双侧）、
//   局面闸禁用态（空垒/2 出局）、CS 第三出局半局结束链路（1下+reconstruct）。
// 捕手 fixture：守方 lineup position==='C'（默认 buildRecordSnapshot 已按九方位落码，捕手为 slot 2）。

import { test, expect } from '@playwright/test';
import { createQuickRecordEngine } from '../src/utils/quickRecord/engine.js';
import {
  installQuickMocks, setAdminAuth, buildRecordSnapshot,
  QUICK_URL, clickPad, recordStrikeoutSwing, expectBases, expectCounts,
} from './quick-record-helpers.js';

// ── 引擎级（Playwright node 进程直接执行）───────────────────────

function makeEngine() {
  const lineupOf = (ids, prefix) => ids.map((playerId, i) => ({
    playerId,
    name: `${prefix}${i + 1}`,
    number: String(i + 1),
    position: i === 1 ? 'C' : '', // 第 2 棒=捕手（catcherSb/catcherCs 记功行）
    battingOrder: i + 1
  }));
  return createQuickRecordEngine({
    gameMode: 'BASEBALL',
    lineups: {
      away: lineupOf([201, 202, 203], '客'),
      home: lineupOf([101, 102, 103], '主')
    },
    fieldingPitcherIds: { away: 201, home: 101 },
    teamIds: { away: 15, home: 12 },
    teamNames: { away: '客队', home: '主队' }
  });
}

/** 保送当前打者上垒（4 坏球落定；返回时 activeAbContext 已清） */
function walkBatter(engine) {
  for (let i = 0; i < 4; i += 1) engine.recordBall('ball');
}

/** 挥空三振一次（第三颗好球落定） */
function strikeOut(engine) {
  for (let i = 0; i < 3; i += 1) engine.recordBall('strike');
  engine.resolveStrikeout('swing');
}

test.describe('盗垒引擎（node 直测）', () => {
  test('SB 成功：跑者推进、sb/catcherSb 记账、球数不变、无 playEvent、LgSteal 日志', () => {
    const engine = makeEngine();
    walkBatter(engine); // 客1 上 1 垒
    expect(engine.getView().bases[1]?.playerId).toBe(201);

    const r = engine.stealAttempt({ fromBase: 1, success: true });
    expect(r.ok).toBe(true);

    const v = engine.getView();
    expect(v.bases[1]).toBeNull();
    expect(v.bases[2]?.playerId).toBe(201);
    expect(v.balls).toBe(0); // 球数不变
    expect(v.strikes).toBe(0);
    expect(v.outs).toBe(0);

    const st = engine.getState();
    expect(st.playEvents).toHaveLength(1); // 仅 BB 打席事件；盗垒本身不产生 playEvent
    expect(st.atBatSummary).toHaveLength(1); // 仅 BB 打席摘要；盗垒不新增
    expect(st.atBatSummary.at(-1).resultCode).toBe('BB');
    expect(st.eventLog.at(-1)).toBe('客1: 盗垒成功'); // LgSteal/stealSingleText 格式
    expect(st.stats['15_201_0'].sb).toBe(1);
    expect(st.stats['12_102_0'].catcherSb).toBe(1); // 守方捕手 主2
  });

  test('CS 失败：跑者出局、cs/catcherCs 记账、LgCs 日志（含累计出局附着）', () => {
    const engine = makeEngine();
    walkBatter(engine);

    const r = engine.stealAttempt({ fromBase: 1, success: false });
    expect(r.ok).toBe(true);

    const st = engine.getState();
    expect(st.outs).toBe(1);
    expect(st.bases[1]).toBeNull(); // 跑者下场（垒包变化由下一打席 basesBefore 承载）
    expect(st.playEvents).toHaveLength(1); // 仅 BB 打席事件；CS 不产生 playEvent
    expect(st.stats['15_201_0'].cs).toBe(1);
    expect(st.stats['12_102_0'].catcherCs).toBe(1);
    // LgCs/caughtStealingText 格式：runnerLabel 带 #N + appendOuts 累计附着
    expect(st.eventLog.at(-1)).toBe(
      '盗垒死（CS 捕手）：一垒跑者 客1 (#1) 自一垒盗二垒，本棒次1人出局，已累计1人出局'
    );
  });

  test('盗本垒成功：得分+1、r+1、pendingStealRuns 台账；flush 产出 #449 同款独立 playEvent', () => {
    const engine = makeEngine();
    walkBatter(engine); // 客1 → 1 垒
    expect(engine.stealAttempt({ fromBase: 1, success: true }).ok).toBe(true); // → 2 垒
    expect(engine.stealAttempt({ fromBase: 2, success: true }).ok).toBe(true); // → 3 垒
    walkBatter(engine); // 客2 → 1 垒（客1 留 3 垒）
    expect(engine.getView().bases).toMatchObject({ 1: { playerId: 202 }, 3: { playerId: 201 } });

    const r = engine.stealAttempt({ fromBase: 3, success: true });
    expect(r.ok).toBe(true);

    let st = engine.getState();
    expect(st.scores.away).toBe(1);
    expect(st.stats['15_201_0'].r).toBe(1);
    expect(st.stats['15_201_0'].sb).toBe(3); // 1→2、2→3、3→home
    expect(st.stats['12_102_0'].catcherSb).toBe(3);
    expect(st.eventLog.at(-1)).toBe('客1: 盗本垒成功');
    expect(st.pendingStealRuns).toHaveLength(1); // 台账待 flush
    expect(st.playEvents).toHaveLength(2); // 仅 2 次保送打席

    // flush（persistence.saveGame / reconstructHalfInning 在读 playEvents 前调用同款）
    expect(engine.flushPendingStealRuns()).toBe(1);
    st = engine.getState();
    expect(st.pendingStealRuns).toHaveLength(0);
    expect(st.playEvents).toHaveLength(3);

    const e = st.playEvents.at(-1);
    expect(e.id).toBe(`qr-1-top-steal-${e.sequence}`); // qr- 前缀同款 id
    expect(e.inning).toBe(1);
    expect(e.half).toBe('top');
    expect(e.resultCode).toBe('MANUAL_RUN');
    expect(e.resultText).toBe('客1: 盗本垒得分（保存前补记自责分）');
    expect(e.rbi).toBe(0);
    expect(e.actualOutsAdded).toBe(0);
    expect(e.reconstructedOutsAdded).toBe(0);
    expect(e.outsBefore).toBe(e.outsAfter);
    expect(e.basesBefore).toEqual({ 1: null, 2: null, 3: null });
    expect(e.basesAfter).toEqual({ 1: 202, 2: null, 3: null });
    expect(e.scoringRunnerIds).toEqual([201]);
    expect(e.scoringRunners).toHaveLength(1);
    // toScoringRunner 逐栏形状（对齐 liveGameManualRun.toScoringRunner）
    expect(e.scoringRunners[0]).toEqual({
      runnerId: 201,
      responsiblePitcherId: 101, // 防守方投手（主1）
      origin: 'NORMAL',
      overrideStatus: null,
      overrideReason: null,
      wouldScoreWithoutMisplay: null,
      runCause: 'STOLEN_BASE',
      wouldScoreWithoutError: null,
      rbiCredit: null,
      rbiReason: null
    });
    expect(e.scoreDelta).toEqual({ away: 1, home: 0 });
    expect(e.manual).toBe(true);
    expect(e.batterPlayerId).toBe(203); // 盗垒时点当前打者（客2 保送落定后已推进到客3）
    expect(e.pitcherPlayerId).toBe(101);
  });

  test('setResult 局面闸：空垒全拒（DP 不误记 gdp）；2 出局全拒；1 出局一垒有人 DP 放行', () => {
    const engine = makeEngine();
    // 空垒：击出 → 方向 → SF/SH/DP 全闸
    engine.startHit();
    engine.setDirection('LF');
    for (const [code, reason] of [
      ['SF', '需三垒有人'],
      ['SH', '需垒上有人'],
      ['DP', '需一垒有人'],
    ]) {
      const r = engine.setResult(code);
      expect(r.ok).toBe(false);
      expect(r.reason).toContain(reason);
    }
    // DP 被闸 → 不生成 preview → gdp 不可能误记（T2 修正点）
    expect(engine.getState().stats).toEqual({});
    engine.undo(); // 撤 setDirection → 回方向面板
    engine.undo(); // 撤 startHit → 取消打席回 pitch（面板 back 按钮同款：run('undo')）

    // 2 出局+三垒有人：SF/SH/DP 全闸（outs>=2）
    strikeOut(engine);
    strikeOut(engine);
    walkBatter(engine); // 客3 → 1 垒（2 出局）
    expect(engine.stealAttempt({ fromBase: 1, success: true }).ok).toBe(true); // → 2 垒
    expect(engine.stealAttempt({ fromBase: 2, success: true }).ok).toBe(true); // → 3 垒
    engine.startHit();
    engine.setDirection('LF');
    for (const code of ['SF', 'SH', 'DP']) {
      const r = engine.setResult(code);
      expect(r.ok).toBe(false);
      expect(r.reason).toContain('＜2');
    }

    // 1 出局+一垒有人：SF 仍闸（三垒空）、DP 放行并正常记 gdp
    const engine2 = makeEngine();
    strikeOut(engine2);
    walkBatter(engine2); // 客2 → 1 垒（1 出局）
    engine2.startHit();
    engine2.setDirection('LF');
    expect(engine2.setResult('SF').ok).toBe(false);
    expect(engine2.setResult('DP').ok).toBe(true);
    const rDp = engine2.confirmPlay();
    expect(rDp.ok).toBe(true);
    expect(rDp.settled).toBe('DP');
    expect(engine2.getState().stats['15_203_0'].gdp).toBe(1); // 打者客3 记 gdp（跑者客2 不记）
  });

  test('CS 第三出局：走既有半局结束流程（halfEvents/翻局/清垒）', () => {
    const engine = makeEngine();
    strikeOut(engine);
    strikeOut(engine);
    walkBatter(engine); // 2 出局+1 垒有人
    const r = engine.stealAttempt({ fromBase: 1, success: false });
    expect(r.ok).toBe(true);

    const st = engine.getState();
    expect(st.halfEvents).toHaveLength(1); // 三出局 → 既有半局结束事件
    expect(st.halfEvents[0]).toMatchObject({ type: 'halfEnd', inning: 1, isTop: true, runs: 0 });
    expect(st.outs).toBe(0); // 翻局清零
    expect(st.isTop).toBe(false); // 1 局下
    expect(st.bases[1]).toBeNull();
    expect(st.eventLog.some((l) => l.includes('--- 1局下 ---'))).toBe(true);
  });

  test('flush 后 undo：盗本垒分整体回滚（playEvents/台账/比分一致）', () => {
    const engine = makeEngine();
    walkBatter(engine); // 客1
    expect(engine.stealAttempt({ fromBase: 1, success: true }).ok).toBe(true);
    expect(engine.stealAttempt({ fromBase: 2, success: true }).ok).toBe(true);
    expect(engine.stealAttempt({ fromBase: 3, success: true }).ok).toBe(true); // 盗本垒得分
    engine.flushPendingStealRuns();
    expect(engine.getState().playEvents).toHaveLength(2); // 1 BB 打席 + 1 flush

    engine.undo(); // 快照式历史自动涵盖 flush 结果
    const st = engine.getState();
    expect(st.playEvents.filter((e) => e.resultCode === 'MANUAL_RUN')).toHaveLength(0);
    expect(st.pendingStealRuns).toHaveLength(0);
    expect(st.scores.away).toBe(0);
    expect(st.stats['15_201_0'].sb ?? 0).toBeLessThan(3);
    expect(st.bases[3]?.playerId ?? null).toBe(201); // 跑者回到三垒
  });

  test('守卫：目标垒有人/进行中打席/无跑者均拒绝', () => {
    const engine = makeEngine();
    walkBatter(engine); // 客1 → 1 垒
    walkBatter(engine); // 客2 → 1 垒（客1 强迫推进 2 垒）
    expect(engine.getView().bases).toMatchObject({ 1: { playerId: 202 }, 2: { playerId: 201 } });
    const r1 = engine.stealAttempt({ fromBase: 1, success: true });
    expect(r1.ok).toBe(false);
    expect(r1.reason).toContain('目标垒有人');
    // 进行中打席（投一球后 activeAbContext 开启 → 盗垒禁用，与 UI 入口条件一致）
    engine.recordBall('ball');
    const r2 = engine.stealAttempt({ fromBase: 2, success: true });
    expect(r2.ok).toBe(false);
    expect(r2.reason).toContain('请先完成当前打席');
    engine.undo();
    const r3 = engine.stealAttempt({ fromBase: 3, success: true });
    expect(r3.ok).toBe(false);
    expect(r3.reason).toContain('没有跑者');
  });
});

// ── UI 级（local-mocked）───────────────────────────────────────

/** 带捕手守位的录制快照（默认 fixture 已落守位码；此处显式指定主/客捕手 slot 2） */
function snapshotWithCatchers() {
  const snap = buildRecordSnapshot();
  snap.homeLineup[1].position = 'C'; // 主2 #2 = 主队捕手（上半局守方）
  snap.awayLineup[1].position = 'C'; // 客2 #12 = 客队捕手
  return snap;
}

async function openRecordedWithCatchers(page) {
  const m = await installQuickMocks(page, { snapshotJson: JSON.stringify(snapshotWithCatchers()) });
  await setAdminAuth(page);
  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(QUICK_URL);
  await expect(page.locator('.qpp__key--ball')).toBeVisible({ timeout: 15000 });
  return m;
}

/** ⋯ 菜单 → 盗垒 → 打开浮层 */
async function openStealSheet(page) {
  await page.locator('.qpp__more').click();
  await page.locator('.qpp__menu-item', { hasText: '盗垒' }).click();
  await expect(page.locator('.qst__sheet')).toBeVisible();
}

test.describe('盗垒 UI（local mocked）', () => {
  test.setTimeout(150_000);

  test('空垒入口禁用；垒上有人开放；盗垒成功推进跑者且球数不变', async ({ page }) => {
    await openRecordedWithCatchers(page);

    // 空垒：⋯ 菜单盗垒项禁用
    await page.locator('.qpp__more').click();
    await expect(page.locator('.qpp__menu-item', { hasText: '盗垒' })).toBeDisabled();
    await page.locator('.qpp__more').click(); // 关菜单

    // 保送客1 上垒 → 入口开放
    await clickPad(page, 'ball', 4);
    await expectBases(page, { 1: 'on' });

    await openStealSheet(page);
    const row = page.locator('.qst__row', { hasText: '客1' });
    await expect(row).toContainText('#11');
    await expect(row).toContainText('盗二垒');
    await row.click(); // 阶段 2：二择确认
    await expect(page.locator('.qst__ask')).toBeVisible();
    await page.locator('.qst__pick--ok').click();

    await expect(page.locator('.qst')).toBeHidden(); // 浮层关闭
    await expectBases(page, { 1: null, 2: 'on' }); // 跑者推进
    await expectCounts(page, { balls: 0, strikes: 0, outs: 0 }); // 球数/出局不变
    await expect(page.locator('.qel__line', { hasText: '客1: 盗垒成功' }).first()).toBeVisible();
  });

  test('盗垒失败（CS）：跑者出局、LgCs 日志、保存后 sb/cs/catcher 记功入库', async ({ page }) => {
    const m = await openRecordedWithCatchers(page);
    await clickPad(page, 'ball', 4); // 客1 上垒

    await openStealSheet(page);
    await page.locator('.qst__row', { hasText: '客1' }).click();
    await page.locator('.qst__pick--fail').click();

    await expectBases(page, { 1: null, 2: null, 3: null });
    await expectCounts(page, { balls: 0, strikes: 0, outs: 1 });
    await expect(page.locator('.qel__line', { hasText: '盗垒死（CS 捕手）' }).first()).toBeVisible();
    await expect(page.locator('.qel__line', { hasText: '自一垒盗二垒' }).first()).toBeVisible();

    // 手动保存 → 统计从引擎读值入库（去硬编码验证）
    await page.locator('.qr-save-btn').click();
    await expect(page.locator('.qr-save-badge')).toHaveText('已保存', { timeout: 15000 });
    const dto = m.savedLive.at(-1);
    const row201 = dto.stats.find((r) => r.playerId === 201 && r.isPitcher === 0);
    const row102 = dto.stats.find((r) => r.playerId === 102 && r.isPitcher === 0);
    expect(row201.cs).toBe(1);
    expect(row102.catcherCs).toBe(1);
    const snap = JSON.parse(m.snapshots.at(-1).snapshotJson);
    expect(snap.quickRecordStats['15_201_0'].cs).toBe(1);
    expect(snap.quickRecordStats['12_102_0'].catcherCs).toBe(1);
  });

  test('盗本垒得分：保存 payload 含 #449 同款独立 playEvent（逐栏形状）+ 双侧比分一致', async ({ page }) => {
    const m = await openRecordedWithCatchers(page);
    await clickPad(page, 'ball', 4); // 客1 → 1 垒

    // 盗二垒 → 盗三垒 → 保送客2 → 盗本垒得分
    await openStealSheet(page);
    await page.locator('.qst__row', { hasText: '客1' }).click();
    await page.locator('.qst__pick--ok').click();
    await expectBases(page, { 2: 'on' });

    await openStealSheet(page);
    await page.locator('.qst__row', { hasText: '客1' }).click();
    await page.locator('.qst__pick--ok').click();
    await expectBases(page, { 3: 'on' });

    await clickPad(page, 'ball', 4); // 客2 → 1 垒
    await expectBases(page, { 1: 'on', 3: 'on' });

    await openStealSheet(page);
    const row = page.locator('.qst__row', { hasText: '客1' });
    await expect(row).toContainText('盗本垒');
    await row.click();
    await page.locator('.qst__pick--ok').click();
    await expectBases(page, { 1: 'on', 3: null });

    await page.locator('.qr-save-btn').click();
    await expect(page.locator('.qr-save-badge')).toHaveText('已保存', { timeout: 15000 });

    // 快照侧：flush 的独立 playEvent 逐栏形状（#449 pendingRunsPlayEvent 同款）
    const snap = JSON.parse(m.snapshots.at(-1).snapshotJson);
    const e = snap.playEvents.find((pe) => pe.resultCode === 'MANUAL_RUN');
    expect(e, 'flush 的独立 playEvent').toBeTruthy();
    expect(e.id).toMatch(/^qr-1-top-steal-\d+$/);
    expect(e.inning).toBe(1);
    expect(e.half).toBe('top');
    expect(e.rbi).toBe(0);
    expect(e.actualOutsAdded).toBe(0);
    expect(e.reconstructedOutsAdded).toBe(0);
    expect(e.outsBefore).toBe(e.outsAfter);
    expect(e.basesBefore).toEqual({ 1: null, 2: null, 3: null });
    expect(e.basesAfter).toEqual({ 1: 202, 2: null, 3: null });
    expect(e.scoringRunnerIds).toEqual([201]);
    expect(e.scoringRunners[0]).toMatchObject({
      runnerId: 201,
      responsiblePitcherId: 101,
      origin: 'NORMAL',
      runCause: 'STOLEN_BASE',
    });
    expect(e.scoreDelta).toEqual({ away: 1, home: 0 });
    expect(e.manual).toBe(true);
    expect(e.batterPlayerId).toBe(203);
    expect(snap.playEvents).toHaveLength(3); // BB×2 + flush
    expect(snap.playEventsComplete).toBe(true);
    expect(snap.teamsData.away.score).toBe(1); // 比分与事件一致（守门得分一道）

    // save-live 侧：比分与统计一致
    const dto = m.savedLive.at(-1);
    expect(dto.game.awayScore).toBe(1);
    const row201 = dto.stats.find((r) => r.playerId === 201 && r.isPitcher === 0);
    const row102 = dto.stats.find((r) => r.playerId === 102 && r.isPitcher === 0);
    expect(row201.sb).toBe(3);
    expect(row201.r).toBe(1);
    expect(row102.catcherSb).toBe(3);
    expect(m.reconstructs).toHaveLength(0); // 无半局结束 → 不触发 ER reconstruct
  });

  test('局面闸：空垒 SF/SH/DP 禁用+提示条；2 出局全禁用（＜2 提示）', async ({ page }) => {
    await openRecordedWithCatchers(page);

    // 空垒：击出 → 方向 → SF/SH/DP 禁用、E 可用、提示条列出条件
    await page.locator('.qpp__key--hit').click();
    await page.locator('.qdp__cell', { hasText: '左外野' }).click();
    await expect(page.locator('.qrp__opt', { hasText: '牺牲飞球' })).toBeDisabled();
    await expect(page.locator('.qrp__opt', { hasText: '牺牲触击' })).toBeDisabled();
    await expect(page.locator('.qrp__opt', { hasText: '双杀' })).toBeDisabled();
    await expect(page.locator('.qrp__opt', { hasText: '失误上垒' })).toBeEnabled();
    await expect(page.locator('.qrp__gate')).toContainText('需一垒有人');
    await page.locator('.qrp__back').click(); // 结果面板 back=undo → 回方向面板
    await page.locator('.qdp__back').click(); // 方向面板 back=undo → 取消打席回 pitch
    await expect(page.locator('.qdp')).toBeHidden();

    // 2 出局+三垒有人：SF/SH/DP 全禁用（outs>=2）
    await recordStrikeoutSwing(page);
    await recordStrikeoutSwing(page);
    await clickPad(page, 'ball', 4); // 客3 → 1 垒
    await openStealSheet(page);
    await page.locator('.qst__row', { hasText: '客3' }).click();
    await page.locator('.qst__pick--ok').click(); // → 2 垒
    await openStealSheet(page);
    await page.locator('.qst__row', { hasText: '客3' }).click();
    await page.locator('.qst__pick--ok').click(); // → 3 垒
    await expectBases(page, { 3: 'on' });
    await page.locator('.qpp__key--hit').click();
    await page.locator('.qdp__cell', { hasText: '左外野' }).click();
    await expect(page.locator('.qrp__opt', { hasText: '牺牲飞球' })).toBeDisabled();
    await expect(page.locator('.qrp__opt', { hasText: '牺牲触击' })).toBeDisabled();
    await expect(page.locator('.qrp__opt', { hasText: '双杀' })).toBeDisabled();
    await expect(page.locator('.qrp__gate')).toContainText('出局数＜2');
  });

  test('CS 第三出局：走既有半局结束流程（1下 + ER reconstruct 仅含 BB 一条）', async ({ page }) => {
    const m = await openRecordedWithCatchers(page);
    await recordStrikeoutSwing(page);
    await recordStrikeoutSwing(page);
    await clickPad(page, 'ball', 4); // 客3 → 1 垒（2 出局）

    await openStealSheet(page);
    await page.locator('.qst__row', { hasText: '客3' }).click();
    await page.locator('.qst__pick--fail').click(); // CS → 3 出局

    await expectCounts(page, { balls: 0, strikes: 0, outs: 0 }); // 翻局清零
    await expect(page.locator('.qsb__inning-label')).toHaveText('1下');
    await expect(page.locator('.qr-atbat__batter')).toContainText('主1');
    await expect.poll(() => m.reconstructs.length).toBe(1);
    const rec = m.reconstructs[0];
    expect(rec.inning).toBe(1);
    expect(rec.half).toBe('top');
    expect(rec.halfComplete).toBe(true);
    expect(rec.plays).toHaveLength(3); // 2 三振 + 1 BB 打席事件；CS 不产生 playEvent
  });
});
