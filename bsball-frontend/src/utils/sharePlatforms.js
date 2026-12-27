// 多平台分享链接生成（纯函数，便于单测；ShareDialog 与测试共用）
/** WhatsApp 分享：文本 + 换行 + 链接（wa.me 同时兼容手机 App 与桌面网页版） */
export function buildWhatsappShareUrl(url, text = '') {
  const content = text ? `${text}\n${url}` : url;
  return `https://wa.me/?text=${encodeURIComponent(content)}`;
}

/** Facebook 分享对话框（依赖目标页 OG 标签渲染预览卡） */
export function buildFacebookShareUrl(url) {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
}

/** X（Twitter）分享意图链接 */
export function buildXShareUrl(url, text = '') {
  const base = `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}`;
  return text ? `${base}&text=${encodeURIComponent(text)}` : base;
}
