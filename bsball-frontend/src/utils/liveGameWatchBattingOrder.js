/**
 * 实时观赛打者行分组（#700）：与比赛详情一致，每个棒次先发在上，替补按换人顺序缩进。
 * 优先使用快照的 starterIds / slotSubHistory；旧快照回退当前打线与 atBatSummaries。
 */

function positiveId(value) {
  const id = Number(value);
  return Number.isFinite(id) && id > 0 ? id : null;
}

/**
 * @param {object} input
 * @param {Array} input.lineup 当前打线（槽位顺序，元素需带 id）
 * @param {Array} input.starterIds 各槽位原始先发球员 id（可含 null）
 * @param {Array} input.slotSubHistory 各槽位被换下球员 id 的历史（按换人顺序）
 * @param {Array} input.atBatSummaries 打席摘要（用于旧快照补齐同棒次球员）
 * @param {string} input.half 当前半局（top/bottom），用于过滤打席摘要
 * @returns {{order:number, ids:number[]}[]} 按棒次排列的球员 id；首项为先发
 */
export function buildLiveWatchBattingOrder({ lineup, starterIds, slotSubHistory, atBatSummaries, half }) {
  const batters = Array.isArray(lineup) ? lineup : [];
  const starters = Array.isArray(starterIds) ? starterIds : [];
  const history = Array.isArray(slotSubHistory) ? slotSubHistory : [];
  const summaries = Array.isArray(atBatSummaries) ? atBatSummaries : [];
  const size = Math.max(batters.length, starters.length, history.length);
  const slots = [];
  for (let index = 0; index < size; index += 1) {
    const order = index + 1;
    const currentId = positiveId(batters[index]?.id);
    const slotHistory = (Array.isArray(history[index]) ? history[index] : [])
      .map(positiveId)
      .filter(Boolean);
    const starterId = positiveId(starters[index]) ?? slotHistory[0] ?? currentId;
    const summaryIds = summaries
      .filter((row) => row && row.half === half && Number(row.batterOrder) === order)
      .map((row) => positiveId(row.batterPlayerId))
      .filter(Boolean);
    const candidates = [starterId, ...slotHistory, currentId, ...summaryIds].filter((id) => id != null);
    const ids = [...new Set(candidates)];
    if (ids.length) slots.push({ order, ids });
  }
  return slots;
}
