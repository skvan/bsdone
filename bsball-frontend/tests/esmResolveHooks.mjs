// #751 任务28 —— node --test 原生 ESM 解析兜底（仅供 store 级单测使用）
//
// 背景：src/stores/portalRegion.js 是 Vite 源码，依赖链中存在 node 原生 ESM
// 无法解析的形态——无扩展名导入（'../api/business'、'../utils/portalRegionQuery'）
// 与目录导入（'../i18n'），且 '../api/business' 会拉进 request.js 的
// import.meta.env / axios 深链，'../i18n' 会拉进 JSON 词典 + createI18n 副作用。
// store 级单测需要真实 store（pinia setup store），因此本钩子做三件事：
//   ① '../i18n'          → 内存 stub（i18n.global 仅暴露 t/te/locale；单测不读 regionLabel）
//   ② '../api/business'   → 内存 stub（fetchGroups 在单测中不会被调用）
//   ③ 其余解析失败时     → 依次补 '.js'、'/index.js' 重试（portalRegionQuery.js 走真实现）
//
// 用法：测试文件顶部 register(new URL('./esmResolveHooks.mjs', import.meta.url))
//（异步 loader 钩子，Node 20 可用；registerHooks 需 Node 22.15+，CI 用 Node 20 不支持），
// 随后的**动态** import 走钩子（静态 import 的模块图在测试文件求值前已解析完毕，钩子不可达）。
// node --test 每个测试文件独立子进程，钩子不外溢、不影响其余测试。
const dataModule = (code) => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');

const I18N_STUB = dataModule(
  // regionLabel 兜底路径用到的最小接口：t（键回显）、te（无键）、locale（语言切换重算）
  'export const i18n = { global: { t: (k) => String(k), te: () => false, locale: { value: "zh-CN" } } };'
);

const API_BUSINESS_STUB = dataModule(
  // store 只在 fetchGroups 里调用 regionApi.chinaGroups/chinaChildren（单测不触发）；
  // 其余命名导出仅保证同链 import 不炸
  'export const regionApi = { chinaGroups: async () => [], chinaChildren: async () => [] };'
  + 'export const eventApi = {};export const teamApi = {};export const systemApi = {};'
);

// 异步 resolve（module.register 要求）：await nextResolve
export async function resolve(specifier, context, nextResolve) {
  // ①② 深链短路：必须发生在「无扩展名补全」之前，否则会真加载 request.js/i18n 并炸
  if (/(^|\/)i18n$/.test(specifier)) {
    return { url: I18N_STUB, shortCircuit: true };
  }
  if (/(^|\/)api\/business$/.test(specifier)) {
    return { url: API_BUSINESS_STUB, shortCircuit: true };
  }
  try {
    return await nextResolve(specifier, context);
  } catch (err) {
    if (err?.code === 'ERR_MODULE_NOT_FOUND' || err?.code === 'ERR_UNSUPPORTED_DIR_IMPORT') {
      try {
        return await nextResolve(specifier + '.js', context);
      } catch {
        try {
          return await nextResolve(specifier + '/index.js', context);
        } catch {
          // 两种补全都失败：抛出原始错误，保持诊断信息可读
        }
      }
    }
    throw err;
  }
}
