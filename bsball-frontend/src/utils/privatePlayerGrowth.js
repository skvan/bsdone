// #770：MY TEAM 快速记录页——球员私人口径生涯/近期/成长曲线纯计算工具。
// 输入 DTO（与 /api/player/{id}/stats/game-log 同形）：
//   { gameId, eventId, gameday, eventName, homeTeamId, awayTeamId, homeScore, awayScore,
//     teamId, teamName, isHome, batting: { pa, ab, h, hr, rbi, bb, so, sb, doubles, triples, ... }, ... }
// 全部为无副作用纯函数（不依赖 Vue/DOM），便于单测与组件复用。
// 口径说明：growth 序列按 gameday 升序计算全部场次的 5 场滚动均值（含被截断窗口的前置场次 warm-up），
// 再取尾部最近 maxPoints（≤30）场展示；累计安打为主指标（按展示窗口内累计）；
// 滚动均值为最近 windowSize 场「场均安打」；近期汇总按 gameday 降序取最近 n 场聚合。

/** 数值宽容转换：后端 Map 里计数既可能是 number 也可能是数字字符串，缺失/非法回 0。 */
export function toNumber(value) {
  if (value == null || value === '') return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** 打击率格式：h / ab 保留 3 位小数；ab=0 时回 '0.000'（与门户既有率值字符串口径一致）。 */
export function formatAverage(hits, atBats) {
  const h = Math.max(0, toNumber(hits));
  const ab = Math.max(0, toNumber(atBats));
  if (ab <= 0) return '0.000';
  return (h / ab).toFixed(3);
}

function gamedayKey(entry) {
  const raw = entry?.gameday;
  if (raw == null) return '';
  return String(raw).slice(0, 10);
}

function compareEntriesAsc(a, b) {
  const ga = gamedayKey(a);
  const gb = gamedayKey(b);
  if (ga !== gb) return ga < gb ? -1 : 1;
  const ida = toNumber(a?.gameId);
  const idb = toNumber(b?.gameId);
  return ida - idb;
}

/** gameday 升序（同 gameday 以 gameId 升序），用于成长曲线累计。 */
export function sortEntriesAsc(entries) {
  return Array.isArray(entries) ? [...entries].sort(compareEntriesAsc) : [];
}

/** gameday 降序（同 gameday 以 gameId 降序），用于「近 N 场」窗口。 */
export function sortEntriesDesc(entries) {
  return Array.isArray(entries) ? [...entries].sort((a, b) => compareEntriesAsc(b, a)) : [];
}

/** 聚合一组逐场日志的打击计数；率值按累计 h/ab 重算。 */
export function aggregateEntries(entries) {
  const list = Array.isArray(entries) ? entries : [];
  const totals = {
    games: 0,
    pa: 0,
    ab: 0,
    h: 0,
    hr: 0,
    rbi: 0,
    bb: 0,
    so: 0,
    sb: 0,
    doubles: 0,
    triples: 0
  };
  for (const entry of list) {
    const b = entry?.batting ?? {};
    totals.games += 1;
    totals.pa += toNumber(b.pa);
    totals.ab += toNumber(b.ab);
    totals.h += toNumber(b.h);
    totals.hr += toNumber(b.hr);
    totals.rbi += toNumber(b.rbi);
    totals.bb += toNumber(b.bb);
    totals.so += toNumber(b.so);
    totals.sb += toNumber(b.sb);
    totals.doubles += toNumber(b.doubles);
    totals.triples += toNumber(b.triples);
  }
  return { ...totals, avg: formatAverage(totals.h, totals.ab) };
}

/** 近 N 场汇总：按 gameday 降序取最近 n 场（n 默认 5）。 */
export function aggregateRecent(entries, n = 5) {
  const limit = Math.max(1, Math.floor(toNumber(n) || 5));
  const rows = sortEntriesDesc(entries).slice(0, limit);
  return { limit, ...aggregateEntries(rows) };
}

/**
 * 成长曲线序列：按 gameday 升序取最近 maxPoints（默认 30，上限 60）场展示。
 * m-3：滚动均值先在完整升序序列 asc 上计算（含窗口前置场次 warm-up），再取尾部 maxPoints，
 * 避免被截断窗口的首点因缺失前置场次而均值失真。
 * 每个点：hits（本场安打）、cumulativeHits（展示窗口内累计安打）、rollingAvg（最近 windowSize 场场均安打，保留 3 位）。
 * 返回 { windowSize, maxPoints, totalGames, points[], summary{ games, totalHits, rollingAvg } }。
 */
export function buildGrowthSeries(entries, options = {}) {
  const windowSize = Math.max(1, Math.floor(toNumber(options?.windowSize) || 5));
  const maxPoints = Math.max(1, Math.min(60, Math.floor(toNumber(options?.maxPoints) || 30)));
  const asc = sortEntriesAsc(entries);
  // 先在全部升序场次上计算滚动均值（warm-up 不因尾部截断丢失）
  const rollingWindow = [];
  const fullPoints = asc.map((entry, index) => {
    const hits = toNumber(entry?.batting?.h);
    rollingWindow.push(hits);
    if (rollingWindow.length > windowSize) rollingWindow.shift();
    const windowSum = rollingWindow.reduce((sum, value) => sum + value, 0);
    const rollingAvg = Math.round((windowSum / rollingWindow.length) * 1000) / 1000;
    return {
      index: index + 1,
      gameId: entry?.gameId ?? null,
      eventId: entry?.eventId ?? null,
      gameday: gamedayKey(entry),
      eventName: entry?.eventName ?? '',
      hits,
      rollingAvg,
      windowGames: rollingWindow.length
    };
  });
  const offset = Math.max(0, fullPoints.length - maxPoints);
  let cumulativeHits = 0;
  const points = fullPoints.slice(offset).map((point, i) => {
    cumulativeHits += point.hits;
    return {
      ...point,
      index: i + 1,
      cumulativeHits
    };
  });
  const last = points.length ? points[points.length - 1] : null;
  return {
    windowSize,
    maxPoints,
    totalGames: asc.length,
    points,
    summary: {
      games: points.length,
      totalGames: asc.length,
      totalHits: last ? last.cumulativeHits : 0,
      rollingAvg: last ? last.rollingAvg : 0
    }
  };
}

/**
 * 生涯合计：优先取 teamPlayerStats(private) 中该球员行（字段 battingGp/pitchingGp/fieldingGp/pa/ab/h/hr/rbi/avg）；
 * m-2：行「总出场」= max(battingGp, pitchingGp, fieldingGp, games, gp)。
 *  - 行缺失或计数栏全部为空（如名册占位行）→ 回退 gameLog 聚合；
 *  - 纯投手/守备型行（battingGp=0、pitchingGp/fieldingGp>0）且逐场日志有数据 → 回退日志聚合，
 *    场次取「行总出场」与日志场次的较大值（避免生涯卡 0 场与近期 N 场矛盾）；
 *  - 行有打击计数时行优先，场次同样取行总出场与日志场次的较大值。
 * source 标明 'row' | 'log'。
 */
export function buildCareerSummary(row, entries) {
  const logAgg = aggregateEntries(entries);
  const rowBattingGp = toNumber(row?.battingGp);
  const rowPitchingGp = toNumber(row?.pitchingGp);
  const rowFieldingGp = toNumber(row?.fieldingGp);
  const rowTotalGp = Math.max(
    rowBattingGp,
    rowPitchingGp,
    rowFieldingGp,
    toNumber(row?.games ?? row?.gp)
  );
  const rowHasStats =
    !!row &&
    ['battingGp', 'pitchingGp', 'fieldingGp', 'games', 'gp', 'pa', 'ab', 'h', 'hr', 'rbi'].some(
      (key) => row[key] != null && row[key] !== ''
    );
  const rowHasBattingCounts =
    !!row &&
    (rowBattingGp > 0 || ['pa', 'ab', 'h', 'hr', 'rbi'].some((key) => toNumber(row[key]) > 0));
  // 无行数据 / 行无打击计数但日志有场次（纯投手 battingGp=0）→ 回退日志聚合
  if (!rowHasStats || (!rowHasBattingCounts && logAgg.games > 0)) {
    if (logAgg.games > 0) {
      return { source: 'log', ...logAgg, games: Math.max(rowTotalGp, logAgg.games) };
    }
    return { source: 'log', ...logAgg };
  }
  const ab = toNumber(row.ab);
  const h = toNumber(row.h);
  const rawAvg = row.avg;
  const avg =
    rawAvg != null && rawAvg !== ''
      ? String(rawAvg)
      : formatAverage(h, ab);
  return {
    source: 'row',
    games: Math.max(rowTotalGp, logAgg.games),
    pa: toNumber(row.pa),
    ab,
    h,
    hr: toNumber(row.hr),
    rbi: toNumber(row.rbi),
    bb: toNumber(row.bb),
    so: toNumber(row.so),
    sb: toNumber(row.sb),
    avg
  };
}
