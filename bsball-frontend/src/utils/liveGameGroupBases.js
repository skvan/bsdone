// 实时动态打席头部垒包解析（#399）：
// 有打席摘要时优先用摘要记录的 basesBefore，避免当前打席内实时 runners 变化导致头部垒包跳动。
export function resolveAtBatGroupBases({ isCurrent, liveBases, summary, activeBases, retroScoredBases }) {
  const before = isCurrent ? (activeBases ?? summary?.basesBefore) : summary?.basesBefore;
  if (before && typeof before === 'object') {
    const result = {
      1: !!before[1],
      2: !!before[2],
      3: !!before[3]
    };
    // #399/#457：本打席窗口内被回溯计分（独立得分行已归责回前序打席块）的垒位从快照扣除。
    // 只作用于快照分支（activeBases/basesBefore），不回退 #420 的防跳动语义；
    // 实时 liveBases 回退分支不扣（实时 runners 本身已反映跑者离垒）。
    if (retroScoredBases && typeof retroScoredBases === 'object') {
      for (const base of [1, 2, 3]) if (retroScoredBases[base]) result[base] = false;
    }
    return result;
  }
  if (isCurrent) {
    return {
      1: !!(liveBases?.[1]),
      2: !!(liveBases?.[2]),
      3: !!(liveBases?.[3])
    };
  }
  return { 1: false, 2: false, 3: false };
}
