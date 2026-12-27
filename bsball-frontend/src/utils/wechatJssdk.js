// 微信 JSSDK 分享：非微信环境或任一环节失败一律静默跳过（设计 §六），绝不抛出
export const JSSDK_SRC = 'https://res.wx.qq.com/open/js/jweixin-1.6.0.js';

const WECHAT_SHARE_SCENES = new Set(['singlemessage', 'groupmessage', 'timeline']);
const IOS_UA = /iP(?:hone|ad|od)/i;
const CONFIG_TIMEOUT = 4000;

/** 取 UA 字符串：显式传入优先，否则读 navigator.userAgent */
function resolveUserAgent(ua) {
  if (typeof ua === 'string') return ua;
  return (typeof navigator !== 'undefined' && navigator.userAgent) || '';
}

/** UA 是否为微信内置浏览器；不传 ua 时读 navigator.userAgent */
export function isWechatBrowser(ua) {
  return /MicroMessenger/i.test(resolveUserAgent(ua));
}

/** 是否 iOS 微信（iPhone/iPad/iPod）；不传 ua 时读 navigator.userAgent */
export function isIOSDevice(ua) {
  return IOS_UA.test(resolveUserAgent(ua));
}

/** 当前页面 URL（去掉 # 片段）：微信签名要求与页面实际地址一致 */
function currentUrl() {
  return (typeof window !== 'undefined' && window.location ? window.location.href : '').split('#')[0];
}

// 进入页面时的 URL 与 jweixin 首次加载时的 URL：iOS 微信的签名校验以「jweixin 执行时锁定的 URL」为准
// （SPA 路由跳转后仍按该 URL 校验，安卓则用当前 URL）；模块求值/脚本加载时分别捕获
let capturedEntryUrl = currentUrl();
let capturedLockedUrl = '';

function entryUrl() {
  return capturedEntryUrl || currentUrl();
}

function lockedUrl() {
  return capturedLockedUrl || entryUrl();
}

/**
 * 去除微信客户端追加的追踪参数（isappinstalled、from=singlemessage/groupmessage/timeline），
 * 保留业务参数（如 from=share）；无变化时原样返回。
 */
export function stripWechatTrackingParams(url) {
  if (!url) return url;
  try {
    const parsed = new URL(url);
    const { searchParams } = parsed;
    let changed = false;
    if (searchParams.has('isappinstalled')) {
      searchParams.delete('isappinstalled');
      changed = true;
    }
    const fromValues = searchParams.getAll('from');
    const keptFrom = fromValues.filter((value) => !WECHAT_SHARE_SCENES.has(value.toLowerCase()));
    if (keptFrom.length !== fromValues.length) {
      searchParams.delete('from');
      keptFrom.forEach((value) => searchParams.append('from', value));
      changed = true;
    }
    return changed ? parsed.toString() : url;
  } catch {
    return url;
  }
}

/**
 * 生成 wx.config 签名候选 URL 列表（去重）：
 * - iOS 微信先 jweixin 加载时锁定的 URL，再入口 URL、当前 URL；其他平台先当前 URL；
 * - 每个 URL 附带「剔除微信追踪参数」的候选，覆盖微信在聊天链接上追加参数的情况。
 */
export function buildSignatureUrlCandidates({ current, entry, locked, isIOS = false } = {}) {
  const lockedOrEntry = locked || entry;
  const ordered = isIOS ? [lockedOrEntry, entry, current] : [current, lockedOrEntry, entry];
  const candidates = [];
  for (const raw of ordered) {
    for (const url of [raw, stripWechatTrackingParams(raw)]) {
      if (url && !candidates.includes(url)) candidates.push(url);
    }
  }
  return candidates;
}

let scriptPromise = null;

/** 动态加载 jweixin（单例 Promise）；已有 window.wx 直接完成 */
export function loadJssdkScript() {
  if (!capturedLockedUrl) capturedLockedUrl = currentUrl();
  if (typeof window !== 'undefined' && window.wx) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = JSSDK_SRC;
    el.onload = () => resolve();
    el.onerror = () => {
      // 失败后清空单例，允许下次重试
      scriptPromise = null;
      capturedLockedUrl = '';
      reject(new Error('jweixin load failed'));
    };
    document.head.appendChild(el);
  });
  return scriptPromise;
}

/** 调后端签名端点（动态 import，避免单测加载 request.js 重依赖链）；返回解包后的签名字段 */
export async function fetchJssdkConfig(url) {
  const { get } = await import('../api/request.js');
  // request.js 的 get 只接收完整 URL 且返回 Result 包装：这里拼 query 并解包 data
  const result = await get(`/api/wechat/jssdk-config?url=${encodeURIComponent(url)}`);
  return result?.data ?? null;
}

const defaultWarn = (e) => {
  if (typeof console !== 'undefined' && console.warn) console.warn('[wechatJssdk]', e);
};

// 临时诊断（仅 test.bsdone.com，定位微信分享问题后移除）：借公开 health 端点写 nginx access log
function diagEnabled() {
  return typeof location !== 'undefined' && /^test\./.test(location.hostname || '')
    && typeof Image !== 'undefined';
}

function diagReport(stage, extra = {}) {
  if (!diagEnabled()) return;
  try {
    const params = new URLSearchParams({ stage, u: location.href.split('#')[0] });
    for (const [key, value] of Object.entries(extra)) {
      if (value != null && value !== '') params.set(key, value);
    }
    const img = new Image();
    img.src = `/bsball-server/health?wxdiag=${encodeURIComponent(params.toString())}`;
  } catch {
    // 诊断失败静默忽略，绝不影响分享主流程
  }
}

/** 仅测试环境给分享接口挂诊断回调；其它环境不改变调用载荷（便于单测 deepEqual） */
function diagCallbacks(key) {
  if (!diagEnabled()) return {};
  return {
    success: () => diagReport(`${key}_ok`),
    fail: (res) => diagReport(`${key}_fail`, { err: res?.errMsg || '' })
  };
}

/** 注册自定义分享数据（会话带 desc；朋友圈只带 title/link/imgUrl；imgUrl 缺失以空串兜底） */
function applyShareData(wx, meta) {
  const desc = meta.desc || '';
  const imgUrl = meta.imgUrl || '';
  if (typeof wx.updateAppMessageShareData === 'function') {
    wx.updateAppMessageShareData({
      title: meta.title, desc, link: meta.link, imgUrl, ...diagCallbacks('app')
    });
  } else {
    diagReport('no_app_api');
  }
  if (typeof wx.updateTimelineShareData === 'function') {
    // 朋友圈卡片只渲染 title（不支持 desc）：desc 非空时并入标题，避免丢失文字信息
    const timelineTitle = desc ? `${meta.title} · ${desc}` : meta.title;
    wx.updateTimelineShareData({
      title: timelineTitle, link: meta.link, imgUrl, ...diagCallbacks('tl')
    });
  } else {
    diagReport('no_tl_api');
  }
}

function configWechat(wx, conf, url) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      diagReport('cfg_timeout', { url });
      reject(new Error('wx.config timeout'));
    }, CONFIG_TIMEOUT);
    const finish = (callback, value) => {
      clearTimeout(timer);
      callback(value);
    };
    wx.config({
      debug: false,
      appId: conf.appId,
      timestamp: conf.timestamp,
      nonceStr: conf.nonceStr,
      signature: conf.signature,
      jsApiList: ['updateAppMessageShareData', 'updateTimelineShareData']
    });
    wx.ready(() => {
      diagReport('cfg_ready', { url });
      finish(resolve);
    });
    wx.error((err) => {
      diagReport('cfg_error', { url, err: err?.errMsg || String(err || '') });
      finish(reject, err || new Error('wx.config failed'));
    });
  });
}

// wx.config 是全局单例，同一时刻只有一个页面 URL 生效；记录最近一次配置成功的签名 URL
let activeConfiguredUrl = '';

/** 已配置 URL 是否命中页面 URL（含剔除微信追踪参数后的形式） */
function matchesConfiguredUrl(active, url) {
  if (!active || !url) return false;
  return active === url || active === stripWechatTrackingParams(url);
}

/** 当前页面是否已配置：当前 URL 命中，或 iOS 按锁定/入口 URL 命中 */
function isPageConfigured(d) {
  if (!activeConfiguredUrl) return false;
  if (matchesConfiguredUrl(activeConfiguredUrl, d.currentUrl())) return true;
  return d.isIOS()
    && (matchesConfiguredUrl(activeConfiguredUrl, d.lockedUrl())
      || matchesConfiguredUrl(activeConfiguredUrl, d.entryUrl()));
}

/** 依次用候选 URL 请求签名并 wx.config；成功记录活动 URL 返回 true，全部失败 warn 一次返回 false */
async function configureWithCandidates(wx, d, candidates) {
  let lastError = null;
  for (const url of candidates) {
    try {
      const conf = await d.fetchConfig(url);
      if (!conf || !conf.signature) {
        diagReport('fetch_empty', { url });
        continue;
      }
      await configWechat(wx, conf, url);
      activeConfiguredUrl = url;
      return true;
    } catch (e) {
      lastError = e;
    }
  }
  if (lastError) d.warn(lastError);
  return false;
}

/** 合并默认依赖（可注入便于单测） */
function resolveDeps(deps) {
  return {
    getWx: () => (typeof window !== 'undefined' ? window.wx : undefined),
    currentUrl,
    entryUrl,
    lockedUrl,
    isIOS: () => isIOSDevice(),
    warn: defaultWarn,
    ...deps
  };
}

/**
 * 主入口：微信内 wx.config + 注册自定义分享。meta={title,desc,link,imgUrl}；deps 可注入便于单测。
 * 签名 URL 候选按平台排序（iOS 入口 URL 优先），wx.config 失败时依次换候选重试。
 */
export async function initWechatShare(meta, deps = {}) {
  const d = {
    isWechat: () => isWechatBrowser(),
    loadScript: loadJssdkScript,
    fetchConfig: fetchJssdkConfig,
    ...resolveDeps(deps)
  };
  try {
    if (!d.isWechat()) return;
    if (!meta || !meta.title || !meta.link) return;
    await d.loadScript();
    const wx = d.getWx();
    if (!wx || typeof wx.config !== 'function') {
      diagReport('no_wx', { hasWx: Boolean(wx), cfg: typeof wx?.config });
      return;
    }
    diagReport('wx_obj', {
      app: typeof wx.updateAppMessageShareData,
      tl: typeof wx.updateTimelineShareData
    });
    if (!isPageConfigured(d)) {
      const candidates = buildSignatureUrlCandidates({
        current: d.currentUrl(),
        entry: d.entryUrl(),
        locked: d.lockedUrl(),
        isIOS: d.isIOS()
      });
      if (!(await configureWithCandidates(wx, d, candidates))) return;
    }
    applyShareData(wx, meta);
  } catch (e) {
    diagReport('init_error', { err: e?.message || String(e) });
    d.warn(e);
  }
}

/** 已配置页面上更新分享数据（标题随数据到达变化时用；未配置则 no-op） */
export function updateShareData(meta, deps = {}) {
  const d = resolveDeps(deps);
  try {
    if (!meta || !meta.title || !meta.link) return;
    if (!isPageConfigured(d)) return;
    const wx = d.getWx();
    if (!wx) return;
    applyShareData(wx, meta);
  } catch (e) {
    d.warn(e);
  }
}
