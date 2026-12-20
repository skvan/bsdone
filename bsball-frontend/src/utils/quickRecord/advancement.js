// 快速记录·打席预推计算（纯函数）。
// 把 resultCode 映射为「跑者去向表 fates」，再由 derivePreview 推导最终局面；
// 四坏/触身/故意四坏的强迫链复用 liveGameForceAdvance.resolveBatterForceAdvance（与 LiveGame 同源语义）。
//
// 预推规则（任务规格 #770 task2）：
//   H1/H2/H3 打者进 1/2/3 垒、既有跑者同名次推进；HR 全部回本垒；
//   G 打者出局＋最前沿强迫链推进（#803：复用 LiveGame resolveGroundOutForceAdvance 同源语义，
//   滚地球出局＋强迫推进不产生额外出局，打者出局照计；非强迫跑者不动）；F/L 打者出局跑者不动；
//   E 打者上一垒跑者各进一垒；
//   SH 打者出局跑者各进一垒；SF 打者出局三垒跑者回本垒；
//   FC 最前沿强迫点跑者出局、打者上一垒；DP 打者＋最前沿强迫点跑者出局；
//   OTHER 打者上一垒＋被挤跑者依次推进一垒位（挤压链，与强迫推进/四坏同语义，审查 C2）。rbi 自动值：
//   H1/H2/H3/HR/SH/SF（及 BB/HBP/IBB 按标准计分）= 得分跑者数，E/FC/OTHER = 0。
import { resolveBatterForceAdvance, resolveGroundOutForceAdvance } from '../liveGameForceAdvance.js';

export const HIT_CODES = ['H1', 'H2', 'H3', 'HR'];
export const OUT_CODES = ['G', 'F', 'L'];
export const OTHER_CODES = ['E', 'SH', 'SF', 'FC', 'DP', 'OTHER'];
export const WALK_CODES = ['BB', 'HBP', 'IBB'];
export const K_CODES = ['K_SWING', 'K_LOOKING'];
export const ALL_RESULT_CODES = [...HIT_CODES, ...OUT_CODES, ...OTHER_CODES];

/** rbi 自动口径适用的结果码（E/FC/OTHER 恒 0；跑者去向微调后仍按此口径重算，除非 UI 手动锁定） */
const RBI_AUTO_CODES = new Set(['H1', 'H2', 'H3', 'HR', 'SH', 'SF', 'BB', 'HBP', 'IBB']);

const cleanBases = (bases) => ({
  1: bases?.[1] ?? null,
  2: bases?.[2] ?? null,
  3: bases?.[3] ?? null
});

/**
 * 强迫点表：打者上垒后各垒跑者是否被挤。
 * 1 垒跑者恒被挤；2 垒跑者被挤 ⇔ 1 垒有人；3 垒跑者被挤 ⇔ 1、2 垒都有人。
 */
export function forcedBases(bases) {
  return {
    1: !!bases?.[1],
    2: !!bases?.[1],
    3: !!(bases?.[1] && bases?.[2])
  };
}

/** 最前沿强迫点（被挤跑者的最大垒位；无则 0） */
export function leadForcedBase(bases) {
  const forced = forcedBases(bases);
  for (let b = 3; b >= 1; b -= 1) {
    if (bases?.[b] && forced[b]) return b;
  }
  return 0;
}

/**
 * 计算预推局面（不落库、不改引擎状态，仅供 UI 展示与 confirmPlay 消费）。
 *
 * @param {Object} params
 * @param {{1:Object|null,2:Object|null,3:Object|null}} params.bases 当前跑者表
 * @param {{playerId:number,name:string,number:string|number|null}|null} params.batter 打者
 * @param {string} params.code resultCode（ALL_RESULT_CODES ∪ WALK_CODES）
 * @param {string|null} [params.direction] 方向代码（仅用于 resultText）
 * @param {number|null} [params.outs] 当前出局数（G 第三出局封杀判定；缺省按 0 处理）
 * @returns {QrPreview}
 */
export function computePlayPreview({ bases, batter, code, direction = null, outs = null }) {
  const src = cleanBases(bases);
  const fates = {};
  const put = (runner, fate, fromBase) => {
    if (!runner || runner.playerId == null) return;
    fates[String(runner.playerId)] = { runner: { ...runner }, fate, fromBase, initialFate: fate };
  };
  // 同名次推进：既有跑者各推进 n 个垒位（≥4 回本垒得分）
  const advanceBy = (n) => {
    for (let from = 3; from >= 1; from -= 1) {
      const r = src[from];
      if (!r) continue;
      const target = from + n;
      put(r, target >= 4 ? 'score' : `base${target}`, from);
    }
  };
  // 跑者原地不动
  const stayAll = () => {
    for (let from = 1; from <= 3; from += 1) put(src[from], `base${from}`, from);
  };
  const stayExcept = (settled) => {
    for (let from = 1; from <= 3; from += 1) {
      const r = src[from];
      if (r && !settled.has(String(r.playerId))) put(r, `base${from}`, from);
    }
  };
  const retarget = (runner, fate) => {
    const entry = fates[String(runner.playerId)];
    if (entry) {
      entry.fate = fate;
      entry.initialFate = fate;
    }
  };

  switch (code) {
    case 'H1':
      advanceBy(1);
      put(batter, 'base1', 0);
      break;
    case 'H2':
      advanceBy(2);
      put(batter, 'base2', 0);
      break;
    case 'H3':
      advanceBy(3);
      put(batter, 'base3', 0);
      break;
    case 'HR':
      advanceBy(4);
      put(batter, 'score', 0);
      break;
    case 'G': {
      // #803：滚地球出局＝打者出局＋最前沿强迫链推进（一垒起连续占垒者依次挤进一垒位，
      // 满垒时三垒跑者回本垒进 runs）；非强迫跑者不动。操作者仍可在垒包确认中逐跑者否决
      // （applyPreviewBaseCycle 既有机制不变）。rbi 口径不变（G 不在 RBI_AUTO_CODES，恒 0）。
      // PR #811 复审 Major：2 出局时打者出局即第三出局，与完整版 LiveGame 同源口径
      // （l.outs++ 后 e==='G' && l.outs<3 才推进；封杀第三出局不得分）——跑者全部原地、不计分。
      if (Number(outs) >= 2) {
        stayAll();
        put(batter, 'out', 0);
        break;
      }
      const plan = resolveGroundOutForceAdvance({ runners: src });
      const settled = new Set();
      for (const move of plan.moves ?? []) {
        put(move.runner, `base${move.to}`, move.from);
        settled.add(String(move.runner.playerId));
      }
      for (const home of plan.homeRunners ?? []) {
        put(home.runner, 'score', home.from);
        settled.add(String(home.runner.playerId));
      }
      stayExcept(settled);
      put(batter, 'out', 0);
      break;
    }
    case 'F':
    case 'L':
      stayAll();
      put(batter, 'out', 0);
      break;
    case 'E':
      advanceBy(1);
      put(batter, 'base1', 0);
      break;
    case 'SH':
      advanceBy(1);
      put(batter, 'out', 0);
      break;
    case 'SF':
      stayAll();
      if (src[3]) retarget(src[3], 'score');
      put(batter, 'out', 0);
      break;
    case 'FC':
    case 'DP': {
      // 最前沿强迫点跑者出局（无强迫点时 MVP 退化为：FC 打者上一垒 / DP 仅打者出局）
      const lead = leadForcedBase(src);
      if (lead > 0) {
        for (let b = lead - 1; b >= 1; b -= 1) put(src[b], `base${b + 1}`, b);
        put(src[lead], 'out', lead);
        for (let b = lead + 1; b <= 3; b += 1) put(src[b], `base${b}`, b);
      } else {
        stayAll();
      }
      put(batter, code === 'DP' ? 'out' : 'base1', 0);
      break;
    }
    case 'BB':
    case 'HBP':
    case 'IBB': {
      // 强迫推进链：1→2→3→本垒（复用 LiveGame 的强迫链语义，非强迫跑者不动）
      const plan = resolveBatterForceAdvance({ batterBase: 1, runners: src, batter });
      const settled = new Set();
      for (const move of plan.moves ?? []) {
        put(move.runner, `base${move.to}`, move.from);
        settled.add(String(move.runner.playerId));
      }
      for (const home of plan.homeRunners ?? []) {
        put(home.runner, 'score', home.from);
        settled.add(String(home.runner.playerId));
      }
      stayExcept(settled);
      put(batter, 'base1', 0);
      break;
    }
    case 'OTHER':
    default: {
      // 审查 C2：OTHER 不再「stayAll + 打者上一垒」——一壘有人时原跑者会被无声覆盖消失。
      // 改为与强迫推进/四坏同语义的挤压链：打者上一垒，被挤跑者依次推进一垒位
      // （一壘→二壘→三壘→本壘，连锁挤压），非强迫跑者不动；被挤者仍可在壘包確認中微调。
      const plan = resolveBatterForceAdvance({ batterBase: 1, runners: src, batter });
      const settled = new Set();
      for (const move of plan.moves ?? []) {
        put(move.runner, `base${move.to}`, move.from);
        settled.add(String(move.runner.playerId));
      }
      for (const home of plan.homeRunners ?? []) {
        put(home.runner, 'score', home.from);
        settled.add(String(home.runner.playerId));
      }
      stayExcept(settled);
      put(batter, 'base1', 0);
      break;
    }
  }

  const scoreCount = Object.values(fates).filter((e) => e.fate === 'score').length;
  return {
    code,
    direction: direction ?? null,
    fates,
    originalBases: src,
    rbi: RBI_AUTO_CODES.has(code) ? scoreCount : 0,
    rbiManual: false
  };
}

/**
 * @typedef {Object} QrPreview
 * @property {string} code 结果码
 * @property {string|null} direction 方向代码
 * @property {Object} fates 跑者去向表 { [playerId]: { runner, fate:'base1'|'base2'|'base3'|'score'|'out'|'gone', fromBase:number, initialFate:string } }
 * @property {{1:Object|null,2:Object|null,3:Object|null}} originalBases 计算前跑者快照（垒包点击循环用）
 * @property {number} rbi 打点（自动或手动）
 * @property {boolean} rbiManual UI 是否手动锁定打点
 */

/** 由 fates 推导最终局面（confirmPlay 与 BaseConfirm 共用） */
export function derivePreview(preview) {
  const basesAfter = { 1: null, 2: null, 3: null };
  const runs = [];
  const outRunners = [];
  let batterOutcome = 'safe';
  let batterBase = null;
  for (const entry of Object.values(preview.fates)) {
    const { runner, fate, fromBase } = entry;
    if (fate === 'score') runs.push({ runner, fromBase });
    // 打者出局（fromBase 0）由 batterOutcome 表达，不进 outRunners——避免 outsAdded 把打者计两次
    else if (fate === 'out' && fromBase !== 0) outRunners.push({ runner, fromBase });
    else if (fate === 'base1' || fate === 'base2' || fate === 'base3') {
      basesAfter[Number(fate.slice(4))] = runner;
    }
    if (fromBase === 0) {
      batterOutcome = fate === 'out' ? 'out' : fate === 'score' ? 'score' : 'safe';
      batterBase = fate === 'base1' ? 1 : fate === 'base2' ? 2 : fate === 'base3' ? 3 : fate === 'score' ? 4 : null;
    }
  }
  const outsAdded = (batterOutcome === 'out' ? 1 : 0) + outRunners.length;
  const scoreCount = runs.length;
  const rbi = preview.rbiManual
    ? Math.max(0, Math.floor(Number(preview.rbi) || 0))
    : (RBI_AUTO_CODES.has(preview.code) ? scoreCount : 0);
  return { basesAfter, runs, outRunners, outsAdded, rbi, batterOutcome, batterBase };
}

// 垒包点击循环：佔垒 → 得分 → 出局 → 空 → 回到预推原位
const CYCLE_NEXT = {
  base1: 'score',
  base2: 'score',
  base3: 'score',
  score: 'out',
  out: 'gone'
};

/**
 * 点击某个垒位时循环该垒「关联跑者」的去向（打者不在微调范围）。
 * 关联跑者 = 该垒现占跑者；该垒为空时取该垒的预推前跑者（可能已被推到别的垒）。
 * @returns {boolean} 是否发生了变更
 */
export function applyPreviewBaseCycle(preview, base) {
  const b = Number(base);
  if (!(b >= 1 && b <= 3)) return false;
  const derived = derivePreview(preview);
  const occupant = derived.basesAfter[b];
  const original = preview.originalBases?.[b] ?? null;
  // 审查 C2 放宽：关联跑者三级回退——
  // ① 该垒现占者（打者占垒除外：打者去向不可调）；
  // ② 该垒预推前跑者（被挤走/被覆盖的原跑者，其 entry 仍可进入修正循环）；
  // ③ 预推落点在该垒的跑者（initialFate===base{b}；该垒现值已被循环成 score/out/gone 时也能继续调）。
  // 全部取不到（空垒且无关联跑者）才返回 false。
  const occupantEntry = occupant ? preview.fates[String(occupant.playerId)] : null;
  const originalEntry = original ? preview.fates[String(original.playerId)] : null;
  const entry = [
    occupantEntry && occupantEntry.fromBase !== 0 ? occupantEntry : null,
    originalEntry && originalEntry.fromBase !== 0 ? originalEntry : null,
    ...Object.values(preview.fates).filter(
      (e) => e.fromBase !== 0 && e.initialFate === `base${b}`
    ),
  ].find(Boolean);
  if (!entry || entry.fromBase === 0) return false;
  entry.fate = entry.fate === 'gone' ? entry.initialFate : (CYCLE_NEXT[entry.fate] ?? entry.initialFate);
  return true;
}

/** UI 手动锁定打点（此后局面微调不再重算 rbi） */
export function setPreviewRbi(preview, value) {
  preview.rbi = Math.max(0, Math.floor(Number(value) || 0));
  preview.rbiManual = true;
}
