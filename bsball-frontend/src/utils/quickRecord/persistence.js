// 快速记录·持久化对接（#770 task3）。
// 职责：把引擎状态组装成后端两份契约（save-live 统计 + live-snapshot 现场快照），
// 双写、串行化、重试、409 识别，以及半局自责分重建（ER reconstruct）的触发。
// build* 只读引擎状态、零副作用（node 可直接冒烟验证）；save* / reconstruct* 是唯一 I/O 面。
//
// ═══ 快照守门铁律（违反会被后端 409 或静默丢数据，对齐 LiveGame pa()/hs() 与 GameService 校验）═══
// 1) payload.playEvents 键恒在（空数组也带键）
// 2) playEventsComplete 显式布尔——快速记录逐棒可信，恒为 true
// 3) save-live 与 live-snapshot 每次保存双写（防快照比分主张低于库内比分 → snapshot_run_total_regress 409）
// 4) stats 行必须带 playerId（后端静默丢弃空 playerId 行）
// 5) undoHistory 走 undoHistoryCapped（引擎自身上限 20 步）
// 6) save-live 的 stats 行字段名以 LiveGame Eo() 为准逐栏对齐（拼错静默落 NULL）

import { gameApi } from '../../api/business';
import { OfflineQueuedError, isOfflineQueuedError } from '../../api/request';
import { offlineQueue, OFFLINE_ENDPOINT_KEYS } from './offlineQueue';
import { toEarnedRunPlay } from '../../domain/earnedRun/livePlayEvent';
import { outsToInnings } from '../../utils/inningsFormat';
// M3（#814 评审）：E 聚合口径唯一真值在 engine.teamErrorsOfState（记分卡与 saveLive DTO 共用）
import { teamErrorsOfState } from './engine';

// 快照体积软上限：后端硬上限 10MB，超限时先牺牲撤销历史（playEvents 是证据本体，不可截）
const SNAPSHOT_SOFT_LIMIT_BYTES = 9 * 1024 * 1024;
// 保存失败重试间隔（对齐 LiveGame pushLiveSnapshot 的 800ms）
const RETRY_DELAY_MS = 800;

// 同场比赛上一次成功上送的 playEvents 条数：识别「事件变短」（撤销/清零）→
// 自动带 allowEvidenceShrink:true 重推快照（后端对任何变短都要求显式确认，#770 守门）
const lastPushedPlayEventCounts = new Map();

// W3：离线重放成功后的基线推进（离线队列 onRecordSuccess 钩子）——
// live-snapshot 暂存重放成功时，其 playEvents 数已成为服务器现值；不推进的话，
// 重放后的撤销会被 saveGame 判「事件变短」→ 假 409，且该路径无冲突面板裁决入口。
offlineQueue.onRecordSuccess((item) => {
  if (item?.endpointKey !== OFFLINE_ENDPOINT_KEYS.SNAPSHOT) return;
  const gid = Number(item?.gameId);
  // 入队 payload 是 POST body（gameApi.saveLiveSnapshot 的 { snapshotJson, allowEvidenceShrink }）：
  // playEvents 在 snapshotJson 字符串内，需解包后再数条数
  let snap = item?.payload ?? null;
  if (snap && typeof snap.snapshotJson === 'string') {
    try { snap = JSON.parse(snap.snapshotJson); } catch { snap = null; }
  }
  const n = Array.isArray(snap?.playEvents) ? snap.playEvents.length : null;
  if (Number.isFinite(gid) && gid > 0 && n != null) lastPushedPlayEventCounts.set(gid, n);
});

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * 从云端快照恢复引擎后，把快照里的 playEvents 条数播种为本地上送基线。
 * 刷新/隔日重开后 lastPushedPlayEventCounts 原本为空，撤销会被误判为「无意图缩短」，
 * 导致 save-live 已落库而 live-snapshot 被 409 拒收（服务端两份数据不一致）。
 */
export function seedPushedPlayEventCount(gameId, count) {
  const gid = num(gameId);
  const n = Number(count);
  if (Number.isFinite(gid) && gid > 0 && Number.isFinite(n) && n >= 0) {
    lastPushedPlayEventCounts.set(gid, Math.trunc(n));
  }
}

// 终局时间戳口径对齐 hsRun：yyyy-MM-dd HH:mm:ss（UTC）
function nowGameEndTime() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

// ── 逐局得分 ────────────────────────────────
// 引擎 innings（[{inning,half,runs,away,home}]）→ 记分簿每局得分数组（index=局号-1），
// 形状对齐 LiveGame o.home.innings（hsRun 裁尾空后作 homeScoreByInning）
function inningScoreArrays(state) {
  const home = [];
  const away = [];
  for (const e of state.innings ?? []) {
    const idx = num(e.inning, 1) - 1;
    if (idx < 0) continue;
    const side = e.half === 'bottom' ? home : away;
    while (side.length <= idx) side.push(0);
    side[idx] = (side[idx] || 0) + (num(e.runs) || 0);
  }
  return { home, away };
}

// hsRun 口径：从尾裁掉未打（falsy）的局；全空返回 undefined（序列化时键被丢弃）
function trimmedInnings(arr) {
  const out = [...arr];
  while (out.length && !out[out.length - 1]) out.pop();
  return out.length ? out : undefined;
}

// ── stats 行（Eo() 逐栏对齐）────────────────────
// 打击行/投手行同形状分列（同一投手可两行并存，大谷规则口径）。
// pa 用公式重算（Eo 同款）、bbHp=bb+hbp、soSwing/soLooking 映射引擎 snake_case 键。
function battingRow(teamId, row, battingOrder, b, listOrder, fieldingGs = 1) {
  const pa = num(b?.ab) + num(b?.bb) + num(b?.hbp) + num(b?.sf) + num(b?.sh) + num(b?.io);
  return {
    teamId,
    playerId: Number(row.playerId),
    battingOrder,
    listOrder,
    position: row.position || '',
    firstPosition: row.position || '',
    startingPosition: undefined, // Eo 缺省时丢弃
    fieldingGs, // T3：先发＝1、替补＝0（buildStatRows 按 lineupStarters 判定传入；对齐 Eo #566 口径）
    pa,
    ab: num(b?.ab),
    r: num(b?.r),
    h: num(b?.h),
    bbHp: num(b?.bb) + num(b?.hbp),
    sb: num(b?.sb), // T2：从引擎统计读值（盗垒动作记帳），不再硬编码 0
    so: num(b?.so),
    soSwing: num(b?.so_swing),
    soLooking: num(b?.so_looking),
    e: num(b?.e), // T4：从引擎守备记帐读值（E 归责守方失误球员行），不再硬编码 0
    rbi: num(b?.rbi),
    doubles: num(b?.doubles),
    triples: num(b?.triples),
    hr: num(b?.hr),
    insideParkHr: 0,
    gdp: num(b?.gdp),
    sh: num(b?.sh),
    sf: num(b?.sf),
    bb: num(b?.bb),
    ibb: num(b?.ibb),
    hbp: num(b?.hbp),
    io: num(b?.io),
    cs: num(b?.cs), // T2：从引擎统计读值（CS 失败记帳），不再硬编码 0
    isPitcher: 0,
    pitcherOrder: undefined, // 打击行不带（Eo isPitcherRow 分支）
    ip: 0,
    pitchH: 0,
    pitchDoubles: 0,
    pitchTriples: 0,
    pitchBbHp: 0,
    pitchSo: 0,
    pitchHr: 0,
    pitchInsideParkHr: 0,
    pitchSh: 0,
    pitchSf: 0,
    pitchPa: 0,
    pitchBf: 0,
    np: 0,
    pitchBb: 0,
    pitchIbb: 0,
    pitchHbp: 0,
    pitchIo: 0,
    pickoffAttempts: 0,
    go: 0,
    fo: 0,
    gs: 0,
    wp: 0,
    bk: 0,
    po: 0,
    a: 0,
    tc: undefined, // Eo: (po+a+e)||void 0
    defInn: 0,
    dp: 0,
    pb: 0,
    // T2：捕手记功从引擎统计读值（守方 lineup position==='C' 行由引擎记 catcherSb/catcherCs）
    catcherSb: num(b?.catcherSb),
    catcherCs: num(b?.catcherCs)
  };
}

function pitcherRow(teamId, playerId, p, listOrder, pitcherOrder = 1, fieldingGs = 1) {
  return {
    teamId,
    playerId,
    battingOrder: undefined,
    listOrder,
    position: 'P',
    firstPosition: 'P',
    startingPosition: undefined,
    fieldingGs,
    pa: 0,
    ab: 0,
    r: 0,
    h: 0,
    bbHp: 0,
    sb: 0,
    so: 0,
    soSwing: 0,
    soLooking: 0,
    // M3（#814 评审）：完整版快照换算的投手守备 e 落引擎投手行 _1（statsFromPlayerStatsById
    // 的 eOnPitcherRow 规则），此处读回不再被硬编码 0 覆盖完整版行；引擎自身 E 归责落打击行
    // _0（blankPitcherRow 无 e 键 → num(undefined)=0），两场景互不干扰
    e: num(p?.e),
    rbi: 0,
    doubles: 0,
    triples: 0,
    hr: 0,
    insideParkHr: 0,
    gdp: 0,
    sh: 0,
    sf: 0,
    bb: 0,
    ibb: 0,
    hbp: 0,
    io: 0,
    cs: 0,
    isPitcher: 1,
    pitcherOrder, // T3：登板序（pitchersUsed 序位；buildStatRows 传入）
    // C1：三分制 ip（0.1=1/3 局记法）由 outsRecorded 出局数在出口派生 ——
    // 引擎内只维护出局数真值，这里与 LiveGame/服务器的三分制口径对齐
    ip: outsToInnings(num(p?.outsRecorded)),
    pitchH: num(p?.pitchH),
    pitchDoubles: num(p?.pitchDoubles),
    pitchTriples: num(p?.pitchTriples),
    pitchBbHp: num(p?.pitchBb) + num(p?.pitchHbp),
    pitchSo: num(p?.pitchSo),
    pitchHr: num(p?.pitchHr),
    pitchInsideParkHr: 0,
    pitchSh: num(p?.pitchSh),
    pitchSf: num(p?.pitchSf),
    pitchPa: 0,
    pitchBf: num(p?.pitchBf),
    np: num(p?.np),
    pitchBb: num(p?.pitchBb),
    pitchIbb: num(p?.pitchIbb),
    pitchHbp: num(p?.pitchHbp),
    pitchIo: num(p?.pitchIo),
    pickoffAttempts: 0,
    go: num(p?.go),
    fo: num(p?.fo),
    gs: 0,
    wp: 0,
    bk: 0,
    po: 0,
    a: 0,
    tc: undefined,
    defInn: 0,
    dp: 0,
    pb: 0,
    catcherSb: 0,
    catcherCs: 0
  };
}

// Oo() 口径（LiveGame L12195-12208）：打击（ab/r/h/bb/hbp/so/rbi/sb/sf/sh/hr/doubles/triples）
// ＋投球（np/ip/er/pitchSo/pitchH/pickoffAttempts/wp）任一 >0；快速页守备失误已记帐（T4 加 e：
// 只有 e 的行——如先发未打击但守备失误——不得丢行），po/a 恆 0（守备补记走赛后流程），
// ip 以 outsRecorded 出局真值等效参与（不为 0 即有登板）。
function quickOo(batting, pitching) {
  const bs = (k) => num(batting?.[k]);
  const ps = (k) => num(pitching?.[k]);
  return (
    bs('ab') + bs('r') + bs('h') + bs('bb') + bs('hbp') + bs('so') + bs('rbi')
    + bs('sb') + bs('sf') + bs('sh') + bs('hr') + bs('doubles') + bs('triples')
    + bs('e')
    + ps('np') + ps('outsRecorded') + ps('er') + ps('pitchSo') + ps('pitchH')
    + ps('wp') + ps('pickoffAttempts')
  ) > 0;
}

function buildStatRows(state) {
  const rows = [];
  let listOrder = 0;
  for (const side of ['away', 'home']) {
    const teamId = num(state.teamIds?.[side]) || null;
    const lineup = Array.isArray(state.lineup?.[side]) ? state.lineup[side] : [];
    const bench = Array.isArray(state.bench?.[side]) ? state.bench[side] : [];
    const starters = Array.isArray(state.lineupStarters?.[side]) && state.lineupStarters[side].some((r) => r != null)
      ? state.lineupStarters[side]
      : null;
    const subHistory = Array.isArray(state.slotSubHistory?.[side])
      && state.slotSubHistory[side].some((h) => Array.isArray(h) && h.length)
      ? state.slotSubHistory[side]
      : null;
    const subbed = starters != null || subHistory != null;
    const key0 = (pid) => `${teamId ?? 'unknown'}_${pid}_0`;
    const key1 = (pid) => `${teamId ?? 'unknown'}_${pid}_1`;
    // fieldingGs（Eo #566）：先发名单成员（未冻结时＝全体现阵容）＝1；starterFpId＝登板序首位
    const starterIdSet = new Set(
      (starters ?? lineup).map((r) => Number(r?.playerId)).filter((n) => Number.isFinite(n) && n > 0)
    );
    const pitchersUsed = Array.isArray(state.pitchersUsed?.[side])
      ? state.pitchersUsed[side].map(Number).filter((n) => Number.isFinite(n) && n > 0)
      : [];
    const starterFpId = pitchersUsed[0] ?? (Number(state.fieldingPitcherIds?.[side]) || 0);
    const gsOf = (pid) => (starterIdSet.has(Number(pid)) || (starterFpId > 0 && Number(pid) === starterFpId)) ? 1 : 0;

    if (!subbed) {
      // ── 无换人：基线口径逐字一致（打序行 + 单投手行）──
      lineup.forEach((row, i) => {
        const playerId = Number(row?.playerId);
        if (!Number.isFinite(playerId) || playerId <= 0) return;
        const key = key0(playerId);
        rows.push(battingRow(teamId, row, num(row.battingOrder, i + 1), state.stats?.[key], listOrder++, gsOf(playerId)));
      });
    } else {
      // ── 换人分支：No() 槽位循环口径（LiveGame L12294-12330）──
      // 棒次属于「该槽原来的先发」：先发行带棒次排上方；slotSubHistory 替补行 battingOrder=null
      // 紧排其下（keep＝零统计也保留）；当前占用者 subIn（先发≠占用者）时 keep——
      // 没换过的槽 starter===occNow → 只出一行带棒次，与基线逐字同值。bench 行
      // （被换下者/纯板凳）按 Oo 口径并入打击行（battingOrder=null；先发成员 GS=1）。
      const seen = new Set();
      const pushBatting = (row, battingOrder, keep = false) => {
        const playerId = Number(row?.playerId);
        if (!Number.isFinite(playerId) || playerId <= 0 || seen.has(playerId)) return;
        const b = state.stats?.[key0(playerId)];
        if (battingOrder == null && !keep && !quickOo(b, state.stats?.[key1(playerId)])) return;
        seen.add(playerId);
        rows.push(battingRow(teamId, row, battingOrder, b, listOrder++, gsOf(playerId)));
      };
      const loopLen = Math.max(starters.length, lineup.length);
      for (let i = 0; i < loopLen; i++) {
        const starter = starters[i] ?? null;
        const occNow = lineup[i] ?? null;
        const subIn = starter != null && occNow != null && Number(occNow.playerId) !== Number(starter.playerId);
        if (starter) {
          const ord = Number(starter.battingOrder) > 0 ? Number(starter.battingOrder) : i + 1;
          pushBatting(starter, ord);
        }
        for (const hist of subHistory?.[i] ?? []) pushBatting(hist, null, true);
        if (occNow) pushBatting(occNow, null, subIn);
      }
      for (const r of bench) pushBatting(r, null);
    }

    // ── 投手行：登板序（pitchersUsed ∪ 当前 fpId ∪ stats._1 兑底）。
    // 无换人时 pitchersUsed=[fpId]、stats._1 仅现任投手 → 集合与基线同值、pitcherOrder=1 逐字一致──
    const pitcherIds = [];
    for (const id of pitchersUsed) {
      if (!pitcherIds.includes(id)) pitcherIds.push(id);
    }
    const fpId = Number(state.fieldingPitcherIds?.[side]);
    if (Number.isFinite(fpId) && fpId > 0 && !pitcherIds.includes(fpId)) pitcherIds.push(fpId);
    if (Number(teamId) > 0) {
      for (const key of Object.keys(state.stats ?? {})) {
        const parts = key.split('_');
        if (parts[2] !== '1') continue;
        const id = Number(parts[1]);
        if (Number.isFinite(id) && id > 0 && Number(parts[0]) === Number(teamId) && !pitcherIds.includes(id)) {
          pitcherIds.push(id);
        }
      }
    }
    pitcherIds.forEach((id, idx) => {
      rows.push(pitcherRow(teamId, id, state.stats?.[key1(id)], listOrder++, idx + 1, gsOf(id)));
    });
  }
  return rows;
}

// ── save-live DTO ─────────────────────────────
// game 块对齐 hsRun：比分、裁尾逐局、H/E 聚合、status/gameEndTime、inning/topBottom。
export function buildSaveLiveDto(engine, status = 'live') {
  const state = engine.getState();
  const statusFinal = status === 'final' || state.gameEnd === true;
  const { home, away } = inningScoreArrays(state);
  const rows = buildStatRows(state);
  const hitsOf = (side) => rows.reduce(
    (acc, r) => acc + (Number(r.teamId) === Number(state.teamIds?.[side]) && r.isPitcher === 0 ? num(r.h) : 0),
    0
  );
  // T4/M3（#814 评审）：E 聚合口径唯一真值＝engine.teamErrorsOfState（Σ 该队 stats 全部行 e
  // ＋errorsBySide 兜底）——此前本地只遍历 buildStatRows 产出的 rows，投手行 e 被出口口径排除，
  // 完整版投手守备 e 场景出现 teamErrors 显示与 DTO 不一致；现两路共用同一函数恒一致
  const errorsOf = (side) => teamErrorsOfState(state, side);
  const dto = {
    game: {
      homeScore: num(state.scores?.home),
      awayScore: num(state.scores?.away),
      homeScoreByInning: trimmedInnings(home),
      awayScoreByInning: trimmedInnings(away),
      homeH: hitsOf('home'),
      awayH: hitsOf('away'),
      homeE: errorsOf('home'), // T4/M3：口径唯一真值 teamErrorsOfState（与记分卡 teamErrors 恒一致）
      awayE: errorsOf('away'),
      status: statusFinal ? 'final' : 'live',
      gameEndTime: statusFinal ? nowGameEndTime() : undefined,
      inning: num(state.inning, 1),
      topBottom: state.isTop === false ? 'bottom' : 'top'
    },
    stats: rows,
    statsIncludeFieldingAdjustments: false
  };
  // T3：换人台账（GameSaveLiveDTO.SubstitutionPart 十栏）逐笔直传；对齐完整版 hsRun
  // （Array.isArray&&length 才附加）；transactionId 每笔 uuid 唯一（后端幂等键）；
  // 快照还原带回的 substitutions 原样重传，靠 transactionId 幂等去重，不产生重复记录
  const substitutions = Array.isArray(state.substitutions)
    ? state.substitutions.filter((s) => s && s.transactionId != null).map((s) => ({ ...s }))
    : [];
  if (substitutions.length) dto.substitutions = substitutions;
  return dto;
}

// ── 快照 payload（pa() 鍵位对齐）───────────────────
// lineup 行双键（id 供 LiveGame Vl() 消费、playerId 供引擎 restoreFromSnapshot 消费，同值）；
// quickRecordStats/quickRecordInnings/quickRecordLineupStarters/quickRecordSlotSubHistory/
// quickRecordBench/quickRecordSubstitutions/quickRecordPitchersUsed/halfEvents/activeAbContext
// 是快速记录私有的无损还原通道。
function buildPlayerStatsById(state) {
  const byId = {};
  const rowOf = (pid) => {
    for (const side of ['away', 'home']) {
      // T3：被换下者/替补的统计行 name/position 展示信息落 bench（与 lineup 同形状）
      const r = state.lineup?.[side]?.find((x) => Number(x?.playerId) === Number(pid))
        ?? state.bench?.[side]?.find((x) => Number(x?.playerId) === Number(pid));
      if (r) return r;
    }
    return null;
  };
  for (const [key, row] of Object.entries(state.stats ?? {})) {
    const [teamIdStr, pidStr, flag] = key.split('_');
    const playerId = Number(pidStr);
    if (!Number.isFinite(playerId) || playerId <= 0) continue;
    const teamId = Number(teamIdStr);
    const src = rowOf(playerId);
    const entry = byId[playerId] ?? {
      id: playerId,
      name: src?.name ?? null,
      position: src?.position ?? null,
      teamId: Number.isFinite(teamId) && teamId > 0 ? teamId : null,
      stats: { batting: {}, pitching: {} }
    };
    if (flag === '1') {
      // C1：playerStatsById 是 LiveGame kf() 形状的消费通道，pitching.ip 必须是三分制值
      // （由 outsRecorded 出局数派生；快照行里遗留的旧 ip 一并按真值覆盖）
      entry.stats.pitching = { ...row, ip: outsToInnings(num(row?.outsRecorded)) };
      // M3（#814 评审）：完整版把投手守备 e 记在投手行，换算回的 _1 行 e>0 时同样补 emit
      // fielding:{e}——否则 e 只在 pitching 段内，完整版 zr()/Kr() 聚合 Σ fielding.e 收不到，
      // 快照经完整版保存后该投手守备失误丢失（与 _0 行同规则：仅 e>0 才带键，防反向覆盖
      // 完整版自己的守备数据）
      if (num(row?.e) > 0) entry.stats.fielding = { e: num(row.e) };
    } else {
      entry.stats.batting = { ...row };
      // M1（#78 評審）：快照互操作出站通道——e>0 时补 emit fielding:{e}。完整版
      // （LiveGame L8149-8163）只合并行内带 fielding 键的段，不带键时其自身 fielding.e
      // 恒 0 → 完整版保存 homeE/awayE=Σ fielding.e 会把快录刚写入 DB 的失误数抹回 0；
      // 切记仅 e>0 才带 fielding 键：恒带 {e:0} 会反向覆盖完整版自己的守备数据（混合录入场次）
      if (num(row?.e) > 0) entry.stats.fielding = { e: num(row.e) };
    }
    byId[playerId] = entry;
  }
  return byId;
}

function snapshotLineupRows(state, side) {
  const rows = Array.isArray(state.lineup?.[side]) ? state.lineup[side] : [];
  return rows
    .map((r) => ({ r, id: Number(r?.playerId) }))
    .filter(({ id }) => Number.isFinite(id) && id > 0)
    .map(({ r, id }) => ({
      id,
      playerId: id,
      name: r.name ?? '',
      number: r.number ?? null,
      position: r.position ?? '',
      // T3：替补行 battingOrder=null 原样保留（Vl()/No() 不读快照行的棒次；引擎还原消费）
      battingOrder: r?.battingOrder == null ? null : num(r.battingOrder)
    }));
}

// T3：板凳池行（Vl() xl() 消费口径，行不带 unavailable；不可再上场名单走
// away/homeUnavailablePlayerIds 键）
function snapshotBenchRows(state, side) {
  const rows = Array.isArray(state.bench?.[side]) ? state.bench[side] : [];
  return rows
    .map((r) => ({ r, id: Number(r?.playerId) }))
    .filter(({ id }) => Number.isFinite(id) && id > 0)
    .map(({ r, id }) => ({
      id,
      playerId: id,
      name: r.name ?? '',
      number: r.number ?? null,
      position: r.position ?? ''
    }));
}

// T3：先发槽位 ids（12 槽对齐 Vl hr() 口径）：未冻结＝现阵容（基线同值）；
// 冻结＝lineupStarters（无记录先发的槽保持 null，不补棒次）
function starterIdList(state, side) {
  const lineup = Array.isArray(state.lineup?.[side]) ? state.lineup[side] : [];
  const starters = Array.isArray(state.lineupStarters?.[side]) && state.lineupStarters[side].some((r) => r != null)
    ? state.lineupStarters[side]
    : lineup;
  const ids = starters.map((r) => {
    const n = Number(r?.playerId);
    return Number.isFinite(n) && n > 0 ? n : null;
  });
  while (ids.length < 12) ids.push(null);
  return ids;
}

// T3：槽位换入历史 id 矩阵（对齐 Vl yr() 口径）：未冻结＝[]（基线同值）；冻结＝12 槽 id 矩阵
function slotSubIdMatrix(state, side) {
  const hist = Array.isArray(state.slotSubHistory?.[side]) ? state.slotSubHistory[side] : null;
  if (!hist) return [];
  const matrix = [];
  for (let i = 0; i < 12; i++) {
    const per = Array.isArray(hist[i]) ? hist[i] : [];
    matrix.push(per.map((r) => Number(r?.playerId)).filter((n) => Number.isFinite(n) && n > 0));
  }
  return matrix;
}

export function buildSnapshotPayload(engine, extra = {}) {
  const state = engine.getState();
  const { home: homeInnings, away: awayInnings } = inningScoreArrays(state);
  const gameId = num(extra.gameId) || null;
  const clone = (v) => JSON.parse(JSON.stringify(v ?? null));
  const payload = {
    v: 1,
    savedAt: Date.now(),
    gameMode: state.gameMode === 'SOFTBALL' ? 'SOFTBALL' : 'BASEBALL',
    setupForm: {
      homeTeamId: num(state.teamIds?.home) || null,
      awayTeamId: num(state.teamIds?.away) || null,
      venue: extra.venue ?? ''
    },
    gameId,
    gameStarted: true,
    homeLineup: snapshotLineupRows(state, 'home'),
    awayLineup: snapshotLineupRows(state, 'away'),
    // T3：板凳池恒写（换人行/被换下者行；#770 输入式临时加人后无换人也可非空）——
    // 空数组仅表示当前无板凳行，不再表示「无换人」（旧注释「无换人时恒 []」随临时加人失效）
    homeBench: snapshotBenchRows(state, 'home'),
    awayBench: snapshotBenchRows(state, 'away'),
    awayFieldingPitcherId: num(state.fieldingPitcherIds?.away) || null,
    homeFieldingPitcherId: num(state.fieldingPitcherIds?.home) || null,
    // T3：先发投手 = 登板序首位（换过投也不丢）；未换投 = 当前防御投手（基线同值）
    awayStarterFpId: num(state.pitchersUsed?.away?.[0]) || num(state.fieldingPitcherIds?.away) || null,
    homeStarterFpId: num(state.pitchersUsed?.home?.[0]) || num(state.fieldingPitcherIds?.home) || null,
    fieldingPositionsBaseline: true, // 布尔 trusted 标记（Vl() 消费口径），守位来自打序行
    awayFieldingPitcherRow: null,
    homeFieldingPitcherRow: null,
    awayLastDhAddedFromPoolId: null,
    homeLastDhAddedFromPoolId: null,
    // T3：换下不可再上场名单（Vl Ie/I 消费口径）
    awayUnavailablePlayerIds: (Array.isArray(state.bench?.away) ? state.bench.away : [])
      .filter((r) => r?.unavailable === true && Number.isFinite(Number(r.playerId)))
      .map((r) => Number(r.playerId)),
    homeUnavailablePlayerIds: (Array.isArray(state.bench?.home) ? state.bench.home : [])
      .filter((r) => r?.unavailable === true && Number.isFinite(Number(r.playerId)))
      .map((r) => Number(r.playerId)),
    // T3：先发槽位 ids / 槽位换入历史真实化（未冻结/未换人时与基线同值）
    awayLineupStarterIds: starterIdList(state, 'away'),
    homeLineupStarterIds: starterIdList(state, 'home'),
    awaySlotSubHistory: slotSubIdMatrix(state, 'away'),
    homeSlotSubHistory: slotSubIdMatrix(state, 'home'),
    teamsData: {
      away: { score: num(state.scores?.away), innings: awayInnings },
      home: { score: num(state.scores?.home), innings: homeInnings }
    },
    eventLog: [...(state.eventLog ?? [])],
    atBatSummaries: clone(state.atBatSummary ?? []),
    // 铁律 1/2：playEvents 键恒在；快速记录逐棒可信 → playEventsComplete 显式 true
    playEvents: clone(state.playEvents ?? []),
    playEventsComplete: true,
    playerStatsIncludeFieldingAdjustments: false,
    playerStatsById: buildPlayerStatsById(state),
    spraySentRids: [],
    // 铁律 5：撤销历史走 capped（引擎自身 ≤20）；重做栈随快照带出
    undoHistoryCapped: clone(state.undoHistory ?? []),
    redoHistory: clone(state.redoHistory ?? []),
    quickRecordStats: clone(state.stats ?? {}),
    quickRecordInnings: clone(state.innings ?? []),
    // T3：换人元数据私有无损通道（rows 形状；LiveGame 忽略未知键；引擎 restore 优先消费）
    quickRecordLineupStarters: {
      away: state.lineupStarters?.away ? clone(state.lineupStarters.away) : null,
      home: state.lineupStarters?.home ? clone(state.lineupStarters.home) : null
    },
    quickRecordSlotSubHistory: {
      away: state.slotSubHistory?.away ? clone(state.slotSubHistory.away) : null,
      home: state.slotSubHistory?.home ? clone(state.slotSubHistory.home) : null
    },
    quickRecordBench: {
      away: clone(state.bench?.away ?? []),
      home: clone(state.bench?.home ?? [])
    },
    quickRecordSubstitutions: clone(state.substitutions ?? []),
    quickRecordPitchersUsed: {
      away: [...(Array.isArray(state.pitchersUsed?.away) ? state.pitchersUsed.away : [])],
      home: [...(Array.isArray(state.pitchersUsed?.home) ? state.pitchersUsed.home : [])]
    },
    // T4：球队级失误兜底计数私有无损通道（球员行 e 走 quickRecordStats；LiveGame 忽略未知键）
    quickRecordErrorsBySide: {
      away: num(state.errorsBySide?.away),
      home: num(state.errorsBySide?.home)
    },
    halfEvents: clone(state.halfEvents ?? []),
    activeAbContext: state.activeAbContext ? clone(state.activeAbContext) : null,
    sequence: num(state.sequence),
    gameState: {
      inning: num(state.inning, 1),
      isTop: state.isTop !== false,
      outs: num(state.outs),
      halfInningOuts: [],
      balls: num(state.balls),
      strikes: num(state.strikes),
      batterIndex: {
        away: num(state.batterIndex?.away),
        home: num(state.batterIndex?.home)
      },
      runners: {
        1: num(state.bases?.[1]?.playerId) || null,
        2: num(state.bases?.[2]?.playerId) || null,
        3: num(state.bases?.[3]?.playerId) || null
      },
      flow: null,
      isGameEnd: state.gameEnd === true,
      hasPitchThisAB: false,
      needNextBatter: false,
      mvp: null,
      svp: null,
      playOut: null
    }
  };
  // extra.overrides 允许调用方覆盖个别键位（如 gameStarted）；浅覆盖
  return { ...payload, ...(extra.overrides ?? {}) };
}

// S1：字节估算 —— json.length 在 CJK（多字节 UTF-8）下严重低估（可达 ~3×），
// 9MB 软上限会失效（实际可到 ~27MB，后端 10MB 守门形同虚设）。
// 优先 Blob（浏览器/新版 node 皆可用，精确 UTF-8 字节）；不可用时按 3 字节/字符粗估。
function byteLengthOf(json) {
  if (typeof Blob !== 'undefined') {
    try {
      return new Blob([json]).size;
    } catch {
      // 极端环境 Blob 构造失败 → 粗估回退
    }
  }
  return json.length * 3;
}

// 序列化后超软上限：截断撤销/重做历史再序列化（唯一可牺牲块）
export function serializeSnapshot(payload) {
  const json = JSON.stringify(payload);
  if (byteLengthOf(json) <= SNAPSHOT_SOFT_LIMIT_BYTES) return json;
  return JSON.stringify({ ...payload, undoHistoryCapped: [], redoHistory: [] });
}

// ── 保存链（对齐 LiveGame liveSaveChain）────────────────
let saveChain = Promise.resolve();

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// 对齐 pushLiveSnapshot 重试语义：4xx 里只有 429（限流）/401（会话重登）值得重试；
// 409 守门/400/403 校验权限重试只会再撞一次；无业务码（网络异常/5xx）一律重试。
// 离线暂存（#770 task5）不重试：请求已被队列收编，800ms 后重发只会再入队一次（覆盖同键无意义）。
function isRetryable(e) {
  if (isOfflineQueuedError(e)) return false;
  const code = Number(e?.apiCode);
  if (!Number.isFinite(code)) return true;
  if (code === 429 || code === 401) return true;
  return !(code >= 400 && code < 500);
}

// 409 冲突挂 messageKey 后原样上抛（完整冲突 UI 在 #770 task5；此处保证错误可辨识）
function markFailure(e, label) {
  if (Number(e?.apiCode) === 409) {
    e.messageKey = 'admin.quickRecord.saveConflict';
  }
  console.error(`[quickRecord] ${label} failed`, e?.message ?? e, e?.apiCode ?? '');
  return e;
}

async function postWithRetry(send, label) {
  try {
    return await send();
  } catch (e) {
    if (!isRetryable(e)) throw markFailure(e, label);
    await delay(RETRY_DELAY_MS);
    try {
      return await send();
    } catch (e2) {
      throw markFailure(e2, label);
    }
  }
}

/**
 * 保存：save-live 与 live-snapshot 双写（铁律 3），链式串行防并发乱序，
 * 失败重试一次；事件变短（撤销）自动带 allowEvidenceShrink:true 重推快照。
 * 离线降级（#770 task5）：网络失败时两支都由 request 层入队后抛 OfflineQueuedError ——
 * 双写保持齐套（一支被暂存时另一支也照发入队），本函数最终抛 OfflineQueuedError，
 * 页面徽章显示「已离线暂存」；lastPushedPlayEventCounts 只在真实成功后推进，
 * 避免把从未上送的事件数当作基线（影响下次 allowEvidenceShrink 判断）。
 * 真实双写成功后丢弃队列中过期的合并类暂存（旧全量 payload 重放反而会触发比分回退 409）。
 * @param {object} engine createQuickRecordEngine 实例
 * @param {{status?: 'live'|'final', gameId?: number|string}} options gameId 必填（快照 gameId 键）
 * @returns {Promise<{ok: boolean, status: string, allowEvidenceShrink: boolean}>}
 */
export function saveGame(engine, { status = 'live', gameId = null } = {}) {
  const gid = num(gameId);
  if (!gid) return Promise.reject(new Error('saveGame requires gameId'));
  // T2：盗本垒得分在保存前 flush 成独立 playEvent（#449 flushPendingRunsToPlayEvent 同款，
  // 逐栏对齐 liveGameManualRun.pendingRunsPlayEvent）。必须在 buildSaveLiveDto/buildSnapshotPayload
  // 与 eventCount 读取之前，保证 save-live 与 live-snapshot 双写齐套、事件计数含 flush 事件。
  engine.flushPendingStealRuns?.();
  const dto = buildSaveLiveDto(engine, status);
  const snapshotJson = serializeSnapshot(buildSnapshotPayload(engine, { gameId: gid }));
  const eventCount = (engine.getState()?.playEvents ?? []).length;
  const lastCount = lastPushedPlayEventCounts.get(gid);
  const allowEvidenceShrink = lastCount != null && eventCount < lastCount;
  const run = async () => {
    let queuedOffline = false;
    try {
      await postWithRetry(() => gameApi.saveLive(gid, dto), 'save-live');
    } catch (e) {
      if (!isOfflineQueuedError(e)) throw markFailure(e, 'save-live');
      queuedOffline = true;
    }
    if (!queuedOffline) {
      try {
        await postWithRetry(() => gameApi.saveLiveSnapshot(gid, snapshotJson, allowEvidenceShrink), 'live-snapshot');
      } catch (e) {
        if (!isOfflineQueuedError(e)) throw markFailure(e, 'live-snapshot');
        // 网络中途断：save-live 已成功，快照被暂存 —— 仍按离线暂存上报，恢复后由重放补齐
        queuedOffline = true;
      }
    } else {
      // save-live 已被暂存：快照照发一次（离线时同样入队），保证双写在队列里齐套，
      // 恢复后重放顺序 save-live → live-snapshot 完整重演
      try {
        await gameApi.saveLiveSnapshot(gid, snapshotJson, allowEvidenceShrink);
      } catch (e) {
        if (!isOfflineQueuedError(e)) throw markFailure(e, 'live-snapshot');
      }
    }
    if (queuedOffline) {
      throw new OfflineQueuedError('已离线暂存：save-live + live-snapshot');
    }
    lastPushedPlayEventCounts.set(gid, eventCount);
    // 真实成功即为本场比赛最新的全量状态：丢弃队列里「本场」过期的 save-live/live-snapshot 暂存
    // （恢复联网后重放旧 payload 只会撞比分回退 409；W1①：按 gameId 作用域，不误伤他场暂存）；
    // reconstruct 定案证据不动
    void offlineQueue.discardMerged(gid).catch(() => {});
    return { ok: true, status, allowEvidenceShrink };
  };
  const task = saveChain.then(run, run);
  saveChain = task.then(() => {}, () => {});
  return task;
}

/**
 * 半局自责分重建（ER reconstruct）：把该半局 playEvents 归一化为 EarnedRunPlay 上送，
 * halfComplete:true 定案、officialRuns 用本地总比分当守门证人（对齐 syncEarnedRunHalfInning）。
 * 失败不阻塞录制：返回 {ok:false,messageKey}，由调用方记 eventLog/提示。
 */
export async function reconstructHalfInning(gameId, engine, halfEvent) {
  const gid = num(gameId);
  if (!gid || !halfEvent) return { ok: false, reason: 'reconstructHalfInning requires gameId and halfEvent' };
  const state = engine.getState();
  // T2：定案重建前 flush 盗本垒台账——防 ER 输入漏分导致 officialRuns＞判定数 409
  engine.flushPendingStealRuns?.();
  const half = halfEvent.isTop === false ? 'bottom' : 'top';
  const plays = (state.playEvents ?? [])
    .filter((e) => num(e.inning, 0) === num(halfEvent.inning, -1) && e.half === half)
    .map((e) => toEarnedRunPlay(e));
  if (!plays.length) return { ok: true, skipped: true };
  const body = {
    inning: num(halfEvent.inning, 1),
    half,
    plays,
    halfComplete: true,
    officialRuns: num(state.scores?.home) + num(state.scores?.away)
  };
  try {
    await gameApi.reconstructEarnedRuns(gid, body);
    return { ok: true, plays: plays.length };
  } catch (e) {
    // 离线时请求已入队（不丢证据），返回带 queuedOffline 标记供页面记「已离线暂存」日志
    if (isOfflineQueuedError(e)) {
      return { ok: false, queuedOffline: true, reason: e?.message ?? String(e), messageKey: 'admin.quickRecord.queuedOffline' };
    }
    console.error('[quickRecord] ER reconstruct failed', body.inning, half, e?.message ?? e);
    return { ok: false, reason: e?.message ?? String(e), messageKey: 'admin.quickRecord.erReconstructFailed' };
  }
}
