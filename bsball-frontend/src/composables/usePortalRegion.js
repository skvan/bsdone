// 门户大区组合式（Issue #751 P2）—— 页面侧唯一入口
// 职责：暴露请求参数 regionQuery()、URL⇄store 同步（URL 是运行时真相）、七大区目录、是否已筛选。
// 注意：不在 api/business.js 做全局拦截（那会把 region 污染进管理台请求）。
import { computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usePortalRegionStore } from '../stores/portalRegion';
import { buildRegionQuery, parseRegionQuery } from '../utils/portalRegionQuery';

export function usePortalRegion() {
  const store = usePortalRegionStore();
  const route = useRoute();
  const router = useRouter();

  const groups = computed(() => store.groups);
  const isFiltered = computed(() => store.isFiltered);

  // 请求参数：ALL/空 → {}（既有调用方无感）
  function regionQuery() {
    return store.query;
  }

  // 进入页面时以 URL 为准（缺省=ALL）
  function syncFromRoute() {
    return store.applyFromRoute(route?.query);
  }

  // 同路由仅 query 变化（浏览器前进/后退、外链）时让 store 跟随 URL；页面自身的
  // store.query watcher 负责重取数据。PortalStats 例外：它已有「仅大区变化 + store 已同步」
  // 去重 watcher（评审 M4），这里若先同步会把外部变更误判为 Scope bar 自身写入而跳过重取。
  if (route?.name !== 'PortalStats') {
    watch(
      () => [route?.query?.region, route?.query?.provinceAdcode],
      () => store.applyFromRoute(route?.query)
    );
  }

  // 初始选区推导：URL 优先，URL 缺省才用本地默认值（分区页首屏用；纯函数在 utils）
  function applyInitial(routeQuery) {
    return store.applyInitial(routeQuery ?? route?.query);
  }

  // 变更时写 URL（保留其它 query）+ 持久化为 Welcome 入口默认值
  // nextQuery 形如 { region: 'SOUTH' } / { region: 'ALL' }（后者等于清除）
  //
  // 【顺序约定，勿改】必须先写 store，再 router.replace：
  // 统计页（PortalStats）的 URL watcher 用「路由 query 只变了大区/省份 + store 已同步」
  // 判定这是 Scope bar 自己写入的回声并早退（fromScopeBar），否则一次切换会发两轮请求（评审 M4）。
  // 若调换顺序（先 replace 后写 store）或在 replace 之后再改 store，去重判定会全部落空。
  function writeRoute(nextQuery) {
    // syncSelected=false：writeRoute 是「先写 store 后写 URL」的回声路径，选中态
    // 已由调用方（setSelectedRegion）同步；若在此按 URL 重推会把「选中 ALL」打回未选取
    //（URL 无参数 = 未选取，无法表达选中 ALL，任务22）。
    store.applyFromRoute({ ...(nextQuery || {}) }, { syncSelected: false });
    store.persist();
    const merged = { ...(route?.query || {}) };
    const q = buildRegionQuery(store.region, store.provinceAdcode);
    delete merged.region;
    delete merged.provinceAdcode;
    Object.assign(merged, q);
    if (typeof router?.replace === 'function' && route) {
      return router.replace({ path: route.path, query: merged });
    }
    return Promise.resolve();
  }

  // 只改态不写 URL（分区页内部预览用）
  function setRegion(code) {
    store.setRegion(code);
  }

  function setProvince(adcode) {
    store.setProvince(adcode);
  }

  function clear() {
    store.clear();
  }

  function fetchGroups() {
    return store.fetchGroups();
  }

  return {
    store,
    region: computed(() => store.region),
    provinceAdcode: computed(() => store.provinceAdcode),
    regionLabel: computed(() => store.regionLabel),
    query: computed(() => store.query),
    groups,
    isFiltered,
    regionQuery,
    syncFromRoute,
    applyInitial,
    writeRoute,
    setRegion,
    setProvince,
    clear,
    fetchGroups,
    parseRegionQuery
  };
}
