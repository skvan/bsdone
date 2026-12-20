// T4/#76 —— quickRecordErrorCharge 测试专用 ESM 解析钩子（不与 #751 esmResolveHooks.mjs 共用：
// 本钩子的 stub 面不同——persistence.js 还消费 api/request 的 OfflineQueuedError，
// 且 api/business 需 gameApi 命名导出；独立成文件避免影响既有 store 级单测）。
//
// 背景：persistence.js 依赖链在 node 原生 ESM 下无法解析——
//   ① '../../api/business' 无扩展名，且深链 request.js（import.meta.env / axios / element-plus）
//   ② '../../api/request' 深链 element-plus（node 不可加载）；persistence 只用
//      OfflineQueuedError（类型判定）与 isOfflineQueuedError，测试路径不触发网络
//   ③ '../../domain/earnedRun/livePlayEvent'、'../../utils/inningsFormat' 等纯逻辑模块
//      也是无扩展名导入
// build* 系列只读引擎状态、零副作用（文件头注释口径），stub 后可在 node 动态 import。
//
// 用法：测试文件顶部 register(new URL('./quickRecordResolveHooks.mjs', import.meta.url))
//（异步 loader 钩子，Node 20 可用；registerHooks 需 Node 22.15+，CI 用 Node 20 不支持），
// 随后的**动态** import 走钩子（静态 import 的模块图在测试文件求值前已解析完毕，钩子不可达）。
// node --test 每个测试文件独立子进程，钩子不外溢、不影响其余测试。
const dataModule = (code) => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');

const API_BUSINESS_STUB = dataModule(
  // persistence 只消费 gameApi（build* 不触网；saveGame/reconstructHalfInning 不在本测试路径）
  'export const gameApi = {};export const eventApi = {};export const teamApi = {};export const systemApi = {};'
);

const API_REQUEST_STUB = dataModule(
  'export class OfflineQueuedError extends Error {}'
  + 'export function isOfflineQueuedError(e) { return e instanceof OfflineQueuedError; }'
);

// 异步 resolve（module.register 要求）：await nextResolve
export async function resolve(specifier, context, nextResolve) {
  // ①② 深链短路：必须发生在「无扩展名补全」之前，否则会真加载 request.js 并炸
  if (/(^|\/)api\/business$/.test(specifier)) {
    return { url: API_BUSINESS_STUB, shortCircuit: true };
  }
  if (/(^|\/)api\/request$/.test(specifier)) {
    return { url: API_REQUEST_STUB, shortCircuit: true };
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
