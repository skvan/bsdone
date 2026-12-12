// #389：换局弹窗「本半局安打」计数。
// 以逐打席记录（atBatSummaries）为准，按当前局与上下半局过滤安打结果码；
// 快照/页面撤销/本地缓存均携带逐打席记录，随现场保存与恢复。
const HIT_RESULT_CODES = new Set(['H1', 'H2', 'H3', 'HR', 'IPHR']);

/**
 * 统计某半局的安打数。
 * @param {Array<{inning?: number|string, half?: string, resultCode?: string}>} summaries 逐打席记录
 * @param {number|string} inning 局数（1 起）
 * @param {"top"|"bottom"} half 上半 / 下半
 * @returns {number}
 */
export function countHalfInningHits(summaries, inning, half) {
  const rows = Array.isArray(summaries) ? summaries : [];
  if (half !== 'top' && half !== 'bottom') return 0;
  const targetInning = Number(inning);
  if (!Number.isFinite(targetInning)) return 0;
  let hits = 0;
  for (const row of rows) {
    if (Number(row?.inning) !== targetInning) continue;
    if (String(row?.half ?? '') !== half) continue;
    if (HIT_RESULT_CODES.has(String(row?.resultCode ?? '').trim().toUpperCase())) hits += 1;
  }
  return hits;
}
