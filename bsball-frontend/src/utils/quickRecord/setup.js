// 快速记录·赛前设置流（#770 task4）。
// 职责：把「无快照」的赛前准备从占位卡升级为三步设置流（主队名单 → 客队名单 → 确认开赛）的
// 全部纯逻辑：背号解析/去重、两侧输入建档驱动（可注入 I/O，node 可直接冒烟）、
// 秩序册名单合并提交（受限赛事门①前置）、lineup-snapshot 门① payload 组装。
// 组件（QrSetupFlow.vue 及子组件）只做编排与展示，规则全部落在本文件。
//
// ═══ 后端契约（已按代码核对，2026-12）═══
// 1) POST /api/game/{gameId}/quick-temp-player 传 {teamId, number[, name]}（Issue #873：快速记录临时球员，
//    标记 quick_record_temp=true 不进入球队名册，保留该场比赛数据；姓名空白 → name 置 null；
//    展示回落「#号码」）→ Result.ok(Map.of("id", …))，前端 post() 解包后 id 在 res.data.id。
//    守卫：ResourceGuard.assertCanRecordGame（私人比赛=归属队负责人/管理员）＋球队须为本场主客队；
//    正式赛事另保留 assertCanCreateUnclaimedPlayer（受限身份仅可为本队建档）；业务码 403。
// 2) PUT /api/event/{eventId}/teams/{teamId}/roster（eventRegistrationApi.submitRoster）：
//    EventRegistrationService.submitRoster 全量替换名单 → 必须先并上既有名单再提交，
//    否则会清掉球队已报球员；守卫 assertCanManageTeam（403）＋登记需已确认（400）。
// 3) POST /api/game/{id}/lineup-snapshot（门①，EventRegistrationService.assertLineupSnapshotInRoster）：
//    受限赛事校验 {side}Lineup/{side}Bench 行 id 与 {side}FieldingPitcherId/{side}LastDhAddedFromPoolId
//    均 ∈ 该队已提交报名名单；违规 400（「不在本赛事秩序册名单中」）。
// 4) payload 形状对齐 LiveGameLineupBoard.startEntry()（v:1 + gameStarted:true + gameState/teamsData），
//    行 {id, name, number, teamId, position, stats, startingPosition}，守位码沿用 lineupBoardRules。

import { emptyStats } from '../lineupBoardRules.js';

// 「預填 1-9」一鍵模板（客隊快速建檔默认打序 = 背号输入顺序）
export const PREFILL_NUMBERS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

// 打序行数上限：对齐 useLineupBoard 的 absMax（读保真口径；超出由解析阶段拒绝）
export function maxLineupRows(gameMode) {
  return gameMode === 'SOFTBALL' ? 11 : 12;
}

// 棒球 9 棒 / 垒球 10 棒（baseCount，仅用于提示文案与校验下限）
export function baseLineupCount(gameMode) {
  return gameMode === 'SOFTBALL' ? 10 : 9;
}

// 先发守位归一（对齐 gamePlayerStat.normalizeFieldingPosition：DH/PH/EP 非守位 → 空）
const NON_FIELD_CODES = new Set(['DH', 'PH', 'EP']);

function normalizeFieldingPosition(code) {
  const c = String(code ?? '').trim().toUpperCase();
  return c && !NON_FIELD_CODES.has(c) ? c : '';
}

// 球员展示名：有姓名用姓名；无姓名回落「#号码」（PlayerService.create 空白姓名置 null 的系统口径）；
// 号码也无 → 「#id」兜底（门① 错误文案同口径 playerDisplayName）。展示名兜底属纯字符串规则（无
// i18n 依赖），组件层直接复用。
export function playerDisplayText(row) {
  const name = String(row?.name ?? '').trim();
  if (name) return name;
  if (row?.number != null && String(row.number) !== '') return `#${row.number}`;
  return `#${row?.id ?? ''}`;
}

// ── 背号解析 ────────────────────────────────
// 全角数字归一（手机贴 上常见）；每行一条；0-3 位纯数字视为有效背号（后端 normalizeNumber 仅 trim，
// 保留「07」原样）。dedup 以归一后的背号字符串为准。每行可带姓名：「背号 姓名」（空格分隔，
// 姓名可空；仅背号行完全兼容旧行为）。归一规则导出共享（#770 C 换人浮层临时加人同口径）。
export function normalizeDigitInput(line) {
  return line.replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0)).trim();
}

/**
 * textarea 行解析（每行「背号 姓名」；姓名可空）。
 * @returns {{entries:{number:string,name:string}[], numbers:string[], duplicates:string[],
 *            invalid:{line:string,lineNo:number}[]}}
 *   entries 去重后按输入顺序（同号重复时取首个，姓名不覆盖）；numbers 派生列表（兼容旧消费方）；
 *   invalid 保留原样并带 1 起始行号供行级提示。
 */
export function parseNumberLines(text, { max = 12 } = {}) {
  const entries = [];
  const seen = new Set();
  const duplicates = [];
  const invalid = [];
  const lines = String(text ?? '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = normalizeDigitInput(lines[i]);
    if (!line) continue;
    const m = /^(\d{1,3})(?:\s+(\S.*))?$/.exec(line);
    if (!m) {
      invalid.push({ line, lineNo: i + 1 });
      continue;
    }
    const [, number, rawName] = m;
    if (seen.has(number)) {
      if (!duplicates.includes(number)) duplicates.push(number);
      continue;
    }
    seen.add(number);
    // 姓名段：背号后首个空白起整段（内部空格保留为单空格；空段视为无姓名）
    const name = (rawName ?? '').replace(/\s+/g, ' ').trim();
    entries.push({ number, name });
  }
  if (entries.length > max) entries.length = max;
  return { entries, numbers: entries.map((e) => e.number), duplicates, invalid };
}

// 错误分类：代建守卫 403 / 门① 名单校验 400（含「秩序册」文案的兜底识别）
export function isForbiddenError(e) {
  return Number(e?.apiCode) === 403;
}

export function isRosterGateError(e) {
  const msg = String(e?.message ?? '');
  return Number(e?.apiCode) === 400 && (msg.includes('秩序册') || msg.includes('名单'));
}

// ── 两侧输入建档（客队号码模式 / 主队输入模式共用）────────────────
/**
 * 逐条 POST player/create（注入 createPlayer 便于 node 冒烟/组件重试）。
 * payload：name 非空才携带 name 键（仅背号行与旧形状 {teamId,number} 逐字一致）。
 * 首个 403 即停（后续只会再撞守卫）；单条失败不阻塞其余，失败清单交组件做重试。
 * @param {{teamId:number, entries:{number:string,name:string}[], createPlayer:(data)=>Promise}} input
 * @returns {Promise<{created:{number:string,name:string,playerId:number}[], failures:{number:string,name:string,message:string,forbidden:boolean}[], forbidden:boolean}>}
 */
export async function createPlayersByNumbers({ teamId, entries, createPlayer }) {
  const created = [];
  const failures = [];
  let forbidden = false;
  for (const entry of entries) {
    const number = entry?.number;
    const name = String(entry?.name ?? '').trim();
    const payload = name ? { teamId, number, name } : { teamId, number };
    if (forbidden) {
      failures.push({ number, name, message: '', forbidden: true });
      continue;
    }
    try {
      const res = await createPlayer(payload);
      const playerId = Number(res?.data?.id);
      if (!Number.isFinite(playerId) || playerId <= 0) throw new Error('create returned no id');
      created.push({ number, name, playerId });
    } catch (e) {
      const isForbidden = isForbiddenError(e);
      if (isForbidden) forbidden = true;
      failures.push({ number, name, message: e?.message ?? String(e), forbidden: isForbidden });
    }
  }
  return { created, failures, forbidden };
}

// 建档结果 → 打序行（两侧打序 = 输入顺序；姓名空 → 组件层展示「#号码」）
export function buildRowsFromCreated(created, teamId) {
  return (created ?? []).map((c) => ({
    id: Number(c.playerId),
    name: String(c.name ?? '').trim(),
    number: c.number ?? '',
    teamId,
    position: ''
  }));
}

// M1（#814 评审）：打序行守位落码——先发投手在打序内的行 position='P'。
// 引擎 E 归责按 lineup 行 position 匹配九方位（direction 与守位同码），position 恒 ''
// 会把球员级归责全部挤进球队级兜底（赛后守备表 E 列全空）。此函数是唯一落码规则，
// 打序编辑器（pitcherId 变更）与门① payload 组装（buildSetupLineupPayload 兜底）共用。
// 同步落 startingPosition='P'（setupPitcherRow 同款口径：门① 行 position/startingPosition
// 一致；编辑器行多余键在 payload 重映射 setupLineupRows 时被丢弃，无副作用）。
// 返回新数组不原地改（组件 emit 用值替换语义）；其余行守位原样保留，
// 但旧投手行残留的 P 会被清回 ''（PR #814 复审 Major：步骤③换投时编辑已卸载、watch 不触发，
// 不清理会留下两个 P 行，引擎 .find 取到旧投手把 E 记到错误球员）。
export function applyPitcherPosition(rows, pitcherId) {
  const list = Array.isArray(rows) ? rows : [];
  const pid = Number(pitcherId);
  if (!Number.isFinite(pid) || pid <= 0) return [...list];
  return list.map((r) => {
    if (Number(r?.id) === pid) return { ...r, position: 'P', startingPosition: 'P' };
    if (r?.position === 'P' || r?.startingPosition === 'P') {
      return { ...r, position: '', startingPosition: '' };
    }
    return r;
  });
}

// ── 受限赛事：名单合并提交（submitRoster 全量替换 → 先并上既有名单） ────
/**
 * @param {{eventId:number|string, teamId:number, createdIds:number[], restricted:boolean|null,
 *          fetchRosterRows:()=>Promise<Array|null>, submitRoster:(eventId, teamId, playerIds)=>Promise}} input
 *   restricted null/未知 → 跳过（交给门① 400 回退引导）；fetchRosterRows 行含 playerId。
 * @returns {Promise<{ok:boolean, skipped:boolean, forbidden:boolean, reason:string}>}
 */
export async function ensureRosterSubmitted({
  eventId, teamId, createdIds, restricted, fetchRosterRows, submitRoster
}) {
  if (restricted !== true) return { ok: true, skipped: true, forbidden: false, reason: '' };
  const ids = (createdIds ?? []).map(Number).filter((n) => Number.isFinite(n) && n > 0);
  let existingIds = [];
  try {
    const rows = await fetchRosterRows();
    existingIds = (rows ?? [])
      .map((r) => Number(r?.playerId ?? r?.id))
      .filter((n) => Number.isFinite(n) && n > 0);
  } catch (e) {
    return { ok: false, skipped: false, forbidden: false, reason: e?.message ?? String(e) };
  }
  const union = [...new Set([...existingIds, ...ids])];
  if (!union.length) {
    return { ok: false, skipped: false, forbidden: false, reason: 'empty roster' };
  }
  try {
    await submitRoster(eventId, teamId, union);
    return { ok: true, skipped: false, forbidden: false, reason: '' };
  } catch (e) {
    return {
      ok: false,
      skipped: false,
      forbidden: isForbiddenError(e),
      reason: e?.message ?? String(e)
    };
  }
}

// ── 门① payload 组装（对齐 LiveGameLineupBoard.startEntry） ─────────
// lineup 行 {id, name, number, teamId, position, stats, startingPosition}；
// bench 恒空数组（快速记录无替补概念，门① 允许空）。
function setupLineupRows(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter((r) => Number(r?.id) > 0)
    .map((r) => ({
      id: Number(r.id),
      name: r.name ?? '',
      number: r.number ?? null,
      teamId: r.teamId ?? null,
      position: r.position ?? '',
      stats: emptyStats(),
      startingPosition: normalizeFieldingPosition(r.position)
    }));
}

// 先发投手行（LiveGameLineupBoard buildStartingPitcherRow 口径）：
// 从打序/名册取人，固定 position=P、startingPosition=P；找不到人返回 null。
function setupPitcherRow(rows, roster, pitcherId, teamId) {
  const pid = Number(pitcherId);
  if (!Number.isFinite(pid) || pid <= 0) return null;
  const player = [...(rows ?? []), ...(roster ?? [])].find((r) => Number(r?.id) === pid);
  if (!player) return null;
  return {
    id: Number(player.id),
    name: player.name ?? '',
    number: player.number ?? null,
    teamId: teamId ?? player.teamId ?? null,
    position: 'P',
    stats: emptyStats(),
    startingPosition: 'P'
  };
}

/**
 * 组装 lineup-snapshot（门①）payload。gameStarted:true——保存即视同已开赛，
 * 成功后页面重新 bootstrap 会从快照还原进录制；开赛翻牌（scheduled→live）
 * 由首次 saveGame(status live) 带出（GameSaveLiveDTO.game.status）。
 */
export function buildSetupLineupPayload({
  gameId,
  gameMode,
  teamIds,
  venue = '',
  homeRows,
  awayRows,
  homePitcherId,
  awayPitcherId,
  homeRoster = [],
  awayRoster = []
}) {
  const mode = gameMode === 'SOFTBALL' ? 'SOFTBALL' : 'BASEBALL';
  const homePid = Number(homePitcherId) || null;
  const awayPid = Number(awayPitcherId) || null;
  // M1：先发投手在打序内的行强制 position='P'（兜底：打序编辑器已落码，此处防号码模式
  // 建档行/编辑器未标等路径漏标——快照 lineup 行 position 是引擎 E 归责的匹配依据）
  const homeLineup = applyPitcherPosition(setupLineupRows(homeRows), homePid);
  const awayLineup = applyPitcherPosition(setupLineupRows(awayRows), awayPid);
  return {
    v: 1,
    savedAt: Date.now(),
    gameId: Number(gameId) || null,
    gameMode: mode,
    gameStarted: true,
    setupForm: {
      homeTeamId: Number(teamIds?.home) || null,
      awayTeamId: Number(teamIds?.away) || null,
      venue: venue ?? ''
    },
    homeLineup,
    awayLineup,
    homeBench: [],
    awayBench: [],
    homeFieldingPitcherRow: setupPitcherRow(homeRows, homeRoster, homePid, teamIds?.home),
    awayFieldingPitcherRow: setupPitcherRow(awayRows, awayRoster, awayPid, teamIds?.away),
    homeFieldingPitcherId: homePid,
    awayFieldingPitcherId: awayPid,
    homeLastDhAddedFromPoolId: null,
    awayLastDhAddedFromPoolId: null,
    homeUnavailablePlayerIds: [],
    awayUnavailablePlayerIds: [],
    gameState: {
      inning: 1,
      isTop: true,
      outs: 0,
      balls: mode === 'SOFTBALL' ? 1 : 0,
      strikes: mode === 'SOFTBALL' ? 1 : 0,
      runsAway: 0,
      runsHome: 0,
      runners: [null, null, null, null]
    },
    teamsData: {
      home: { score: 0, innings: Array(7).fill(0) },
      away: { score: 0, innings: Array(7).fill(0) }
    }
  };
}
