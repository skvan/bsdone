// 门户大区过滤态（Issue #751 P2）—— 写法照 portalTheme.js（setup store + 手写 localStorage 四段式）
// 存储键 bs-ball-portal-region，JSON {region, provinceAdcode, selectedRegion?}；默认 region='ALL'、provinceAdcode=''
//
// 优先级（写死）：URL query 是运行时真相（applyFromRoute 在路由进入时同步），
// localStorage 只作为 Welcome 入口（分区地图页）的默认值 —— 页面上的变更同时 router.replace + persist。
//
// 任务22（反馈 3）：「视觉选中态」与「数据过滤范围」解耦——
//   region 语义不变（ALL=不过滤），新增显式选中标记 selectedRegion：
//   null = 未选取（分区页 8 键全暗、34 省全暗）| 'ALL' = 全区亮起 | 七区码 = 该区亮起。
//   两种态的数据口径都是 region='ALL'（不筛选），hero 文案 / 入口卡行为不变。
//   URL 只能表达七区（?region=EAST）与无参数（未选取）——「选中 ALL」仅靠 localStorage
//   的 selectedRegion 字段恢复；旧存储无该字段时按 region 反推（ALL → 未选取）。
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
  reconcileRegionSelection,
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

/** 读 localStorage 里的显式选中态（selectedRegion 字段；无字段返回 undefined = 旧存储）。 */
function readStoredSelection() {
  try {
    const raw = JSON.parse(localStorage.getItem(PORTAL_REGION_STORAGE_KEY) || 'null');
    const v = raw && typeof raw === 'object' ? raw.selectedRegion : undefined;
    if (v === REGION_ALL || PORTAL_REGION_CODES.includes(v)) return v;
  } catch {
    // ignore：解析失败按旧存储处理
  }
  return undefined;
}

export const usePortalRegionStore = defineStore('portalRegion', () => {
  const region = ref(REGION_ALL);
  const provinceAdcode = ref('');
  // 显式选中态：null=未选取 | 'ALL'=全区亮起 | 七区码。初始未选取（任务22）。
  const selectedRegion = ref(null);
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
      // 任务22：serializeRegionState 只产出 URL 可表达的 {region, provinceAdcode}；
      // 「选中 ALL / 未选取」在 URL 上同为无参数，需额外写入 selectedRegion 才能恢复全区亮起。
      // 未选取（null）不写字段：读侧按 region 反推（ALL → 未选取），新旧行为一致。
      const payload = JSON.parse(serializeRegionState(region.value, provinceAdcode.value));
      if (selectedRegion.value) payload.selectedRegion = selectedRegion.value;
      localStorage.setItem(PORTAL_REGION_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }

  // 只改内存态（不写 storage / 不改 URL）—— URL 由 router.replace 负责
  function setRegion(next) {
    // 评审修复：省份优先级高于大区，切换大区时必须清掉不属新区的省份，否则点击会被解析回原大区（no-op）
    const selection = reconcileRegionSelection(next, provinceAdcode.value);
    region.value = selection.region;
    provinceAdcode.value = selection.provinceAdcode;
  }

  function setProvince(next) {
    const parsed = parseRegionQuery({ region: region.value, provinceAdcode: next });
    provinceAdcode.value = parsed.provinceAdcode;
    if (parsed.provinceAdcode) region.value = parsed.region;
  }

  function clear() {
    region.value = REGION_ALL;
    provinceAdcode.value = '';
    // 清除 = 未选取（Scope bar / 入口卡的清清除与地图视觉态同口径）
    selectedRegion.value = null;
  }

  /**
   * 设置显式选中态（任务22）：null=取消选取回未选取；'ALL'=全区亮起；七区码=该区亮起。
   * 数据口径 region 同步：null/'ALL' → 'ALL'（不过滤），七区 → 该区。
   * null/'ALL' 清省份下钻（与旧 onSelect 的 next==='ALL' 清省份行为一致）；
   * 七区时省份不属该区则清（reconcileRegionSelection 同口径）。
   */
  function setSelectedRegion(next) {
    const code = next == null || next === '' ? null : String(next);
    if (code !== null && code !== REGION_ALL && !PORTAL_REGION_CODES.includes(code)) {
      // 脏值回退未选取（normalizeRegionCode 同口径，前端不抛错）
      selectedRegion.value = null;
      region.value = REGION_ALL;
      provinceAdcode.value = '';
      return;
    }
    selectedRegion.value = code;
    if (code === null || code === REGION_ALL) {
      region.value = REGION_ALL;
      provinceAdcode.value = '';
      return;
    }
    const selection = reconcileRegionSelection(code, provinceAdcode.value);
    region.value = selection.region;
    provinceAdcode.value = selection.provinceAdcode;
  }

  // Welcome 入口默认值：仅在没有任何 URL 大区参数时由分区页显式调用
  function hydrateFromStorage() {
    const stored = readStoredRegion();
    region.value = stored.region;
    provinceAdcode.value = stored.provinceAdcode;
    // 任务22：同步显式选中态（新存储用 selectedRegion 字段；旧存储按 region 反推）
    const explicit = readStoredSelection();
    selectedRegion.value =
      explicit !== undefined
        ? explicit
        : stored.region !== REGION_ALL
          ? stored.region
          : null;
    return stored;
  }

  // 初始选区推导：URL 优先，URL 缺省才用本地默认值（纯函数见 utils/portalRegionQuery）
  function applyInitial(routeQuery) {
    const source = routeQuery && typeof routeQuery === 'object' ? routeQuery : {};
    const pick = (value) => String(Array.isArray(value) ? value[0] ?? '' : value ?? '').trim();
    const urlHasScope = pick(source.region) !== '' || pick(source.provinceAdcode) !== '';
    const stored = readStoredRegion();
    const next = resolveInitialRegion(source, stored);
    region.value = next.region;
    provinceAdcode.value = next.provinceAdcode;
    // 任务22：选中态恢复 —— URL 带参数 → URL 归一化结果（region=ALL 不可能出现：
    // buildRegionQuery 对 ALL 不写参数，脏值归一化回退 ALL 也按未选取处理）；
    // URL 无参数 → localStorage 的 selectedRegion 字段（旧存储按 region 反推，ALL → 未选取）。
    if (urlHasScope) {
      selectedRegion.value = next.region === REGION_ALL ? null : next.region;
    } else {
      const explicit = readStoredSelection();
      selectedRegion.value =
        explicit !== undefined
          ? explicit
          : next.region !== REGION_ALL
            ? next.region
            : null;
    }
    return next;
  }

  // URL query 是运行时真相：缺省即回到 ALL（不读 storage，避免「静默筛选」）
  // opts.syncSelected=false：writeRoute 直接回声路径（调用方 setSelectedRegion 已同步选中态）。
  // 默认同步：URL 带 ?region=EAST → 选中 EAST；无参数 → 未选取（URL 无法表达「选中 ALL」）。
  // 幂等保护：URL 解析结果与 store 现值一致时是本页 writeRoute 的 router.replace 回声
  //（选中 ALL → URL 清参数 → query watcher 再触发），不得按「无参数=未选取」重推，
  // 否则刚设置的选中 ALL 会被打回未选取；真正的外部变化（前进/后退/外链）必然与现值不同。
  function applyFromRoute(routeQuery, opts) {
    const parsed = parseRegionQuery(routeQuery);
    const same =
      parsed.region === region.value && parsed.provinceAdcode === provinceAdcode.value;
    region.value = parsed.region;
    provinceAdcode.value = parsed.provinceAdcode;
    if ((!opts || opts.syncSelected !== false) && !same) {
      selectedRegion.value = parsed.region === REGION_ALL ? null : parsed.region;
    }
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
    selectedRegion,
    setSelectedRegion,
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
