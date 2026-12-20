// 快速记录 ↔ 完整版互操作共享层（M2 #814 评审）。
//
// 背景：快速记录引擎的球队 E 有两路——球员级归责（E 落守方球员行，出站时 emit 到
// playerStatsById 行的 stats.fielding.e，完整版 zr()/Kr() 聚合可达）与 errorsBySide
// 兜底（direction 缺失时退球队级计数，快照私有键 quickRecordErrorsBySide 承载）。
// 此前的断裂（评审 Major 2）：完整版还原只合并 playerStatsById（LiveGame Vl() j()），
// 忽略 quickRecordErrorsBySide，且完整版保存（hsRun 的 homeE/awayE）只算 Σ fielding.e——
// 快照经完整版读取/保存一轮后兜底 E 归 0（互操作单向断裂）。
//
// 本模块把「兜底 E 的读取/换算」与「playerStatsById 行合并语义」抽成纯函数：
// 完整版还原播种（Vl()）、保存相加（hsRun）、快照透传（pa()）与测试用例共用同一实现，
// 测试不再内联复刻合并逻辑（Minor 4：测试消费真实代码）。

// 兜底 E 规格化（负值钳 0；缺段补 0）
export function normalizeFallbackErrors(raw) {
  return {
    away: Math.max(0, Number(raw?.away) || 0),
    home: Math.max(0, Number(raw?.home) || 0)
  };
}

// 从快照读兜底 E；旧快照/纯完整版场次缺键返回 {away:0,home:0}（兼容）
export function fallbackErrorsFromSnapshot(snapshot) {
  const raw = snapshot?.quickRecordErrorsBySide;
  if (!raw || typeof raw !== 'object') return { away: 0, home: 0 };
  return normalizeFallbackErrors(raw);
}

// 完整版保存口径：Σ fielding.e（球员级）＋兜底 E——两路互斥不双计（一次 E 事件
// 要么落球员行要么落 errorsBySide）；兜底缺键按 0（纯完整版场次语义不变）
export function totalEWithFallback(sumFieldingE, fallbackE) {
  return Math.max(0, Number(sumFieldingE) || 0) + Math.max(0, Number(fallbackE) || 0);
}

// playerStatsById 行合并（对齐 LiveGame j() 原语义）：仅 incoming 行内带键的段
// （batting/pitching/fielding）spread-merge 进目标 stats 对应段（目标段现值在前、
// incoming 覆盖在后），缺段保留目标现值；恒带空段不会反向清掉目标数据。
// 返回是否至少合并了一段。
export function mergePlayerStatsSections(targetStats, incomingRow) {
  let merged = false;
  for (const section of ['batting', 'pitching', 'fielding']) {
    const seg = incomingRow?.[section];
    if (seg && typeof seg === 'object') {
      targetStats[section] = { ...(targetStats?.[section] ?? {}), ...seg };
      merged = true;
    }
  }
  return merged;
}
