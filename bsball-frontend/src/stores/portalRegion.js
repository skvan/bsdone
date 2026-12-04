// 门户大区过滤态（Issue #751 P2）—— 写法照 portalTheme.js（setup store + 手写 localStorage 四段式）
// 存储键 bs-ball-portal-region，JSON {region, provinceAdcode}；默认 region='ALL'、provinceAdcode=''
//
// 优先级（写死）：URL query 是运行时真相（applyFromRoute 在路由进入时同步），
// localStorage 只作为 Welcome 入口（分区地图页）的默认值 —— 页面上的变更同时 router.replace + persist。
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { i18n } from '../i18n';
import { regionApi } from '../api/business';
import {
  REGION_ALL,
  PORTAL_REGION_CODES,
  buildRegionQuery,
  normalizeRegionCode,
  parseRegionQuery,
  parseRegionState,
  resolveInitialRegion,
  serializeRegionState
} from '../utils/portalRegionQuery';

export const PORTAL_REGION_STORAGE_KEY = 'bs-ball-portal-region';

function readStoredRegion() {
  try {
    return parseRegionState(localStorage.getItem(PORTAL_REGION_STORAGE_KEY));
  } catch {
    return { region: REGION_ALL, provinceAdcode: '' };
  }
}

export const usePortalRegionStore = defineStore('portalRegion', () => {
  const region = ref(REGION_ALL);
  const provinceAdcode = ref('');
  const groups = ref([]);
  // 省份 adcode → 简体名（/api/region/china/children 的 level=1 行；拿不到时省份行不渲染）
  const provinceNames = ref({});
  const loaded = ref(false);
  // 单飞：并发 fetchGroups 复用同一个 Promise（门户首屏多页共用目录）
  let inflight = null;

  // 请求过滤参数：ALL/空 → 不产生字段（withQuery 也会跳过 undefined/空串）
  const query = computed(() => buildRegionQuery(region.value, provinceAdcode.value));
  // 评审 n9：以「空对象判定」为准（只选省份时也要显示清除入口）
  const isFiltered = computed(() => Object.keys(query.value).length > 0);
  // 展示名：优先 i18n region.<code 小写>，缺键回退后端 name（中文简体目录名）
  const regionLabel = computed(() => {
    const code = normalizeRegionCode(region.value);
    if (code === REGION_ALL) return i18n.global.t('region.all');
    const key = `region.${code.toLowerCase()}`;
    void i18n.global.locale.value; // 语言切换时重算
    if (i18n.global.te(key)) return String(i18n.global.t(key));
    const group = groups.value.find((g) => String(g?.code || '').toUpperCase() === code);
    return String(group?.name || code);
  });

  function persist() {
    try {
      localStorage.setItem(
        PORTAL_REGION_STORAGE_KEY,
        serializeRegionState(region.value, provinceAdcode.value)
      );
    } catch {
      // ignore
    }
  }

  // 只改内存态（不写 storage / 不改 URL）—— URL 由 router.replace 负责
  function setRegion(next) {
    const code = normalizeRegionCode(next);
    region.value = code;
    // 省份与大区冲突时清掉省份（后端两者同时给出会 400）
    if (provinceAdcode.value && code !== REGION_ALL) {
      const parsed = parseRegionQuery({ region: code, provinceAdcode: provinceAdcode.value });
      provinceAdcode.value = parsed.provinceAdcode;
    }
  }

  function setProvince(next) {
    const parsed = parseRegionQuery({ region: region.value, provinceAdcode: next });
    provinceAdcode.value = parsed.provinceAdcode;
    if (parsed.provinceAdcode) region.value = parsed.region;
  }

  function clear() {
    region.value = REGION_ALL;
    provinceAdcode.value = '';
  }

  // Welcome 入口默认值：仅在没有任何 URL 大区参数时由分区页显式调用
  function hydrateFromStorage() {
    const stored = readStoredRegion();
    region.value = stored.region;
    provinceAdcode.value = stored.provinceAdcode;
    return stored;
  }

  // 初始选区推导：URL 优先，URL 缺省才用本地默认值（纯函数见 utils/portalRegionQuery）
  function applyInitial(routeQuery) {
    const next = resolveInitialRegion(routeQuery, readStoredRegion());
    region.value = next.region;
    provinceAdcode.value = next.provinceAdcode;
    return next;
  }

  // URL query 是运行时真相：缺省即回到 ALL（不读 storage，避免「静默筛选」）
  function applyFromRoute(routeQuery) {
    const parsed = parseRegionQuery(routeQuery);
    region.value = parsed.region;
    provinceAdcode.value = parsed.provinceAdcode;
    return parsed;
  }

  async function fetchGroups() {
    if (loaded.value) return groups.value;
    if (inflight) return inflight;
    inflight = (async () => {
      try {
        const [groupRes, provinceRes] = await Promise.allSettled([
          regionApi.chinaGroups(),
          regionApi.chinaChildren()
        ]);
        // 只有目录真正拿到才算加载成功：拉取失败不置 loaded，会话内下次仍可重试
        const groupsOk = groupRes.status === 'fulfilled' && Array.isArray(groupRes.value);
        const rows = groupsOk ? groupRes.value : [];
        // 只保留目录内七大区（后端顺序为准，缺失项按固定顺序补齐空壳，避免下拉缺项）
        const byCode = new Map(rows.map((g) => [String(g?.code || '').toUpperCase(), g]));
        groups.value = PORTAL_REGION_CODES.map(
          (code) => byCode.get(code) ?? { code, name: code, provinceAdcodes: [] }
        );
        const provinces = provinceRes.status === 'fulfilled' && Array.isArray(provinceRes.value) ? provinceRes.value : [];
        const names = {};
        for (const row of provinces) {
          const adcode = String(row?.adcode || '').trim();
          const name = String(row?.name || '').trim();
          if (/^\d{6}$/.test(adcode) && name) names[adcode] = name;
        }
        provinceNames.value = names;
        if (groupsOk) loaded.value = true;
        return groups.value;
      } finally {
        // 单飞闸门必须在失败路径也释放，否则一次失败会永久复用已 reject 的 Promise
        inflight = null;
      }

    })();
    return inflight;
  }

  return {
    region,
    provinceAdcode,
    groups,
    provinceNames,
    loaded,
    query,
    isFiltered,
    regionLabel,
    setRegion,
    setProvince,
    clear,
    hydrateFromStorage,
    applyInitial,
    applyFromRoute,
    persist,
    fetchGroups
  };
});
