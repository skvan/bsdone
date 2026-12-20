// 赛事荣誉（Issue #307，第二阶段）：位置集合、替换候选、保存载荷与草稿比较等纯函数。
// 页面组件只做展示与交互，所有可测逻辑集中在此，便于 node --test 覆盖。

export const MODE_BASEBALL = 'BASEBALL';
export const MODE_SOFTBALL = 'SOFTBALL';

export const AWARD_MVP = 'MVP';
export const AWARD_BEST_PITCHER = 'BEST_PITCHER';
export const AWARD_GOLD_GLOVE = 'GOLD_GLOVE';
export const AWARD_SILVER_SLUGGER = 'SILVER_SLUGGER';

const BASEBALL_LINEUP = ['C', 'P', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'];
const SOFTBALL_LINEUP = ['C', 'P', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'XF', 'DH'];
const BASEBALL_GOLD_GLOVE = ['C', 'P', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
const SOFTBALL_GOLD_GLOVE = ['C', 'P', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'XF'];
const BASEBALL_SILVER = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'];
const SOFTBALL_SILVER = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'XF', 'DH'];

/** 运动类型归一：空值/未知值按棒球处理。 */
export function normalizeGameMode(gameMode) {
  return String(gameMode ?? '').trim().toUpperCase() === MODE_SOFTBALL ? MODE_SOFTBALL : MODE_BASEBALL;
}

/** 最佳阵容位置集合（棒球 10、垒球 11，垒球含 XF）。 */
export function lineupPositions(gameMode) {
  return [...(normalizeGameMode(gameMode) === MODE_SOFTBALL ? SOFTBALL_LINEUP : BASEBALL_LINEUP)];
}

/** 金手套位置集合（垒球含 XF、不含 DH）。 */
export function goldGlovePositions(gameMode) {
  return [...(normalizeGameMode(gameMode) === MODE_SOFTBALL ? SOFTBALL_GOLD_GLOVE : BASEBALL_GOLD_GLOVE)];
}

/** 银棒奖位置集合（不含 P、含 DH；垒球含 XF）。 */
export function silverSluggerPositions(gameMode) {
  return [...(normalizeGameMode(gameMode) === MODE_SOFTBALL ? SOFTBALL_SILVER : BASEBALL_SILVER)];
}

/** 奖项位置集合：MVP/最佳投手为非位置类奖项，返回空数组。 */
export function awardPositions(awardType, gameMode) {
  if (awardType === AWARD_GOLD_GLOVE) return goldGlovePositions(gameMode);
  if (awardType === AWARD_SILVER_SLUGGER) return silverSluggerPositions(gameMode);
  return [];
}

/** 奖项草稿键：奖项类型 + 位置（非位置类奖项位置为空串）。 */
export function awardKey(awardType, position) {
  return `${awardType}|${position == null ? '' : position}`;
}

/** 金手套门槛：后端为守备出局数，展示时换算为局（场次 × 3）。 */
export function goldGloveInnings(goldGloveMinOuts) {
  const outs = Number(goldGloveMinOuts);
  return Number.isFinite(outs) && outs > 0 ? Math.round(outs / 3) : 0;
}

/**
 * 替换弹窗选项：候选保持后端顺序（OPS/ERA/守备率），其他出场球员剔除候选后按姓名排序。
 */
export function buildReplacementOptions(target, participants) {
  const candidates = dedupe(target?.candidates);
  const candidateIds = new Set(candidates.map((player) => player.playerId));
  const others = dedupe(participants)
    .filter((player) => !candidateIds.has(player.playerId))
    .sort((a, b) => playerName(a).localeCompare(playerName(b), 'zh-CN'));
  return { candidates, others };
}

/** 同一球员已在其他位置人工入选时返回冲突位置，否则返回 null。 */
export function detectLineupConflict(lineupDraft, position, playerId) {
  if (playerId == null) return null;
  for (const [code, value] of Object.entries(lineupDraft || {})) {
    if (code !== position && value != null && String(value) === String(playerId)) return code;
  }
  return null;
}

/**
 * 同一位置类奖项（金手套/银棒奖）内，同一球员已在其他守位入选时返回冲突守位码，否则返回 null。
 * effectiveAwards 为 awardKey（`类型|位置`）到 playerId 的映射，含草稿与系统推荐。
 */
export function detectAwardConflict(effectiveAwards, awardType, position, playerId) {
  if (playerId == null) return null;
  if (awardType !== AWARD_GOLD_GLOVE && awardType !== AWARD_SILVER_SLUGGER) return null;
  const currentKey = awardKey(awardType, position);
  const prefix = `${awardType}|`;
  for (const [key, value] of Object.entries(effectiveAwards || {})) {
    if (key === currentKey || !key.startsWith(prefix) || value == null) continue;
    if (String(value) === String(playerId)) return key.slice(prefix.length);
  }
  return null;
}

/** 草稿是否有未保存调整（跨类别）；空值与缺失键等价。 */
export function isHonorsDirty(lineupInitial, lineupDraft, awardInitial, awardDraft) {
  return draftChanged(lineupInitial, lineupDraft) || draftChanged(awardInitial, awardDraft);
}

/** 草稿人工调整数量（playerId 非空）。 */
export function countManual(draft) {
  return Object.values(draft || {}).filter((value) => normalizePlayerId(value) != null).length;
}

/**
 * 构建 PUT 全量载荷：最佳阵容每个位置、每个奖项键各一条；未调整项 playerId=null。
 * 后端按类别全量替换，缺键会被清除，因此必须发送完整集合。
 */
export function buildHonorsPayload(slots, awards, lineupDraft, awardDraft) {
  const selections = (Array.isArray(slots) ? slots : []).map((slot) => ({
    position: slot.position,
    playerId: normalizePlayerId(lineupDraft?.[slot.position])
  }));
  const awardItems = (Array.isArray(awards) ? awards : []).map((award) => {
    const position = award.position == null ? '' : award.position;
    return {
      awardType: award.awardType,
      position,
      playerId: normalizePlayerId(awardDraft?.[awardKey(award.awardType, position)])
    };
  });
  return { selections, awards: awardItems };
}

function draftChanged(initial, draft) {
  const keys = new Set([...Object.keys(initial || {}), ...Object.keys(draft || {})]);
  for (const key of keys) {
    if (normalizePlayerId(initial?.[key]) !== normalizePlayerId(draft?.[key])) return true;
  }
  return false;
}

function normalizePlayerId(value) {
  if (value === '' || value == null) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : value;
}

function dedupe(rows) {
  const seen = new Set();
  const out = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row || row.playerId == null || seen.has(row.playerId)) continue;
    seen.add(row.playerId);
    out.push(row);
  }
  return out;
}

function playerName(player) {
  return String(player?.playerName ?? '');
}
