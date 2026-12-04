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
const SELECTED_COLOR = '#e3b23c';
const REGION_COLORS = {
  NORTH: '#c9a45b',
  NORTHEAST: '#8fa8c8',
  EAST: '#3d7fb5',
  CENTRAL: '#2f7f7a',
  SOUTH: '#b5654b',
  SOUTHWEST: '#7c6aa8',
  NORTHWEST: '#9a8f6a'
};

const host = ref(null);
const ready = ref(false);
const loading = ref(true);
let chart = null;
let echarts = null;
let features = [];
let selected = props.region || 'ALL';
let disposed = false;
// onMounted 已执行（init 的异步后续只有在此为 true 时才允许建图/改图）
let mounted = false;

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timeout`)), ms))
  ]);
}

function buildSeriesData() {
  const activeCode = selected && selected !== 'ALL' ? selected : '';
  return features.map((feature) => {
    const props0 = feature?.properties || {};
    const adcode = String(props0.adcode ?? '');
    const groupCode = regionCodeFromProvinceAdcode(adcode);
    const isSelected = !!groupCode && activeCode === groupCode;
    return {
      name: props0.name,
      adcode,
      value: groupCode || 0,
      selectable: !!groupCode,
      itemStyle: { areaColor: isSelected ? SELECTED_COLOR : groupCode ? REGION_COLORS[groupCode] : UNASSIGNED_COLOR }
    };
  });
}

function buildOption() {
  return {
    animationDuration: 260,
    tooltip: { show: false },
    series: [
      {
        type: 'map',
        map: 'china',
        roam: false,
        selectedMode: false,
        layoutCenter: ['50%', '50%'],
        layoutSize: '96%',
        label: { show: false },
        itemStyle: { borderColor: 'rgba(7,26,51,.28)', borderWidth: 0.6 },
        emphasis: {
          label: { show: true, color: '#201507', fontSize: 11 },
          itemStyle: { areaColor: SELECTED_COLOR, borderColor: '#7a5a1f', borderWidth: 1, shadowBlur: 10 }
        },
        data: buildSeriesData()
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
    chart.setOption(buildOption(), true);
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
  void init();
});

onBeforeUnmount(() => {
  mounted = false;
  disposed = true;
  if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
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
    chart.setOption(buildOption(), true);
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
  height: 340px;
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
  .bs-region-map__canvas { height: 240px; }
}
</style>
