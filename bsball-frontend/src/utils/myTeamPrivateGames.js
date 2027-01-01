/**
 * Issue #873：MY TEAM 私人比赛对手候选 = 正式球队 + 本队快速球队（排除本队，按球队 ID 去重）。
 * 正式球队为系统已有球队；快速球队仅归属球队可见可用（由后端 private-games.quickTeams 下发）。
 */
export function mergeOpponentChoices(officialOptions, quickTeams, selfTeamId) {
  const out = [];
  const seen = new Set();
  for (const row of [...(officialOptions ?? []), ...(quickTeams ?? [])]) {
    if (row?.id == null) continue;
    const id = Number(row.id);
    if (id === Number(selfTeamId) || seen.has(id)) continue;
    seen.add(id);
    out.push(row);
  }
  return out;
}
