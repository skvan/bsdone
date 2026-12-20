// 契约测试：快速记录守备失误归责与失误计数（T4/#76）
//
// 缺口回顾：打擊端 E（失误上垒）已完整可用，唯一缺口是失误计数恒写 0——
// battingRow/pitcherRow 硬编码 e:0、buildSaveLiveDto 的 homeE/awayE 恒 0。
// 本任务实现失误记帐：球员级（direction 九方位 → 守方 lineup 该守位行 e+1，
// 比照 catcherSb/catcherCs 记功先例）＋球队级（direction 缺失时 errorsBySide 兜底）
// ＋进行中记分卡 E chip（当前防守侧本场累计）。
//
// 覆盖路径：
//   1) E 归责：direction=SS 记守方游击手打击行 e+1（守备记帐一律在打击行 _0 承载）
//   2) 投手失误记投手打击行 _0（投手行 _1 e 恒 0，persistence 端硬编码）
//   3) undo/redo：快照式回滚还原 e 记帐（记帐在 snapshot 之后）
//   4) 换人后归责按落定当下 lineup 当前行（替补继承守位接住记帐）
//   5) direction 找不到对应守位行 → 球队级 errorsBySide 兜底（两路不重叠）
//   6) persistence：battingRow.e 从引擎读值、po/a/tc 保持恒 0、homeE/awayE＝Σ rows.e＋errorsBySide
//   7) 快照 restore：quickRecordStats 行 e 无损还原＋quickRecordErrorsBySide 重建
//   8) restore 走 playerStatsById 换算回退（LiveGame kf() 形状 fielding.e）
//   9) 记分卡显示契约：QrStatusBar E chip＋teamErrors prop＋五语 statusErrorsN
//
// 运行：cd bsball-frontend && node --test tests/quickRecordErrorCharge.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { register } from 'node:module';
import { createQuickRecordEngine, teamErrorsOfState } from '../src/utils/quickRecord/engine.js';
// M1（#814 评审）：setup 流守位落码（lineupBoardRules 纯函数链，node 可直接 import）
import { applyPitcherPosition, buildSetupLineupPayload, buildAwayRowsFromCreated } from '../src/utils/quickRecord/setup.js';
// M2（#814 评审）：快录↔完整版互操作共享层（LiveGame 同款实现，测试消费真实代码不再内联复刻）
import { fallbackErrorsFromSnapshot, totalEWithFallback, mergePlayerStatsSections } from '../src/utils/quickRecord/liveInterop.js';
// persistence.js 依赖链 stub（api/business、api/request）＋无扩展名补全；随后的动态 import 走钩子
register('./quickRecordResolveHooks.mjs', import.meta.url);
const { buildSaveLiveDto, buildSnapshotPayload } = await import('../src/utils/quickRecord/persistence.js');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '../src');
function read(rel) {
  return fs.readFileSync(path.join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
}

// 九守位 lineup（away 100+、home 200+）：position 与 texts.js DIRECTIONS 一一对应
//（槽位 1-9 依次 C/1B/2B/3B/SS/LF/CF/RF/P；SS 在 slot 5、P 在 slot 9）
const POSITIONS = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'P'];
const lineup = (base) => Array.from({ length: 9 }, (_, i) => ({
  playerId: base + i, name: `P${base + i}`, number: i + 1, position: POSITIONS[i], battingOrder: i + 1
}));
const makeEngine = () => createQuickRecordEngine({
  lineups: { away: lineup(100), home: lineup(200) },
  teamIds: { away: 1, home: 2 },
  // 防御投手（ lineup slot 9 / position 'P'）：E 打席同时建投手行 _1（pitchBf）
  fieldingPitcherIds: { away: 108, home: 208 }
});

// 走完整 E 打席：startHit → setDirection(dir) → setResult('E') → confirmPlay
//（上半局客队进攻 → 守方主队；E 在「其他」组无局面闸）
function playError(engine, dir = 'SS') {
  const r = engine.startHit();
  assert.equal(r.ok, true, 'startHit 失败');
  assert.equal(engine.setDirection(dir).ok, true, 'setDirection 失败');
  assert.equal(engine.setResult('E').ok, true, 'setResult(E) 失败');
  return engine.confirmPlay();
}

test('E 归责：direction=SS 记守方游击手打击行 e+1（比照 catcherSb 记功先例，_0 承载）', () => {
  const engine = makeEngine();
  const res = playError(engine, 'SS');
  assert.equal(res.ok, true);
  const st = engine.getState();
  // 上半局客队进攻 → 守方主队；home lineup position==='SS' 是 playerId 204（slot 5）
  const ssRow = st.stats['2_204_0'];
  assert.ok(ssRow, '守方游击手打击行应存在（懒建同款）');
  assert.equal(ssRow.e, 1);
  // 打者口径不受影响：E 计 AB 不计 H、RBI 0
  const batterRow = st.stats['1_100_0'];
  assert.equal(batterRow.ab, 1);
  assert.equal(batterRow.h, 0);
  assert.equal(batterRow.rbi, 0);
  // 兜底计数未触发（direction 有值走球员级，两路不重叠）
  assert.deepEqual(st.errorsBySide, { away: 0, home: 0 });
});

test('投手失误：direction=P 记投手打击行 _0（投手行 _1 不承载守备记帐）', () => {
  const engine = makeEngine();
  assert.equal(playError(engine, 'P').ok, true);
  const st = engine.getState();
  // home lineup position==='P' 是 playerId 208（slot 9）
  assert.equal(st.stats['2_208_0']?.e, 1, '投手打击行 _0 应记 e');
  // 打席同时建投手行 _1（pitchBf），但引擎投球行不承载 e
  assert.ok(st.stats['2_208_1'], '投手行 _1 应存在');
});

test('undo/redo：快照式回滚还原 e 记帐（记帐在 snapshot 之后，与 catcherSb 同机制）', () => {
  const engine = makeEngine();
  playError(engine, 'SS');
  assert.equal(engine.getState().stats['2_204_0'].e, 1);
  assert.equal(engine.undo().ok, true);
  // undo 回到 E 落定前：该打席的守备记帐整层回滚（首次动作时行随 stats 整体消失）
  assert.equal(engine.getState().stats['2_204_0']?.e ?? 0, 0);
  assert.equal(engine.redo().ok, true);
  assert.equal(engine.getState().stats['2_204_0']?.e, 1);
});

test('换人后归责按落定当下 lineup：替补 SS 接住记帐（守位继承 occupant.position）', () => {
  const engine = makeEngine();
  // 板凳池灌入替补 300，替换主队 slot 5（SS，204）
  const sync = engine.syncBenchPool('home', [{ playerId: 300, name: 'P300', number: 99 }]);
  assert.equal(sync.ok, true);
  const sub = engine.substitute({ team: 'home', slot: 5, outPlayerId: 204, inPlayerId: 300 });
  assert.equal(sub.ok, true, `换人失败：${sub.reason ?? ''}`);
  // 替换后 lineup slot 5 是 300 且继承 SS 守位
  assert.equal(engine.getState().lineup.home[4].playerId, 300);
  assert.equal(engine.getState().lineup.home[4].position, 'SS');
  // E 落定归责替补 300（204 已回板凳不接帐）
  assert.equal(playError(engine, 'SS').ok, true);
  const st = engine.getState();
  assert.equal(st.stats['2_300_0']?.e, 1, '替补行应记 e');
  assert.equal(st.stats['2_204_0']?.e ?? 0, 0, '被换下者不应记本打席失误');
});

test('direction 找不到对应守位行 → 球队级 errorsBySide 兜底（两路不重叠）', () => {
  const engine = makeEngine();
  // 先打一次有归责的 E：204 行 e=1
  assert.equal(playError(engine, 'SS').ok, true);
  // 主队 lineup 守位全改非守位代码（模拟换人异常后找不到行）
  for (const row of engine.getState().lineup.home) row.position = 'XX';
  assert.equal(playError(engine, 'SS').ok, true);
  const st = engine.getState();
  assert.equal(st.errorsBySide.home, 1, '兜底计数应记当前防守侧');
  assert.equal(st.errorsBySide.away, 0);
  // 全场 e>0 的行只有第一次归责的 204（第二次未建行）
  const eRows = Object.values(st.stats).filter((r) => Number(r?.e) > 0);
  assert.deepEqual(eRows.map((r) => r.e), [1]);
});

test('persistence：battingRow.e 从引擎读值、po/a/tc 保持恒 0、homeE/awayE＝Σ rows.e＋errorsBySide', () => {
  const engine = makeEngine();
  assert.equal(playError(engine, 'SS').ok, true); // 主队 204 行 e=1
  const dto = buildSaveLiveDto(engine);
  const row = dto.stats.find((r) => r.playerId === 204);
  assert.ok(row, 'stats 行应存在');
  assert.equal(row.e, 1, 'battingRow.e 应从引擎守备记帐读值');
  assert.equal(row.po, 0, 'po 保持恒 0（用户拍板「不用过于仔细」）');
  assert.equal(row.a, 0, 'a 保持恒 0');
  assert.equal(row.tc, undefined, 'tc 保持 undefined（Eo 口径 (po+a+e)||void 0）');
  assert.equal(dto.game.homeE, 1, 'homeE＝Σ 该队 rows.e');
  assert.equal(dto.game.awayE, 0);
  // 后端无 null guard（applyPartToStat 直接 set）：快录行必须始终携带全量值
  assert.ok('e' in row, 'stats 行必须始终携带 e 键');
});

test('persistence：fallback 球队级计入 homeE（Σ rows.e＋errorsBySide 两路相加不重叠）', () => {
  const engine = makeEngine();
  assert.equal(playError(engine, 'SS').ok, true); // 球员级：204 行 e=1
  for (const row of engine.getState().lineup.home) row.position = 'XX';
  assert.equal(playError(engine, 'SS').ok, true); // 兜底：errorsBySide.home=1
  const dto = buildSaveLiveDto(engine);
  assert.equal(dto.game.homeE, 2, '1 球员级＋1 球队级兜底，不双计');
  assert.equal(dto.game.awayE, 0);
});

test('快照 restore：quickRecordStats 行 e 无损还原＋quickRecordErrorsBySide 重建', () => {
  const engine = makeEngine();
  assert.equal(playError(engine, 'SS').ok, true);
  for (const row of engine.getState().lineup.home) row.position = 'XX';
  assert.equal(playError(engine, 'SS').ok, true); // 兜底路径也进快照
  const snap = buildSnapshotPayload(engine, { gameId: 900 });
  assert.equal(snap.quickRecordStats['2_204_0']?.e, 1);
  assert.deepEqual(snap.quickRecordErrorsBySide, { away: 0, home: 1 });
  const engine2 = makeEngine();
  const res = engine2.restoreFromSnapshot(snap);
  assert.equal(res.ok, true);
  const st2 = engine2.getState();
  assert.equal(st2.stats['2_204_0']?.e, 1, '球员行 e 应无损还原');
  assert.deepEqual(st2.errorsBySide, { away: 0, home: 1 }, '球队级兜底应还原');
  assert.deepEqual(engine2.getView().teamErrors, { away: 0, home: 2 }, '记分卡口径＝Σ 行 e＋兜底');
});

test('快照 restore：playerStatsById 换算回退（LiveGame kf() fielding.e）也建行记 e', () => {
  const engine = makeEngine();
  const snap = {
    gameMode: 'BASEBALL',
    awayLineup: lineup(100),
    homeLineup: lineup(200),
    setupForm: { awayTeamId: 1, homeTeamId: 2 },
    gameState: { inning: 1, isTop: true, outs: 0, balls: 0, strikes: 0, batterIndex: { away: 0, home: 0 } },
    teamsData: { away: { score: 0, innings: [] }, home: { score: 0, innings: [] } },
    playEvents: [],
    eventLog: [],
    // 无 quickRecordStats → 走 playerStatsById 换算回退；kf() 形状 fielding:{po,a,e,...}
    playerStatsById: {
      204: { id: 204, name: 'P204', position: 'SS', teamId: 2, stats: { batting: {}, pitching: {}, fielding: { e: 2 } } }
    }
  };
  const res = engine.restoreFromSnapshot(snap);
  assert.equal(res.ok, true);
  assert.equal(engine.getState().stats['2_204_0']?.e, 2, 'fielding.e 应换算进打击行');
  assert.deepEqual(engine.getView().teamErrors, { away: 0, home: 2 });
});

test('getView.teamErrors：Σ 该队行 e＋errorsBySide（与 persistence errorsOf 同口径）', () => {
  const engine = makeEngine();
  assert.equal(playError(engine, 'SS').ok, true); // home 204 e=1
  // 客队也失误一次（下半局才可触发——直接改半局模拟客队防守）
  engine.getState().isTop = false;
  assert.equal(playError(engine, 'LF').ok, true); // away 205 行 e=1
  const view = engine.getView();
  assert.deepEqual(view.teamErrors, { away: 1, home: 1 });
});

test('M1：快照 playerStatsById 出站带 fielding 段（e>0），E 可达完整版合并计算面', () => {
  const engine = makeEngine();
  assert.equal(playError(engine, 'SS').ok, true); // 204 行 e=1
  const snap = buildSnapshotPayload(engine, { gameId: 900 });
  const incoming = snap.playerStatsById[204];
  assert.ok(incoming, 'playerStatsById 行应存在');
  assert.equal(incoming.stats.fielding?.e, 1, 'e>0 行应补 emit fielding:{e}（快照互操作出站通道）');
  // 消费真实实现（Minor 4：不再内联复刻完整版合并逻辑）——LiveGame j() 同款
  // mergePlayerStatsSections：仅行内带 fielding 键的段参与合并；完整版自身行无
  // fielding 键（kf() 默认全 0 形状），快录 fielding:{e} 合入后 E 不被抹 0
  const liveRowStats = { batting: { h: 1 }, pitching: {} }; // 完整版自己的行（无 fielding 键）
  mergePlayerStatsSections(liveRowStats, incoming.stats);
  assert.equal(liveRowStats.fielding?.e, 1, 'E 应可达完整版 fielding.e 计算面（Σ 后 homeE/awayE 不被抹 0）');
});

test('M1：e=0 的行不携带 fielding 键（防反向覆盖完整版自己的守备数据）', () => {
  const engine = makeEngine();
  // 打一支安打（e=0）；E 打席同时建投手行 _1（投手行 e 恒 0）
  engine.startHit();
  engine.setDirection('1B');
  engine.setResult('H1');
  engine.confirmPlay();
  const snap = buildSnapshotPayload(engine, { gameId: 900 });
  const batter = snap.playerStatsById[100];
  assert.ok(batter, '打者行应存在');
  assert.equal(batter.stats.batting.h, 1);
  assert.equal(batter.stats.batting.e ?? 0, 0);
  assert.ok(!('fielding' in batter.stats), 'e=0 不得带 fielding 键（恒带 {e:0} 会反向覆盖完整版 fielding）');
  const pitcher = snap.playerStatsById[208];
  assert.ok(pitcher, '投手行应存在（E/H1 打席 pitchBf）');
  assert.ok(!('fielding' in pitcher.stats), '投手行也不带 fielding 键');
});

test('m1：statsFromPlayerStatsById 换算回退 batting.e/fielding.e 取大（快照裁剪后不归零）', () => {
  const base = {
    gameMode: 'BASEBALL',
    awayLineup: lineup(100),
    homeLineup: lineup(200),
    setupForm: { awayTeamId: 1, homeTeamId: 2 },
    gameState: { inning: 1, isTop: true, outs: 0, balls: 0, strikes: 0, batterIndex: { away: 0, home: 0 } },
    teamsData: { away: { score: 0, innings: [] }, home: { score: 0, innings: [] } },
    playEvents: [],
    eventLog: []
  };
  // 场景 A：自家快照被完整版裁剪掉 fielding 段，e 只剩 batting.e（原实现静默归零）
  const engine = makeEngine();
  const resA = engine.restoreFromSnapshot({
    ...base,
    playerStatsById: {
      204: { id: 204, name: 'P204', position: 'SS', teamId: 2, stats: { batting: { e: 3 }, pitching: {} } }
    }
  });
  assert.equal(resA.ok, true);
  assert.equal(engine.getState().stats['2_204_0']?.e, 3, 'batting.e 应被读出');
  // 场景 B：两处同存（理论上不应发生），取大兜底
  const engine2 = makeEngine();
  const resB = engine2.restoreFromSnapshot({
    ...base,
    playerStatsById: {
      204: { id: 204, name: 'P204', position: 'SS', teamId: 2, stats: { batting: { e: 1 }, pitching: {}, fielding: { e: 2 } } }
    }
  });
  assert.equal(resB.ok, true);
  assert.equal(engine2.getState().stats['2_204_0']?.e, 2, '取大兜底');
});

test('persistence 源码门禁：battingRow.e 读值＋quickOo 含 e＋errorsOf 聚合＋快照私有键', () => {
  const src = read('utils/quickRecord/persistence.js');
  assert.ok(src.includes('e: num(b?.e)'), 'battingRow.e 应从引擎读值（不再硬编码 0）');
  assert.ok(src.includes("+ bs('e')"), 'quickOo 应含 e（只有 e 的行——如未打击先失误——不得丢行）');
  assert.ok(src.includes("homeE: errorsOf('home')") && src.includes("awayE: errorsOf('away')"), 'homeE/awayE 应走 errorsOf 聚合');
  // M3（#814 评审）：口径唯一真值——errorsOf 改调 engine.teamErrorsOfState（与记分卡 teamErrors 共用），
  // 不再本地遍历 buildStatRows rows（投手行 e 被出口口径排除导致两路口径分裂）
  assert.ok(src.includes('const errorsOf = (side) => teamErrorsOfState(state, side)'), 'errorsOf 应调 teamErrorsOfState 唯一真值');
  assert.ok(src.includes("import { teamErrorsOfState } from './engine'"), 'persistence 应从 engine 导入口径真值');
  assert.ok(src.includes('quickRecordErrorsBySide'), '快照应携带 quickRecordErrorsBySide 私有键');
  // M3：pitcherRow.e 从引擎投手行 _1 读值（完整版投手守备 e 不再被硬编码 0 覆盖）
  assert.ok(src.includes('e: num(p?.e)'), 'pitcherRow.e 应从引擎投手行读值（不再硬编码 0）');
  // M3：出站 _1 行 e>0 补 emit fielding:{e}（完整版 Σ fielding.e 可达）
  assert.ok(/flag === '1'[\s\S]*?num\(row\?\.e\) > 0\) entry\.stats\.fielding = \{ e: num\(row\.e\) \}/.test(src), '投手行分支应补 emit fielding:{e}');
  // 引擎源码门禁：E 归责与兜底
  const eng = read('utils/quickRecord/engine.js');
  assert.ok(eng.includes("if (code === 'E')"), 'finishPlateAppearance 应有 E 归责分支');
  assert.ok(eng.includes('errorsBySide: { away: 0, home: 0 }'), 'state 应预置 errorsBySide');
  assert.ok(eng.includes('quickRecordErrorsBySide'), 'restore 应消费快照私有键');
  // M3：teamErrorsOfState 导出存在（两路口径唯一真值）
  assert.ok(eng.includes('export function teamErrorsOfState(state, side)'), 'engine 应导出 teamErrorsOfState');
});

test('记分卡显示契约：QrStatusBar E chip＋teamErrors prop＋调用方接线＋五语 statusErrorsN', () => {
  const bar = read('components/admin/quick/QrStatusBar.vue');
  assert.ok(bar.includes('teamErrors: { type: Object'), 'QrStatusBar 缺 teamErrors prop');
  assert.ok(bar.includes('defErrors'), 'QrStatusBar 缺防守侧 E computed');
  assert.ok(/v-if="defErrors > 0"/.test(bar), 'E chip 应条件渲染（有失误才出现，最小 chip）');
  assert.ok(bar.includes("t('admin.quickRecord.statusErrorsN'"), 'E chip 缺五语无障碍文案');
  // Minor5（#814 评审）：390px 窄屏 E chip 挤压队名——专属修饰类＋压缩 media query
  assert.ok(bar.includes('qsb__inning qsb__inning--error'), 'E chip 应带专属修饰类（窄屏压缩样式钩子）');
  assert.ok(/@media \(max-width: 430px\)[\s\S]*?\.qsb__inning--error/.test(bar), '窄屏应有 E chip 压缩 media query');
  const page = read('views/admin/LiveGameQuickRecord.vue');
  assert.ok(page.includes(':team-errors="view.teamErrors"'), '调用方未传 teamErrors');
  const eng = read('utils/quickRecord/engine.js');
  assert.ok(eng.includes("teamErrors: { away: teamErrorsOf('away'), home: teamErrorsOf('home') }"), 'getView 缺 teamErrors 暴露');
  const expectations = {
    'zh-CN.json': '失误 {n} 个',
    'zh-TW.json': '失誤 {n} 個',
    'en.json': '{n} errors',
    'ja.json': 'エラー {n} 件',
    'ko.json': '실책 {n}개'
  };
  for (const [file, text] of Object.entries(expectations)) {
    const src = read(`locales/${file}`);
    assert.ok(src.includes('"statusErrorsN"'), `${file} 缺 statusErrorsN 键`);
    assert.ok(src.includes(text), `${file} statusErrorsN 文案不符（期望「${text}」）`);
  }
});

// ── M1（#814 评审）：setup 流守位落码（球员级 E 归责主流程可达性） ────
// 评审：打序行 position 恒 '' → engine.js 按 direction 匹配守位永不命中，E 全落球队级
// 兜底、球员行 e 恒 0、赛后守备表 E 列全空；旧夹具人为填守位掩盖了问题。修复＝setup 流
// 落守位码（applyPitcherPosition 唯一落码规则：编辑器 watch 落码＋payload 组装兜底双保险）。

test('M1：applyPitcherPosition 只落投手行 P（返回新数组不原地改，幂等）', () => {
  const rows = [
    { id: 101, name: 'A', number: '1', teamId: 2, position: '' },
    { id: 102, name: 'B', number: '2', teamId: 2, position: '' },
    { id: 103, name: 'C', number: '3', teamId: 2, position: 'SS' } // 已落码行原样保留
  ];
  const out = applyPitcherPosition(rows, 101);
  assert.deepEqual(out.map((r) => r.position), ['P', '', 'SS'], '投手行应落 P，其余原样');
  assert.deepEqual(rows.map((r) => r.position), ['', '', 'SS'], '不得原地改（组件 emit 值替换语义）');
  assert.deepEqual(applyPitcherPosition(out, 101).map((r) => r.position), ['P', '', 'SS'], '幂等：重复落码结果不变');
  // 无效 pitcherId（null/0）整组原样返回（不抛错）
  assert.deepEqual(applyPitcherPosition(rows, null).map((r) => r.position), ['', '', 'SS']);
  assert.deepEqual(applyPitcherPosition(rows, 0).map((r) => r.position), ['', '', 'SS']);
});

test('M1 复审：applyPitcherPosition 换投清理旧投手行 P（步骤③换投不残留两个 P 行）', () => {
  // 旧投手 101 已落 P；步骤③ v-model 换投到 103（编辑器已卸载、watch 不触发）后经 payload 兜底重算
  const rows = [
    { id: 101, name: 'A', number: '1', teamId: 2, position: 'P', startingPosition: 'P' },
    { id: 102, name: 'B', number: '2', teamId: 2, position: 'C', startingPosition: 'C' },
    { id: 103, name: 'C', number: '3', teamId: 2, position: '' }
  ];
  const out = applyPitcherPosition(rows, 103);
  assert.deepEqual(out.map((r) => r.position), ['', 'C', 'P'], '旧投手行 P 清回空串，其余守位保留，新投手落 P');
  assert.equal(out[0].startingPosition, '', '旧投手行 startingPosition 同步清理');
  assert.deepEqual(rows.map((r) => r.position), ['P', 'C', ''], '不得原地改');
  assert.equal(out.filter((r) => r.position === 'P').length, 1, '换投后恰有一个 P 行');
  // 换投到打序外的仅守备投手（不在 rows 中）：旧投手行同样清回空串，不残留 P
  assert.deepEqual(applyPitcherPosition(rows, 999).map((r) => r.position), ['', 'C', ''], '无新行可落码时旧 P 也须清理');
  // payload 兜底路径同样收敛：步骤③换投后的 homeRows 仍带旧 P，经 buildSetupLineupPayload 后只剩一个 P
  const payload = buildSetupLineupPayload({
    gameId: 901, gameMode: 'BASEBALL',
    teamIds: { away: 1, home: 2 },
    homeRows: rows.map((r) => ({ ...r, id: r.id, name: r.name, number: r.number, teamId: 2 })),
    awayRows: [{ id: 201, name: 'X', number: '1', teamId: 1, position: '' }],
    homePitcherId: 103,
    awayPitcherId: 201
  });
  const pHome = payload.homeLineup.filter((r) => r.position === 'P');
  assert.equal(pHome.length, 1, 'payload 主队应恰有一个 P 行');
  assert.equal(pHome[0].id, 103, 'P 行应为新投手 103 而非旧投手 101');
});

test('M1：buildSetupLineupPayload 兜底——编辑器未落码时投手行也落 P（号码模式建档路径）', () => {
  // 客队号码模式建档行（buildAwayRowsFromCreated 产物 position 恒 ''——评审主断裂路径）
  const awayRows = buildAwayRowsFromCreated([{ number: '1', playerId: 201 }, { number: '2', playerId: 202 }], 1);
  assert.ok(awayRows.every((r) => r.position === ''), '前置：号码模式建档行守位应为空');
  const payload = buildSetupLineupPayload({
    gameId: 900, gameMode: 'BASEBALL',
    teamIds: { away: 1, home: 2 },
    homeRows: [
      { id: 101, name: 'H1', number: '1', teamId: 2, position: '' },
      { id: 102, name: 'H2', number: '2', teamId: 2, position: '' }
    ],
    awayRows,
    homePitcherId: 101, // 主队投手＝slot 1
    awayPitcherId: 202  // 客队投手＝slot 2
  });
  assert.equal(payload.homeLineup.filter((r) => r.position === 'P').length, 1, '主队打序应恰有一个 P 行');
  assert.equal(payload.awayLineup.filter((r) => r.position === 'P').length, 1, '客队打序应恰有一个 P 行');
  assert.equal(payload.homeLineup.find((r) => r.id === 101)?.position, 'P');
  assert.equal(payload.awayLineup.find((r) => r.id === 202)?.position, 'P');
  // 门① 行形状不回归：startingPosition 同步落码（LiveGameLineupBoard 口径）
  assert.equal(payload.homeLineup.find((r) => r.id === 101)?.startingPosition, 'P');
});

test('M1：setup 流产物灌入引擎后 E direction=P 真正落到球员行（主流程可达性集成）', () => {
  // 打序守位全部空串（评审负向场景原样，不人为填守位）；setup payload 兜底后灌入引擎
  const payload = buildSetupLineupPayload({
    gameId: 900, gameMode: 'BASEBALL',
    teamIds: { away: 1, home: 2 },
    homeRows: Array.from({ length: 9 }, (_, i) => ({ id: 200 + i, name: `H${i + 1}`, number: String(i + 1), teamId: 2, position: '' })),
    awayRows: Array.from({ length: 9 }, (_, i) => ({ id: 100 + i, name: `A${i + 1}`, number: String(i + 1), teamId: 1, position: '' })),
    homePitcherId: 208, awayPitcherId: 108
  });
  assert.ok(payload.homeLineup.some((r) => r.position === 'P'), 'setup 产物打序应含 P 行（修复前恒无）');
  const engine = createQuickRecordEngine({
    gameMode: payload.gameMode,
    teamIds: { away: 1, home: 2 },
    lineups: {
      away: payload.awayLineup.map((r, i) => ({ playerId: r.id, name: r.name, number: r.number, position: r.position, battingOrder: i + 1 })),
      home: payload.homeLineup.map((r, i) => ({ playerId: r.id, name: r.name, number: r.number, position: r.position, battingOrder: i + 1 }))
    },
    fieldingPitcherIds: { away: payload.awayFieldingPitcherId, home: payload.homeFieldingPitcherId }
  });
  assert.equal(playError(engine, 'P').ok, true);
  const st = engine.getState();
  assert.equal(st.stats['2_208_0']?.e, 1, 'E direction=P 应记守方投手打击行 e（修复前恒落兜底）');
  assert.deepEqual(st.errorsBySide, { away: 0, home: 0 }, '球员级命中时不应再走球队级兜底');
});

// ── M3（#814 评审）：teamErrorsOf 与 errorsOf 口径统一（投手 fielding.e 场景） ─────
// 评审：engine.teamErrorsOf 遍历 state.stats、persistence.errorsOf 只遍历 buildStatRows
// 产出的 rows（投手行 e 被出口口径排除）——完整版快照中不在打序的投手（fielding.e=2）
// 还原后记分卡 teamErrors 显示 2 而 buildSaveLiveDto().game.homeE=0，且投手行 e:0 覆盖
// 完整版该行。修复＝teamErrorsOfState 唯一真值（两路共用）＋pitcherRow.e 读回＋e 承载行
// 唯一化（有投球数据落 _1 行）＋_1 行 e>0 出站补 emit fielding。

test('M3：teamErrorsOfState 唯一真值——跨队过滤＋errorsBySide 兜底＋负值防呆', () => {
  const engine = makeEngine();
  const st = engine.getState();
  st.stats['1_100_0'] = { e: 1 }; // away 球员行
  st.stats['2_204_0'] = { e: 2 }; // home 球员行
  st.errorsBySide.home = 3;       // home 兜底
  assert.equal(teamErrorsOfState(st, 'away'), 1, 'away＝Σ away 行 e（不含兜底）');
  assert.equal(teamErrorsOfState(st, 'home'), 5, 'home＝2 行 e＋3 兜底');
  st.stats['2_205_0'] = { e: -1 }; // 负 e 钳 0 不减总分
  st.errorsBySide.away = null;     // 缺段按 0
  assert.equal(teamErrorsOfState(st, 'home'), 5, '负 e 钳 0');
  assert.equal(teamErrorsOfState(st, 'away'), 1, '兜底缺段按 0');
  assert.equal(teamErrorsOfState(null, 'home'), 0, '空 state 安全返回 0');
});

test('M3：投手 fielding.e=2（不在打序）restore 后记分卡与 saveLive DTO 恒一致', () => {
  // 评审复现场景：完整版快照中不在打序的投手 fielding.e=2（修复前 teamErrors=2 而 homeE=0）
  const engine = makeEngine();
  const snap = {
    gameMode: 'BASEBALL',
    awayLineup: lineup(100),
    homeLineup: lineup(200),
    setupForm: { awayTeamId: 1, homeTeamId: 2 },
    gameState: { inning: 1, isTop: true, outs: 0, balls: 0, strikes: 0, batterIndex: { away: 0, home: 0 } },
    teamsData: { away: { score: 0, innings: [] }, home: { score: 0, innings: [] } },
    playEvents: [],
    eventLog: [],
    playerStatsById: {
      209: { id: 209, name: 'P209', position: 'P', teamId: 2, stats: { batting: {}, pitching: { np: 15, ip: 1, er: 0 }, fielding: { po: 0, a: 1, e: 2 } } }
    }
  };
  const res = engine.restoreFromSnapshot(snap);
  assert.equal(res.ok, true);
  const view = engine.getView();
  assert.deepEqual(view.teamErrors, { away: 0, home: 2 }, '记分卡口径＝Σ 行 e（含投手行 _1）');
  const dto = buildSaveLiveDto(engine);
  assert.equal(dto.game.homeE, 2, 'saveLive DTO homeE 与记分卡一致（修复前恒 0）');
  assert.equal(dto.game.awayE, 0);
  const pRow = dto.stats.find((r) => r.playerId === 209);
  assert.ok(pRow, '不在打序的投手行应随 stats._1 兜底产出');
  assert.equal(pRow.e, 2, 'pitcherRow.e 应读回 _1 行（修复前硬编码 0 覆盖完整版行）');
  assert.equal(pRow.isPitcher, 1);
  // 出站闭环：_1 行 e>0 补 emit fielding:{e}，完整版 Σ fielding.e 可达
  const out = buildSnapshotPayload(engine, { gameId: 900 });
  assert.equal(out.playerStatsById[209]?.stats.fielding?.e, 2, '出站 playerStatsById 投手行应带 fielding:{e:2}');
});

test('M3：e 承载行唯一化——有投球数据落投手行 _1、打击行 _0 不双计', () => {
  const engine = makeEngine();
  const snap = {
    gameMode: 'BASEBALL',
    awayLineup: lineup(100),
    homeLineup: lineup(200),
    setupForm: { awayTeamId: 1, homeTeamId: 2 },
    gameState: { inning: 1, isTop: true, outs: 0, balls: 0, strikes: 0, batterIndex: { away: 0, home: 0 } },
    teamsData: { away: { score: 0, innings: [] }, home: { score: 0, innings: [] } },
    playEvents: [],
    eventLog: [],
    playerStatsById: {
      // 先发投手 208（在打序 slot 9）：有投球数据＋守备 e → e 只落 _1 行
      208: { id: 208, name: 'P208', position: 'P', teamId: 2, stats: { batting: {}, pitching: { np: 9, ip: 0.1 }, fielding: { e: 1 } } }
    }
  };
  assert.equal(engine.restoreFromSnapshot(snap).ok, true);
  const st = engine.getState();
  assert.equal(st.stats['2_208_1']?.e, 1, '有投球数据：e 落投手行 _1');
  assert.equal(st.stats['2_208_0']?.e ?? 0, 0, '打击行 _0 不承载（不双计）');
  assert.deepEqual(engine.getView().teamErrors, { away: 0, home: 1 }, '聚合只算一次');
});

// ── M2（#814 评审）：兜底 errorsBySide 完整版出站通道（快录↔完整版双向兼容） ─────
// 评审：完整版 LiveGame 还原只合并 playerStatsById、忽略 quickRecordErrorsBySide，
// 保存 homeE/awayE 只算 Σ fielding.e——快照经完整版保存一轮后兜底 E 归 0（单向断裂）。
// 修复＝liveInterop 共享层：完整版还原播种（fallbackErrorsFromSnapshot）、保存相加
// （totalEWithFallback）、快照透传（pa() 带键）、j() 行合并抽共享实现。

test('M2：liveInterop 纯函数——fallbackErrorsFromSnapshot 兼容旧快照缺键', () => {
  assert.deepEqual(fallbackErrorsFromSnapshot({ quickRecordErrorsBySide: { away: 1, home: 2 } }), { away: 1, home: 2 });
  assert.deepEqual(fallbackErrorsFromSnapshot({}), { away: 0, home: 0 }, '旧快照缺键→0（兼容，纯完整版场次语义不变）');
  assert.deepEqual(fallbackErrorsFromSnapshot({ quickRecordErrorsBySide: null }), { away: 0, home: 0 });
  assert.deepEqual(fallbackErrorsFromSnapshot({ quickRecordErrorsBySide: { away: -1 } }), { away: 0, home: 0 }, '负值铔 0、缺段补 0');
  assert.deepEqual(fallbackErrorsFromSnapshot(null), { away: 0, home: 0 }, '空快照安全');
});

test('M2：totalEWithFallback——Σ fielding.e 与兜底相加、两路互斥不双计', () => {
  assert.equal(totalEWithFallback(2, 3), 5);
  assert.equal(totalEWithFallback(0, 1), 1, '纯完整版场次（Σ=0）兜底生效');
  assert.equal(totalEWithFallback(2, 0), 2, '纯球员级（兜底 0）语义不变');
  assert.equal(totalEWithFallback(undefined, undefined), 0, '缺参安全');
});

test('M2：mergePlayerStatsSections——仅带键段参与合并（LiveGame j() 同语义）', () => {
  const target = { batting: { h: 1, ab: 3 }, pitching: {} };
  const merged = mergePlayerStatsSections(target, { batting: { h: 2, rbi: 1 } });
  assert.equal(merged, true);
  assert.deepEqual(target.batting, { h: 2, ab: 3, rbi: 1 }, '目标段现值在前、incoming 覆盖在后');
  assert.deepEqual(target.pitching, {}, 'incoming 缺 pitching 段→目标保留');
  const t2 = { fielding: { po: 1, a: 2, e: 3 } };
  mergePlayerStatsSections(t2, { fielding: {} });
  assert.deepEqual(t2.fielding, { po: 1, a: 2, e: 3 }, '空段不覆盖（防反向清掉完整版守备数据）');
  assert.equal(mergePlayerStatsSections({ batting: {} }, {}), false, '完全不带键→未合并');
});

test('M2：LiveGame 源码门禁——还原播种/保存相加/快照透传/行合并共享实现', () => {
  const lg = read('views/admin/LiveGame.js');
  assert.ok(lg.includes("from '../../utils/quickRecord/liveInterop'"), 'LiveGame 应 import liveInterop 共享层');
  assert.ok(lg.includes('qrFallbackE.value=fallbackErrorsFromSnapshot(e)'), '还原应播种兜底 E（Vl()）');
  assert.ok(lg.includes('totalEWithFallback(zr.value,qrFallbackE.value.home)'), '保存 homeE 应含兜底');
  assert.ok(lg.includes('totalEWithFallback(Kr.value,qrFallbackE.value.away)'), '保存 awayE 应含兜底');
  assert.ok(lg.includes('quickRecordErrorsBySide:{away:qrFallbackE.value.away,home:qrFallbackE.value.home}'), '快照应透传兜底键（pa()）');
  assert.ok(lg.includes('mergePlayerStatsSections(se.stats,_e)'), 'j() 行合并应走共享实现（不再内联复刻）');
});

test('M2：整链路往返——快录 E（球员级＋兜底）经完整版消费/保存再还原不丢（消费真实实现）', () => {
  // 快录：1 球员级（SS→204 e=1）＋1 兜底（守位异常 errorsBySide.home=1）
  const engine = makeEngine();
  assert.equal(playError(engine, 'SS').ok, true);
  for (const row of engine.getState().lineup.home) row.position = 'XX';
  assert.equal(playError(engine, 'SS').ok, true);
  const snap = buildSnapshotPayload(engine, { gameId: 900 });
  // ── 完整版侧（消费 liveInterop 真实实现，同 LiveGame 接线语义）──
  const fallbackE = fallbackErrorsFromSnapshot(snap); // 还原播种
  assert.deepEqual(fallbackE, { away: 0, home: 1 });
  const liveRows = {
    204: { batting: { ab: 0, h: 0 }, pitching: {} }, // 完整版自己的行（无 fielding 键）
    100: { batting: { ab: 1, h: 0 }, pitching: {} }
  };
  for (const [pid, incoming] of Object.entries(snap.playerStatsById)) {
    mergePlayerStatsSections(liveRows[pid] ?? (liveRows[pid] = {}), incoming.stats);
  }
  const sumFielding = Object.values(liveRows).reduce((acc, s) => acc + Number(s.fielding?.e ?? 0), 0);
  const homeE = totalEWithFallback(sumFielding, fallbackE.home);
  const awayE = totalEWithFallback(0, fallbackE.away);
  assert.equal(sumFielding, 1, '球员级 E 已随 fielding.e 合并进完整版行');
  assert.equal(homeE, 2, '1 球员级＋1 兜底＝2（修复前完整版保存后归 1——兜底丢失）');
  assert.equal(awayE, 0);
  // ── 回程：完整版保存的快照（透传键＋换算行）再还原回快录引擎 ──
  const snap2 = {
    ...snap,
    playerStatsById: Object.fromEntries(Object.entries(liveRows).map(([pid, s]) => [
      pid,
      { id: Number(pid), name: '', position: '', teamId: Number(pid) >= 200 ? 2 : 1, stats: s }
    ]))
  };
  const engine2 = makeEngine();
  assert.equal(engine2.restoreFromSnapshot(snap2).ok, true);
  assert.deepEqual(engine2.getView().teamErrors, { away: 0, home: 2 }, '往返后口径一致（球员级 1＋兜底 1，双向不丢）');
});

// ── Minor4（#814 评审）：补测试缺口 ────
// 评审点：无 direction 的 E、兜底路径 undo/redo、缺 e/缺 quickRecordErrorsBySide
// 的旧快照（其余缺口已在 M1/M2/M3 用例覆盖：setup 产物集成、liveInterop 真实
// 实现消费、整链路往返、缺键兼容）。

test('Minor4：无 direction 的 E 直接落球队级兜底（UI 无方向选择路径）', () => {
  const engine = makeEngine();
  assert.equal(engine.startHit().ok, true);
  assert.equal(engine.setResult('E').ok, true, 'E 无 direction 应可落定（不强制方向）');
  assert.equal(engine.confirmPlay().ok, true);
  const st = engine.getState();
  assert.equal(st.errorsBySide.home, 1, '无 direction → 兜底记当前防守侧');
  const eRows = Object.values(st.stats).filter((r) => Number(r?.e) > 0);
  assert.equal(eRows.length, 0, '球员行不承载（两路互斥不双计）');
  assert.deepEqual(engine.getView().teamErrors, { away: 0, home: 1 }, '记分卡口径含兜底');
});

test('Minor4：兜底路径 undo/redo 快照式回滚（与球员级同机制）', () => {
  const engine = makeEngine();
  assert.equal(engine.startHit().ok, true);
  assert.equal(engine.setResult('E').ok, true);
  assert.equal(engine.confirmPlay().ok, true);
  assert.equal(engine.getState().errorsBySide.home, 1);
  assert.equal(engine.undo().ok, true);
  assert.equal(engine.getState().errorsBySide.home ?? 0, 0, 'undo 回滚兜底计数');
  assert.equal(engine.redo().ok, true);
  assert.equal(engine.getState().errorsBySide.home, 1, 'redo 恢复兜底计数');
  // 混合：兜底＋球员级两次打席，undo 一层只回滚最后一层
  assert.equal(playError(engine, 'SS').ok, true); // 球员级：204 e=1
  assert.equal(engine.undo().ok, true);
  assert.equal(engine.getState().stats['2_204_0']?.e ?? 0, 0, 'undo 只回滚球员级层');
  assert.equal(engine.getState().errorsBySide.home, 1, '兜底层不受影响');
  assert.equal(engine.redo().ok, true);
  assert.equal(engine.getState().stats['2_204_0']?.e, 1, 'redo 恢复球员级');
});

test('Minor4：旧版快照兼容——行缺 e 键可继续归责、缺 quickRecordErrorsBySide 兜底重建', () => {
  const engine = makeEngine();
  const snap = {
    gameMode: 'BASEBALL',
    awayLineup: lineup(100),
    homeLineup: lineup(200),
    setupForm: { awayTeamId: 1, homeTeamId: 2 },
    gameState: { inning: 1, isTop: true, outs: 0, balls: 0, strikes: 0, batterIndex: { away: 0, home: 0 } },
    teamsData: { away: { score: 0, innings: [] }, home: { score: 0, innings: [] } },
    playEvents: [],
    eventLog: [],
    // T4 之前的旧版 quickRecordStats：行无 e 键；快照无 quickRecordErrorsBySide 键
    quickRecordStats: {
      '1_100_0': { pa: 1, ab: 1, h: 0, r: 0, rbi: 0 }
    }
  };
  const res = engine.restoreFromSnapshot(snap);
  assert.equal(res.ok, true);
  assert.deepEqual(engine.getState().errorsBySide, { away: 0, home: 0 }, '缺 quickRecordErrorsBySide → 兜底重建为 0');
  assert.deepEqual(engine.getView().teamErrors, { away: 0, home: 0 }, '缺键旧快照不误报');
  // 旧行（无 e 键）再录 E：兼容 Number(undefined)||0 起步，不 NaN
  assert.equal(playError(engine, 'SS').ok, true);
  assert.equal(engine.getState().stats['2_204_0']?.e, 1, '旧行继续归责正常计数');
  assert.deepEqual(engine.getView().teamErrors, { away: 0, home: 1 });
  const dto = buildSaveLiveDto(engine);
  assert.equal(dto.game.homeE, 1, '旧行无 e 键场景 DTO 聚合不 NaN');
});
