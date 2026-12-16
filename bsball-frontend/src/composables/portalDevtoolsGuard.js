// 开发者工具检测上报（Issue #778 无感化）
// 只做三件事：控制台 getter 探针检测、命中后按 8 分钟节流上报、首次命中输出控制台版权声明。
// 不遮挡页面、不注入 debugger 断点、不拦截 F12 等快捷键——前端拦截不是安全边界，
// 真正的防抓取依赖接口限流、鉴权与监控（见安全专项）。
import { watch } from 'vue';
import { useAppConfigStore } from '../stores/appConfig';
import { useAuthStore } from '../stores/auth';
import { resolveToken, currentTenantCode } from '../api/tokenStorage';
import { reportDevtoolsIssue } from '../api/request';

const SCAN_INTERVAL_MS = 4000;
const REPORT_THROTTLE_KEY = 'bsball_devtools_report_at';
const REPORT_THROTTLE_MS = 480 * 1000;
const APP_VERSION = import.meta.env.VITE_APP_VERSION;

let scanTimer = null;
let guardActive = false; // 当前路径是否处于检测范围（非管理端）
let installed = false;
let lastDetected = false;
let routerRef = null;

function isAdminPath(path) {
  return /\/admin(\/|$)/.test(String(path || ''));
}

function guardEnabled() {
  // 本地 vite dev 关闭检测：IDE 内嵌预览/检查器会制造控制台渲染，产生无意义上报
  if (import.meta.env.DEV) return false;
  try {
    return useAppConfigStore().portalDevtoolsGuard !== false;
  } catch {
    return true;
  }
}

// 豁免：已登录且 superAdmin 或 username=admin
function isExemptUser() {
  try {
    if (typeof localStorage === 'undefined' || !resolveToken(currentTenantCode())) return false;
    const user = useAuthStore().user;
    if (!user) return false;
    if (user.superAdmin === true) return true;
    return String(user.username || '').trim().toLowerCase() === 'admin';
  } catch {
    return false;
  }
}

function detectionActive() {
  return guardEnabled() && !isExemptUser();
}

function noticeEnabled() {
  try {
    return guardEnabled() && useAppConfigStore().portalDevtoolsGuardCopyrightNotice !== false;
  } catch {
    return guardEnabled();
  }
}

// 控制台 getter 探针：仅在控制台实际渲染对象时触发，正常浏览不会误报
function probeConsole() {
  let detected = false;
  const mark = () => {
    detected = true;
  };
  try {
    const trap = { r: /./, el: document.createElement('div') };
    trap.r.toString = () => {
      mark();
      return '';
    };
    Object.defineProperty(trap.el, 'id', {
      get() {
        mark();
        return 'bsball-devtools-probe';
      },
      configurable: true
    });
    console.log(trap);
    if (detected) return true;
    console.dir(trap);
  } catch {
    return false;
  }
  return detected;
}

function buildContext() {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const scr = typeof screen !== 'undefined' ? screen : undefined;
  const vv = typeof window !== 'undefined' ? window.visualViewport : undefined;
  let timezone;
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    timezone = undefined;
  }
  const route = routerRef?.currentRoute?.value;
  const fullPath = route?.fullPath ?? '';
  const name = route?.name;
  const meta = route?.meta;
  const title = meta && typeof meta.title === 'string' ? meta.title : typeof meta?.titleKey === 'string' ? meta.titleKey : undefined;
  const fallbackPath = typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search || ''}` : '';
  return {
    routeFullPath: fullPath || fallbackPath,
    path: fullPath || fallbackPath,
    routeName: name != null ? String(name) : undefined,
    routeTitle: title,
    userAgent: nav?.userAgent ?? '',
    language: nav?.language,
    platform: nav?.platform,
    screenWidth: scr?.width,
    screenHeight: scr?.height,
    viewportWidth: vv?.width ?? (typeof window !== 'undefined' ? window.innerWidth : undefined),
    viewportHeight: vv?.height ?? (typeof window !== 'undefined' ? window.innerHeight : undefined),
    timezone,
    devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio : undefined,
    hardwareConcurrency: nav?.hardwareConcurrency,
    maxTouchPoints: nav?.maxTouchPoints,
    appVersion: APP_VERSION
  };
}

function reportThrottled() {
  try {
    const last = Number(sessionStorage.getItem(REPORT_THROTTLE_KEY) || '0');
    if (Date.now() - last < REPORT_THROTTLE_MS) return true;
    sessionStorage.setItem(REPORT_THROTTLE_KEY, String(Date.now()));
  } catch {
    // ignore
  }
  return false;
}

// 控制台版权提示（首次命中时）
function consoleNotice() {
  try {
    const version = APP_VERSION;
    console.log('%c⚠ 提示', 'color:#c9a227;font-size:13px;font-weight:bold;padding:2px 0');
    console.log(
      '%c本网站（含页面脚本与展示内容）受著作权及相关法律保护。未经授权，禁止通过开发者工具或其他方式抓取、破解、篡改或传播本站代码与数据。',
      'color:#909399;font-size:12px;line-height:1.6'
    );
    console.log(
      '%c若您为授权运维或开发人员，请通过正规渠道登录后台或联系管理员获取文档与支持。',
      'color:#606266;font-size:12px;line-height:1.6'
    );
    console.log('%c前端构建版本：' + version, 'color:#a8abb2;font-size:11px');
  } catch {
    // ignore
  }
}

function check() {
  if (!guardActive || !detectionActive()) {
    lastDetected = false;
    return;
  }
  const detected = probeConsole();
  if (detected && !lastDetected) {
    if (noticeEnabled()) consoleNotice();
    if (!reportThrottled()) reportDevtoolsIssue(buildContext());
  }
  lastDetected = detected;
}

function start() {
  if (scanTimer == null) {
    scanTimer = window.setInterval(check, SCAN_INTERVAL_MS);
    check();
  }
}

function stop() {
  if (scanTimer != null) {
    window.clearInterval(scanTimer);
    scanTimer = null;
  }
  lastDetected = false;
}

// 路径切换时更新检测范围（管理端不检测）
function applyForPath(path) {
  guardActive = !isAdminPath(path);
  if (!guardEnabled()) {
    stop();
    return;
  }
  if (guardActive) start();
  else stop();
}

// 安装（main.js 在 router.isReady 后调用）
export function installPortalDevtoolsGuard(router) {
  if (installed) return;
  installed = true;
  routerRef = router;

  const appConfig = useAppConfigStore();
  const auth = useAuthStore();

  router.afterEach((to) => {
    applyForPath(to.path);
  });
  watch(
    () => [appConfig.portalDevtoolsGuard, appConfig.portalDevtoolsGuardCopyrightNotice],
    () => applyForPath(router.currentRoute.value.path),
    { immediate: true }
  );
  watch(() => auth.user, () => applyForPath(router.currentRoute.value.path), { deep: true });
}
