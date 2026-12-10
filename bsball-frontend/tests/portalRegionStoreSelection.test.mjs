// #751 任务28（复验 F1）—— Scope bar 切区必须与 store.selectedRegion 恒一致（store 级单测）
//
// 缺陷回顾：PortalRegionBar 的 onChange/onClear 直接调 writeRoute() 绕过
// setSelectedRegion；writeRoute 是「先写 store 后写 URL」的回声路径
//（applyFromRoute(..., { syncSelected: false }) + persist()），不重推选中态——
// stale 的 selectedRegion（如 'ALL'）被 persist 一并入 localStorage，重进分区页
// 即「hero=华东、地图全区亮起」的口径分裂。
//
// 覆盖路径（用户点名 4 条交叉路径 + 1 条组件接线防回归）：
//   T1 分区页选 ALL → 他页 Scope bar 切 EAST → 重进分区页：selectedRegion='EAST'、region='EAST'、无 stale
//   T2 反向：他页切 EAST → 分区页选 ALL → 重进：selectedRegion='ALL'、region='ALL'
//   T3 Scope bar 切 EAST 后 onClear → 未选取态（selectedRegion=null，storage 无字段残留）
//   T4 URL 直达 ?region=EAST（applyInitial）与外部路由变化（applyFromRoute 默认同步）
//   T5 PortalRegionBar.vue onChange/onClear 接线断言（先 setSelectedRegion 再 writeRoute）
//
// 运行：node --test tests/（无额外 flag；模块解析由 tests/esmResolveHooks.mjs
// 在文件内 register 完成，只影响本测试进程）。
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
// 钩子文件是普通 .js 模块（无外部依赖），可直接静态导入其 resolve 函数；
// registerHooks 同步注册（当前线程立即生效），随后动态 import 走钩子链
//（静态 import 的模块图在求值前已解析，钩子不可达 → store 必须动态 import）
import { resolve } from './esmResolveHooks.mjs';
registerHooks({ resolve });

// localStorage stub：store 的 persist()/readStoredRegion/readStoredSelection 依赖；
// 须在 import store 前就绪（store 顶层求值虽不触库，保证时序无隐患）
const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
  clear: () => storage.clear()
};

const { createPinia, setActivePinia } = await import('pinia');
const { usePortalRegionStore, PORTAL_REGION_STORAGE_KEY } = await import('../src/stores/portalRegion.js');

beforeEach(() => storage.clear());

function freshStore() {
  setActivePinia(createPinia());
  return usePortalRegionStore();
}

/** 读 localStorage 持久化原文（断言 stale 用） */
function storedRaw() {
  const raw = storage.get(PORTAL_REGION_STORAGE_KEY);
  return raw ? JSON.parse(raw) : null;
}

/**
 * writeRoute 的 node 级等价模拟（composable 内的 writeRoute 依赖 vue-router，
 * 需要组件 setup 上下文；其核心语义就是这两步 + router.replace）：
 *   store.applyFromRoute({ ...nextQuery }, { syncSelected: false }); store.persist();
 * nextQuery 由调用方携带 reconcile 后的完整态（修复后 PortalRegionBar/分区页同构）。
 */
function echoWriteRoute(store, nextQuery) {
  store.applyFromRoute({ ...(nextQuery || {}) }, { syncSelected: false });
  store.persist();
}

// ---- T1：分区页选 ALL → 他页 Scope bar 切 EAST → 重进分区页 ----
test('分区页选 ALL → 他页 Scope bar 切 EAST → 重进分区页：selectedRegion/region 恒一致无 stale', () => {
  const store = freshStore();
  // 分区页地图选 ALL（分区页正确接线：setSelectedRegion → writeRoute 回声）
  store.setSelectedRegion('ALL');
  echoWriteRoute(store, { region: store.region, provinceAdcode: store.provinceAdcode });
  assert.equal(store.selectedRegion, 'ALL');
  assert.equal(store.region, 'ALL');
  assert.equal(storedRaw().selectedRegion, 'ALL');

  // 他页 Scope bar 切 EAST（修复后接线：setSelectedRegion → writeRoute 完整态）
  store.setSelectedRegion('EAST');
  echoWriteRoute(store, { region: store.region, provinceAdcode: store.provinceAdcode });
  assert.equal(store.selectedRegion, 'EAST');
  assert.equal(store.region, 'EAST');
  // 关键断言：persist 入库无 stale（修复前此处 selectedRegion 仍 'ALL'）
  assert.equal(storedRaw().region, 'EAST');
  assert.equal(storedRaw().selectedRegion, 'EAST');

  // 重进分区页（URL 无参数 → applyInitial 读 localStorage 显式字段）
  store.applyInitial({});
  assert.equal(store.selectedRegion, 'EAST');
  assert.equal(store.region, 'EAST');
  assert.equal(store.provinceAdcode, '');
});

// ---- T2：反向路径 ----
test('反向：他页切 EAST → 分区页选 ALL → 重进：selectedRegion=ALL、region=ALL 无 stale', () => {
  const store = freshStore();
  // 他页 Scope bar 切 EAST
  store.setSelectedRegion('EAST');
  echoWriteRoute(store, { region: store.region, provinceAdcode: store.provinceAdcode });
  assert.equal(storedRaw().selectedRegion, 'EAST');

  // 分区页地图选 ALL（URL 变无参数，回声 same 保护不得把选中态打回 null）
  store.setSelectedRegion('ALL');
  echoWriteRoute(store, { region: store.region, provinceAdcode: store.provinceAdcode });
  assert.equal(store.selectedRegion, 'ALL');
  assert.equal(store.region, 'ALL');
  assert.equal(storedRaw().region, 'ALL');
  assert.equal(storedRaw().selectedRegion, 'ALL');

  // 重进（URL 无参数）
  store.applyInitial({});
  assert.equal(store.selectedRegion, 'ALL');
  assert.equal(store.region, 'ALL');
});

// ---- T3：onClear → 未选取态 ----
test('Scope bar 切 EAST 后 onClear → 未选取态：selectedRegion=null、storage 无字段残留', () => {
  const store = freshStore();
  store.setSelectedRegion('EAST');
  echoWriteRoute(store, { region: store.region, provinceAdcode: store.provinceAdcode });
  assert.equal(store.selectedRegion, 'EAST');

  // 清除（修复后接线：setSelectedRegion(null) → writeRoute；URL 变无参数）
  store.setSelectedRegion(null);
  echoWriteRoute(store, { region: store.region, provinceAdcode: store.provinceAdcode });
  assert.equal(store.selectedRegion, null);
  assert.equal(store.region, 'ALL');
  assert.equal(store.provinceAdcode, '');
  // 未选取不写 selectedRegion 字段（与 store.persist 口径一致：读侧按 region 反推）
  const raw = storedRaw();
  assert.equal(raw.region, 'ALL');
  assert.equal('selectedRegion' in raw, false);

  // 重进分区页：旧存储无字段按 region 反推（ALL → 未选取）
  store.applyInitial({});
  assert.equal(store.selectedRegion, null);
  assert.equal(store.region, 'ALL');
});

// ---- T4：URL 直达 ?region=EAST ----
test('URL 直达 ?region=EAST：applyInitial 归一选中态；外部路由变化经 applyFromRoute 默认同步', () => {
  const store = freshStore();
  // 分区页直达 ?region=EAST（URL 带参数 → 按 URL 归一化结果恢复选中态）
  store.applyInitial({ region: 'EAST' });
  assert.equal(store.selectedRegion, 'EAST');
  assert.equal(store.region, 'EAST');
  assert.equal(store.provinceAdcode, '');

  // 他页路由前进/后退到 ?region=NORTH（syncFromRoute → applyFromRoute 默认同步）
  store.applyFromRoute({ region: 'NORTH' });
  assert.equal(store.selectedRegion, 'NORTH');
  assert.equal(store.region, 'NORTH');
});

// ---- T5：组件接线防回归 ----
test('PortalRegionBar onChange/onClear 接线：必须先 setSelectedRegion 再 writeRoute（防回归）', async () => {
  const src = await readFile(
    new URL('../src/components/portal/PortalRegionBar.vue', import.meta.url),
    'utf8'
  );
  const onChange = src.match(/async function onChange\(event\) \{[\s\S]*?\n\}/)?.[0] || '';
  const onClear = src.match(/async function onClear\(\) \{[\s\S]*?\n\}/)?.[0] || '';
  assert.ok(onChange, 'onChange 函数体未提取到');
  assert.ok(onClear, 'onClear 函数体未提取到');
  // onChange：先同步选中态（Scope bar 的 ALL=未选取），再走回声路径携带完整态
  assert.match(onChange, /store\.setSelectedRegion\(next === 'ALL' \? null : next\);/);
  assert.match(onChange, /await writeRoute\(\{ region: store\.region, provinceAdcode: store\.provinceAdcode \}\);/);
  // onClear：清除 = 未选取
  assert.match(onClear, /store\.setSelectedRegion\(null\);/);
  assert.match(onClear, /await writeRoute\(\{ region: store\.region, provinceAdcode: store\.provinceAdcode \}\);/);
  // writeRoute 参数不得退化为 { region: next }（会覆盖 reconcile 后的省份归一）
  assert.doesNotMatch(onChange, /writeRoute\(\{ region: next \}\)/);
  assert.doesNotMatch(onClear, /writeRoute\(\{ region: 'ALL' \}\)/);
});
