// 微信 JSSDK 分享：非微信环境或任一环节失败一律静默跳过（设计 §六），绝不抛出
export const JSSDK_SRC = 'https://res.wx.qq.com/open/js/jweixin-1.6.0.js';

/** UA 是否为微信内置浏览器；不传 ua 时读 navigator.userAgent */
export function isWechatBrowser(ua) {
  const s = typeof ua === 'string' ? ua : (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  return /MicroMessenger/i.test(s);
}

/** 当前页面 URL（去掉 # 片段）：微信签名要求与页面实际地址一致 */
function currentUrl() {
  return (typeof window !== 'undefined' && window.location ? window.location.href : '').split('#')[0];
}

let scriptPromise = null;

/** 动态加载 jweixin（单例 Promise）；已有 window.wx 直接完成 */
export function loadJssdkScript() {
  if (typeof window !== 'undefined' && window.wx) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = JSSDK_SRC;
    el.onload = () => resolve();
    el.onerror = () => {
      // 失败后清空单例，允许下次重试
      scriptPromise = null;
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

/** 注册自定义分享数据（会话带 desc；朋友圈只带 title/link/imgUrl；imgUrl 缺失以空串兜底） */
function applyShareData(wx, meta) {
  const desc = meta.desc || '';
  const imgUrl = meta.imgUrl || '';
  if (typeof wx.updateAppMessageShareData === 'function') {
    wx.updateAppMessageShareData({ title: meta.title, desc, link: meta.link, imgUrl });
  }
  if (typeof wx.updateTimelineShareData === 'function') {
    // 朋友圈卡片只渲染 title（不支持 desc）：desc 非空时并入标题，避免丢失文字信息
    const timelineTitle = desc ? `${meta.title} · ${desc}` : meta.title;
    wx.updateTimelineShareData({ title: timelineTitle, link: meta.link, imgUrl });
  }
}

// wx.config 是全局单例，同一时刻只有一个页面 URL 生效；记录最近一次配置成功的 URL
let activeConfiguredUrl = '';

/**
 * 主入口：微信内 wx.config + 注册自定义分享。meta={title,desc,link,imgUrl}；deps 可注入便于单测。
 */
export async function initWechatShare(meta, deps = {}) {
  const d = {
    isWechat: () => isWechatBrowser(),
    loadScript: loadJssdkScript,
    fetchConfig: fetchJssdkConfig,
    getWx: () => (typeof window !== 'undefined' ? window.wx : undefined),
    warn: defaultWarn,
    ...deps
  };
  try {
    if (!d.isWechat()) return;
    if (!meta || !meta.title || !meta.link) return;
    await d.loadScript();
    const wx = d.getWx();
    if (!wx || typeof wx.config !== 'function') return;
    const url = currentUrl();
    // 同一 URL 已配置：直接刷新分享数据，不重复签名与 wx.config
    if (url === activeConfiguredUrl) {
      applyShareData(wx, meta);
      return;
    }
    const conf = await d.fetchConfig(url);
    if (!conf || !conf.signature) return;
    await new Promise((resolve, reject) => {
      wx.config({
        debug: false,
        appId: conf.appId,
        timestamp: conf.timestamp,
        nonceStr: conf.nonceStr,
        signature: conf.signature,
        jsApiList: ['updateAppMessageShareData', 'updateTimelineShareData']
      });
      wx.ready(() => resolve());
      wx.error((err) => reject(err || new Error('wx.config failed')));
    });
    activeConfiguredUrl = url;
    applyShareData(wx, meta);
  } catch (e) {
    d.warn(e);
  }
}

/** 已配置页面上更新分享数据（标题随数据到达变化时用；未配置则 no-op） */
export function updateShareData(meta, deps = {}) {
  const d = {
    getWx: () => (typeof window !== 'undefined' ? window.wx : undefined),
    warn: defaultWarn,
    ...deps
  };
  try {
    if (!meta || !meta.title || !meta.link) return;
    if (currentUrl() !== activeConfiguredUrl) return;
    const wx = d.getWx();
    if (!wx) return;
    applyShareData(wx, meta);
  } catch (e) {
    d.warn(e);
  }
}
