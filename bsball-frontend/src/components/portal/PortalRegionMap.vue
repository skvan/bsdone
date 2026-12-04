<template>
  <div class="bs-region-map" :class="{ 'is-ready': ready }">
    <div ref="host" class="bs-region-map__canvas" role="img" :aria-label="t('region.selectTitle')"></div>
    <p v-if="!ready" class="bs-region-map__fallback" role="status">
      {{ loading ? t('region.mapLoading') : t('region.mapUnavailable') }}
    </p>
    <p v-else class="bs-region-map__tip">{{ t('region.mapTip') }}</p>
  </div>
</template>

<script setup>
// #751 P2 —— 七大区地图（echarts 懒加载；失败/超时降级为提示，七区按钮仍可用）
// 底图：运行时 fetch 部署态 GeoJSON /bs-ball/geo/datav-bound/100000_full.json
// （35 features，properties.adcode 为数字，含港澳台与九段线 100000_JD）
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { regionCodeFromProvinceAdcode } from '../../utils/portalRegionQuery';

const props = defineProps({
  region: { type: String, default: 'ALL' }
});
const emit = defineEmits(['select']);
const { t } = useI18n();

const BASE = import.meta.env?.BASE_URL || '/bs-ball/';
const GEO_URL = `${BASE.endsWith('/') ? BASE : `${BASE}/`}geo/datav-bound/100000_full.json`;
const LOAD_TIMEOUT_MS = 8000;
const UNASSIGNED_COLOR = '#c8ccd4'; // 港澳台/九段线：置灰不可选
const SELECTED_FALLBACK = '#C8102E'; // --bs-map-selected 兜底值（暗色主题由令牌覆盖）
const SELECTED_BORDER = '#8E0B21';
const BORDER_COLOR = 'rgba(7,26,51,.28)';
const REGION_COLORS = {
  NORTH: '#c9a45b',
  NORTHEAST: '#8fa8c8',
  EAST: '#3d7fb5',
  CENTRAL: '#2f7f7a',
  SOUTH: '#b5654b',
  SOUTHWEST: '#7c6aa8',
  NORTHWEST: '#9a8f6a'
};
// 「放大」聚焦表：手工 center/zoom（不用 bbox，避免海南三沙把 SOUTH 视窗拉偏）
const FOCUS_BY_REGION = {
  ALL: { center: [104.3, 28.48], zoom: 1 },
  NORTH: { center: [111.62, 43.96], zoom: 1.81 },
  NORTHEAST: { center: [126.97, 46.14], zoom: 2.86 },
  EAST: { center: [118.21, 30.96], zoom: 2.87 },
  CENTRAL: { center: [112.51, 30.5], zoom: 3.2 },
  SOUTH: { center: [111.16, 22.2], zoom: 3.2 },
  SOUTHWEST: { center: [94.3, 28.81], zoom: 1.64 },
  NORTHWEST: { center: [92.38, 40.39], zoom: 1.38 }
};
const THEME_ATTRS = ['class', 'data-portal-theme'];

// 设计令牌只经由 CSS 读取（组件不硬编码主色）；getComputedStyle 兜底旧环境
function readCssVar(name, fallback) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function hexToRgba(hex, alpha) {
  const matched = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!matched) return `rgba(200, 16, 46, ${alpha})`;
  const num = parseInt(matched[1], 16);
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

function selectedColor() {
  return readCssVar('--bs-map-selected', SELECTED_FALLBACK);
}

const host = ref(null);
const ready = ref(false);
const loading = ref(true);
let chart = null;
let echarts = null;
let features = [];
let selected = props.region || 'ALL';
let disposed = false;
let themeObserver = null;
// onMounted 已执行（init 的异步后续只有在此为 true 时才允许建图/改图）
let mounted = false;

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timeout`)), ms))
  ]);
}

function buildSeriesData(activeCode, highlight) {
  return features.map((feature) => {
    const props0 = feature?.properties || {};
    const adcode = String(props0.adcode ?? '');
    const groupCode = regionCodeFromProvinceAdcode(adcode);
    const isSelected = !!groupCode && activeCode === groupCode;
    // 每个 item 把样式字段写全：setOption 为 merge 模式，缺省字段会沿用上一次的阴影/描边
    const itemStyle = isSelected
      ? {
          areaColor: highlight,
          borderColor: SELECTED_BORDER,
          borderWidth: 1.2,
          opacity: 1,
          shadowBlur: 18,
          shadowColor: hexToRgba(highlight, 0.45),
          shadowOffsetY: 4 // 让选中省份「浮出」
        }
      : {
          areaColor: groupCode ? REGION_COLORS[groupCode] : UNASSIGNED_COLOR,
          borderColor: BORDER_COLOR,
          borderWidth: 0.6,
          opacity: activeCode ? 0.35 : 1, // 选中大区时其余大区淡出
          shadowBlur: 0,
          shadowColor: 'transparent',
          shadowOffsetY: 0
        };
    return {
      name: props0.name,
      adcode,
      value: groupCode || 0,
      selectable: !!groupCode,
      itemStyle
    };
  });
}

function buildOption({ initial = false } = {}) {
  const highlight = selectedColor();
  const focus = FOCUS_BY_REGION[selected] || FOCUS_BY_REGION.ALL;
  const activeCode = selected && selected !== 'ALL' ? selected : '';
  return {
    animationDuration: initial ? 260 : 420,
    animationDurationUpdate: 420, // center/zoom 补间
    tooltip: { show: false },
    series: [
      {
        type: 'map',
        map: 'china',
        roam: false,
        selectedMode: false,
        layoutCenter: ['50%', '50%'],
        layoutSize: '96%',
        center: focus.center,
        zoom: focus.zoom,
        label: { show: false },
        itemStyle: { borderColor: BORDER_COLOR, borderWidth: 0.6 },
        emphasis: {
          label: { show: true, color: '#201507', fontSize: 11 },
          // hover 与选中同色，避免回退到金色
          itemStyle: {
            areaColor: highlight,
            borderColor: SELECTED_BORDER,
            borderWidth: 1.2,
            shadowBlur: 16,
            shadowColor: hexToRgba(highlight, 0.45),
            shadowOffsetY: 4
          }
        },
        data: buildSeriesData(activeCode, highlight)
      }
    ]
  };
}

async function init() {
  try {
    const mod = await withTimeout(import('../../utils/echartsVendor.js'), LOAD_TIMEOUT_MS, 'echarts');
    echarts = mod.t;
    const res = await withTimeout(fetch(GEO_URL, { credentials: 'omit' }), LOAD_TIMEOUT_MS, 'geo');
    if (!res?.ok) throw new Error(`geo HTTP ${res?.status}`);
    const geoJson = await res.json();
    features = Array.isArray(geoJson?.features) ? geoJson.features : [];
    if (!features.length) throw new Error('geo empty');
    // 评审 m5：初始化未完成就被卸载（disposed）或已不在挂载态（!mounted）时一律放弃，不建实例
    if (disposed || !mounted || !host.value) return;
    echarts.registerMap('china', geoJson);
    chart = echarts.init(host.value, null, { renderer: 'canvas' });
    chart.setOption(buildOption({ initial: true }), true);
    chart.on('click', (params) => {
      if (params?.componentType !== 'series' || params?.seriesType !== 'map') return;
      const item = params.data || {};
      if (!item.selectable) return; // 港澳台/九段线不可选
      emit('select', String(item.value || ''));
    });
    ready.value = true;
  } catch {
    ready.value = false;
  } finally {
    loading.value = false;
  }
}

function onResize() {
  chart?.resize();
}

onMounted(() => {
  mounted = true;
  // 评审 m5：resize 监听必须与 init 的 await 解耦——先同步注册，避免 init 未完成就卸载时泄漏
  if (typeof window !== 'undefined') window.addEventListener('resize', onResize, { passive: true });
  // 主题切换（html.dark / data-portal-theme）：重新读取令牌色并重渲染
  if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
    themeObserver = new MutationObserver(() => {
      if (!chart || !ready.value) return;
      chart.setOption(buildOption(), false);
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: THEME_ATTRS });
  }
  void init();
});

onBeforeUnmount(() => {
  mounted = false;
  disposed = true;
  if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
  if (themeObserver) {
    themeObserver.disconnect();
    themeObserver = null;
  }
  // echarts 实例必须显式 dispose（否则 canvas/事件处理器随路由切换累积）
  if (chart) {
    chart.dispose();
    chart = null;
  }
  echarts = null;
  features = [];
});

watch(
  () => props.region,
  (next) => {
    selected = String(next || 'ALL');
    if (!mounted || !ready.value || !chart) return;
    // 首次 init 已 notMerge=true；后续用 merge setOption，center/zoom 才有补间动画
    chart.setOption(buildOption(), false);
  }
);
</script>

<style scoped>
.bs-region-map {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px 12px;
  border: 1px solid var(--bs-hairline);
  border-radius: var(--bs-radius-lg, 14px);
  background:
    radial-gradient(120% 90% at 15% 0%, var(--bs-accent-soft), transparent 60%),
    var(--bs-surface-soft);
}
.bs-region-map__canvas {
  width: 100%;
  height: 425px; /* 桌面：340px × 1.25 */
}
.bs-region-map__fallback {
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--bs-radius-sm, 6px);
  background: var(--bs-surface);
  border: 1px dashed var(--bs-hairline);
  color: var(--bs-text-muted);
  font-size: 12px;
}
.bs-region-map__tip {
  margin: 0;
  color: var(--bs-text-faint);
  font-size: 12px;
  text-align: center;
}
@media (max-width: 640px) {
  .bs-region-map__canvas { height: 300px; } /* 移动：240px × 1.25 */
}
</style>
