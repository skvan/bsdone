// 实时录入打者统计/打席事件一致性审计（Issue #698）
// 只检查“统计比事件多”的幽灵值：PA/AB/SO 不得大于 atBatSummaries 推导值。
// 用于保存现场快照前提示，避免把多记的 AB/SO 落库。

const NON_AB_CODES = new Set(['BB', 'IBB', 'HBP', 'SH', 'SF', 'IO', 'OBST', 'INT', 'CI']);

function isStrikeoutCode(code) {
  return typeof code === 'string' && (code.startsWith('K') || code.startsWith('DK3'));
}

function collectPlayers(snapshot) {
  const byId = new Map();
  for (const key of ['homeLineup', 'awayLineup', 'homeBench', 'awayBench']) {
    const list = snapshot?.[key];
    if (!Array.isArray(list)) continue;
    for (const player of list) {
      if (!player || player.id == null) continue;
      const id = Number(player.id);
      if (!byId.has(id)) byId.set(id, player);
    }
  }
  return byId;
}

function deriveByBatter(summaries) {
  const derived = new Map();
  for (const summary of summaries) {
    const id = Number(summary?.batterPlayerId);
    if (!Number.isFinite(id)) continue;
    const row = derived.get(id) ?? { pa: 0, ab: 0, so: 0 };
    row.pa += 1;
    const code = String(summary?.resultCode ?? '');
    if (!NON_AB_CODES.has(code)) row.ab += 1;
    if (isStrikeoutCode(code)) row.so += 1;
    derived.set(id, row);
  }
  return derived;
}

export function auditLiveBatterStats(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return [];
  const summaries = Array.isArray(snapshot.atBatSummaries) ? snapshot.atBatSummaries : [];
  // 没有打席事件证据（旧快照/事件未回放）时只可能“缺证据”，不能判成“多统计”。
  if (summaries.length === 0) return [];
  // 证据必须从开场（1 局上）开始：Do() 按云端统计重建后 atBatSummaries 清空、
  // 只从当前局重新累积，此时统计含历史 PA 而事件只覆盖局部，不能判成“多统计”。
  const first = summaries[0];
  if (Number(first?.inning) !== 1 || first?.half !== 'top') return [];
  const derived = deriveByBatter(summaries);
  const issues = [];
  for (const [id, player] of collectPlayers(snapshot)) {
    const batting = player?.stats?.batting;
    if (!batting) continue;
    const event = derived.get(id) ?? { pa: 0, ab: 0, so: 0 };
    const statsPA = (Number(batting.ab) || 0) + (Number(batting.bb) || 0) + (Number(batting.hbp) || 0) +
      (Number(batting.sf) || 0) + (Number(batting.sh) || 0) + (Number(batting.io) || 0);
    const statsAB = Number(batting.ab) || 0;
    const statsSO = Number(batting.so) || 0;
    if (statsPA > event.pa || statsAB > event.ab || statsSO > event.so) {
      issues.push({
        playerId: id,
        name: player.name ?? String(id),
        statsPA,
        eventPA: event.pa,
        statsAB,
        eventAB: event.ab,
        statsSO,
        eventSO: event.so,
      });
    }
  }
  return issues;
}
