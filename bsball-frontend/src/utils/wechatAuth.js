// 微信注册/登录前端状态工具（Issue #848）
// 负责：授权暂存（sessionStorage，用于回调页校验 state/区分场景与登录后跳转）、UA 判定、回调场景与租户兜底。
import { DEFAULT_TENANT_CODE, isSafeRedirect, resolveTenantCodeFromUser } from './tenantRoute.js';

export const WECHAT_PENDING_KEY = 'bs-ball-wechat-pending';
export const WX_LOGIN_SCRIPT_SRC = 'https://res.wx.qq.com/connect/zh_CN/htmledition/js/wxLogin.js';

export function isWechatInApp(userAgent) {
  return /MicroMessenger/i.test(String(userAgent || ''));
}

export function isMobileBrowser(userAgent) {
  return /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(String(userAgent || ''));
}

// 发起授权前暂存：state 用于回调页双校验（防 CSRF/串号），并记录用途（login/bind）与站内回跳目标。
export function buildWechatPending({ scene, state, purpose = 'login', mode = 'login', tenantCode, redirect = null } = {}) {
  return {
    scene,
    state: state || '',
    purpose,
    mode,
    tenantCode: tenantCode || DEFAULT_TENANT_CODE,
    redirect: isSafeRedirect(redirect) ? redirect : null
  };
}

export function saveWechatPending(pending) {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(WECHAT_PENDING_KEY, JSON.stringify(pending));
    }
  } catch {
    // 隐私模式等 sessionStorage 不可用：不阻断授权流程（回调页会退回 UA 推断 + 默认租户）
  }
  return pending;
}

export function readWechatPending() {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(WECHAT_PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.state) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearWechatPending() {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(WECHAT_PENDING_KEY);
  } catch {
    // ignore
  }
}

// 回调场景：state 匹配暂存时用暂存 scene；否则按 UA 推断（微信内=mp，其余=web）。
export function resolveWechatScene({ pending, queryState, userAgent } = {}) {
  if (pending && pending.state === queryState && (pending.scene === 'mp' || pending.scene === 'web')) {
    return pending.scene;
  }
  return isWechatInApp(userAgent) ? 'mp' : 'web';
}

// 登录/绑定完成后的站内跳转：安全 redirect > 安全 defaultPath > 租户首页。
export function resolvePostAuthPath({ tenantCode, redirect, defaultPath = null } = {}) {
  if (isSafeRedirect(redirect)) return redirect;
  if (isSafeRedirect(defaultPath)) return defaultPath;
  return `/${tenantCode || DEFAULT_TENANT_CODE}/`;
}

// 登录响应里的租户码兜底：用户对象 tenantCode/tenants > 授权暂存 tenantCode > 默认租户。
export function resolveLoginTenantCode(user, pending) {
  return resolveTenantCodeFromUser(user) || pending?.tenantCode || DEFAULT_TENANT_CODE;
}

let wxLoginLoader = null;

// 动态加载微信官方内嵌二维码脚本（仅 PC 扫码用；失败/超时由调用方降级为跳转 qrconnect 链接）。
export function loadWxLogin(timeoutMs = 10000) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('wxLogin unavailable'));
  }
  if (window.WxLogin) return Promise.resolve(window.WxLogin);
  if (wxLoginLoader) return wxLoginLoader;
  wxLoginLoader = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    let settled = false;
    const finish = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) {
        wxLoginLoader = null;
        reject(err);
      } else {
        resolve(window.WxLogin);
      }
    };
    const timer = setTimeout(() => finish(new Error('WxLogin load timeout')), timeoutMs);
    script.src = WX_LOGIN_SCRIPT_SRC;
    script.async = true;
    script.onload = () => {
      if (window.WxLogin) finish(null);
      else finish(new Error('WxLogin missing'));
    };
    script.onerror = () => finish(new Error('WxLogin load failed'));
    document.head.appendChild(script);
  });
  return wxLoginLoader;
}
