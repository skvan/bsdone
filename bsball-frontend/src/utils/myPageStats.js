// 个人主场 MY PAGE 自录数据汇总与率值计算（纯函数，不依赖 Vue/DOM）。
// 口径对齐后端官方统计公式（StatsService.formatBatting/formatPitching/formatFielding）：
//   AVG = H/AB；OBP = (H+BB+HBP)/(AB+BB+HBP+SF)；SLG = TB/AB；OPS = OBP+SLG；
//   TB = 1B + 2×2B + 3×3B + 4×(HR+IPHR)，1B = max(0, H−2B−3B−HR−IPHR)；
//   ERA = 27×ER/outs；WHIP = (H+BB)/IPdec（outs = 棒球记法 IP 换算）；守备率 = (PO+A)/(PO+A+E)。
// 仅用于 My Page 页面自身展示，不写入官方统计链路。
import { inningsToOuts, outsToInnings, formatInningsPitched } from './inningsFormat.js';
import {
  MY_PAGE_BATTING_FIELDS,
  MY_PAGE_PITCHING_FIELDS,
  MY_PAGE_FIELDING_FIELDS,
  toNumber
} from './myPageFields.js';

export { toNumber };

function countKeys(fields) {
  return fields.filter((f) => !f.decimal).map((f) => f.key);
}

const BATTING_COUNT_KEYS = countKeys(MY_PAGE_BATTING_FIELDS);
const PITCHING_COUNT_KEYS = [
  ...countKeys(MY_PAGE_PITCHING_FIELDS.filter((f) => f.special !== 'decision')),
  'w', 'l', 'sv'
];
const FIELDING_COUNT_KEYS = countKeys(MY_PAGE_FIELDING_FIELDS);

function addCounts(totals, stats, keys) {
  for (const key of keys) totals[key] = (totals[key] || 0) + toNumber(stats?.[key]);
}

/** 打击率值（返回数值或 null；无分母时为 null）。 */
export function calcBattingRates(batting) {
  const ab = toNumber(batting?.ab);
  const h = toNumber(batting?.h);
  const doubles = toNumber(batting?.doubles);
  const triples = toNumber(batting?.triples);
  const hr = toNumber(batting?.hr);
  const insideParkHr = toNumber(batting?.insideParkHr);
  const bb = toNumber(batting?.bb);
  const hbp = toNumber(batting?.hbp);
  const sf = toNumber(batting?.sf);
  const singles = Math.max(0, h - doubles - triples - hr - insideParkHr);
  const tb = singles + doubles * 2 + triples * 3 + (hr + insideParkHr) * 4;
  const avg = ab > 0 ? h / ab : null;
  const obpDenom = ab + bb + hbp + sf;
  const obp = obpDenom > 0 ? (h + bb + hbp) / obpDenom : null;
  const slg = ab > 0 ? tb / ab : null;
  const ops = avg != null && obp != null && slg != null ? obp + slg : null;
  return { singles, tb, avg, obp, slg, ops };
}

/** 投球率值（IP 以出局数换算；无出局时 ERA/WHIP 为 null）。 */
export function calcPitchingRates(pitching) {
  const outs = inningsToOuts(toNumber(pitching?.ip));
  const er = toNumber(pitching?.er);
  const pitchH = toNumber(pitching?.pitchH);
  const pitchBb = toNumber(pitching?.pitchBb);
  return {
    outs,
    ip: outsToInnings(outs),
    era: outs > 0 ? (27 * er) / outs : null,
    whip: outs > 0 ? (pitchH + pitchBb) / (outs / 3) : null
  };
}

/** 守备率值：TC = PO + A + E；无守备机会时为 null。 */
export function calcFieldingRates(fielding) {
  const po = toNumber(fielding?.po);
  const a = toNumber(fielding?.a);
  const e = toNumber(fielding?.e);
  const tc = po + a + e;
  return {
    tc,
    fpct: tc > 0 ? (po + a) / tc : null
  };
}

/** 单场/多场合计（输入 stats 对象数组）。 */
export function aggregateMyPageStats(list) {
  const rows = Array.isArray(list) ? list : [];
  const battingTotals = {};
  const pitchingTotals = {};
  const fieldingTotals = {};
  let pitchingOuts = 0;
  let fieldingOuts = 0;
  for (const stats of rows) {
    addCounts(battingTotals, stats, BATTING_COUNT_KEYS);
    addCounts(pitchingTotals, stats, PITCHING_COUNT_KEYS);
    addCounts(fieldingTotals, stats, FIELDING_COUNT_KEYS);
    pitchingOuts += inningsToOuts(toNumber(stats?.ip));
    fieldingOuts += inningsToOuts(toNumber(stats?.defInn));
  }
  const battingRates = calcBattingRates(battingTotals);
  const pitchingRates = calcPitchingRates({ ...pitchingTotals, ip: outsToInnings(pitchingOuts) });
  const fieldingRates = calcFieldingRates(fieldingTotals);
  const battingHasData = BATTING_COUNT_KEYS.some((key) => battingTotals[key] > 0);
  const pitchingHasData = pitchingOuts > 0 || PITCHING_COUNT_KEYS.some((key) => pitchingTotals[key] > 0);
  const fieldingHasData = fieldingOuts > 0 || FIELDING_COUNT_KEYS.some((key) => fieldingTotals[key] > 0);
  return {
    batting: { ...battingTotals, ...battingRates, hasData: battingHasData },
    pitching: { ...pitchingTotals, ...pitchingRates, hasData: pitchingHasData },
    fielding: {
      ...fieldingTotals,
      ...fieldingRates,
      defInnOuts: fieldingOuts,
      defInn: outsToInnings(fieldingOuts),
      hasData: fieldingHasData
    }
  };
}

/** 记录列表（records = [{ stats, ... }]）汇总：场次 + 打击/投球/守备合计与率值。 */
export function aggregateMyPageRecords(records) {
  const list = Array.isArray(records) ? records : [];
  return {
    games: list.length,
    ...aggregateMyPageStats(list.map((record) => record?.stats || {}))
  };
}

/** 率值格式化：null → '—'；digits=3 用于 AVG/OBP/SLG/OPS/FPCT，2 用于 ERA/WHIP。 */
export function formatRate(value, digits = 3) {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  return Number(value).toFixed(digits);
}

/** 局数格式化：出局数/棒球记法数值 → 如 5、5.1、5.2（不补零）。 */
export function formatInnings(value) {
  if (value == null || !Number.isFinite(Number(value))) return '0';
  return formatInningsPitched(Number(value));
}

/** 逐场列表行摘要文本片段（供 UI 直接渲染）。 */
export function buildRecordRowSummary(record) {
  const summary = aggregateMyPageRecords([record]);
  const b = summary.batting;
  const p = summary.pitching;
  const f = summary.fielding;
  const battingParts = [];
  if (b.hasData) {
    if (b.pa || b.ab) battingParts.push(`${b.h}-${b.ab}`);
    if (b.hr || b.insideParkHr) battingParts.push(`${b.hr + b.insideParkHr}HR`);
    if (b.rbi) battingParts.push(`${b.rbi}RBI`);
    if (b.r) battingParts.push(`${b.r}R`);
    if (b.bb) battingParts.push(`${b.bb}BB`);
    if (b.so) battingParts.push(`${b.so}SO`);
    if (b.sb) battingParts.push(`${b.sb}SB`);
  }
  const pitchingParts = [];
  if (p.hasData) {
    if (p.outs > 0) pitchingParts.push(`${formatInnings(p.ip)}IP`);
    if (p.er) pitchingParts.push(`${p.er}ER`);
    if (p.pitchSo) pitchingParts.push(`${p.pitchSo}SO`);
    if (p.pitchH) pitchingParts.push(`${p.pitchH}H`);
    if (p.w) pitchingParts.push('W');
    if (p.l) pitchingParts.push('L');
    if (p.sv) pitchingParts.push('SV');
  }
  const fieldingParts = [];
  if (f.hasData) {
    if (f.po) fieldingParts.push(`${f.po}PO`);
    if (f.a) fieldingParts.push(`${f.a}A`);
    if (f.e) fieldingParts.push(`${f.e}E`);
    if (f.dp && !f.po && !f.a && !f.e) fieldingParts.push(`${f.dp}DP`);
  }
  return {
    batting: battingParts.join(' · ') || '—',
    pitching: pitchingParts.join(' · ') || '—',
    fielding: fieldingParts.join(' · ') || '—',
    battingRates: b.hasData
      ? `AVG ${formatRate(b.avg)} · OPS ${formatRate(b.ops)}`
      : '',
    pitchingRates: p.outs > 0
      ? `ERA ${formatRate(p.era, 2)} · WHIP ${formatRate(p.whip, 2)}`
      : '',
    fieldingRates: f.tc > 0
      ? `FPCT ${formatRate(f.fpct)}`
      : ''
  };
}
