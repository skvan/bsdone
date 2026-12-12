// 三振记分幂等守卫（Issue #698）
// 同一打席内，K 只能给打者记一次 SO/AB（以及投手 pitchSo）：
// K_CHOOSE/第三好球与漏接三振（DK3）出局等路径都可能调用记分，
// 没有守卫时同一打席会被记两次，产生“统计比事件多 1 次三振”的幽灵数据。
// 守卫按「局|上下|打者|已完成打席数」记录：abSeq 让同一打者下一次打席自然得到新 key，
// 因此不需要在每次结果后的 Qe 清空，跨动作重复记分也能拦住；撤销/重做/快照恢复/重置时清空。

export function makeStrikeoutAbKey(inning, isTop, batterId, abSeq) {
  return `${inning}|${isTop ? 1 : 0}|${batterId ?? ''}|${abSeq ?? 0}`;
}

export function createStrikeoutCreditGuard() {
  const credited = new Set();
  return {
    credit(key) {
      if (credited.has(key)) return false;
      credited.add(key);
      return true;
    },
    clear() {
      credited.clear();
    },
  };
}

/**
 * 同一打席只记一次 K。返回 false 表示被幂等守卫拦截（不动统计）。
 * 纯函数，便于用 282 场“第三好球→DK3 出局”序列做可执行复现。
 */
export function applyStrikeoutCredit({ guard, inning, isTop, batterId, abSeq, player, looking, pitcher }) {
  if (!player?.stats?.batting) return false;
  if (!guard.credit(makeStrikeoutAbKey(inning, isTop, batterId, abSeq))) return false;
  const batting = player.stats.batting;
  batting.so = (batting.so ?? 0) + 1;
  batting.ab = (batting.ab ?? 0) + 1;
  if (looking === true) batting.so_looking = (batting.so_looking ?? 0) + 1;
  else if (looking === false) batting.so_swing = (batting.so_swing ?? 0) + 1;
  if (pitcher?.stats?.pitching) pitcher.stats.pitching.pitchSo = (pitcher.stats.pitching.pitchSo ?? 0) + 1;
  return true;
}
