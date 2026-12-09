// 门户大区查询纯函数（Issue #751 P2）—— 不依赖 vue/pinia/store，便于 node --test 直测
// 口径与后端 ChinaRegionGroups 对齐：region 取值 NORTH/NORTHEAST/EAST/CENTRAL/SOUTH/
// SOUTHWEST/NORTHWEST/ALL（大小写不敏感、ALL=不过滤）；provinceAdcode 为 6 位省份 adcode。
export const REGION_ALL = 'ALL';

// 七大区固定顺序（与后端目录一致：华北、东北、华东、华中、华南、西南、西北）
export const PORTAL_REGION_CODES = ['NORTH', 'NORTHEAST', 'EAST', 'CENTRAL', 'SOUTH', 'SOUTHWEST', 'NORTHWEST'];

// 省份 adcode 前两位 → 大区 code：31 个大陆省级按地理归属；
// 台湾（71）归属「全区」（反馈 6：可选取但仅作为全区代表，不能单独筛出）；
// 香港/澳门（81/82）归属「华南」（反馈 6：可选取，随华南筛选）
const PREFIX_TO_REGION = {
  11: 'NORTH', 12: 'NORTH', 13: 'NORTH', 14: 'NORTH', 15: 'NORTH',
  21: 'NORTHEAST', 22: 'NORTHEAST', 23: 'NORTHEAST',
  31: 'EAST', 32: 'EAST', 33: 'EAST', 34: 'EAST', 35: 'EAST', 36: 'EAST', 37: 'EAST',
  41: 'CENTRAL', 42: 'CENTRAL', 43: 'CENTRAL',
  44: 'SOUTH', 45: 'SOUTH', 46: 'SOUTH',
  50: 'SOUTHWEST', 51: 'SOUTHWEST', 52: 'SOUTHWEST', 53: 'SOUTHWEST', 54: 'SOUTHWEST',
  61: 'NORTHWEST', 62: 'NORTHWEST', 63: 'NORTHWEST', 64: 'NORTHWEST', 65: 'NORTHWEST',
  71: 'ALL', 81: 'SOUTH', 82: 'SOUTH'
};

/** 大区 code 归一化：缺省/空串/未知值一律回退 ALL（前端不抛错，避免脏 URL 打挂页面）。 */
export function normalizeRegionCode(value) {
  const raw = String(Array.isArray(value) ? value[0] ?? '' : value ?? '').trim().toUpperCase();
  if (!raw) return REGION_ALL;
  return PORTAL_REGION_CODES.includes(raw) ? raw : REGION_ALL;
}

/** 省份 adcode 归一化：仅接受目录内 6 位省份 adcode，其余回退空串（= 不按省收窄）。 */
export function normalizeProvinceAdcode(value) {
  const raw = String(Array.isArray(value) ? value[0] ?? '' : value ?? '').trim();
  if (!/^\d{6}$/.test(raw)) return '';
  // 港澳台（71/81/82）不参与省份下钻：台湾仅是「全区」的地图代表、港澳归华南，
  // 不得作为 provinceAdcode 合法化（否则 URL 会带出后端不认的省份参数）
  if (['71', '81', '82'].includes(raw.slice(0, 2))) return '';
  return regionCodeFromProvinceAdcode(raw) ? raw : '';
}

/** 6 位省份 adcode → 大区 code；台湾→ALL（全区）、港澳→SOUTH（华南）、非法值返回空串。 */
export function regionCodeFromProvinceAdcode(adcode) {
  const raw = String(adcode ?? '').trim();
  if (!/^\d{6}$/.test(raw)) return '';
  return PREFIX_TO_REGION[Number(raw.slice(0, 2))] || '';
}

/**
 * 生成列表/统计请求的过滤参数：ALL 或空值不产生字段（后端缺省即不过滤）。
 * @returns {{region?: string, provinceAdcode?: string}}
 */
export function buildRegionQuery(region, provinceAdcode) {
  const out = {};
  const code = normalizeRegionCode(region);
  if (code !== REGION_ALL) out.region = code;
  const province = normalizeProvinceAdcode(provinceAdcode);
  // 省份与所选大区冲突时以省份为准：只带 provinceAdcode（后端会反查大区）
  if (province) {
    if (out.region && regionCodeFromProvinceAdcode(province) !== out.region) delete out.region;
    out.provinceAdcode = province;
  }
  return out;
}

/** URL query → 选区态（URL 是运行时真相；缺省即 ALL；省份有效时反推所属大区）。 */
export function parseRegionQuery(query) {
  const source = query && typeof query === 'object' ? query : {};
  const region = normalizeRegionCode(source.region);
  const province = normalizeProvinceAdcode(source.provinceAdcode);
  const provinceRegion = province ? regionCodeFromProvinceAdcode(province) : '';
  // 省份优先级高于大区（与 buildRegionQuery 同口径）：省份有效时状态落到其所属大区
  if (provinceRegion) return { region: provinceRegion, provinceAdcode: province };
  return { region, provinceAdcode: province };
}

/**
 * 用户主动点击大区按钮时的选区调和：省份优先级高于大区（见 parseRegionQuery），
 * 若沿用旧省份会把刚点的大区解析回去，表现为「切换无反应」。
 * 因此省份不属于新大区时清掉省份，以用户刚点的大区为准；同区则保留省份。
 * 新大区为 ALL 时不动省份（由调用方显式清省份，保持既有行为）。
 * @returns {{region: string, provinceAdcode: string}}
 */
export function reconcileRegionSelection(region, provinceAdcode) {
  const code = normalizeRegionCode(region);
  const province = normalizeProvinceAdcode(provinceAdcode);
  if (!province || code === REGION_ALL) return { region: code, provinceAdcode: province };
  if (regionCodeFromProvinceAdcode(province) !== code) return { region: code, provinceAdcode: '' };
  return { region: code, provinceAdcode: province };
}

/**
 * 初始选区推导（分区页/Welcome 入口共用）：URL 是运行时真相，localStorage 只作缺省值。
 * - URL 显式给出 region/provinceAdcode（哪怕是脏值）→ 一律以 URL 归一化结果为准；
 *   脏值经 normalize* 回退 ALL，不静默套用本地默认值（避免「以为清掉了其实还在筛」）。
 * - URL 完全没有大区参数 → 采用 stored（可传 JSON 串或选区态对象）。
 *
 * @param {object|null|undefined} query 路由 query
 * @param {string|object|null|undefined} stored localStorage 原始串或 {region, provinceAdcode}
 * @returns {{region: string, provinceAdcode: string}}
 */
export function resolveInitialRegion(query, stored) {
  const source = query && typeof query === 'object' ? query : {};
  const pick = (value) => String(Array.isArray(value) ? value[0] ?? '' : value ?? '').trim();
  const urlHasScope = pick(source.region) !== '' || pick(source.provinceAdcode) !== '';
  if (urlHasScope) return parseRegionQuery(source);
  const fallback = typeof stored === 'string' ? parseRegionState(stored) : parseRegionQuery(stored);
  return { region: fallback.region, provinceAdcode: fallback.provinceAdcode };
}

/** 选区态 → localStorage JSON 串。 */
export function serializeRegionState(region, provinceAdcode) {
  const parsed = parseRegionQuery({ region, provinceAdcode });
  return JSON.stringify(parsed);
}

/** localStorage JSON 串 → 选区态（解析失败回退 ALL，绝不抛错）。 */
export function parseRegionState(raw) {
  if (raw == null || raw === '') return { region: REGION_ALL, provinceAdcode: '' };
  try {
    return parseRegionQuery(JSON.parse(String(raw)));
  } catch {
    return { region: REGION_ALL, provinceAdcode: '' };
  }
}

/** query 单值归一：数组按 query 语义 join，纯数字列表按数值排序，空值→空串。 */
function normalizeQueryValue(value) {
  if (value == null || value === '') return '';
  const text = Array.isArray(value) ? value.join(',') : String(value);
  if (text.includes(',') && /^\d/.test(text.trim())) {
    const parts = text.split(/[,，]/).map((part) => part.trim()).filter(Boolean);
    if (parts.length > 0 && parts.every((part) => /^\d+$/.test(part))) {
      return parts.map(Number).sort((a, b) => a - b).join(',');
    }
  }
  return text;
}

/**
 * 「仅大区/省份变化」判定（统计页去重用，评审 M4）：
 * 剥离 region/provinceAdcode 后其余 query 完全一致 → true。
 * 用途：Scope bar 写入后，统计页 URL watcher 发现「只变了大区且 store 已同步」即早退，
 * 避免一次切换发两轮请求（PortalStats 的 fromScopeBar）。
 *
 * 归一口径与此前 PortalStats 内置实现一致：数组型 query 按 join(',') 比较；
 * 纯数字列表按数值排序（2025,2024 与 2024,2025 视为相同）；null/undefined/'' 视为空串。
 *
 * @param {object|null|undefined} prev 变更前 query
 * @param {object|null|undefined} next 变更后 query
 * @param {string[]} [ignoreKeys] 忽略的键（默认 region/provinceAdcode）
 * @returns {boolean}
 */
export function sameQueryExceptRegion(prev, next, ignoreKeys = ['region', 'provinceAdcode']) {
  const ignored = new Set(ignoreKeys);
  const fingerprint = (query) => {
    const source = query && typeof query === 'object' ? query : {};
    return Object.keys(source)
      .filter((key) => !ignored.has(key))
      .sort()
      .map((key) => `${key}=${normalizeQueryValue(source[key])}`)
      .join('&');
  };
  return fingerprint(prev) === fingerprint(next);
}
