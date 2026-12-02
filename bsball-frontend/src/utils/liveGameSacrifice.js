// 牺牲打判定（2026-11-10 口径，2026-12-02 补充「失误 + 牺牲打」）
// 1) 「上一棒内推进（牺牲打）」补记规则：只有上一棒已经记成击球出局时才能补记；补记后回减 1 个 AB。
//    - 飞球/平飞出局且跑者回本垒：SF
//    - 滚地/触杀出局：SH（跑者回本垒时同时记 RBI）
//    - 已经记过 SF/SH、安打、保送、触身、失误、野选等结果不补记。
// 2) 「失误 + 牺牲打」击球结果：打者因失误安全上垒，但仍按正常防守时的结果记牺牲打；
//    击球结果时即记 SF/SH 与投手 pitchSf/pitchSh（不计 AB），跑者得分时再补 RBI。

const FLY_OUT_CODES = new Set(["F", "L", "OUT_F", "OUT_L"]);
const GROUND_OUT_CODES = new Set(["G", "TAG", "OUT_G", "OUT_TAG"]);
const ALREADY_SACRIFICE_CODES = new Set(["SF", "SH"]);

/**
 * 判定一次「上一棒内推进（牺牲打）」是否可以补记牺牲打。
 * @param {{resultCode?: string, toBase?: number}} params
 * @returns {{resultCode: 'SF'|'SH', creditRbi: boolean}|null}
 */
export function resolveSacrificeCredit({ resultCode, toBase } = {}) {
  const code = String(resultCode ?? "").trim().toUpperCase();
  if (!code || ALREADY_SACRIFICE_CODES.has(code)) return null;
  const reachedHome = Number(toBase) === 4;
  if (FLY_OUT_CODES.has(code)) {
    // 飞球出局但跑者没有得分，只是普通高飞推进，不记 SF
    return reachedHome ? { resultCode: "SF", creditRbi: true } : null;
  }
  if (GROUND_OUT_CODES.has(code)) {
    return { resultCode: "SH", creditRbi: reachedHome };
  }
  return null;
}

// 「失误 + 牺牲打」按击球类型判定应补记的牺牲打类型（#735）：
// - 飞球/平飞/内野高飞：正常接杀即为高飞牺牲 → SF；
// - 滚地/强袭滚地/短打：正常守备完成出局即为牺牲触击 → SH。
// 未知球种不补记，避免拼写错误被兜底成 SH。
const FLY_BIP_PREFIXES = new Set(["bip:fly", "bip:ld", "bip:pop"]);
const GROUND_BIP_PREFIXES = new Set(["bip:g", "bip:hg", "bip:b"]);
const ERROR_SACRIFICE_SUFFIX = ":sac:e";

/**
 * 从击出代码（如 bip:fly:sac:e）解析「失误 + 牺牲打」应记的牺牲打类型。
 * @param {string} bipCode 击出代码
 * @returns {'SF'|'SH'|null} 非「失误 + 牺牲打」或未知球种返回 null
 */
export function resolveErrorSacrificeType(bipCode) {
  const code = String(bipCode ?? "").trim().toLowerCase();
  if (!code.startsWith("bip:") || !code.endsWith(ERROR_SACRIFICE_SUFFIX)) return null;
  const prefix = code.slice(0, -ERROR_SACRIFICE_SUFFIX.length);
  if (FLY_BIP_PREFIXES.has(prefix)) return "SF";
  return GROUND_BIP_PREFIXES.has(prefix) ? "SH" : null;
}

// 9.08(b)：牺牲短打中守备方无失误地选择杀前位跑者但未成功（野手选择、无跑者出局），
// 打者因野手选择安全上垒仍记 SH（不计 AB）；若打者本可安全上垒（普通击球）应选安打，不走此分支。
const SAFE_SAC_BUNT_BIP = new Set(["bip:b:sac:fc"]);

/**
 * 判断「牺牲短打（安全）→ 因野手选择安全上垒」击出代码。
 * @param {string} bipCode 击出代码
 * @returns {boolean}
 */
export function isSafeSacrificeBunt(bipCode) {
  return SAFE_SAC_BUNT_BIP.has(String(bipCode ?? "").trim().toLowerCase());
}
