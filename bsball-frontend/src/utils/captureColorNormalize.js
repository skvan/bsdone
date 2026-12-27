// html2canvas 1.4.1 无法解析 CSS Color 4 的计算值：`color-mix()` / `oklch()` 等在浏览器
// getComputedStyle 中会序列化为 `color(srgb r g b / a)`，html2canvas 会抛出
// "Attempting to parse an unsupported color function"。
// 截图前把被截取元素上这类计算值归一为 rgb()/rgba() 内联覆盖，截图后恢复原样。
const COLOR_PROPS = [
  'color',
  'background-color',
  'background-image',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'text-decoration-color',
  'box-shadow',
  'text-shadow',
  'fill',
  'stroke',
  'caret-color',
  'column-rule-color',
  '-webkit-text-fill-color'
];

const SRGB_PATTERN = /color\(\s*srgb\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)(?:\s*\/\s*(-?[\d.]+%?))?\s*\)/g;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function toChannel(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.round(clamp(numeric, 0, 1) * 255);
}

function parseAlpha(raw) {
  if (raw == null) return 1;
  const text = String(raw).trim();
  const isPercent = text.endsWith('%');
  const numeric = Number(isPercent ? text.slice(0, -1) : text);
  if (!Number.isFinite(numeric)) return 1;
  return clamp(isPercent ? numeric / 100 : numeric, 0, 1);
}

/**
 * 把 CSS 颜色串中的 `color(srgb r g b [/ a])` 归一为 `rgb()`/`rgba()`；
 * 其余内容（渐变、阴影等复合值中的其它部分）原样保留。
 */
export function normalizeCssColorFunctions(value) {
  if (typeof value !== 'string' || !value.includes('color(')) return value;
  return value.replace(SRGB_PATTERN, (match, r, g, b, alpha) => {
    const a = parseAlpha(alpha);
    const rgb = `${toChannel(r)}, ${toChannel(g)}, ${toChannel(b)}`;
    return a < 1 ? `rgba(${rgb}, ${a})` : `rgb(${rgb})`;
  });
}

/**
 * 遍历 root 内所有元素，把 html2canvas 会解析且计算值含 `color(...)` 的样式属性归一后内联覆盖。
 * @returns 恢复函数；调用后还原所有被覆盖的内联样式。
 */
export function normalizeCaptureColors(root) {
  if (!root || typeof window === 'undefined') return () => {};
  const restores = [];
  for (const el of [root, ...root.querySelectorAll('*')]) {
    const computed = window.getComputedStyle(el);
    for (const prop of COLOR_PROPS) {
      const value = computed.getPropertyValue(prop);
      if (!value || !value.includes('color(')) continue;
      const normalized = normalizeCssColorFunctions(value);
      if (normalized === value) continue;
      const previousValue = el.style.getPropertyValue(prop);
      const previousPriority = el.style.getPropertyPriority(prop);
      el.style.setProperty(prop, normalized, 'important');
      restores.push(() => {
        if (previousValue) el.style.setProperty(prop, previousValue, previousPriority);
        else el.style.removeProperty(prop);
      });
    }
  }
  return () => restores.forEach((restore) => restore());
}
