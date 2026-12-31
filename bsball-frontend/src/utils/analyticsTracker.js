// 用户行为埋点浏览器接入：会话存储、批量上报（fetch keepalive）、页面可见性/离开监听
// 仅生产构建且非自动化浏览器启用；失败静默不重试；采集范围由功能目录白名单决定
import { createTrackCore } from '../domain/analytics/trackCore';
import { resolveTrackedPage, hasAction } from '../domain/analytics/featureCatalog';
import { resolveToken } from '../api/tokenStorage';
import { currentTenantCodeFromUrl } from '../utils/tenantRoute';

const FLUSH_INTERVAL_MS = 8000;

let core = null;
let initialized = false;
let flushTimer = null;

function isDisabled() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return true;
  if (import.meta.env && import.meta.env.DEV) return true;
  if (typeof navigator !== 'undefined' && navigator.webdriver === true) return true;
  return false;
}

function getStorage() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function newSessionId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `s-${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
    }
  } catch {
    // fall through
  }
  return `s-${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
}

function trackUrl() {
  const apiBase = (import.meta.env && import.meta.env.VITE_API_BASE) || '';
  return apiBase ? `${apiBase.replace(/\/+$/, '')}/portal/visit/track` : '/api/portal/visit/track';
}

function sendBatch(events) {
  const headers = { 'Content-Type': 'application/json' };
  const tenantCode = currentTenantCodeFromUrl();
  if (tenantCode) headers['X-Tenant-Code'] = tenantCode;
  const token = resolveToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    fetch(trackUrl(), {
      method: 'POST',
      credentials: 'include',
      keepalive: true,
      headers,
      body: JSON.stringify({ events })
    }).catch(() => {});
  } catch {
    // 上报失败静默丢弃
  }
}

function safe(fn) {
  try {
    fn();
  } catch {
    // 埋点异常静默忽略，不影响页面
  }
}

/**
 * 初始化埋点（幂等）：注册全局监听与 8 秒定时冲刷。
 */
export function initAnalytics() {
  if (initialized || isDisabled()) return;
  const storage = getStorage();
  if (!storage) return;
  initialized = true;
  core = createTrackCore({
    storage,
    now: () => Date.now(),
    newId: newSessionId,
    send: sendBatch,
    getAction: hasAction
  });
  flushTimer = window.setInterval(() => safe(() => core.flush()), FLUSH_INTERVAL_MS);
  document.addEventListener('visibilitychange', () => safe(() => {
    if (document.visibilityState === 'hidden') core.onHidden();
    else core.onVisible();
  }));
  window.addEventListener('pagehide', () => safe(() => core.onPageHide()));
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) safe(() => core.onPageShowPersisted());
  });
}

/**
 * 路由切换后调用：结束上一页（若受跟踪）并记录新页 page_view（未登记路由不采集）。
 * 同页仅 query/hash 变化（如 MY TEAM 切换球队 replace）不视为新页面访问。
 * @param {object} to vue-router 目标路由
 * @param {object} [from] vue-router 来源路由
 */
export function trackRouteChange(to, from) {
  if (!initialized || !core) return;
  safe(() => {
    if (from && to && typeof from.name === 'string' && from.name === to.name && from.path === to.path) return;
    core.onPageEnter(resolveTrackedPage(to));
  });
}

/**
 * 记录关键业务动作（仅目录内 actionKey 且当前处于受跟踪页面时生效）。
 * @param {string} actionKey 动作标识（见 featureCatalog ACTIONS）
 * @param {object} [props] 附加参数（白名单标量，服务端另做清洗）
 */
export function trackAction(actionKey, props) {
  if (!initialized || !core) return;
  safe(() => core.trackAction(actionKey, props));
}
