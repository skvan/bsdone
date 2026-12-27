// 快速记录·录制核心状态机（#770 task2）。
// 纯前端引擎：单一可序列化状态对象 + 动作方法，零 API 依赖、零 Vue 依赖（node 可直接 import 做冒烟验证）。
// 持久化对接（playEvents/atBatSummary/stats 上送、ER reconstruct 触发）由下一任务完成；
// 本任务把「半局结束事件」挂在 state.halfEvents 供其消费。
//
// ═══ 数据契约（下一任务对接真实数据时以此为准）═══
//
// @typedef {Object} QuickRecordLineupRow —— 打序行（引擎输入；也即 lineup fixture / 未来 API 行的形状）
// @property {number} playerId   正数；本任务 fixture 用 900001+ 占位
// @property {string} name       姓名
// @property {string|number|null} number 背号（可空）
// @property {string} position   守备位置代码（'P'|'C'|'1B'|'2B'|'3B'|'SS'|'LF'|'CF'|'RF'|''）
// @property {number} battingOrder 棒次（1 起；引擎按其升序构建打序数组）
//
// @typedef {Object} QuickRecordConfig —— createQuickRecordEngine 入参
// @property {'BASEBALL'|'SOFTBALL'} gameMode 垒球模式两好球后界外仍累计（对齐 LiveGame Wt() SOFTBALL 分支）
// @property {{away:QuickRecordLineupRow[],home:QuickRecordLineupRow[]}} lineups 两队打序
// @property {{away:number|null,home:number|null}} fieldingPitcherIds 各队投球投手（防御方投手）
// @property {{away:number|null,home:number|null}} teamIds 队伍 id 对照（stats 行键组成部分）
// @property {{away:string,home:string}} [teamNames] 队名（日志用）
// @property {number} [startInning] 起始局（默认 1）
// @property {boolean} [startIsTop] 起始是否上半局（默认 true）
//
// @typedef {Object} QuickRecordPlayEvent —— 打席落定产物（对齐 LiveGame Qr() 的 E 形状；下一任务上送）
// @property {string} id
// @property {number} sequence 半场内递增序号
// @property {number} inning
// @property {'top'|'bottom'} half
// @property {number} batterPlayerId
// @property {string} batterName
// @property {number} batterOrder 棒次（batterIndex+1）
// @property {number|null} pitcherPlayerId 防守方投手
// @property {string|null} pitcherName
// @property {string} resultCode H1/H2/H3/HR/G/F/L/E/SH/SF/FC/DP/OTHER/BB/HBP/IBB/K_SWING/K_LOOKING
// @property {string} resultText
// @property {number} outsBefore
// @property {number} outsAfter
// @property {{1:number|null,2:number|null,3:number|null}} basesBefore 跑者 playerId
// @property {{1:number|null,2:number|null,3:number|null}} basesAfter
// @property {number[]} scoringRunnerIds
// @property {Array<{runnerId:number,name:string,number:string|number|null,fromBase:number}>} scoringRunners
// @property {{away:number,home:number}} scoreDelta
// @property {number} rbi
// @property {number} recordedAt
// @property {{ballsBefore:number,strikesBefore:number,direction:string|null}} options
//
// @typedef {Object} QuickRecordStatRow —— 统计行（键 `${teamId}_${playerId}_${isPitcher?1:0}`，形状对齐 LiveGame Pt()）
// 打击行: { pa,ab,r,h,rbi,bb,ibb,hbp,so,so_swing,so_looking,sf,sh,doubles,triples,hr,gdp,io }
// 投球行: { np,pitchH,pitchR,er,unearnedR,pendingR,pitchBbHp,pitchSo,so_swing,so_looking,pitchHr,pitchBf,
//           pitchBb,pitchIbb,pitchHbp,pitchDoubles,pitchTriples,pitchSh,pitchSf,pitchIo,go,fo,outsRecorded }
//   ※ IP 口径唯一真值是 outsRecorded（出局数）；三分制 ip（0.1=1 出局）只在持久化出口
//     （persistence.js 的 DTO stats 行 / playerStatsById）按 Math.floor(o/3)+(o%3)*0.1 派生，
//     引擎内不维护 ip 双口径（#770 审查 C1）。
import {
  computePlayPreview,
  derivePreview,
  applyPreviewBaseCycle,
  setPreviewRbi,
  ALL_RESULT_CODES
} from './advancement.js';
import * as T from './texts.js';

export const PITCH_KINDS = ['ball', 'strike', 'swing', 'foul', 'hbp', 'ibb'];

// #803 跑者移动原因（runCause 映射；UI 原因按钮与引擎校验共用）。
// #804 修复（评审 Minor 4）：不含 STOLEN_BASE——盗垒一律走盗垒 sheet（含 CS 语义与
// sb/catcherSb 记功），移动选单若出现同名按钮会与盗垒统计口径冲突。
export const MOVE_RUN_CAUSES = ['WILD_PITCH', 'PASSED_BALL', 'ERROR', 'OTHER'];

const MAX_UNDO = 20;

function blankBatterRow() {
  return {
    pa: 0, ab: 0, r: 0, h: 0, rbi: 0, bb: 0, ibb: 0, hbp: 0, so: 0, so_swing: 0, so_looking: 0,
    sf: 0, sh: 0, doubles: 0, triples: 0, hr: 0, gdp: 0, io: 0,
    // T2：盗垒统计（sb/cs 记跑者本人；catcherSb/catcherCs 记守方捕手行，预置 0 防 NaN）
    sb: 0, cs: 0, catcherSb: 0, catcherCs: 0,
    // T4：守备失误（E 归责记守方失误球员行，预置 0 防 NaN）
    e: 0
  };
}

function blankPitcherRow() {
  return {
    np: 0, pitchH: 0, pitchR: 0, er: 0, unearnedR: 0, pendingR: 0,
    pitchBbHp: 0, pitchSo: 0, so_swing: 0, so_looking: 0, pitchHr: 0, pitchBf: 0,
    pitchBb: 0, pitchIbb: 0, pitchHbp: 0, pitchDoubles: 0, pitchTriples: 0,
    pitchSh: 0, pitchSf: 0, pitchIo: 0, go: 0, fo: 0, outsRecorded: 0
  };
}

// playerStatsById（LiveGame kf() 形状：playerId → {id,name,position,teamId,stats:{batting,pitching,fielding}}）
// → 引擎原生统计（键 teamId_playerId_isPitcher）。快照缺 quickRecordStats 时的换算回退：
// 有打击数据的记打击行（_0）、有投球数据的记投球行（_1）——同一投手可两行并存（大谷规则口径）。
function statsFromPlayerStatsById(byId, teamIds) {
  const stats = {};
  for (const [rawId, row] of Object.entries(byId ?? {})) {
    const playerId = Number(row?.id ?? rawId);
    if (!Number.isFinite(playerId) || playerId <= 0) continue;
    const batting = row?.stats?.batting ?? {};
    const pitching = row?.stats?.pitching ?? {};
    // T4：LiveGame kf() 守备形状 fielding:{po,a,e,...}；e>0 也建行（防守备失误丢行）
    const fielding = row?.stats?.fielding ?? {};
    // m1（#78 評審）：自家快照的 e 落 batting.e（引擎出口形状）而此处换算只认 fielding.e——
    // 当前不可达（buildPlayerStatsById 已在 e>0 时补 fielding 段）但快照被完整版裁剪掉
    // fielding 段后会静默归零，batting.e/fielding.e 取大兜底
    const eValue = Math.max(Number(batting.e) || 0, Number(fielding.e) || 0);
    const teamId = Number(row?.teamId) || teamIds?.away || teamIds?.home || null;
    // M3（#814 评审）：e 承载行唯一化——有投球数据落投手行 _1（完整版把投手守备 e 记在投手行，
    // save-live pitcherRow.e 从 _1 行读回，不再被硬编码 e:0 覆盖完整版行）；无投球数据落打击行
    // _0（引擎自身 E 归责同此承载）。e 只落一处，teamErrorsOfState 聚合不双计。
    const hasPitching = ['ip', 'np', 'pitchH', 'pitchSo', 'pitchBf', 'pitchBb', 'er'].some((k) => Number(pitching[k]) > 0);
    const eOnPitcherRow = hasPitching && eValue > 0;
    const hasBatting = ['ab', 'r', 'h', 'rbi', 'bb', 'hbp', 'so', 'sf', 'sh', 'sb', 'cs', 'catcherSb', 'catcherCs']
      .some((k) => Number(batting[k]) > 0)
      || (eValue > 0 && !eOnPitcherRow);
    if (hasBatting) {
      stats[`${teamId}_${playerId}_0`] = {
        pa: Number(batting.pa) || 0, ab: Number(batting.ab) || 0, r: Number(batting.r) || 0,
        h: Number(batting.h) || 0, rbi: Number(batting.rbi) || 0, bb: Number(batting.bb) || 0,
        ibb: Number(batting.ibb) || 0, hbp: Number(batting.hbp) || 0, so: Number(batting.so) || 0,
        so_swing: Number(batting.so_swing) || 0, so_looking: Number(batting.so_looking) || 0,
        sf: Number(batting.sf) || 0, sh: Number(batting.sh) || 0, doubles: Number(batting.doubles) || 0,
        triples: Number(batting.triples) || 0, hr: Number(batting.hr) || 0, gdp: Number(batting.gdp) || 0,
        io: Number(batting.io) || 0, sb: Number(batting.sb) || 0, cs: Number(batting.cs) || 0,
        catcherSb: Number(batting.catcherSb) || 0, catcherCs: Number(batting.catcherCs) || 0,
        e: eOnPitcherRow ? 0 : eValue
      };
    }
    if (hasPitching) {
      // 还原侧逆运算（#770 审查 C1）：LiveGame 投球 ip 为三分制记法（0.1=1 出局、0.2=2 出局、
      // 1.0=3 出局）。浮点直乘 (ip*3) 会失真（0.1*3→0.30000000000000004→round→0；0.2*3→1），
      // 按整数位/十分位拆解逆推才可靠；引擎内只落 outsRecorded 真值，不落 ip。
      const ipVal = Number(pitching.ip) || 0;
      const ipWhole = Math.floor(ipVal);
      const outsRecorded = ipWhole * 3 + Math.min(2, Math.round((ipVal - ipWhole) * 10));
      stats[`${teamId}_${playerId}_1`] = {
        np: Number(pitching.np) || 0, pitchH: Number(pitching.pitchH) || 0,
        pitchR: 0, er: Number(pitching.er) || 0, unearnedR: Number(pitching.unearnedR) || 0,
        pendingR: Number(pitching.pendingR) || 0,
        pitchBbHp: Number(pitching.pitchBbHp) || 0, pitchSo: Number(pitching.pitchSo) || 0,
        so_swing: Number(pitching.so_swing) || 0, so_looking: Number(pitching.so_looking) || 0,
        pitchHr: Number(pitching.pitchHr) || 0, pitchBf: Number(pitching.pitchBf) || 0,
        pitchBb: Number(pitching.pitchBb) || 0, pitchIbb: Number(pitching.pitchIbb) || 0,
        pitchHbp: Number(pitching.pitchHbp) || 0, pitchDoubles: Number(pitching.pitchDoubles) || 0,
        pitchTriples: Number(pitching.pitchTriples) || 0, pitchSh: Number(pitching.pitchSh) || 0,
        pitchSf: Number(pitching.pitchSf) || 0, pitchIo: Number(pitching.pitchIo) || 0,
        go: Number(pitching.go) || 0, fo: Number(pitching.fo) || 0,
        outsRecorded,
        // M3：完整版投手守备 e 的承载行（无投球数据时落打击行 _0，此处恒 0）
        e: eOnPitcherRow ? eValue : 0
      };
    }
  }
  return stats;
}

function orderLineup(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter((r) => r && Number.isFinite(Number(r.playerId)))
    .sort((a, b) => (Number(a.battingOrder) || 99) - (Number(b.battingOrder) || 99));
}

export function createQuickRecordState(config = {}) {
  return {
    version: 1,
    gameMode: config.gameMode === 'SOFTBALL' ? 'SOFTBALL' : 'BASEBALL',
    teamIds: {
      away: config.teamIds?.away ?? null,
      home: config.teamIds?.home ?? null
    },
    teamNames: {
      away: config.teamNames?.away ?? '客队',
      home: config.teamNames?.home ?? '主队'
    },
    lineup: {
      away: orderLineup(config.lineups?.away),
      home: orderLineup(config.lineups?.home)
    },
    fieldingPitcherIds: {
      away: config.fieldingPitcherIds?.away ?? null,
      home: config.fieldingPitcherIds?.home ?? null
    },
    // T3 换人：每槽先发行（换人前冻结——完整版 _r() 口径：只在未冻结时快照一次，
    // 冻结时点在名单数组被覆写之前；null=尚未冻结，未冻结时不参与任何统计口径）
    lineupStarters: { away: null, home: null },
    // T3 换人：每槽换入历史（行数组，battingOrder=null 替补；与 lineupStarters 同步冻结；
    // 持久化出口对齐 Vl() 的 yr() 口径转 id 矩阵）
    slotSubHistory: { away: null, home: null },
    // T3 换人：板凳池（roster-players 灌入 + 被换下者回池标 unavailable；与 lineup 互斥）
    bench: { away: [], home: [] },
    // T3 换人：save-live 台账（GameSaveLiveDTO.SubstitutionPart 十栏；undo 随快照回滚，
    // 回滚后重新换人生成新 uuid，幂等键天然不冲突）
    substitutions: [],
    // T3 换投：登板序（pitcherOrder 依据；播种当前防御投手；restore 由快照私有键还原）
    pitchersUsed: {
      away: config.fieldingPitcherIds?.away != null ? [Number(config.fieldingPitcherIds.away)] : [],
      home: config.fieldingPitcherIds?.home != null ? [Number(config.fieldingPitcherIds.home)] : []
    },
    inning: Math.max(1, Number(config.startInning) || 1),
    isTop: config.startIsTop !== false,
    outs: 0,
    balls: 0,
    strikes: 0,
    bases: { 1: null, 2: null, 3: null },
    batterIndex: { away: 0, home: 0 },
    scores: { away: 0, home: 0 },
    halfRunCount: 0,
    innings: [],
    halfEvents: [],
    eventLog: [],
    playEvents: [],
    atBatSummary: [],
    // T2 盗本垒得分台账（#449 模式）：条目在盗垒动作时捕获归属上下文，
    // 保存/重建前 flush 成独立 playEvent（flushPendingStealRuns）
    pendingStealRuns: [],
    activeAbContext: null,
    pending: null,
    // T4：球队级失误兜底计数（E 落定 direction 找不到对应守位行时，当前防守侧 +1；
    // 与球员行 e 球员级归责两路不重叠，聚合时可安全相加）
    errorsBySide: { away: 0, home: 0 },
    stats: {},
    undoHistory: [],
    redoHistory: [],
    gameEnd: false,
    sequence: 0
  };
}

export function createQuickRecordEngine(config = {}) {
  let state = createQuickRecordState(config);

  const clone = (v) => JSON.parse(JSON.stringify(v));
  const ok = (extra = {}) => ({ ok: true, ...extra });
  const fail = (reason) => ({ ok: false, reason });

  // ── 局面派生 ────────────────────────────────
  const offenseSide = () => (state.isTop ? 'away' : 'home');
  const defenseSide = () => (state.isTop ? 'home' : 'away');
  const offenseTeamName = () => state.teamNames[offenseSide()];

  function findPlayer(playerId) {
    const id = Number(playerId);
    for (const side of ['away', 'home']) {
      const row = state.lineup[side].find((r) => Number(r.playerId) === id);
      if (row) return row;
    }
    return null;
  }

  function teamSideOf(playerId) {
    const id = Number(playerId);
    for (const side of ['away', 'home']) {
      if (state.lineup[side].some((r) => Number(r.playerId) === id)) return side;
    }
    return null;
  }

  const currentBatter = () => {
    const side = offenseSide();
    return state.lineup[side][state.batterIndex[side]] ?? null;
  };

  const batterRunner = () => {
    const b = currentBatter();
    return b ? { playerId: Number(b.playerId), name: b.name, number: b.number ?? null } : null;
  };

  const defensePitcher = () => {
    const id = state.fieldingPitcherIds[defenseSide()];
    return id != null ? findPlayer(id) : null;
  };

  // T2：守方捕手（catcherSb/catcherCs 记功行；守方 lineup 中 position==='C'）
  const defenseCatcher = () => state.lineup[defenseSide()].find((r) => r.position === 'C') ?? null;

  function nextBatterRow() {
    const side = offenseSide();
    const len = state.lineup[side].length;
    if (!len) return null;
    const idx = (state.batterIndex[side] + 1) % len;
    return state.lineup[side][idx] ?? null;
  }

  function advanceBatter() {
    const side = offenseSide();
    const len = state.lineup[side].length;
    if (len) state.batterIndex[side] = (state.batterIndex[side] + 1) % len;
  }

  function pushLog(text) {
    if (text) state.eventLog.push(text);
  }

  // 快照剥离 undo/redo 栈本身（避免快照套快照导致栈断链），恢复时回接当前栈
  function cloneForHistory() {
    const { undoHistory: _u, redoHistory: _r, ...rest } = state;
    return JSON.parse(JSON.stringify(rest));
  }

  function snapshot() {
    state.undoHistory.push(cloneForHistory());
    if (state.undoHistory.length > MAX_UNDO) state.undoHistory.shift();
    state.redoHistory = [];
  }

  function statKey(teamId, playerId, isPitcher) {
    return `${teamId ?? 'unknown'}_${playerId}_${isPitcher ? 1 : 0}`;
  }

  function batterRowFor(playerId) {
    const side = teamSideOf(playerId);
    const key = statKey(side ? state.teamIds[side] : null, playerId, false);
    if (!state.stats[key]) state.stats[key] = blankBatterRow();
    return state.stats[key];
  }

  function pitcherRow() {
    const p = defensePitcher();
    if (!p) return null;
    const key = statKey(state.teamIds[defenseSide()], p.playerId, true);
    if (!state.stats[key]) state.stats[key] = blankPitcherRow();
    return state.stats[key];
  }

  // 打席上下文：首个动作时快照（ ballsBefore/strikesBefore 即打席起算球数）
  function openAbContext() {
    if (state.activeAbContext) return;
    // 打席投手归属由 fieldingPitcherIds 于落定时读取（defensePitcher()），换投只需更新 fieldingPitcherIds
    state.activeAbContext = {
      batterId: Number(currentBatter()?.playerId) || null,
      ballsBefore: state.balls,
      strikesBefore: state.strikes,
      outsBefore: state.outs,
      basesBefore: {
        1: state.bases[1]?.playerId ?? null,
        2: state.bases[2]?.playerId ?? null,
        3: state.bases[3]?.playerId ?? null
      },
      scoreBefore: { away: state.scores.away, home: state.scores.home }
    };
  }

  function addRuns(n) {
    if (!n) return;
    state.scores[offenseSide()] += n;
    state.halfRunCount += n;
  }

  // ── 打席落定（所有结果的收敛点）─────────────────
  function finishPlateAppearance({
    code,
    direction = null,
    runs = [],
    outRunners = [],
    outsAdded = 0,
    basesAfter,
    rbi = null
  }) {
    const batter = batterRunner();
    const ctx = state.activeAbContext;
    const side = offenseSide();
    const pitcher = defensePitcher();
    const bRow = batter ? batterRowFor(batter.playerId) : null;
    const isWalkLike = code === 'BB' || code === 'HBP' || code === 'IBB';
    const isSac = code === 'SH' || code === 'SF';
    const isK = code === 'K_SWING' || code === 'K_LOOKING';
    const effectiveRbi = rbi != null ? Math.max(0, Number(rbi) || 0) : runs.length;

    // ── 打者统计 ──
    if (bRow) {
      bRow.pa += 1;
      // AB 口径：BB/IBB/HBP/SH/SF 不计 AB，其余（含 K/失误/野选/其他）均计
      if (!isWalkLike && !isSac) bRow.ab += 1;
      if (code === 'BB') bRow.bb += 1;
      if (code === 'IBB') { bRow.bb += 1; bRow.ibb += 1; }
      if (code === 'HBP') bRow.hbp += 1;
      if (code === 'SH') bRow.sh += 1;
      if (code === 'SF') bRow.sf += 1;
      if (isK) {
        bRow.so += 1;
        if (code === 'K_SWING') bRow.so_swing += 1;
        else bRow.so_looking += 1;
      }
      if (['H1', 'H2', 'H3', 'HR'].includes(code)) {
        bRow.h += 1;
        if (code === 'H2') bRow.doubles += 1;
        if (code === 'H3') bRow.triples += 1;
        if (code === 'HR') bRow.hr += 1;
      }
      if (code === 'DP') bRow.gdp += 1;
      bRow.rbi += effectiveRbi;
      // 得分者记 R（fromBase 0 = 打者本人）
      for (const r of runs) {
        const row = r.fromBase === 0 ? bRow : batterRowFor(r.runner.playerId);
        row.r += 1;
      }
    }

    // ── 投手统计 ──
    const pRow = pitcherRow();
    if (pRow) {
      pRow.pitchBf += 1;
      if (isK) {
        pRow.pitchSo += 1;
        if (code === 'K_SWING') pRow.so_swing += 1;
        else pRow.so_looking += 1;
      }
      if (code === 'BB') { pRow.pitchBb += 1; pRow.pitchBbHp += 1; }
      if (code === 'IBB') { pRow.pitchBb += 1; pRow.pitchIbb += 1; pRow.pitchBbHp += 1; }
      if (code === 'HBP') { pRow.pitchHbp += 1; pRow.pitchBbHp += 1; }
      if (['H1', 'H2', 'H3', 'HR'].includes(code)) {
        pRow.pitchH += 1;
        if (code === 'H2') pRow.pitchDoubles += 1;
        if (code === 'H3') pRow.pitchTriples += 1;
        if (code === 'HR') pRow.pitchHr += 1;
      }
      if (code === 'SH') pRow.pitchSh += 1;
      if (code === 'SF') pRow.pitchSf += 1;
      if (code === 'G' || code === 'DP') pRow.go += 1;
      if (code === 'F' || code === 'L') pRow.fo += 1;
      // C1：只累计出局数真值；三分制 ip 在持久化出口（persistence.js）按
      // Math.floor(o/3)+(o%3)*0.1 派生 —— 引擎内产出真小数会被 LiveGame/服务器按三分制误读
      // （1 出局→0.333→被解读成 2 出局）。
      pRow.outsRecorded += outsAdded;
    }

    // ── 守备失误归责（T4）──
    // 比照 catcherSb/catcherCs 记功先例：守方 lineup 行由引擎记帐。九方位 direction 与
    // 守位代码（DIRECTIONS）一一对应，归责以落定当下 lineup 为准（换人后守位变动按当前行取人）；
    // direction 缺失或找不到对应守位行（E 流程理论上有方向，防御性兜底）退守球队级计数 errorsBySide。
    if (code === 'E') {
      const fielder = direction
        ? state.lineup[defenseSide()].find((r) => r.position === direction) ?? null
        : null;
      const fielderId = Number(fielder?.playerId);
      const errRow = Number.isFinite(fielderId) && fielderId > 0 ? batterRowFor(fielderId) : null;
      if (errRow) {
        // 兼容旧版快照行无 e 键（restore 后续录时 batterRowFor 不重建已有行）
        errRow.e = (Number(errRow.e) || 0) + 1;
      } else {
        // 兼容旧版快照 state 无 errorsBySide（restore 后 undo 回滚旧结构）
        const ds = defenseSide();
        if (!state.errorsBySide || typeof state.errorsBySide !== 'object') state.errorsBySide = { away: 0, home: 0 };
        state.errorsBySide[ds] = (Number(state.errorsBySide[ds]) || 0) + 1;
      }
    }

    // ── 局面 ──
    state.outs += outsAdded;
    state.bases = {
      1: basesAfter[1] ? { ...basesAfter[1] } : null,
      2: basesAfter[2] ? { ...basesAfter[2] } : null,
      3: basesAfter[3] ? { ...basesAfter[3] } : null
    };
    addRuns(runs.length);

    // ── playEvent / atBatSummary（对齐 LiveGame Qr() 形状）──
    const sequence = ++state.sequence;
    const half = state.isTop ? 'top' : 'bottom';
    const batterOrder = state.batterIndex[side] + 1;
    const id = `qr-${state.inning}-${half}-${batterOrder}-${sequence}`;
    const scoreDelta = {
      away: state.scores.away - (ctx?.scoreBefore?.away ?? state.scores.away),
      home: state.scores.home - (ctx?.scoreBefore?.home ?? state.scores.home)
    };
    const resultTextStr = T.resultText({ code, batter, direction, runs: runs.length });
    const playEvent = {
      id,
      sequence,
      inning: state.inning,
      half,
      batterPlayerId: batter ? Number(batter.playerId) : null,
      batterName: batter?.name ?? null,
      batterOrder,
      pitcherPlayerId: pitcher ? Number(pitcher.playerId) : null,
      pitcherName: pitcher?.name ?? null,
      resultCode: code,
      resultText: resultTextStr,
      outsBefore: ctx?.outsBefore ?? state.outs - outsAdded,
      outsAfter: state.outs,
      basesBefore: ctx?.basesBefore ?? { 1: null, 2: null, 3: null },
      basesAfter: {
        1: state.bases[1]?.playerId ?? null,
        2: state.bases[2]?.playerId ?? null,
        3: state.bases[3]?.playerId ?? null
      },
      scoringRunnerIds: runs.map((r) => Number(r.runner.playerId)),
      scoringRunners: runs.map((r) => ({
        runnerId: Number(r.runner.playerId),
        name: r.runner.name,
        number: r.runner.number ?? null,
        fromBase: r.fromBase
      })),
      scoreDelta,
      rbi: effectiveRbi,
      recordedAt: Date.now(),
      options: {
        ballsBefore: ctx?.ballsBefore ?? 0,
        strikesBefore: ctx?.strikesBefore ?? 0,
        direction: direction ?? null
      }
    };
    state.playEvents.push(playEvent);
    state.atBatSummary.push({
      id,
      inning: state.inning,
      half,
      batterPlayerId: playEvent.batterPlayerId,
      batterName: playEvent.batterName,
      batterOrder,
      pitcherPlayerId: playEvent.pitcherPlayerId,
      pitcherName: playEvent.pitcherName,
      outsBefore: playEvent.outsBefore,
      outsAfter: playEvent.outsAfter,
      ballsBefore: playEvent.options.ballsBefore,
      strikesBefore: playEvent.options.strikesBefore,
      basesBefore: playEvent.basesBefore,
      resultCode: code,
      resultText: resultTextStr,
      rbi: effectiveRbi,
      recordedAt: playEvent.recordedAt
    });
    pushLog(resultTextStr);

    // ── 收尾 ──
    state.balls = 0;
    state.strikes = 0;
    state.activeAbContext = null;
    state.pending = null;
    advanceBatter();
    maybeEndHalf();
  }

  // ── 半局切换（三出局自动换边，产出 halfEnd 事件供下一任务触发 ER reconstruct）──
  function maybeEndHalf() {
    if (state.outs < 3) return;
    const endEvent = {
      type: 'halfEnd',
      inning: state.inning,
      isTop: state.isTop,
      runs: state.halfRunCount,
      offenseTeamId: state.teamIds[offenseSide()],
      atSequence: state.sequence
    };
    state.halfEvents.push(endEvent);
    recordInningsScore();
    state.outs = 0;
    state.balls = 0;
    state.strikes = 0;
    state.bases = { 1: null, 2: null, 3: null };
    state.halfRunCount = 0;
    state.activeAbContext = null;
    if (!state.isTop) state.inning += 1;
    state.isTop = !state.isTop;
    pushLog(T.inningHeader({ inning: state.inning, isTop: state.isTop }));
    pushLog(T.switchSides({ team: offenseTeamName(), nextBatter: nextBatterRow()?.name }));
  }

  function recordInningsScore() {
    const half = state.isTop ? 'top' : 'bottom';
    let entry = state.innings.find((e) => e.inning === state.inning && e.half === half);
    if (!entry) {
      entry = { inning: state.inning, half, runs: 0, away: 0, home: 0 };
      state.innings.push(entry);
    }
    entry.runs = state.halfRunCount;
    entry.away = state.scores.away;
    entry.home = state.scores.home;
  }

  // ── 守卫 ──
  function guardActionable() {
    if (state.gameEnd) return '比赛已结束';
    if (state.pending) return '请先完成当前打席';
    if (!currentBatter()) return '打序为空';
    return null;
  }

  // ══ 公开动作 ══════════════════════════════

  /** 逐球：ball/strike/swing/foul/hbp/ibb。只更新球数＋日志＋投手 np，不产生 playEvent。 */
  function recordBall(kind) {
    const guard = guardActionable();
    if (guard) return fail(guard);
    if (!PITCH_KINDS.includes(kind)) return fail(`未知的投球类型 ${kind}`);
    snapshot();
    openAbContext();
    const pitcher = defensePitcher();

    if (kind !== 'ibb' && pitcherRow()) pitcherRow().np += 1;

    switch (kind) {
      case 'ball': {
        state.balls += 1;
        if (state.balls >= 4) {
          pushLog(T.pitchLine({ pitcher, kind: 'walk', balls: state.balls, strikes: state.strikes }));
          settleWalk('BB');
          return ok({ settled: 'BB' });
        }
        pushLog(T.pitchLine({ pitcher, kind: 'ball', balls: state.balls, strikes: state.strikes }));
        return ok();
      }
      case 'strike':
      case 'swing': {
        state.strikes += 1;
        if (state.strikes >= 3) {
          // 进入三振确认（UI 提供两选项，预设挥空；K 类型在确认时落定）
          state.pending = { type: 'strikeout', lastKind: kind };
          return ok({ phase: 'strikeoutConfirm' });
        }
        pushLog(T.pitchLine({
          pitcher,
          kind: kind === 'swing' ? 'strike_swing' : 'strike_called',
          balls: state.balls,
          strikes: state.strikes
        }));
        return ok();
      }
      case 'foul': {
        // 垒球：两好球后界外仍累计，凑满三好球进三振确认（对齐 LiveGame Wt() SOFTBALL 分支）
        if (state.gameMode === 'SOFTBALL' && state.strikes >= 2) {
          state.strikes += 1;
          pushLog(T.pitchLine({ pitcher, kind: 'foul', balls: state.balls, strikes: state.strikes }));
          state.pending = { type: 'strikeout', lastKind: 'swing' };
          return ok({ phase: 'strikeoutConfirm' });
        }
        if (state.strikes < 2) state.strikes += 1;
        pushLog(T.pitchLine({ pitcher, kind: 'foul', balls: state.balls, strikes: state.strikes }));
        return ok();
      }
      case 'hbp': {
        pushLog(T.pitchLine({ pitcher, kind: 'hit_by_pitch', balls: state.balls, strikes: state.strikes }));
        settleWalk('HBP');
        return ok({ settled: 'HBP' });
      }
      case 'ibb': {
        pushLog(T.pitchLine({ pitcher, kind: 'intentional_walk', balls: state.balls, strikes: state.strikes }));
        settleWalk('IBB');
        return ok({ settled: 'IBB' });
      }
      default:
        return fail(`未知的投球类型 ${kind}`);
    }
  }

  /** 四坏/触身/故意四坏：打者上一垒＋强迫推进链（复用 liveGameForceAdvance 语义） */
  function settleWalk(code) {
    const batter = batterRunner();
    const preview = computePlayPreview({ bases: state.bases, batter, code });
    const derived = derivePreview(preview);
    finishPlateAppearance({
      code,
      direction: null,
      runs: derived.runs,
      outRunners: derived.outRunners,
      outsAdded: derived.outsAdded,
      basesAfter: derived.basesAfter,
      rbi: derived.rbi
    });
  }

  /** 三振确认：kind ∈ 'swing'|'looking'（MVP 预设挥空） */
  function resolveStrikeout(kind) {
    if (state.gameEnd) return fail('比赛已结束');
    if (state.pending?.type !== 'strikeout') return fail('当前没有待确认的三振');
    if (kind !== 'swing' && kind !== 'looking') return fail('三振类型必须是 swing 或 looking');
    // S3：不单独推快照 —— 第三好球进入确认时 recordBall 已推过一帧，落定与确认共用
    // 同一快照层：落定后一次 undo 直接回到第三好球之前，不会出现「撤销一次仍停在
    // 三振确认待确认层」的撤销失灵感。
    const pitcher = defensePitcher();
    pushLog(T.pitchLine({
      pitcher,
      kind: kind === 'swing' ? 'strikeout_swing' : 'strikeout_called',
      balls: state.balls,
      strikes: state.strikes
    }));
    finishPlateAppearance({
      code: kind === 'swing' ? 'K_SWING' : 'K_LOOKING',
      direction: null,
      runs: [],
      outRunners: [],
      outsAdded: 1,
      basesAfter: state.bases,
      rbi: 0
    });
    return ok({ settled: kind === 'swing' ? 'K_SWING' : 'K_LOOKING' });
  }

  /** 进入击出流程（方向 → 结果 → 确认） */
  function startHit() {
    const guard = guardActionable();
    if (guard) return fail(guard);
    snapshot();
    openAbContext();
    state.pending = { type: 'hit', direction: null, code: null, preview: null };
    return ok({ phase: 'direction' });
  }

  /** 记录击出方向（存于待落定上下文，用于 resultText） */
  function setDirection(dir) {
    if (state.gameEnd) return fail('比赛已结束');
    if (state.pending?.type !== 'hit') return fail('当前不在击出流程');
    if (!T.DIRECTIONS.includes(dir)) return fail(`未知方向 ${dir}`);
    snapshot();
    state.pending.direction = dir;
    return ok({ phase: 'result' });
  }

  // ── 局面闸（对齐完整版 LiveGamePitchMenu.vue 口径）───────────
  // SF 需 outs<2 且三垒有人；SH 需 outs<2 且垒上有人；DP 需 outs<2 且一垒有人。
  // 引擎侧同步守卫（防绕过 UI 直接调 setResult），同时修正 DP 空垒误记 gdp。
  function resultGateFail(code) {
    if (code !== 'SF' && code !== 'SH' && code !== 'DP') return null;
    if (state.outs >= 2) {
      if (code === 'SF') return '高飞牺牲打（SF）需出局数＜2 且三垒有人';
      if (code === 'SH') return '牺牲触击（SH）需出局数＜2 且垒上有人';
      return '双杀（DP）需出局数＜2 且一垒有人';
    }
    if (code === 'SF' && !state.bases[3]) return '高飞牺牲打（SF）需三垒有人';
    if (code === 'SH' && !state.bases[1] && !state.bases[2] && !state.bases[3]) return '牺牲触击（SH）需垒上有人';
    if (code === 'DP' && !state.bases[1]) return '双杀（DP）需一垒有人';
    return null;
  }

  /** 选定结果码：计算预推局面供 UI 展示/微调 */
  function setResult(code) {
    if (state.gameEnd) return fail('比赛已结束');
    if (state.pending?.type !== 'hit') return fail('当前不在击出流程');
    if (!ALL_RESULT_CODES.includes(code)) return fail(`未知结果码 ${code}`);
    const gateReason = resultGateFail(code);
    if (gateReason) return fail(gateReason);
    snapshot();
    state.pending.code = code;
    state.pending.preview = computePlayPreview({
      bases: state.bases,
      batter: batterRunner(),
      code,
      direction: state.pending.direction,
      outs: state.outs
    });
    return ok({ phase: 'confirm' });
  }

  /** BaseConfirm 微调：{type:'baseCycle', base} | {type:'rbi', value} */
  function applyPreviewEdit(edit) {
    if (state.gameEnd) return fail('比赛已结束');
    if (state.pending?.type !== 'hit' || !state.pending.preview) return fail('当前没有待确认的预推局面');
    snapshot();
    if (edit?.type === 'baseCycle') {
      applyPreviewBaseCycle(state.pending.preview, edit.base);
    } else if (edit?.type === 'rbi') {
      setPreviewRbi(state.pending.preview, edit.value);
    } else {
      return fail('未知的预推微调类型');
    }
    return ok();
  }

  /** 打席落定（消费待确认预推局面） */
  function confirmPlay(adjustments = null) {
    if (state.gameEnd) return fail('比赛已结束');
    if (state.pending?.type !== 'hit' || !state.pending.preview) return fail('当前没有待确认的预推局面');
    snapshot();
    const preview = state.pending.preview;
    if (adjustments?.rbi != null) setPreviewRbi(preview, adjustments.rbi);
    const derived = derivePreview(preview);
    finishPlateAppearance({
      code: preview.code,
      direction: preview.direction,
      runs: derived.runs,
      outRunners: derived.outRunners,
      outsAdded: derived.outsAdded,
      basesAfter: derived.basesAfter,
      rbi: derived.rbi
    });
    return ok({ settled: preview.code, runs: derived.runs.length });
  }

  /** 下一棒：跳过当前打者不记打席（慎用；UI 需二次确认） */
  function nextBatter() {
    if (state.gameEnd) return fail('比赛已结束');
    if (state.pending) return fail('请先完成当前打席');
    if (!currentBatter()) return fail('打序为空');
    snapshot();
    const batter = currentBatter();
    pushLog(T.nextBatterLine({ batter: { name: batter.name }, next: { name: nextBatterRow()?.name } }));
    state.balls = 0;
    state.strikes = 0;
    state.activeAbContext = null;
    advanceBatter();
    return ok();
  }

  // ── 盗垒（T2）：对齐完整版拖拽路径（LiveGame.js SB L10594 / CS L10494）─────
  // 成功：跑者前进一垒；盗本垒=得分（r+1、台账 origin:NORMAL/runCause:STOLEN_BASE、
  // 保存前 flush 独立 playEvent）；打者行 sb++；守方捕手行 catcherSb++；日志 LgSteal
  // 格式。不产生 playEvent、不动球数；走快照式 undo。
  // 失败（CS）：跑者出局、outs+1；打者行 cs++；守方捕手行 catcherCs++（完整版仅在非
  // 捕手刺杀时记，快速页无守备位选择一律记捕手，差异已确认接受）；日志 LgCs 格式；
  // 垒包变化由下一打席 basesBefore/basesAfter 承载；第三出局走既有半局结束流程。
  // 仅限无进行中打席（activeAbContext 为空）时可用：保证盗本垒得分不会混入下一打席
  // playEvent 的 scoreDelta（ctx.scoreBefore 快照口径），与 UI 入口条件一致。
  // #804 修复（评审 Minor 5）：盗本垒得分需现任投手（无则 fail），同 moveRunner 门禁。
  function stealAttempt({ fromBase, success } = {}) {
    const guard = guardActionable();
    if (guard) return fail(guard);
    if (state.activeAbContext) return fail('请先完成当前打席');
    const base = Number(fromBase);
    if (base !== 1 && base !== 2 && base !== 3) return fail('盗垒起点必须是 1/2/3 垒');
    if (typeof success !== 'boolean') return fail('盗垒结果必须是成功或失败');
    const runner = state.bases[base];
    if (!runner) return fail(`${base} 垒没有跑者`);
    if (base < 3 && state.bases[base + 1]) return fail('目标垒有人，无法盗垒');
    // #804 修复（评审 Minor 5）：盗本垒得分与跑者移动得分同孔——无现任投手时台账
    // responsiblePitcherId 为 null，ER 通道 normalizeScoringRunners 会丢掉该跑者
    // 导致漏分（半局重建 409），先挡下；CS 不写台账不受此限。
    if (base === 3 && success && !defensePitcher()) return fail('请先设置防守投手');
    snapshot();
    const runnerRow = batterRowFor(Number(runner.playerId));
    const catcher = defenseCatcher();
    const catcherRow = catcher ? batterRowFor(Number(catcher.playerId)) : null;
    if (success) {
      runnerRow.sb += 1;
      if (catcherRow) catcherRow.catcherSb += 1;
      if (base === 3) {
        // 盗本垒=得分：完整版 ls(1,{runner,pitcher,origin:"NORMAL",runCause:"STOLEN_BASE"})+r++ 同款
        state.bases[3] = null;
        addRuns(1);
        runnerRow.r += 1;
        const pitcher = defensePitcher();
        const batter = currentBatter();
        state.pendingStealRuns.push({
          runs: 1,
          runnerId: Number(runner.playerId),
          runnerName: runner.name,
          runnerNumber: runner.number ?? null,
          fromBase: 3,
          responsiblePitcherId: pitcher ? Number(pitcher.playerId) : null,
          origin: 'NORMAL',
          runCause: 'STOLEN_BASE',
          // 归属上下文在盗垒时点捕获：半局翻转后 flush 也不会把上半局的分挂到下半局
          inning: state.inning,
          half: state.isTop ? 'top' : 'bottom',
          outs: state.outs,
          basesAfter: {
            1: state.bases[1]?.playerId ?? null,
            2: state.bases[2]?.playerId ?? null,
            3: state.bases[3]?.playerId ?? null
          },
          batterPlayerId: batter ? Number(batter.playerId) : null,
          batterName: batter?.name ?? null,
          pitcherPlayerId: pitcher ? Number(pitcher.playerId) : null,
          pitcherName: pitcher?.name ?? null,
          recordedAt: Date.now()
        });
        pushLog(T.stealLine({ name: runner.name, home: true }));
      } else {
        state.bases[base] = null;
        state.bases[base + 1] = { ...runner };
        pushLog(T.stealLine({ name: runner.name, home: false }));
      }
      return ok({ stolenBase: true, fromBase: base });
    }
    // ── CS：跑者出局（完整版 l.outs++ / batting.cs++ / catcherCs++ / LgCs）──
    state.bases[base] = null;
    state.outs += 1;
    runnerRow.cs += 1;
    if (catcherRow) catcherRow.catcherCs += 1;
    pushLog(T.csLine({
      fielderPos: T.DIR_CN.C,
      runner: { name: runner.name, number: runner.number ?? null },
      from: base,
      to: base + 1,
      outsCum: 1,
      total: state.outs
    }));
    maybeEndHalf();
    return ok({ caughtStealing: true, fromBase: base, outs: state.outs });
  }

  // ── 跑者移动（#803）：与盗垒同窗口（无进行中打席）的跑者调度 ─────
  // to=空垒：跑者移位（前进或回退，目标占用即拒绝）；to='home'：得分——写 pendingStealRuns
  // 台账（同款欄位：origin 按原因映射——PB/ERROR/WP→cause、其余 NORMAL，评审 Major 1：
  // ER 通道只消费 origin 不读 runCause；responsiblePitcherId＝当前防御投手，无现任投手
  // 先挡下（评审 Minor 5）；保存前 flushPendingStealRuns 落独立 MANUAL_RUN playEvent）。
  // 不产生 playEvent、不动球数；走快照式 undo（与 stealAttempt 同级一致性）。
  // 移动不记 sb/cs（盗垒统计专属）；回本垒得分照记 r。
  function moveRunner({ from, to, cause } = {}) {
    const guard = guardActionable();
    if (guard) return fail(guard);
    if (state.activeAbContext) return fail('请先完成当前打席');
    const fromBase = Number(from);
    if (fromBase !== 1 && fromBase !== 2 && fromBase !== 3) return fail('移动起点必须是 1/2/3 垒');
    const runner = state.bases[fromBase];
    if (!runner) return fail(`${fromBase} 垒没有跑者`);
    if (!MOVE_RUN_CAUSES.includes(cause)) return fail(`未知的移动原因 ${cause}`);
    if (to === 'home' || Number(to) === 4) {
      // #804 修复（评审 Minor 5）：无现任投手时台账 responsiblePitcherId 为 null，
      // ER 通道 normalizeScoringRunners 会丢掉该跑者导致漏分（半局重建 409），先挡下
      const pitcher = defensePitcher();
      if (!pitcher) return fail('请先设置防守投手');
      snapshot();
      const runnerRow = batterRowFor(Number(runner.playerId));
      state.bases[fromBase] = null;
      addRuns(1);
      runnerRow.r += 1;
      const batter = currentBatter();
      state.pendingStealRuns.push({
        runs: 1,
        runnerId: Number(runner.playerId),
        runnerName: runner.name,
        runnerNumber: runner.number ?? null,
        fromBase,
        responsiblePitcherId: pitcher ? Number(pitcher.playerId) : null,
        // #804 修复（评审 Major 1）：origin 按原因映射——ER 通道消费 origin：PB 进 PENDING 人审、
        // ERROR 判非自责；WP 落 EARNED（与完整版 EarnedRunReconstructionEngine 口径一致，
        // 仅 ERROR/TIE_BREAK/INTERFERENCE/PASSED_BALL 非自责或挂起）；其余保持 NORMAL
        origin: (cause === 'PASSED_BALL' || cause === 'ERROR' || cause === 'WILD_PITCH') ? cause : 'NORMAL',
        runCause: cause,
        // 归属上下文在移动时点捕获：半局翻转后 flush 也不会把上半局的分挂到下半局
        inning: state.inning,
        half: state.isTop ? 'top' : 'bottom',
        outs: state.outs,
        basesAfter: {
          1: state.bases[1]?.playerId ?? null,
          2: state.bases[2]?.playerId ?? null,
          3: state.bases[3]?.playerId ?? null
        },
        batterPlayerId: batter ? Number(batter.playerId) : null,
        batterName: batter?.name ?? null,
        pitcherPlayerId: pitcher ? Number(pitcher.playerId) : null,
        pitcherName: pitcher?.name ?? null,
        recordedAt: Date.now()
      });
      pushLog(T.runnerMoveLine({ name: runner.name, from: fromBase, to: 4, cause }));
      return ok({ moved: true, fromBase, to: 'home' });
    }
    const toBase = Number(to);
    if (toBase !== 1 && toBase !== 2 && toBase !== 3) return fail('目标必须是 1/2/3 垒或本垒');
    if (toBase === fromBase) return fail('目标垒与起点相同');
    if (state.bases[toBase]) return fail('目标垒位已有跑者');
    snapshot();
    state.bases[fromBase] = null;
    state.bases[toBase] = { ...runner };
    pushLog(T.runnerMoveLine({ name: runner.name, from: fromBase, to: toBase, cause }));
    return ok({ moved: true, fromBase, to: toBase });
  }

  // ── 换人（T3）：棒次口径对齐完整版 #444 定案（PR #469）─────────────
  // 棒次属于「该槽原来的先发」：被换下者保留棒次（battingOrder 不变、排上方），
  // 替补 battingOrder=null（BOX SCORE 首格「-」）靠 listOrder 紧排其下；判据
  // subIn＝记录的先发存在且非当前占用者——没换人时不冻结、不产生台账，
  // 统计行生成与基线逐字一致（No() 槽位循环同款）。
  // 行为要点：原占用者统计行保留（键不变）；替补上场即建空白统计行；
  // 换投（换下者=当前防御投手或该槽守位 P）→ 更新 fieldingPitcherIds、pitchersUsed
  // 追加登板序、新投手统计行另起（outsRecorded 从 0）、原投手行保留；
  // 进攻方被换下者若在垒上由替补继承跑者（对齐完整版 substitutionModeRebindRunner）；
  // 台账十栏（buildSubstitutionEvents 形状，topBottom 为 'top'/'bottom'，
  // transactionId 每笔 uuid 唯一）；被换下者回板凳标 unavailable——#804 再上场放开后
  // 该标记仅保留记录语义（快照通道向下兼容，与 LiveGame 垒球再上场规则
  // liveSubstitutionMode 的差异点：快速页按 issue 诉求不校验再上场限制）。
  // 门禁（#804 拆分）：比赛未结束/无待确认局面；防守队打席中也可换（含换投），
  // 进攻队维持打席间（activeAbContext 非空时仅防守队放行）。
  // 走快照式 undo：lineup/bench/lineupStarters/slotSubHistory/substitutions/pitchersUsed
  // 全部随快照回滚。
  function subTransactionId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    return `qr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function substitute({ team, slot, outPlayerId, inPlayerId } = {}) {
    const guard = guardActionable();
    if (guard) return fail(guard);
    if (team !== 'away' && team !== 'home') return fail('球队必须是 away 或 home');
    // #804 门禁拆分：防守队（与当前半局进攻方相反）打席中也可换（含换投）；进攻队维持打席间
    if (state.activeAbContext && team !== defenseSide()) {
      return fail('打席进行中，进攻方需等打席结束');
    }
    const rows = state.lineup[team];
    const slotIdx = Number(slot) - 1;
    if (!Number.isInteger(slotIdx) || slotIdx < 0 || slotIdx >= rows.length) {
      return fail(`槽位必须在 1-${rows.length} 之间`);
    }
    const occupant = rows[slotIdx];
    if (!occupant) return fail('该槽位没有当前占用者');
    const outId = Number(outPlayerId);
    const inId = Number(inPlayerId);
    if (!Number.isFinite(outId) || outId <= 0) return fail('换下球员无效');
    if (!Number.isFinite(inId) || inId <= 0) return fail('换上球员无效');
    if (Number(occupant.playerId) !== outId) return fail('换下球员必须是该槽位当前占用者');
    if (outId === inId) return fail('换下与换上不能是同一人');
    if (findPlayer(inId)) return fail('换上球员已在场上阵容中');
    const benchRow = state.bench[team].find((r) => Number(r.playerId) === inId);
    if (!benchRow) return fail('换上球员不在板凳池中');
    // #804：再上场放开（按 issue 诉求不设限制）；unavailable 仅保留记录语义
    snapshot();
    // 冻结先发（_r() 口径：仅首次；调用时点在 lineup 数组被覆写之前）。
    // 快照还原可能带回「先发已冻结但历史缺失/不齐」（LiveGame yr 矩阵短于阵容）——
    // 此处兜底补齐槽位，保证 push 不落空
    if (!state.lineupStarters[team] || !Array.isArray(state.slotSubHistory[team])) {
      state.lineupStarters[team] = state.lineupStarters[team] ?? clone(rows);
      state.slotSubHistory[team] = Array.isArray(state.slotSubHistory[team])
        ? state.slotSubHistory[team]
        : rows.map(() => []);
    }
    while (state.slotSubHistory[team].length < rows.length) state.slotSubHistory[team].push([]);
    // 棒次口径：新占用行 battingOrder=null、继承守位；被换下者保留棒次
    const outRow = {
      playerId: outId,
      name: occupant.name,
      number: occupant.number ?? null,
      position: occupant.position ?? '',
      battingOrder: occupant.battingOrder ?? null,
      unavailable: true
    };
    const inRow = {
      playerId: inId,
      name: benchRow.name,
      number: benchRow.number ?? null,
      position: occupant.position ?? '',
      battingOrder: null
    };
    state.lineup[team][slotIdx] = inRow;
    state.slotSubHistory[team][slotIdx].push(clone(inRow));
    // 板凳互斥：换上者出池、换下者回池标 unavailable
    state.bench[team] = state.bench[team].filter((r) => Number(r.playerId) !== inId);
    state.bench[team].push(outRow);
    // 跑者继承（完整版 substitutionModeRebindRunner 同款）：进攻方换人且被换下者在垒上时，
    // 垒包跑者换绑为替补（换防守方不影响跑者）
    for (const b of [1, 2, 3]) {
      const r = state.bases[b];
      if (r && Number(r.playerId) === outId) {
        state.bases[b] = { playerId: inId, name: inRow.name, number: inRow.number ?? null };
      }
    }
    // 替补上场即建空白统计行（懒建同款空行；Eo 欄位序在持久化出口落库）
    batterRowFor(inId);
    // 换投判定：换下者是当前防御投手或该槽守位 P
    const fpId = state.fieldingPitcherIds[team];
    const isPitcherChange = (fpId != null && outId === Number(fpId)) || occupant.position === 'P';
    if (isPitcherChange) {
      state.fieldingPitcherIds[team] = inId;
      if (!state.pitchersUsed[team].some((id) => id === inId)) state.pitchersUsed[team].push(inId);
      const key = statKey(state.teamIds[team], inId, true);
      if (!state.stats[key]) state.stats[key] = blankPitcherRow(); // 新投手行另起，outsRecorded 从 0
    }
    // 台账十栏（buildSubstitutionEvents 形状；changeType 恒 SUBSTITUTION，out≠in 已守卫）
    state.substitutions.push({
      transactionId: subTransactionId(),
      teamId: state.teamIds[team],
      inning: state.inning,
      topBottom: state.isTop ? 'top' : 'bottom',
      changeType: 'SUBSTITUTION',
      slot: slotIdx + 1,
      outPlayerId: outId,
      inPlayerId: inId,
      outPosition: occupant.position || null,
      inPosition: inRow.position || null
    });
    pushLog(T.subLine({
      team: state.teamNames[team],
      slot: slotIdx + 1,
      out: { name: occupant.name, position: occupant.position || '' },
      in: { name: benchRow.name, position: inRow.position || '' }
    }));
    return ok({
      substitution: true,
      slot: slotIdx + 1,
      outPlayerId: outId,
      inPlayerId: inId,
      pitchingChange: isPitcherChange
    });
  }

  /** T3：灌板凳池（页面拉 roster-players 后调用）。环境动作：不推快照、不动 undo/日志。
   *  #770 C（评审 Minor 1）：注入行同步补进撤销/重做栈里的历史状态快照——先做动作 A → 临时加人 →
   *  撤销 A 时，板凳池（含临时球员）不随历史快照回退丢失；行按各历史状态当时的阵容/板凳去重。 */
  function syncBenchPool(side, rows) {
    if (side !== 'away' && side !== 'home') return fail('球队必须是 away 或 home');
    const list = Array.isArray(rows) ? rows : [];
    const added = applyBenchRowsTo(state, side, list);
    for (const hist of [state.undoHistory, state.redoHistory]) {
      for (const past of hist) applyBenchRowsTo(past, side, list);
    }
    return ok({ added, poolSize: state.bench[side].length });
  }

  /** 把板凳行并入指定状态（当前态或历史状态快照）：与阵容互斥、已存在（含 unavailable）不覆盖。 */
  function applyBenchRowsTo(target, side, rows) {
    if (!target || typeof target !== 'object') return 0;
    if (!target.bench || typeof target.bench !== 'object') target.bench = { away: [], home: [] };
    if (!Array.isArray(target.bench[side])) target.bench[side] = [];
    const lineup = Array.isArray(target.lineup?.[side]) ? target.lineup[side] : [];
    const pool = target.bench[side];
    let added = 0;
    for (const r of rows) {
      const id = Number(r?.playerId ?? r?.id);
      if (!Number.isFinite(id) || id <= 0) continue;
      if (lineup.some((row) => Number(row.playerId) === id)) continue; // 与阵容互斥
      if (pool.some((row) => Number(row.playerId) === id)) continue; // 已存在（含 unavailable）不覆盖
      pool.push({
        playerId: id,
        name: r?.name ?? '',
        number: r?.number ?? null,
        position: r?.position ?? '',
        battingOrder: null,
        unavailable: false
      });
      added += 1;
    }
    return added;
  }

  /** T3：换人视图（QrSubSheet 数据源；available=全局门禁，teams[].canSub=#804 按队门禁） */
  function getSubstitutionView() {
    const gameOk = !guardActionable();
    const teamView = (side) => {
      // #804 门禁拆分：防守队打席中可换；进攻队须等打席结束
      const canSub = gameOk && (side === defenseSide() || !state.activeAbContext);
      return {
        side,
        canSub,
        teamId: state.teamIds[side],
        teamName: state.teamNames[side],
        fieldingPitcherId: state.fieldingPitcherIds[side],
        slots: state.lineup[side].map((row, i) => ({
          slot: i + 1,
          playerId: Number(row.playerId),
          name: row.name,
          number: row.number ?? null,
          position: row.position || '',
          battingOrder: row.battingOrder ?? null,
          // 现任防御投手（换投提示用）
          isCurrentPitcher: state.fieldingPitcherIds[side] != null
            && Number(row.playerId) === Number(state.fieldingPitcherIds[side])
        })),
        pool: state.bench[side]
          .filter((r) => !state.lineup[side].some((x) => Number(x.playerId) === Number(r.playerId)))
          .map((r) => ({
            playerId: Number(r.playerId),
            name: r.name,
            number: r.number ?? null,
            position: r.position || ''
          }))
      };
    };
    return {
      available: gameOk,
      gameEnd: state.gameEnd,
      activeAb: !!state.activeAbContext,
      pending: !!state.pending,
      teams: [teamView('away'), teamView('home')]
    };
  }

  // ── #449 flushPendingRunsToPlayEvent 快速页同款：盗本垒台账落独立 playEvent ──
  // 完整版在保存/强制换局前 flush（LiveGame.js flushPendingRunsToPlayEvent）；快速页由
  // persistence.saveGame / reconstructHalfInning 在读 playEvents 前调用。形状逐栏对齐
  // liveGameManualRun.pendingRunsPlayEvent（resultCode:MANUAL_RUN、rbi:0、actualOutsAdded:0、
  // reconstructedOutsAdded:0、basesBefore 全 null、scoreDelta 按 half、manual:true），
  // id 用 qr- 前缀同款。不动日志/统计/undo（非用户动作，不推快照）。
  function flushPendingStealRuns() {
    if (!state.pendingStealRuns.length) return 0;
    let flushed = 0;
    for (const entry of state.pendingStealRuns) {
      const sequence = ++state.sequence;
      state.playEvents.push({
        id: `qr-${entry.inning}-${entry.half}-steal-${sequence}`,
        sequence,
        inning: entry.inning,
        half: entry.half,
        batterPlayerId: entry.batterPlayerId ?? null,
        batterName: entry.batterName ?? null,
        pitcherPlayerId: entry.pitcherPlayerId ?? null,
        pitcherName: entry.pitcherName ?? null,
        resultCode: 'MANUAL_RUN',
        resultText: T.pendingStealRunText({ name: entry.runnerName, cause: entry.runCause }),
        rbi: 0,
        actualOutsAdded: 0,
        reconstructedOutsAdded: 0,
        outsBefore: entry.outs,
        outsAfter: entry.outs,
        basesBefore: { 1: null, 2: null, 3: null },
        basesAfter: { ...entry.basesAfter },
        scoringRunnerIds: [entry.runnerId],
        scoringRunners: [{
          runnerId: entry.runnerId,
          responsiblePitcherId: entry.responsiblePitcherId,
          origin: entry.origin ?? null,
          overrideStatus: null,
          overrideReason: null,
          wouldScoreWithoutMisplay: null,
          runCause: entry.runCause ?? null,
          wouldScoreWithoutError: null,
          rbiCredit: null,
          rbiReason: null
        }],
        scoreDelta: {
          away: entry.half === 'top' ? 1 : 0,
          home: entry.half === 'bottom' ? 1 : 0
        },
        recordedAt: entry.recordedAt,
        manual: true
      });
      flushed += 1;
    }
    state.pendingStealRuns.length = 0;
    return flushed;
  }

  /** 撤销（快照式，上限 20） */
  function undo() {
    if (!state.undoHistory.length) return fail('没有可撤销的操作');
    const redo = state.redoHistory;
    redo.push(cloneForHistory());
    const rest = [...state.undoHistory];
    const snap = rest.pop();
    state = { ...snap, undoHistory: rest, redoHistory: redo };
    return ok();
  }

  /** 重做 */
  function redo() {
    if (!state.redoHistory.length) return fail('没有可重做的操作');
    const undo = state.undoHistory;
    undo.push(cloneForHistory());
    const rest = [...state.redoHistory];
    const snap = rest.pop();
    state = { ...snap, undoHistory: undo, redoHistory: rest };
    return ok();
  }

  // ── 快照还原（#770 task3）：把 pa() 形状的现场快照灌回引擎 ──────────
  // 数据层还原，不改公开动作语义；还原后 confirmPlay 等新动作的 sequence 从快照
  // playEvents 的最大值续接（state.sequence 即最大 sequence，++state.sequence 自动续号）。
  // playEventsComplete===false 时仍可还原（逐棒证据缺证书），由调用方展示「资料可信度」提示。
  function restoreFromSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return fail('快照数据无效');
    const sideRows = (rows) => (Array.isArray(rows) ? rows : [])
      .map((r, i) => ({
        playerId: Number(r?.playerId ?? r?.id),
        name: r?.name ?? '',
        number: r?.number ?? null,
        position: r?.position ?? '',
        battingOrder: Number(r?.battingOrder ?? i + 1)
      }))
      .filter((r) => Number.isFinite(r.playerId) && r.playerId > 0);
    const awayLineup = sideRows(snapshot.awayLineup);
    const homeLineup = sideRows(snapshot.homeLineup);

    // ── T3 换人元数据还原 ──
    // 私有无损通道（rows：quickRecordLineupStarters/quickRecordSlotSubHistory/quickRecordBench）
    // 优先；退回 LiveGame Vl() 消费键（ids：away/homeLineupStarterIds 槽位对齐、
    // away/homeSlotSubHistory id 矩阵、away/homeBench 行、away/homeUnavailablePlayerIds）。
    // 旧快照（无任何换人键）→ subAware=false，走原口径（battingOrder 回退槽序、orderLineup 排序）。
    const benchRaw = {
      away: Array.isArray(snapshot.quickRecordBench?.away)
        ? snapshot.quickRecordBench.away
        : (Array.isArray(snapshot.awayBench) ? snapshot.awayBench : []),
      home: Array.isArray(snapshot.quickRecordBench?.home)
        ? snapshot.quickRecordBench.home
        : (Array.isArray(snapshot.homeBench) ? snapshot.homeBench : [])
    };
    const unavailableIds = {
      away: (Array.isArray(snapshot.awayUnavailablePlayerIds) ? snapshot.awayUnavailablePlayerIds : [])
        .map(Number).filter((n) => Number.isFinite(n) && n > 0),
      home: (Array.isArray(snapshot.homeUnavailablePlayerIds) ? snapshot.homeUnavailablePlayerIds : [])
        .map(Number).filter((n) => Number.isFinite(n) && n > 0)
    };
    const starterIdsRaw = {
      away: Array.isArray(snapshot.quickRecordLineupStarters?.away) && snapshot.quickRecordLineupStarters.away.length
        ? snapshot.quickRecordLineupStarters.away.map((r) => (r && Number(r.playerId)) || null)
        : (Array.isArray(snapshot.awayLineupStarterIds) ? snapshot.awayLineupStarterIds : []),
      home: Array.isArray(snapshot.quickRecordLineupStarters?.home) && snapshot.quickRecordLineupStarters.home.length
        ? snapshot.quickRecordLineupStarters.home.map((r) => (r && Number(r.playerId)) || null)
        : (Array.isArray(snapshot.homeLineupStarterIds) ? snapshot.homeLineupStarterIds : [])
    };
    const rowFromBench = (id) => {
      const n = Number(id);
      if (!Number.isFinite(n) || n <= 0) return null;
      for (const side of ['away', 'home']) {
        const r = benchRaw[side].find((x) => Number(x?.playerId ?? x?.id) === n);
        if (r) return { playerId: n, name: r?.name ?? '', number: r?.number ?? null, position: r?.position ?? '', battingOrder: null };
      }
      return null;
    };
    const rowFromAny = (side, id) => {
      const n = Number(id);
      if (!Number.isFinite(n) || n <= 0) return null;
      const lineupRows = side === 'away' ? awayLineup : homeLineup;
      const r = lineupRows.find((x) => x.playerId === n);
      if (r) return { playerId: n, name: r.name, number: r.number ?? null, position: r.position ?? '', battingOrder: r.battingOrder ?? null };
      return rowFromBench(n);
    };
    const starterRows = { away: null, home: null };
    for (const side of ['away', 'home']) {
      const ids = starterIdsRaw[side];
      if (Array.isArray(ids) && ids.some((v) => v != null)) {
        // 先发行棒次＝槽序（冻结时 lineup 即槽序；第 10~12 槽无记录先发保持 null，不补棒次）
        starterRows[side] = ids.map((v, i) => {
          const r = v == null ? null : rowFromAny(side, v);
          return r ? { ...r, battingOrder: i + 1 } : null;
        });
      }
    }
    const subHistRows = { away: null, home: null };
    for (const side of ['away', 'home']) {
      const raw = Array.isArray(snapshot.quickRecordSlotSubHistory?.[side])
        ? snapshot.quickRecordSlotSubHistory[side]
        : snapshot[`${side}SlotSubHistory`];
      if (Array.isArray(raw) && raw.some((per) => Array.isArray(per) && per.length)) {
        subHistRows[side] = raw.map((per) => (Array.isArray(per) ? per : []).map((item) => {
          if (item && typeof item === 'object') {
            const n = Number(item.playerId ?? item.id);
            return Number.isFinite(n) && n > 0
              ? { playerId: n, name: item.name ?? '', number: item.number ?? null, position: item.position ?? '', battingOrder: item.battingOrder ?? null }
              : null;
          }
          return rowFromAny(side, item);
        }).filter((r) => r != null));
      }
    }
    const subAware = ['away', 'home'].some((side) => starterRows[side] != null || subHistRows[side] != null);
    // slotSubHistory 槽位对齐补齐（LiveGame yr 矩阵可能短于阵容/先发数组；缺槽补空数组）
    const alignSubHist = (hist, len) => {
      const out = hist.slice(0, len);
      while (out.length < len) out.push([]);
      return out;
    };
    if (subAware) {
      for (const side of ['away', 'home']) {
        const len = Math.max(
          starterRows[side]?.length ?? 0,
          (side === 'away' ? awayLineup : homeLineup).length
        );
        if (subHistRows[side]) subHistRows[side] = alignSubHist(subHistRows[side], len);
      }
    }
    // 板凳池还原与 subAware 解耦（#770 C 临时加人）：只要 bench 数据存在就重建——
    // 临时加人（syncBenchPool 注入）后未换人的快照无换人元数据（subAware=false），
    // 若沿用 subAware 门槛会在续录时把板凳（含临时球员）清空；旧快照无任何 bench
    // 键 → benchRaw 恒空 → 行为不变（benchAware=false 不动 benchRows）。
    const benchAware = ['away', 'home'].some((side) => benchRaw[side].length > 0);
    const benchRows = { away: [], home: [] };
    if (benchAware) {
      for (const side of ['away', 'home']) {
        const lineupIds = new Set((side === 'away' ? awayLineup : homeLineup).map((r) => r.playerId));
        benchRows[side] = benchRaw[side]
          .map((r) => {
            const n = Number(r?.playerId ?? r?.id);
            if (!Number.isFinite(n) || n <= 0) return null;
            return {
              playerId: n,
              name: r?.name ?? '',
              number: r?.number ?? null,
              position: r?.position ?? '',
              battingOrder: null,
              unavailable: unavailableIds[side].includes(n)
            };
          })
          .filter((r) => r != null && !lineupIds.has(r.playerId));
      }
    }
    // subAware：快照行序即槽位序（不重排）；被换过槽（占用者≠先发）的行强制 battingOrder=null，
    // 其余行 battingOrder 缺失/非法时回退槽序；非 subAware 保持基线：orderLineup 按 battingOrder 排序
    const lineupFinal = subAware
      ? {
        away: awayLineup.map((r, i) => {
          const starter = starterRows.away?.[i] ?? null;
          const swapped = starter != null && r.playerId !== starter.playerId;
          return { ...r, battingOrder: swapped ? null : (r.battingOrder > 0 ? r.battingOrder : i + 1) };
        }),
        home: homeLineup.map((r, i) => {
          const starter = starterRows.home?.[i] ?? null;
          const swapped = starter != null && r.playerId !== starter.playerId;
          return { ...r, battingOrder: swapped ? null : (r.battingOrder > 0 ? r.battingOrder : i + 1) };
        })
      }
      : { away: orderLineup(awayLineup), home: orderLineup(homeLineup) };

    const gameState = snapshot.gameState ?? {};
    const teamIds = {
      away: Number(snapshot.setupForm?.awayTeamId) || state.teamIds.away,
      home: Number(snapshot.setupForm?.homeTeamId) || state.teamIds.home
    };
    const playEvents = Array.isArray(snapshot.playEvents)
      ? JSON.parse(JSON.stringify(snapshot.playEvents))
      : [];
    const maxSequence = playEvents.reduce((m, e) => Math.max(m, Number(e?.sequence) || 0), 0);

    const runnerRowOf = (playerId) => {
      const id = Number(playerId);
      if (!Number.isFinite(id) || id <= 0) return null;
      for (const rows of [homeLineup, awayLineup]) {
        const row = rows.find((r) => r.playerId === id);
        if (row) return { playerId: row.playerId, name: row.name, number: row.number ?? null };
      }
      return null;
    };
    const runners = gameState.runners ?? {};
    const bases = {
      1: runnerRowOf(runners[1]),
      2: runnerRowOf(runners[2]),
      3: runnerRowOf(runners[3])
    };

    // 统计还原：优先引擎原生 quickRecordStats（无损）；退回 playerStatsById（LiveGame 形状）换算
    let stats = null;
    if (snapshot.quickRecordStats && typeof snapshot.quickRecordStats === 'object') {
      stats = JSON.parse(JSON.stringify(snapshot.quickRecordStats));
    } else if (snapshot.playerStatsById && typeof snapshot.playerStatsById === 'object') {
      stats = statsFromPlayerStatsById(snapshot.playerStatsById, teamIds);
    }

    // LiveGame 快照无 quickRecordInnings：由 teamsData.{side}.innings（每局得分，含当前半局已得分）
    // 反推当前半局之前已完成半局的逐局记录；否则续录换局时逐局数组丢失/错位（覆盖数据库正确值）。
    const toCount = (v) => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? n : 0;
    };
    const inningsFromTeamsData = () => {
      const cur = Math.max(1, Number(gameState.inning) || 1);
      const curIsTop = gameState.isTop !== false;
      const awayInn = Array.isArray(snapshot.teamsData?.away?.innings) ? snapshot.teamsData.away.innings : [];
      const homeInn = Array.isArray(snapshot.teamsData?.home?.innings) ? snapshot.teamsData.home.innings : [];
      // 当前半局之前已完成的半局数（第 1 局上半=1、下半=2，依次交替）
      const doneHalves = curIsTop ? (cur - 1) * 2 : (cur - 1) * 2 + 1;
      const out = [];
      let cumAway = 0;
      let cumHome = 0;
      for (let i = 1; i <= cur; i += 1) {
        if ((i - 1) * 2 + 1 <= doneHalves) {
          const runs = toCount(awayInn[i - 1]);
          cumAway += runs;
          out.push({ inning: i, half: 'top', runs, away: cumAway, home: cumHome });
        }
        if ((i - 1) * 2 + 2 <= doneHalves) {
          const runs = toCount(homeInn[i - 1]);
          cumHome += runs;
          out.push({ inning: i, half: 'bottom', runs, away: cumAway, home: cumHome });
        }
      }
      return out;
    };
    const innings = Array.isArray(snapshot.quickRecordInnings)
      ? JSON.parse(JSON.stringify(snapshot.quickRecordInnings))
      : inningsFromTeamsData();
    const startIsTop = gameState.isTop !== false;
    const offenseSideNow = startIsTop ? 'away' : 'home';
    const scores = {
      away: Number(snapshot.teamsData?.away?.score) || 0,
      home: Number(snapshot.teamsData?.home?.score) || 0
    };
    // 当前半局已得分：总分 − 最近一个已完成半局结算时该队的累计分
    const lastInningsEntry = innings.length ? innings[innings.length - 1] : null;
    const halfRunCount = Math.max(0, scores[offenseSideNow] - (Number(lastInningsEntry?.[offenseSideNow]) || 0));

    state = {
      ...createQuickRecordState({
        gameMode: snapshot.gameMode,
        teamIds,
        teamNames: state.teamNames,
        lineups: { away: awayLineup, home: homeLineup },
        fieldingPitcherIds: {
          away: snapshot.awayFieldingPitcherId ?? null,
          home: snapshot.homeFieldingPitcherId ?? null
        },
        startInning: gameState.inning ?? 1,
        startIsTop
      }),
      lineup: lineupFinal,
      lineupStarters: {
        away: starterRows.away ? clone(starterRows.away) : null,
        home: starterRows.home ? clone(starterRows.home) : null
      },
      slotSubHistory: {
        away: subHistRows.away ? clone(subHistRows.away) : null,
        home: subHistRows.home ? clone(subHistRows.home) : null
      },
      bench: { away: benchRows.away, home: benchRows.home },
      substitutions: Array.isArray(snapshot.quickRecordSubstitutions)
        ? JSON.parse(JSON.stringify(snapshot.quickRecordSubstitutions))
        : [],
      pitchersUsed: {
        away: Array.isArray(snapshot.quickRecordPitchersUsed?.away) && snapshot.quickRecordPitchersUsed.away.length
          ? snapshot.quickRecordPitchersUsed.away.map(Number).filter((n) => Number.isFinite(n) && n > 0)
          : (snapshot.awayFieldingPitcherId != null ? [Number(snapshot.awayFieldingPitcherId)] : []),
        home: Array.isArray(snapshot.quickRecordPitchersUsed?.home) && snapshot.quickRecordPitchersUsed.home.length
          ? snapshot.quickRecordPitchersUsed.home.map(Number).filter((n) => Number.isFinite(n) && n > 0)
          : (snapshot.homeFieldingPitcherId != null ? [Number(snapshot.homeFieldingPitcherId)] : [])
      },
      scores,
      halfRunCount,
      innings,
      // T4：球队级失误兜底计数还原（快照私有键 quickRecordErrorsBySide；球员行 e 走 quickRecordStats 无损通道）
      errorsBySide: {
        away: Math.max(0, Number(snapshot.quickRecordErrorsBySide?.away) || 0),
        home: Math.max(0, Number(snapshot.quickRecordErrorsBySide?.home) || 0)
      },
      outs: Math.min(3, Math.max(0, Number(gameState.outs) || 0)),
      balls: Math.max(0, Number(gameState.balls) || 0),
      strikes: Math.max(0, Number(gameState.strikes) || 0),
      bases,
      batterIndex: {
        away: Math.max(0, Number(gameState.batterIndex?.away) || 0),
        home: Math.max(0, Number(gameState.batterIndex?.home) || 0)
      },
      gameEnd: gameState.isGameEnd === true,
      playEvents,
      sequence: Math.max(maxSequence, Number(snapshot.sequence) || 0),
      atBatSummary: Array.isArray(snapshot.atBatSummaries)
        ? JSON.parse(JSON.stringify(snapshot.atBatSummaries))
        : [],
      activeAbContext: snapshot.activeAbContext
        ? JSON.parse(JSON.stringify(snapshot.activeAbContext))
        : null,
      pending: null,
      stats: stats ?? {},
      halfEvents: Array.isArray(snapshot.halfEvents)
        ? JSON.parse(JSON.stringify(snapshot.halfEvents))
        : [],
      eventLog: Array.isArray(snapshot.eventLog) ? [...snapshot.eventLog] : [],
      // 快照只带 undoHistoryCapped（≤20）；重做栈随还原清零（撤销意图到此为止）
      undoHistory: Array.isArray(snapshot.undoHistoryCapped)
        ? snapshot.undoHistoryCapped.slice(-MAX_UNDO).map((s) => JSON.parse(JSON.stringify(s)))
        : [],
      redoHistory: []
    };
    pushLog(T.snapshotRestoredLine());
    return ok({ playEventsComplete: snapshot.playEventsComplete === true, playEvents: playEvents.length });
  }

  /** 追加一行现场日志（持久化层错误提示用；不产生 undo 步） */
  function appendLog(text) {
    if (text) pushLog(text);
    return ok();
  }

  /** 结束比赛（本任务仅暴露 flag；由外部 UI 触发） */
  function markGameEnd() {
    if (state.gameEnd) return fail('比赛已结束');
    if (state.pending) return fail('请先完成当前打席');
    snapshot();
    state.gameEnd = true;
    pushLog(T.gameEndLine());
    return ok();
  }

  // T4/M3：球队 E 聚合唯一真值（见下方 teamErrorsOfState）
  function teamErrorsOf(side) {
    return teamErrorsOfState(state, side);
  }

  // ── 视图快照（UI 消费；全部为可序列化普通对象）──
  function getView() {
    const offense = offenseSide();
    const defense = defenseSide();
    const batterRow = state.lineup[offense][state.batterIndex[offense]] ?? null;
    const pitcherId = state.fieldingPitcherIds[defense];
    const pitcher = pitcherId != null ? findPlayer(pitcherId) : null;
    let phase = 'pitch';
    if (state.gameEnd) phase = 'gameEnd';
    else if (state.pending?.type === 'strikeout') phase = 'strikeoutConfirm';
    else if (state.pending?.type === 'hit') {
      phase = state.pending.preview ? 'confirm' : (state.pending.direction ? 'result' : 'direction');
    }
    const previewRaw = state.pending?.type === 'hit' ? state.pending.preview : null;
    const preview = previewRaw
      ? {
        code: previewRaw.code,
        direction: previewRaw.direction,
        ...derivePreview(previewRaw),
        batter: batterRunner(),
        fates: clone(previewRaw.fates)
      }
      : null;
    return {
      phase,
      gameMode: state.gameMode,
      // 击出流程已选方向（result 阶段 preview 尚未生成，UI 用它显示已选方向）
      direction: state.pending?.type === 'hit' ? state.pending.direction : null,
      inning: state.inning,
      isTop: state.isTop,
      outs: state.outs,
      balls: state.balls,
      strikes: state.strikes,
      bases: clone(state.bases),
      // T2：进行中打席标志（盗垒入口禁用条件之一；防盗本垒得分混入打席 scoreDelta）
      activeAb: !!state.activeAbContext,
      scores: { ...state.scores },
      teamNames: { ...state.teamNames },
      // T4：各队失误总数（记分卡显示「当前防守侧本场累计 E」用）
      teamErrors: { away: teamErrorsOf('away'), home: teamErrorsOf('home') },
      halfRunCount: state.halfRunCount,
      batter: batterRow
        ? {
          playerId: Number(batterRow.playerId),
          name: batterRow.name,
          number: batterRow.number ?? null,
          order: state.batterIndex[offense] + 1
        }
        : null,
      pitcherName: pitcher?.name ?? null,
      canUndo: state.undoHistory.length > 0,
      canRedo: state.redoHistory.length > 0,
      preview,
      logs: state.eventLog.slice(-6),
      gameEnd: state.gameEnd
    };
  }

  return {
    recordBall,
    resolveStrikeout,
    startHit,
    setDirection,
    setResult,
    applyPreviewEdit,
    confirmPlay,
    nextBatter,
    stealAttempt,
    moveRunner,
    flushPendingStealRuns,
    substitute,
    syncBenchPool,
    getSubstitutionView,
    undo,
    redo,
    markGameEnd,
    appendLog,
    restoreFromSnapshot,
    getView,
    getState: () => state
  };
}

// T4/M3（#814 评审）：球队 E 聚合唯一真值——engine.getView().teamErrors 与
// persistence.buildSaveLiveDto().game.homeE/awayE 共用本函数，两路口径恒一致。
// 此前 engine 遍历 state.stats 全部行、persistence 只遍历 buildStatRows 产出的 rows
// （投手行 e 被出口口径排除），完整版快照换算的投手守备 e 场景出现
// 「记分卡 teamErrors 显示 2 而 saveLive DTO homeE=0」的分裂。
// Σ 该队 stats 全部行 e（引擎自身 E 归责落打击行 _0；完整版快照换算的投手守备 e
// 落投手行 _1，见 statsFromPlayerStatsById 的 eOnPitcherRow 规则，两处同样计入）
// ＋ errorsBySide 兜底（direction 缺失的球队级计数，与球员级两路互斥不双计）。
export function teamErrorsOfState(state, side) {
  const teamId = Number(state?.teamIds?.[side]);
  let total = Math.max(0, Number(state?.errorsBySide?.[side]) || 0);
  for (const [key, row] of Object.entries(state?.stats ?? {})) {
    if (Number(key.split('_')[0]) === teamId) total += Math.max(0, Number(row?.e) || 0);
  }
  return total;
}
