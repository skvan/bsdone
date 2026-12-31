// 个人主场 MY PAGE 自录攻守字段定义与表单同步纯函数。
// 字段名/标签/顺序对齐办赛方赛后结果录入（打者数据 / 投手数据 / 守备数据），仅保留单球员录入字段；
// 派生率值（AVG/OBP/SLG/OPS/ERA/WHIP/守备率）只在展示时计算，不落库。
import { calcAtBatsFromBf } from './gamePlayerStat.js';

// 打者数据（与结果录入打者表同列）
export const MY_PAGE_BATTING_FIELDS = [
  { key: 'pa', label: 'PA', colKey: 'pa' },
  { key: 'ab', label: 'AB', colKey: 'ab' },
  { key: 'r', label: 'R', colKey: 'r' },
  { key: 'h', label: 'H', colKey: 'h' },
  { key: 'doubles', label: '2B', colKey: 'twoB' },
  { key: 'triples', label: '3B', colKey: 'threeB' },
  { key: 'hr', label: 'HR', colKey: 'hr' },
  { key: 'gdp', label: 'GDP', colKey: 'gdp' },
  { key: 'sh', label: 'SH', colKey: 'sh' },
  { key: 'sf', label: 'SF', colKey: 'sf' },
  { key: 'bb', label: 'BB', colKey: 'bb' },
  { key: 'ibb', label: 'IBB', colKey: 'ibb' },
  { key: 'hbp', label: 'HBP', colKey: 'hbp' },
  { key: 'io', label: 'IO', colKey: 'io' },
  { key: 'sb', label: 'SB', colKey: 'sb' },
  { key: 'cs', label: 'CS', colKey: 'cs' },
  { key: 'so', label: 'SO', colKey: 'so' },
  { key: 'rbi', label: 'RBI', colKey: 'rbi' },
  { key: 'insideParkHr', label: 'IPHR', colKey: 'iphr' }
];

// 投手数据（与结果录入投手表同列；W/L/SV 为三选一下拉，pitchPa/pitchBf 双向同步，pitchAb 自动计算）
export const MY_PAGE_PITCHING_FIELDS = [
  { key: 'ip', label: 'IP', colKey: 'ip', decimal: true, max: 99, step: 0.1, precision: 1 },
  { key: 'pitchR', label: 'R', colKey: 'pitchR' },
  { key: 'er', label: 'ER', colKey: 'er' },
  { key: 'pitchH', label: 'H', colKey: 'pitchH' },
  { key: 'pitchDoubles', label: '2B', colKey: 'pitchDoubles' },
  { key: 'pitchTriples', label: '3B', colKey: 'pitchTriples' },
  { key: 'pitchHr', label: 'HR', colKey: 'pitchHr' },
  { key: 'pitchInsideParkHr', label: 'IPHR', colKey: 'pitchInsideParkHr' },
  { key: 'pitchSh', label: 'SH', colKey: 'pitchSh' },
  { key: 'pitchSf', label: 'SF', colKey: 'pitchSf' },
  { key: 'pitchBb', label: 'BB', colKey: 'pitchBb' },
  { key: 'pitchIbb', label: 'IBB', colKey: 'pitchIbb' },
  { key: 'pitchHbp', label: 'HBP', colKey: 'pitchHbp' },
  { key: 'pitchIo', label: 'IO', colKey: 'pitchIo' },
  { key: 'pickoffAttempts', label: 'POA', colKey: 'poa', titleKey: 'portal.myPage.fields.poa' },
  { key: 'pitchSo', label: 'SO', colKey: 'pitchSo' },
  { key: 'wp', label: 'WP', colKey: 'wp' },
  { key: 'bk', label: 'BK', colKey: 'bk' },
  { key: 'go', label: 'GO', colKey: 'go' },
  { key: 'fo', label: 'FO', colKey: 'fo' },
  { key: 'gs', label: 'GS', colKey: 'gs', max: 1 },
  { key: 'decision', label: 'W/L/SV', special: 'decision' },
  { key: 'svo', label: 'SVO', colKey: 'svo' },
  { key: 'hld', label: 'HLD', colKey: 'hld' },
  { key: 'cg', label: 'CG', colKey: 'cg', max: 1 },
  { key: 'pg', label: 'PG', colKey: 'pg', max: 1 },
  { key: 'np', label: 'NP', colKey: 'np' },
  { key: 'pitchPa', label: 'PA', colKey: 'pa' },
  { key: 'pitchBf', label: 'BF', colKey: 'pitchBf' },
  { key: 'pitchAb', label: 'AB', colKey: 'pitchAb' }
];

// 守备数据（与结果录入守备表同列；E 只在守备组录入一次）
export const MY_PAGE_FIELDING_FIELDS = [
  { key: 'fieldingGs', label: 'GS', colKey: 'gsFielding', max: 1 },
  { key: 'po', label: 'PO', colKey: 'po' },
  { key: 'a', label: 'A', colKey: 'a' },
  { key: 'e', label: 'E', colKey: 'e' },
  { key: 'dp', label: 'DP', colKey: 'dp' },
  { key: 'defInn', label: 'INN', colKey: 'inn', decimal: true, max: 99, step: 0.1, precision: 1 },
  { key: 'pb', label: 'PB', colKey: 'pb' },
  { key: 'catcherSb', label: 'SB', colKey: 'catcherSb' },
  { key: 'catcherCs', label: 'CS', colKey: 'catcherCs' }
];

function fieldKeys(fields, predicate = () => true) {
  return fields.filter(predicate).map((f) => f.key);
}

const BATTING_KEYS = fieldKeys(MY_PAGE_BATTING_FIELDS);
const PITCHING_KEYS = fieldKeys(MY_PAGE_PITCHING_FIELDS, (f) => f.special !== 'decision');
const FIELDING_KEYS = fieldKeys(MY_PAGE_FIELDING_FIELDS);
const GROUP_KEYS = {
  batting: BATTING_KEYS,
  pitching: [...PITCHING_KEYS, 'w', 'l', 'sv'],
  fielding: FIELDING_KEYS
};
const ALL_KEYS = [...new Set([...BATTING_KEYS, ...PITCHING_KEYS, ...FIELDING_KEYS, 'w', 'l', 'sv'])];
const DECIMAL_KEYS = ['ip', 'defInn'];

export function toNumber(value) {
  if (value == null || value === '') return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function normalizeStats(source) {
  const out = {};
  for (const key of ALL_KEYS) out[key] = Math.max(0, Math.floor(toNumber(source?.[key])));
  for (const key of DECIMAL_KEYS) out[key] = Math.max(0, toNumber(source?.[key]));
  return out;
}

/** 空表单/空记录的全字段默认值（计数为 0，局数为 0）。 */
export function createEmptyMyPageStats() {
  return normalizeStats(null);
}

/** 后端返回的 stats 归一为完整表单对象（缺省 0，数字字符串转数字）。 */
export function toFormStats(stats) {
  if (!stats || typeof stats !== 'object') return createEmptyMyPageStats();
  return normalizeStats(stats);
}

/** 表单对象转为提交流程所需的精简统计（仅保留白名单字段）。 */
export function toPayloadStats(stats) {
  return normalizeStats(stats);
}

/** W/L/SV 三选一当前值：w/l/sv 任一为 1 时返回对应值，否则空串。 */
export function decisionValue(stats) {
  if (toNumber(stats?.w) > 0) return 'W';
  if (toNumber(stats?.l) > 0) return 'L';
  if (toNumber(stats?.sv) > 0) return 'SV';
  return '';
}

/** W/L/SV 三选一回写：先清空 w/l/sv 再置选中项为 1。 */
export function applyDecision(stats, value) {
  if (!stats) return stats;
  stats.w = 0;
  stats.l = 0;
  stats.sv = 0;
  if (value === 'W') stats.w = 1;
  else if (value === 'L') stats.l = 1;
  else if (value === 'SV') stats.sv = 1;
  return stats;
}

/** 投手 PA ↔ BF 双向同步（与结果录入一致）。 */
export function syncPitchPaBf(stats, key, value) {
  if (!stats) return stats;
  const numeric = Math.max(0, Math.floor(toNumber(value)));
  stats[key] = numeric;
  if (key === 'pitchPa') stats.pitchBf = numeric;
  else if (key === 'pitchBf') stats.pitchPa = numeric;
  return stats;
}

/** 按 #702 口径由 BF/BB/HBP/SH/SF 计算投手 AB（不修改入参；BB 含 IBB）。 */
export function calcAutoPitchAb(stats) {
  return calcAtBatsFromBf({
    pitchBf: toNumber(stats?.pitchBf),
    pitchBb: toNumber(stats?.pitchBb),
    pitchHbp: toNumber(stats?.pitchHbp),
    pitchSh: toNumber(stats?.pitchSh),
    pitchSf: toNumber(stats?.pitchSf)
  });
}

/** 投手 AB 自动回写（#702 口径：AB = max(0, BF − BB − HBP − SH − SF)，BB 含 IBB）；manual 为 true 时保留人工值。 */
export function syncPitchAb(stats, manual = false) {
  if (!stats || manual) return stats;
  stats.pitchAb = calcAutoPitchAb(stats);
  return stats;
}

/** 判断某个分组是否录入了任何非零数值（用于列表/汇总显示「—」）。 */
export function groupHasInput(stats, groupKey) {
  const keys = GROUP_KEYS[groupKey] || [];
  return keys.some((key) => toNumber(stats?.[key]) > 0);
}
