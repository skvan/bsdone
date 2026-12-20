import { test, expect } from '@playwright/test';
import { createQuickRecordEngine } from '../src/utils/quickRecord/engine.js';
import {
  openRecordedPage, clickPad, recordStrikeoutSwing,
} from './quick-record-helpers.js';

// #770 T3 换人功能 e2e（引擎级 node 直测 + UI 级 local-mocked）：
//
// 引擎级覆盖契约（PR #469 棒次口径 + 快照还原 Vl）——只 import engine.js（纯引擎零 API 依赖）：
// ① 替补行 battingOrder=null（首格「-」）、被换下者保留棒次排上方、替补上场即建空白统计行
// ② 换投：fieldingPitcherId 切换、pitchersUsed 登板序、新投手行 outsRecorded 从 0、原投手行保留
// ③ 门禁（#804 拆分）：比赛已结束 → substitute 拒绝 + 视图 available=false；打席中仅防守方可换
//    （进攻方拒绝，视图 teams[].canSub 按队区分：防守 true / 进攻 false）
// ④ undo 快照式复原换人（lineup/bench/starters/slotSubHistory/substitutions/pitchersUsed 全回滚）
// ⑤ transactionId 每笔 uuid 唯一（undo 后重新换人也是新 uuid，后端幂等键不冲突）
// ⑥ 快照还原：私有键（quickRecord*）优先 + LiveGame Vl 键（lineupStarterIds/slotSubHistory/
//    bench/unavailablePlayerIds）回退双通道
//
// DTO/payload 十栏与 stats 行 listOrder/fieldingGs 断言在 UI 级 describe：用真实捕获的
// savedLive/live-snapshot payload 验证（persistence.js 经 api 层引 locales JSON，node 直测不可行）。

// 9 人打序 fixture：主队 101-109（投手 101）、客队 201-209（投手 201）；
// 板凳池 401/402（主）、301/302（客）——与完整版建册后 roster-players 口径一致
function makeEngine() {
  const pos = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
  const mk = (base) => Array.from({ length: 9 }, (_, i) => ({
    playerId: base + i,
    name: `${base < 200 ? '主' : '客'}${i + 1}`,
    number: String(base + i),
    position: i === 0 ? 'P' : pos[i - 1],
    battingOrder: i + 1
  }));
  return createQuickRecordEngine({
    gameMode: 'BASEBALL',
    lineups: { away: mk(201), home: mk(101) },
    fieldingPitcherIds: { away: 201, home: 101 },
    teamIds: { away: 20, home: 10 },
    teamNames: { away: '客队', home: '主队' }
  });
}

// 手工快照（镜像 persistence.buildSnapshotPayload 的键位契约）：
// 状态＝主队换人（102→401，第2槽 C）、客队换投（201→301，第1槽 P）
function subbedSnapshot({ withPrivateKeys = true } = {}) {
  const pos = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
  const row = (id, name, position, battingOrder) => ({
    id, playerId: id, name, number: String(id), position, battingOrder
  });
  // 槽序即棒次：主队 slot2 已换人（102→401）、客队 slot1 已换投（201→301）
  const homeLineup = [row(101, '主1', 'P', 1), row(401, '替补一', 'C', null)];
  const awayLineup = [row(301, '替补A', 'P', null), row(202, '客2', 'C', 2)];
  for (let n = 3; n < 10; n++) {
    homeLineup.push(row(100 + n, `主${n}`, pos[n - 2], n));
    awayLineup.push(row(200 + n, `客${n}`, pos[n - 2], n));
  }
  const snap = {
    v: 1,
    gameMode: 'BASEBALL',
    setupForm: { homeTeamId: 10, awayTeamId: 20, venue: '' },
    gameId: 77,
    gameStarted: true,
    homeLineup,
    awayLineup,
    homeBench: [{ id: 102, playerId: 102, name: '主2', number: '102', position: 'C' }],
    awayBench: [{ id: 201, playerId: 201, name: '客1', number: '201', position: 'P' }],
    awayFieldingPitcherId: 301,
    homeFieldingPitcherId: 101,
    awayStarterFpId: 201,
    homeStarterFpId: 101,
    fieldingPositionsBaseline: true,
    awayFieldingPitcherRow: null,
    homeFieldingPitcherRow: null,
    awayLastDhAddedFromPoolId: null,
    homeLastDhAddedFromPoolId: null,
    awayUnavailablePlayerIds: [201],
    homeUnavailablePlayerIds: [102],
    awayLineupStarterIds: [201, 202, 203, 204, 205, 206, 207, 208, 209, null, null, null],
    homeLineupStarterIds: [101, 102, 103, 104, 105, 106, 107, 108, 109, null, null, null],
    awaySlotSubHistory: [[301], [], [], [], [], [], [], [], [], [], [], []],
    homeSlotSubHistory: [[], [401], [], [], [], [], [], [], [], [], [], []],
    teamsData: { away: { score: 0, innings: [] }, home: { score: 0, innings: [] } },
    eventLog: [],
    atBatSummaries: [],
    playEvents: [],
    playEventsComplete: true,
    playerStatsById: {},
    spraySentRids: [],
    undoHistoryCapped: [],
    redoHistory: [],
    quickRecordStats: {},
    quickRecordInnings: [],
    // 私有键存「冻结先发」（非当前阵容）：主客各 101-109 / 201-209 原始先发
    quickRecordLineupStarters: {
      away: Array.from({ length: 9 }, (_, i) => row(201 + i, `客${i + 1}`, i === 0 ? 'P' : pos[i - 1], i + 1)),
      home: Array.from({ length: 9 }, (_, i) => row(101 + i, `主${i + 1}`, i === 0 ? 'P' : pos[i - 1], i + 1))
    },
    quickRecordSlotSubHistory: {
      away: [[{ playerId: 301, name: '替补A', number: '301', position: 'P', battingOrder: null }]],
      home: [[], [{ playerId: 401, name: '替补一', number: '401', position: 'C', battingOrder: null }]]
    },
    quickRecordBench: {
      away: [{ playerId: 201, name: '客1', number: '201', position: 'P', battingOrder: null, unavailable: true }],
      home: [{ playerId: 102, name: '主2', number: '102', position: 'C', battingOrder: 2, unavailable: true }]
    },
    quickRecordSubstitutions: [
      {
        transactionId: 'uuid-a', teamId: 10, inning: 1, topBottom: 'top', changeType: 'SUBSTITUTION',
        slot: 2, outPlayerId: 102, inPlayerId: 401, outPosition: 'C', inPosition: 'C'
      },
      {
        transactionId: 'uuid-b', teamId: 20, inning: 1, topBottom: 'top', changeType: 'SUBSTITUTION',
        slot: 1, outPlayerId: 201, inPlayerId: 301, outPosition: 'P', inPosition: 'P'
      }
    ],
    quickRecordPitchersUsed: { away: [201, 301], home: [101] },
    halfEvents: [],
    activeAbContext: null,
    sequence: 0,
    gameState: {
      inning: 1, isTop: true, outs: 0, halfInningOuts: [], balls: 0, strikes: 0,
      batterIndex: { away: 0, home: 0 },
      runners: { 1: null, 2: null, 3: null },
      flow: null, isGameEnd: false, hasPitchThisAB: false, needNextBatter: false,
      mvp: null, svp: null, playOut: null
    }
  };
  // quickRecordLineupStarters 私有键为 rows（含 401 null 行）； starters 槽序补棒次在引擎还原端完成
  if (!withPrivateKeys) {
    for (const k of ['quickRecordLineupStarters', 'quickRecordSlotSubHistory', 'quickRecordBench',
      'quickRecordSubstitutions', 'quickRecordPitchersUsed']) delete snap[k];
  }
  return snap;
}

test.describe('T3 换人·引擎级（node 直测）', () => {
  test('替补上场：battingOrder=null 行、先发棒次保留、统计行建立、台账十栏', async () => {
    const e = makeEngine();
    e.syncBenchPool('home', [{ playerId: 401, name: '替补一', number: '40', position: '1B' }]);
    const r = e.substitute({ team: 'home', slot: 2, outPlayerId: 102, inPlayerId: 401 });
    expect(r.ok).toBe(true);
    const s = e.getState();
    // 新占用行：battingOrder=null、继承守位 C
    expect(s.lineup.home[1]).toMatchObject({ playerId: 401, battingOrder: null, position: 'C' });
    // 冻结先发：第 2 槽先发=102 带棒次 2（_r() 口径仅冻结一次）
    expect(s.lineupStarters.home[1]).toMatchObject({ playerId: 102, battingOrder: 2 });
    expect(s.slotSubHistory.home[1]).toHaveLength(1);
    // 被换下者回板凳标 unavailable、保留棒次
    expect(s.bench.home).toHaveLength(1);
    expect(s.bench.home[0]).toMatchObject({ playerId: 102, unavailable: true, battingOrder: 2 });
    // 替补上场即建空白统计行（batterRowFor 懒建）
    expect(s.stats['10_401_0']).toEqual(expect.objectContaining({ pa: 0, ab: 0, h: 0 }));
    // 台账十栏（buildSubstitutionEvents 形状；inning/topBottom 为当时局面）
    expect(s.substitutions).toHaveLength(1);
    expect(s.substitutions[0]).toMatchObject({
      teamId: 10, inning: 1, topBottom: 'top', changeType: 'SUBSTITUTION',
      slot: 2, outPlayerId: 102, inPlayerId: 401, outPosition: 'C', inPosition: 'C'
    });
    expect(Object.keys(s.substitutions[0]).sort()).toEqual([
      'changeType', 'inPlayerId', 'inPosition', 'inning', 'outPlayerId',
      'outPosition', 'slot', 'teamId', 'topBottom', 'transactionId'
    ]);
    expect(typeof s.substitutions[0].transactionId).toBe('string');
    expect(s.substitutions[0].transactionId.length).toBeGreaterThan(10);
    // 日志行（summarizeTeamDiff 同口径）
    expect(s.eventLog.at(-1)).toContain('【主队】第2棒 主2(C) → 替补一(C)');
    // 视图：板凳池排除阵容成员；#804 再上场放开后被换下者回池（unavailable 仅记录语义，池中可见）
    const view = e.getSubstitutionView();
    expect(view.available).toBe(true);
    expect(view.teams[1].pool).toEqual([
      expect.objectContaining({ playerId: 102, name: '主2', position: 'C' })
    ]);
    expect(view.teams[1].slots[1]).toMatchObject({ playerId: 401, battingOrder: null, position: 'C' });
  });

  test('换投：fpId 切换、登板序、新投手行 outsRecorded 从 0、原投手行保留', async () => {
    const e = makeEngine();
    e.syncBenchPool('home', [{ playerId: 402, name: '替补投', number: '41', position: 'P' }]);
    // 先任投手 101 记 1 出局（三振客 1）
    e.recordBall('strike');
    e.recordBall('strike');
    e.recordBall('strike');
    expect(e.resolveStrikeout('swing').ok).toBe(true);
    expect(e.getState().stats['10_101_1'].outsRecorded).toBe(1);
    // 换投：slot 1（守位 P）
    const r = e.substitute({ team: 'home', slot: 1, outPlayerId: 101, inPlayerId: 402 });
    expect(r.ok).toBe(true);
    expect(r.pitchingChange).toBe(true);
    const s = e.getState();
    expect(s.fieldingPitcherIds.home).toBe(402);
    expect(s.pitchersUsed.home).toEqual([101, 402]);
    // 新投手行另起（outsRecorded 从 0）、原投手行保留
    expect(s.stats['10_402_1']).toEqual(expect.objectContaining({ outsRecorded: 0, np: 0 }));
    expect(s.stats['10_101_1'].outsRecorded).toBe(1);
    // 新投手记 1 出局 → 两行并存各 1 出局
    e.recordBall('strike');
    e.recordBall('strike');
    e.recordBall('strike');
    e.resolveStrikeout('swing');
    expect(s.stats['10_402_1'].outsRecorded).toBe(1);
    expect(s.stats['10_101_1'].outsRecorded).toBe(1);
    // DTO 源头状态：pitchersUsed 顺序即登板序（ip 三分制派生在 persistence 出口，UI 级断言）
  });

  test('门禁（打席中防守可换/进攻拒绝、比赛已结束拒绝）；undo 复原换人全量回滚', async () => {
    const e = makeEngine();
    e.syncBenchPool('home', [{ playerId: 401, name: '替补一', number: '40', position: '1B' }]);
    e.syncBenchPool('away', [{ playerId: 301, name: '替补A', number: '30', position: '1B' }]);
    // #804 门禁拆分：上半局客队进攻/主队防守，打席进行中防守方（主队）可换、进攻方（客队）拒绝
    e.recordBall('ball');
    const abView = e.getSubstitutionView();
    expect(abView.available).toBe(true, '全局门禁仅比赛未结束（打席中不从菜单层禁用）');
    expect(abView.activeAb).toBe(true);
    expect(abView.teams[1].canSub).toBe(true, '防守方（主队）打席中可换');
    expect(abView.teams[0].canSub).toBe(false, '进攻方（客队）打席中不可换');
    const awayBlocked = e.substitute({ team: 'away', slot: 2, outPlayerId: 202, inPlayerId: 301 });
    expect(awayBlocked.ok).toBe(false);
    expect(awayBlocked.reason).toContain('打席进行中');
    // 防守方打席中换人成功 → undo 回退该次换人（仍处打席中）
    expect(e.substitute({ team: 'home', slot: 2, outPlayerId: 102, inPlayerId: 401 }).ok).toBe(true);
    e.undo();
    expect(e.getState().substitutions).toHaveLength(0);
    expect(e.getState().lineup.home[1].playerId).toBe(102);
    e.undo(); // 回退该球（快照在动作前）→ 打席结束，两侧门禁解除
    const viewAfterUndo = e.getSubstitutionView();
    expect(viewAfterUndo.activeAb).toBe(false);
    expect(viewAfterUndo.teams[0].canSub).toBe(true);
    expect(viewAfterUndo.teams[1].canSub).toBe(true);
    // 正常换人 → undo 全量回滚
    expect(e.substitute({ team: 'home', slot: 2, outPlayerId: 102, inPlayerId: 401 }).ok).toBe(true);
    e.undo();
    const s = e.getState();
    expect(s.substitutions).toHaveLength(0);
    expect(s.lineup.home[1].playerId).toBe(102);
    expect(s.bench.home.map((r) => r.playerId)).toEqual([401]);
    expect(s.lineupStarters.home).toBeNull();
    expect(s.slotSubHistory.home).toBeNull();
    // 比赛已结束
    e.markGameEnd();
    expect(e.getSubstitutionView().available).toBe(false);
    expect(e.substitute({ team: 'home', slot: 2, outPlayerId: 102, inPlayerId: 401 }).ok).toBe(false);
  });

  test('transactionId 幂等：undo 后重新换人生成新 uuid', async () => {
    const e = makeEngine();
    e.syncBenchPool('home', [{ playerId: 401, name: '替补一', number: '40', position: '1B' }]);
    e.substitute({ team: 'home', slot: 2, outPlayerId: 102, inPlayerId: 401 });
    const t1 = e.getState().substitutions[0].transactionId;
    e.undo();
    e.substitute({ team: 'home', slot: 2, outPlayerId: 102, inPlayerId: 401 });
    const t2 = e.getState().substitutions[0].transactionId;
    expect(t1).not.toBe(t2);
  });

  test('快照还原：私有键通道（quickRecord* 优先）', async () => {
    const e2 = makeEngine();
    const r = e2.restoreFromSnapshot(JSON.parse(JSON.stringify(subbedSnapshot())));
    expect(r.ok).toBe(true);
    const s2 = e2.getState();
    expect(s2.lineup.home[1]).toMatchObject({ playerId: 401, battingOrder: null, position: 'C' });
    expect(s2.lineup.away[0]).toMatchObject({ playerId: 301, battingOrder: null, position: 'P' });
    expect(s2.lineupStarters.home[1]).toMatchObject({ playerId: 102, battingOrder: 2 });
    expect(s2.bench.home).toEqual([expect.objectContaining({ playerId: 102, unavailable: true })]);
    expect(s2.bench.away).toEqual([expect.objectContaining({ playerId: 201, unavailable: true })]);
    expect(s2.slotSubHistory.home[1]).toHaveLength(1);
    expect(s2.substitutions).toHaveLength(2);
    expect(s2.pitchersUsed.home).toEqual([101]);
    expect(s2.pitchersUsed.away).toEqual([201, 301]);
    expect(s2.fieldingPitcherIds.away).toBe(301);
    // 还原后可继续换人（新 uuid 保证后端幂等）
    e2.syncBenchPool('away', [{ playerId: 302, name: '替补B', number: '31', position: 'IF' }]);
    const rr = e2.substitute({ team: 'away', slot: 3, outPlayerId: 203, inPlayerId: 302 });
    expect(rr.ok, `substitute reason=${rr.reason}`).toBe(true);
    expect(e2.getState().substitutions).toHaveLength(3);
    expect(e2.getState().pitchersUsed.away).toEqual([201, 301]);
  });

  test('快照还原：LiveGame Vl 键回退（无私有键时从 ids/bench 重建）', async () => {
    const e2 = makeEngine();
    const r = e2.restoreFromSnapshot(JSON.parse(JSON.stringify(subbedSnapshot({ withPrivateKeys: false }))));
    expect(r.ok).toBe(true);
    const s2 = e2.getState();
    // starters 由 away/homeLineupStarterIds 重建、替补行由 lineup 行兜名
    expect(s2.lineup.home[1]).toMatchObject({ playerId: 401, battingOrder: null, position: 'C' });
    expect(s2.lineupStarters.home[1]).toMatchObject({ playerId: 102, battingOrder: 2 });
    expect(s2.lineupStarters.away[0]).toMatchObject({ playerId: 201, battingOrder: 1 });
    // bench 由 homeBench/awayBench 行 + unavailablePlayerIds 重建
    expect(s2.bench.home).toEqual([expect.objectContaining({ playerId: 102, unavailable: true })]);
    expect(s2.bench.away).toEqual([expect.objectContaining({ playerId: 201, unavailable: true })]);
    expect(s2.slotSubHistory.home[1]).toHaveLength(1);
    expect(s2.substitutions).toHaveLength(0); // 台账属私有键；无则空（历史记录在后端，不回放）
    expect(s2.pitchersUsed.home).toEqual([101]);
    expect(s2.pitchersUsed.away).toEqual([301]); // 回退＝当前 fpId
  });

  test('无换人基线：syncBenchPool 只灌池不动阵容；undo 后 lineupStarters 仍 null', async () => {
    const e = makeEngine();
    const r = e.syncBenchPool('home', [
      { playerId: 401, name: '替补一', number: '40', position: '1B' },
      { playerId: 101, name: '主1', number: '101', position: 'P' } // 阵容成员应被跳过
    ]);
    expect(r.ok).toBe(true);
    expect(r.added).toBe(1);
    expect(e.getState().bench.home.map((x) => x.playerId)).toEqual([401]);
    expect(e.getState().lineup.home).toHaveLength(9);
    expect(e.getState().lineupStarters.home).toBeNull();
    expect(e.getSubstitutionView().teams[1].pool.map((x) => x.playerId)).toEqual([401]);
    // 环境动作不进 undo：undo 无快照可回退 → 池不受 undo 影响（无快照可弹）
    expect(e.undo().ok).toBe(false);
    expect(e.getState().bench.home).toHaveLength(1);
  });
});

// ═══════════════════════════════════════════════════════════════
// UI 级（local-mocked）：真实页面驱动 QrSubSheet 四阶段浮层，用捕获的
// savedLive/live-snapshot payload 验证 DTO 契约与快照真实化（persistence 出口）。
// mock 名册（helpers）：主队 101-112（阵容 101-109，板凳 110/111/112）、客队空名册。
// ═══════════════════════════════════════════════════════════════

/** 打开 ⋯ 菜单并点「换人」→ 浮层可见 */
async function openSubSheet(page) {
  await page.locator('.qpp__more').click();
  await page.locator('.qpp__menu-item', { hasText: '换人' }).click();
  await expect(page.locator('.qsub__sheet')).toBeVisible();
}

/** 四阶段流：主队 → 槽位（slotText 定位如「第2棒」）→ 换上球员（inText）→ 确认 → 浮层关闭 */
async function uiSubstitute(page, { slotText, inText }) {
  await page.locator('.qsub__team', { hasText: '主队E2E' }).click();
  await page.locator('.qsub__row', { hasText: slotText }).click();
  await page.locator('.qsub__row', { hasText: inText }).click();
  await page.locator('.qsub__confirm').click();
  await expect(page.locator('.qsub__sheet')).toBeHidden();
}

/** 手动保存并等已保存徽章（避免 auto-save debounce 竞态） */
async function manualSave(page, m) {
  await page.locator('.qr-save-btn').click();
  await expect(page.locator('.qr-save-badge')).toHaveText('已保存', { timeout: 15000 });
  await expect.poll(() => m.savedLive.length).toBeGreaterThan(0);
  await expect.poll(() => m.snapshots.length).toBeGreaterThan(0);
}

test.describe('T3 换人·UI 级（local mocked）', () => {
  test.setTimeout(150_000);

  test('两次换人全链路：DTO 十栏/uuid 唯一、打序行口径（先发棒次/替补 null/GS）、快照真实化', async ({ page }) => {
    const m = await openRecordedPage(page);

    // 浮层阶段 1：客队板凳池空 → 禁用；主队名册 3 人替补 → 可用并显示可上场人数
    await openSubSheet(page);
    await expect(page.locator('.qsub__team', { hasText: '主队E2E' })).toContainText('3 人可上场');
    await expect(page.locator('.qsub__team', { hasText: '客队E2E' })).toBeDisabled();

    // 第一次换人：第 2 棒 主2 → 主册10；摘要无换投提示（非换投）
    await page.locator('.qsub__team', { hasText: '主队E2E' }).click();
    await page.locator('.qsub__row', { hasText: '第2棒' }).click();
    await page.locator('.qsub__row', { hasText: '主册10' }).click();
    await expect(page.locator('.qsub__summary')).toContainText('【主队E2E】第2棒');
    await expect(page.locator('.qsub__summary')).toContainText('换下');
    await expect(page.locator('.qsub__summary')).toContainText('换上');
    await expect(page.locator('.qsub__summary-note')).toHaveCount(0);
    await page.locator('.qsub__confirm').click();
    await expect(page.locator('.qsub__sheet')).toBeHidden();

    // 第二次换人：第 3 棒 主3 → 主册11（#804 再上场放开：换下者回池标 unavailable，
    // 池仍 3 人可上场 = 主2（回池）/主册11/主册12）
    await openSubSheet(page);
    await expect(page.locator('.qsub__team', { hasText: '主队E2E' })).toContainText('3 人可上场');
    await uiSubstitute(page, { slotText: '第3棒', inText: '主册11' });

    await manualSave(page, m);

    // ── save-live DTO：substitutions 十栏 × 2 ＋ transactionId 唯一 ──
    const dto = m.savedLive.at(-1);
    expect(dto.substitutions).toHaveLength(2);
    expect(dto.substitutions[0].transactionId).not.toBe(dto.substitutions[1].transactionId);
    const tenCols = [
      'changeType', 'inPlayerId', 'inPosition', 'inning', 'outPlayerId',
      'outPosition', 'slot', 'teamId', 'topBottom', 'transactionId',
    ];
    for (const s of dto.substitutions) {
      expect(Object.keys(s).sort()).toEqual(tenCols);
      expect(s.changeType).toBe('SUBSTITUTION');
      expect(s.teamId).toBe(12);
      expect(s.inning).toBe(1);
      expect(s.topBottom).toBe('top');
      expect(typeof s.transactionId).toBe('string');
      expect(s.transactionId.length).toBeGreaterThan(10);
    }
    // M1（#814 评审）后夹具打序行落守位码：out=槽位现任实际守位码；in=上场替补继承同槽守位
    expect(dto.substitutions[0]).toMatchObject({ slot: 2, outPlayerId: 102, inPlayerId: 110, outPosition: 'C', inPosition: 'C' });
    expect(dto.substitutions[1]).toMatchObject({ slot: 3, outPlayerId: 103, inPlayerId: 111, outPosition: '1B', inPosition: '1B' });

    // ── save-live DTO：打序行口径（棒次属该槽先发；替补 null 排其下；GS 先发 1 替补 0）──
    // away 无换人走基线（listOrder 0-9）；home 槽位循环：101→10、102→11、110→12、
    // 103→13、111→14、104..109→15..20（替补行紧排其先发行之下）
    const ord = {};
    for (const r of dto.stats) {
      if (r.teamId === 12 && r.isPitcher === 0) ord[r.playerId] = r;
    }
    expect(ord[102]).toMatchObject({ battingOrder: 2, fieldingGs: 1, listOrder: 11 });
    expect(ord[110]).toMatchObject({ battingOrder: null, fieldingGs: 0, listOrder: 12 });
    expect(ord[103]).toMatchObject({ battingOrder: 3, fieldingGs: 1, listOrder: 13 });
    expect(ord[111]).toMatchObject({ battingOrder: null, fieldingGs: 0, listOrder: 14 });
    expect(ord[101].fieldingGs).toBe(1);
    expect(ord[104].battingOrder).toBe(4); // 未换槽位基线不变
    // 主队投手行仍只有 101（非换投）
    const homePitchers = dto.stats.filter((r) => r.teamId === 12 && r.isPitcher === 1);
    expect(homePitchers.map((r) => r.playerId)).toEqual([101]);

    // ── live-snapshot：换人元数据真实化（bench 非空/slotSubHistory 非空/starterIds 冻结）──
    const snap = JSON.parse(m.snapshots.at(-1).snapshotJson);
    expect(snap.homeLineup).toHaveLength(9);
    expect(snap.homeLineup[1]).toMatchObject({ playerId: 110, battingOrder: null });
    expect(snap.homeLineup[2]).toMatchObject({ playerId: 111, battingOrder: null });
    // 板凳池：常驻替补 112（主册12，未上场）＋被换下者 102/103（回池标 unavailable）
    expect(snap.homeBench.map((r) => r.playerId).sort((a, b) => a - b)).toEqual([102, 103, 112]);
    expect(snap.homeUnavailablePlayerIds).toEqual([102, 103]);
    expect(snap.awayBench).toEqual([]);
    expect(snap.homeLineupStarterIds).toEqual([101, 102, 103, 104, 105, 106, 107, 108, 109, null, null, null]);
    expect(snap.homeSlotSubHistory[1]).toEqual([110]);
    expect(snap.homeSlotSubHistory[2]).toEqual([111]);
    expect(snap.quickRecordBench.home).toHaveLength(3);
    expect(snap.quickRecordBench.home.find((r) => r.playerId === 102)).toMatchObject({ unavailable: true, battingOrder: 2 });
    expect(snap.quickRecordSubstitutions).toHaveLength(2);
    expect(snap.quickRecordPitchersUsed.home).toEqual([101]);
    expect(snap.homeFieldingPitcherId).toBe(101); // 非换投不变
    // 事件日志：subLine 权威格式
    expect(snap.eventLog.at(-1)).toContain('【主队E2E】第3棒 主3(1B) → 主册11(1B)');
  });

  test('门禁（打席中防守可换/进攻置灰、undo 恢复/终局入口消失）＋换投（新投手行登板序/outsRecorded 从 0）', async ({ page }) => {
    const m = await openRecordedPage(page);

    // 先给原投手 101 记 1 出局（三振）——供换投后「新投手行 outsRecorded 从 0」的对照
    await recordStrikeoutSwing(page);
    await expect(page.locator('.qsb__count--outs .qsb__dot.is-on')).toHaveCount(1);

    // #804 门禁拆分：进行中打席（1 坏球）→ ⋯ 菜单换人入口仍可用；浮层内防守方（主队）可点，
    // 进攻方（客队）置灰＋打席提示；撤销该球后打席结束，门禁解除
    await clickPad(page, 'ball');
    await page.locator('.qpp__more').click();
    await expect(page.locator('.qpp__menu-item', { hasText: '换人' })).toBeEnabled();
    await page.locator('.qpp__menu-item', { hasText: '换人' }).click();
    await expect(page.locator('.qsub__sheet')).toBeVisible();
    await expect(page.locator('.qsub__team', { hasText: '主队E2E' })).toBeEnabled();
    await expect(page.locator('.qsub__team', { hasText: '客队E2E' })).toBeDisabled();
    await expect(page.locator('.qsub__ab-blocked')).toContainText('打席进行中');
    await page.locator('.qsub__cancel').click();
    await expect(page.locator('.qsub__sheet')).toBeHidden();
    await page.locator('.qpp__aux-btn', { hasText: '撤销' }).click();

    // 换投：slot 1 现任投手徽标 → 摘要带换投提示 → 确认
    await openSubSheet(page);
    await page.locator('.qsub__team', { hasText: '主队E2E' }).click();
    const slot1 = page.locator('.qsub__row', { hasText: '第1棒' });
    await expect(slot1).toContainText('现任投手');
    await slot1.click();
    await page.locator('.qsub__row', { hasText: '主册10' }).click();
    await expect(page.locator('.qsub__summary-note')).toContainText('换投');
    await page.locator('.qsub__confirm').click();
    await expect(page.locator('.qsub__sheet')).toBeHidden();

    await manualSave(page, m);

    // DTO：双投手行并存——101 登板序 1 保留 1 出局（ip 0.1）；110 另起登板序 2、outsRecorded 0（ip 0）
    const dto = m.savedLive.at(-1);
    const homePitchers = dto.stats.filter((r) => r.teamId === 12 && r.isPitcher === 1);
    expect(homePitchers.map((r) => [r.playerId, r.pitcherOrder])).toEqual([[101, 1], [110, 2]]);
    expect(homePitchers.find((r) => r.playerId === 101).ip).toBe(0.1);
    expect(homePitchers.find((r) => r.playerId === 110).ip).toBe(0);
    // 快照：fieldingPitcherId 已切到新投手；starterFpId 保持登板首位
    const snap = JSON.parse(m.snapshots.at(-1).snapshotJson);
    expect(snap.homeFieldingPitcherId).toBe(110);
    expect(snap.homeStarterFpId).toBe(101);
    expect(snap.quickRecordPitchersUsed.home).toEqual([101, 110]);

    // 门禁：终局 → 投球键盘连同 ⋯ 入口整体消失（禁用态的终局形态）
    await page.locator('.qr-end-btn').click();
    await page.locator('.qr-end-btn').click();
    await expect(page.locator('.qr-ended')).toBeVisible();
    await expect(page.locator('.qpp__more')).toHaveCount(0);
    // 终局保存（save-live+live-snapshot 双写）在途 → 轮询最后一笔快照的终局标记
    await expect.poll(() => {
      const s = m.snapshots.at(-1);
      return s ? JSON.parse(s.snapshotJson).gameState.isGameEnd : false;
    }).toBe(true);
  });
});
